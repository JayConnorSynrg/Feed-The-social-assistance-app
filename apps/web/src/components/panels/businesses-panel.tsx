'use client'

// apps/web/src/components/panels/businesses-panel.tsx
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// P4a Community → Businesses panel. Two surfaces in one member-reachable panel:
//   * Showcase: every APPROVED local business, sorted by bucketed distance (reuses the
//     existing haversine calculateDistance + the server distance-bucket vocabulary via
//     bucketForKm/distanceBucketLabel — no new distance formula). Each row shows the
//     business's logo (embedded in the ONE list query — no N+1) or an initial fallback, and
//     links to its public /s/business/[id] page.
//   * Submit: any signed-in non-guest member can submit a rich business profile — details,
//     hours, photos (logo/cover/gallery via the existing validating uploader), services,
//     attributes, and social links. It enters review as pending (truthful-optimistic — never
//     shown as already-live; reverts with a banner on failure; a partial-child failure is
//     surfaced honestly — CINV4). Guests see a create-account prompt instead of the form.
//
// Every string is read from lib/i18n-feed-businesses.ts in the member's language
// (useProfileLocale); the panel root carries that language and its direction. A business's own
// name and description are shown as written (dir="auto", no page language). A failure whose text
// came from the server or from lib/business-data.ts is English and is marked English.
//
// Variant D (docs/design/mobile/sections): the showcase is a search field that expands to the
// category chips, a persistent result count, and B tiles — cover photo, open now, Call / Website in
// the always-visible bar, Details expanding in place to hours, email and "Open full page"
// (/s/business/[id]). The cover and hours come from one batched read each (lib/business-tile-data).

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Leaf,
  Plus,
  MapPin,
  Mail,
  Loader2,
  CheckCircle,
  ChevronDown,
  ChevronRight,
  ImagePlus,
  X,
  Trash2,
  AlertTriangle,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/hooks/use-auth'
import { useProfileLocale } from '@/hooks/use-profile-locale'
import { dir, type Locale } from '@/lib/i18n'
import { formatMessage, splitMessage } from '@/lib/format-message'
import { feedChromeT } from '@/lib/i18n-feed-chrome'
import {
  BUSINESS_LOAD_FAILED,
  BUSINESS_SUBMIT_FAILED,
  BUSINESS_UPLOAD_FAILED,
  businessAttributeLabel,
  businessCategoryLabel,
  businessFailure,
  businessesT,
  costModelLabel,
  type FeedBusinessesMessages,
} from '@/lib/i18n-feed-businesses'
import { weekdayName } from '@/lib/event-recurrence-format'
import { WEEKDAY_DISPLAY_ORDER } from '@/lib/event-recurrence'
import { ClientAdminEditLink } from '@/components/admin/client-admin-edit-link'
import { ADMIN_EDIT_LINK_CLASS } from '@/components/admin/admin-edit-link'
import { useGeolocation, calculateDistance } from '@/hooks/use-geolocation'
import { usePanelContext } from '@/components/layout/feed-shell'
import { BUSINESS_CATEGORY_VALUES } from '@/lib/business-vocab'
import { fetchBusinessTileExtras, latestLoadSetter, NO_TILE_EXTRAS, type BusinessTileExtras } from '@/lib/business-tile-data'
import { OpenNowPill } from '@/components/business/open-now-pill'
import { hoursIntervalText, shareT, weekdayLongText, weekdayShortText } from '@/lib/i18n-share'
import { communityT } from '@/lib/i18n-community-sections'
import { SectionSearch } from '@/components/community/section-search'
import { CategoryChips, chipOptions } from '@/components/community/category-chips'
import { DirectoryTile, TILE_MEDIA_INITIAL_CLASS } from '@/components/community/directory-tile'
import { TileLink } from '@/components/community/tile'
import { useDirectorySection } from '@/components/community/use-directory-section'

const businessCategoryOf = (b: Business): string | null => b.business_category
import { Button } from '@/components/ui/button'
import { CreateAccountPrompt } from '@/components/guest/create-account-prompt'
import { logger } from '@/lib/logger'
import { distanceBucketLabel } from '@/components/feed/post-model'
import {
  bucketForKm,
  parseGeographyPoint,
  sortByDistanceKm,
  nextSubmitPhase,
  type Business,
  type BusinessHours,
  type BusinessPhoto,
  type BusinessService,
  type CostModel,
  type SubmitPhase,
  type NewBusinessInput,
} from '@/lib/business'
import { BUSINESS_CATEGORIES, BUSINESS_ATTRIBUTES, SOCIAL_PLATFORMS } from '@/lib/business-vocab'
import { fetchApprovedBusinesses, submitBusiness, withPhotoUploadMetric, photoImageType } from '@/lib/business-data'
import { uploadPostImage, deletePostImage } from '@/lib/post-image-upload'

const INPUT_CLASS =
  'w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-500 focus:outline-hidden focus:ring-2 focus:ring-lime-700'

// ---- Hours editor model -------------------------------------------------------------------------
// index 0..6 == Sunday..Saturday, matching BusinessHours.day_of_week. The seven slots of the
// editor; the names a member reads come from weekdayName (WEEKDAY_DISPLAY_ORDER has the same order).
const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

/** A day's name as the hours editor shows it and as its switch is named (dow 0 = Sunday). */
export function hoursDayName(locale: Locale, dow: number): string {
  return weekdayName(WEEKDAY_DISPLAY_ORDER[dow], locale)
}
interface Interval {
  open: string
  close: string
}
interface DayHours {
  closed: boolean
  intervals: Interval[]
}
function emptyHours(): DayHours[] {
  return DAY_LABELS.map(() => ({ closed: true, intervals: [{ open: '', close: '' }] }))
}
/** A day with no complete interval, or marked closed, contributes no rows (== closed). */
function serializeHours(days: DayHours[]): BusinessHours[] {
  const out: BusinessHours[] = []
  days.forEach((day, dow) => {
    if (day.closed) return
    for (const iv of day.intervals) {
      if (iv.open && iv.close) out.push({ day_of_week: dow, open_time: iv.open, close_time: iv.close })
    }
  })
  return out
}

// The label of each is costModelLabel(value, locale).
const COST_OPTIONS: { value: CostModel }[] = [{ value: 'free' }, { value: 'sliding_scale' }, { value: 'paid' }]

const ACCEPT = 'image/jpeg,image/png,image/webp'

interface UploadedPhoto {
  url: string
  path: string
}
type PhotoKind = 'logo' | 'cover' | 'gallery'

const EMPTY_FORM: NewBusinessInput = {
  name: '',
  description: '',
  address: '',
  city: '',
  state: '',
  zip_code: '',
  phone: '',
  email: '',
  website: '',
  business_category: '',
  cost_model: null,
  service_radius_miles: null,
}

// ---- Collapsible progressive-disclosure section -------------------------------------------------
function Section({
  title,
  hint,
  open,
  onToggle,
  children,
}: {
  title: string
  hint?: string
  open: boolean
  onToggle: () => void
  children: React.ReactNode
}) {
  return (
    <div className="rounded-lg border border-stone-200">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-start text-sm font-semibold text-stone-700 hover:bg-stone-50"
      >
        <span className="flex items-center gap-2">
          {open ? <ChevronDown className="h-4 w-4 text-stone-400" /> : <ChevronRight className="h-4 w-4 text-stone-400 rtl:rotate-180" />}
          {title}
        </span>
        {hint && <span className="text-xs font-normal text-stone-400">{hint}</span>}
      </button>
      {open && <div className="space-y-3 border-t border-stone-100 px-3 py-3">{children}</div>}
    </div>
  )
}

export function BusinessesPanel() {
  const { user, isAnonymous } = useAuth()
  // The whole panel reads in the viewer's profile language.
  const locale = useProfileLocale()
  const t = (key: keyof FeedBusinessesMessages) => businessesT(locale, key)
  const { position } = useGeolocation()
  const { panelParams } = usePanelContext()
  const supabase = createClient()

  const [businesses, setBusinesses] = useState<Business[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [showForm, setShowForm] = useState(false)
  // Open the submit form when reached via the add-business deep link, which sets
  // panelParams.businessSubmit through the feed-shell alias routing.
  useEffect(() => {
    if (panelParams?.businessSubmit) setShowForm(true)
  }, [panelParams?.businessSubmit])

  // Scalar fields (org row).
  const [form, setForm] = useState<NewBusinessInput>(EMPTY_FORM)
  const [phase, setPhase] = useState<SubmitPhase>({ kind: 'idle' })

  // Rich-profile child editors.
  const [hours, setHours] = useState<DayHours[]>(emptyHours)
  const [logo, setLogo] = useState<UploadedPhoto | null>(null)
  const [cover, setCover] = useState<UploadedPhoto | null>(null)
  const [gallery, setGallery] = useState<UploadedPhoto[]>([])
  const [photoBusy, setPhotoBusy] = useState<Record<PhotoKind, boolean>>({ logo: false, cover: false, gallery: false })
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [services, setServices] = useState<{ name: string; description: string }[]>([])
  const [attributes, setAttributes] = useState<Record<string, boolean>>({})
  const [social, setSocial] = useState<Record<string, string>>({})

  // Progressive disclosure — advanced sections collapsed by default.
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({})
  const toggleSection = useCallback((key: string) => setOpenSections((s) => ({ ...s, [key]: !s[key] })), [])

  // Single-flight guard — the ref flips synchronously before the first await so a rapid
  // double-click cannot start two submissions (state updates alone would race).
  const submittingRef = useRef(false)

  const canSubmit = !!user && !isAnonymous

  // Cover photo and hours per business: one batched read each, after the list (never one per tile).
  const [extras, setExtras] = useState<Map<string, BusinessTileExtras>>(() => new Map())

  // Request sequence for the extras: only the newest list load's photos / hours are applied.
  const extrasSeq = useRef(0)

  const loadBusinesses = useCallback(async () => {
    const applyExtras = latestLoadSetter(extrasSeq, setExtras)
    setLoading(true)
    setLoadError(null)
    try {
      const rows = await fetchApprovedBusinesses(supabase)
      setBusinesses(rows)
      // Best effort: a failed read leaves the tiles without photo / hours (its metric logs the error).
      void fetchBusinessTileExtras(
        supabase,
        rows.map((b) => b.id)
      )
        .then(applyExtras)
        .catch(() => applyExtras(new Map()))
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : BUSINESS_LOAD_FAILED)
    } finally {
      setLoading(false)
    }
  }, [supabase])

  useEffect(() => {
    loadBusinesses()
  }, [loadBusinesses])

  // Sort by bucketed distance when a position is available; else keep the name order the
  // reader returned. Distance uses the existing haversine calculateDistance.
  const origin = position?.coords
  const sorted = useMemo(() => {
    if (!origin) return businesses
    const kmOf = (b: Business): number | null => {
      const pt = parseGeographyPoint(b.location)
      if (!pt) return null
      return calculateDistance(origin.latitude, origin.longitude, pt.lat, pt.lng)
    }
    return sortByDistanceKm(businesses, kmOf)
  }, [businesses, origin])

  const labelFor = useCallback(
    (b: Business): string | null => {
      if (!origin) return null
      const pt = parseGeographyPoint(b.location)
      if (!pt) return null
      return distanceBucketLabel(bucketForKm(calculateDistance(origin.latitude, origin.longitude, pt.lat, pt.lng)), locale)
    },
    [origin, locale]
  )

  // Clear every editor after a successful submit. Does NOT delete uploaded blobs — they now belong
  // to the created (pending) org; only the local references are dropped.
  const resetEditors = useCallback(() => {
    setForm(EMPTY_FORM)
    setHours(emptyHours())
    setLogo(null)
    setCover(null)
    setGallery([])
    setPhotoError(null)
    setServices([])
    setAttributes({})
    setSocial({})
    setOpenSections({})
  }, [])

  // Upload a selected file through the existing validating edge uploader, wrapped in the
  // business.photo.upload metric. A reject (magic-byte/size/guest) makes uploadPostImage return an
  // error; we throw so withPhotoUploadMetric emits EXACTLY ONE .error and re-throws — then we
  // surface it to the user. On success it emits exactly one .complete.
  const handlePhotoSelect = useCallback(
    async (kind: PhotoKind, file: File | undefined) => {
      if (!file) return
      setPhotoError(null)
      setPhotoBusy((b) => ({ ...b, [kind]: true }))
      try {
        const uploaded = await withPhotoUploadMetric(photoImageType(file.type), file.size, async () => {
          const { url, path, error } = await uploadPostImage(file)
          if (error || !url || !path) throw new Error(error ?? BUSINESS_UPLOAD_FAILED)
          return { url, path }
        })
        if (kind === 'logo') setLogo(uploaded)
        else if (kind === 'cover') setCover(uploaded)
        else setGallery((g) => [...g, uploaded])
      } catch (err) {
        setPhotoError(err instanceof Error ? err.message : BUSINESS_UPLOAD_FAILED)
      } finally {
        setPhotoBusy((b) => ({ ...b, [kind]: false }))
      }
    },
    []
  )

  const removePhoto = useCallback(
    (kind: PhotoKind, index?: number) => {
      if (kind === 'logo' && logo) {
        void deletePostImage(logo.path)
        setLogo(null)
      } else if (kind === 'cover' && cover) {
        void deletePostImage(cover.path)
        setCover(null)
      } else if (kind === 'gallery' && index != null) {
        const target = gallery[index]
        if (target) void deletePostImage(target.path)
        setGallery((g) => g.filter((_, i) => i !== index))
      }
    },
    [logo, cover, gallery]
  )

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      if (!canSubmit || !form.name.trim()) return
      // Single-flight: reject a second submit already in flight.
      if (submittingRef.current) return
      submittingRef.current = true
      setPhase({ kind: 'submitting' })
      try {
        // Assemble child rows from the editors. Photos are already uploaded (on select), so this
        // only maps the stored {url,path} into BusinessPhoto rows with kind + sort_order.
        const photos: BusinessPhoto[] = []
        if (logo) photos.push({ kind: 'logo', url: logo.url, storage_path: logo.path, sort_order: 0, caption: null })
        if (cover) photos.push({ kind: 'cover', url: cover.url, storage_path: cover.path, sort_order: 0, caption: null })
        gallery.forEach((g, i) =>
          photos.push({ kind: 'gallery', url: g.url, storage_path: g.path, sort_order: i, caption: null })
        )

        const serviceRows: BusinessService[] = services
          .filter((s) => s.name.trim())
          .map((s, i) => ({ name: s.name.trim(), description: s.description.trim() || null, sort_order: i }))

        // Only true attributes are stored (Record<string, true>).
        const attributesOut: Record<string, boolean> = {}
        for (const [k, v] of Object.entries(attributes)) if (v) attributesOut[k] = true

        // Non-empty social values only; the data layer normalizes each at write (allowlisted schemes).
        const socialOut: Record<string, string> = {}
        for (const [k, v] of Object.entries(social)) if (v.trim()) socialOut[k] = v.trim()

        const input: NewBusinessInput = {
          ...form,
          service_radius_miles:
            form.service_radius_miles == null || Number.isNaN(form.service_radius_miles)
              ? null
              : form.service_radius_miles,
          attributes: attributesOut,
          social_links: socialOut,
          hours: serializeHours(hours),
          services: serviceRows,
          photos,
        }

        const outcome = await submitBusiness(supabase, input, user!.id)
        const next = nextSubmitPhase(outcome)
        setPhase(next)
        if (next.kind === 'pending') {
          logger.info('business.submit.pending', { org_id: next.id, partial: !!next.warning })
          resetEditors()
        } else if (next.kind === 'error') {
          logger.error('business.submit.failed', new Error(next.message), { outcome: 'error' })
        }
      } catch (err) {
        // Defense-in-depth: submitBusiness honors a non-throwing contract, but should any future
        // code path here throw, settle to a truthful error phase so the form can never hang on
        // "Submitting…" with no banner.
        setPhase({ kind: 'error', message: err instanceof Error ? err.message : BUSINESS_SUBMIT_FAILED })
      } finally {
        submittingRef.current = false
      }
    },
    [canSubmit, form, logo, cover, gallery, services, attributes, social, hours, supabase, user, resetEditors]
  )

  const submitting = phase.kind === 'submitting'

  // A failure is one of this panel's codes (FEED's sentence in the member's language) or English
  // text from the server / lib/business-data.ts, which is shown as received and marked English.
  const loadFailure = loadError ? businessFailure(loadError, locale) : null
  const photoFailure = photoError ? businessFailure(photoError, locale) : null
  const submitFailure = phase.kind === 'error' ? businessFailure(phase.message, locale) : null
  const [beforeSubmitMessage, afterSubmitMessage] = splitMessage(t('submitError'), 'message')

  const d = useDirectorySection('businesses', sorted, businessCategoryOf)
  // Only categories some loaded row has; a business with no category is under "All" only.
  const chips = chipOptions(
    BUSINESS_CATEGORY_VALUES,
    businesses.flatMap((b) => (b.business_category ? [b.business_category] : []))
  ).map((v) => ({ value: v, label: businessCategoryLabel(v, locale) }))
  const countText =
    !loading && !loadFailure && d.filtering
      ? formatMessage(communityT(locale, 'businessCount'), { n: d.settledCount, total: businesses.length })
      : ''

  return (
    <div lang={locale} dir={dir(locale)} className="h-full overflow-y-auto p-1">
      <div className="mx-auto max-w-2xl space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-lime-100 text-lime-700">
              <Leaf className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-stone-800">{t('title')}</h2>
              <p className="text-xs text-stone-500">{t('subtitle')}</p>
            </div>
          </div>
          {canSubmit && !showForm && (
            <Button
              size="sm"
              data-control="add-business"
              className="min-h-11 bg-lime-700 hover:bg-lime-800 text-white"
              onClick={() => {
                setPhase({ kind: 'idle' })
                setShowForm(true)
              }}
            >
              <Plus className="h-4 w-4 me-1" />
              {t('addBusiness')}
            </Button>
          )}
        </div>

        {/* Submit affordance for guests */}
        {!canSubmit && (
          <CreateAccountPrompt message={t('guestPrompt')} linkLabel={feedChromeT(locale, 'createAccount')} />
        )}

        {/* Submit form (member-only) */}
        {canSubmit && showForm && (
          <form
            onSubmit={handleSubmit}
            className="rounded-xl border border-stone-200 bg-white p-4 space-y-3"
            aria-label={t('formLabel')}
          >
            <h2 className="text-sm font-semibold text-stone-800">{t('addBusiness')}</h2>

            {submitFailure && (
              <div role="alert" className="rounded-lg bg-red-100 px-3 py-2 text-sm font-medium text-red-800">
                {submitFailure.translated ? (
                  submitFailure.text
                ) : (
                  <>
                    {beforeSubmitMessage}
                    <span lang="en" dir="ltr">{submitFailure.text}</span>
                    {afterSubmitMessage}
                  </>
                )}
              </div>
            )}

            {phase.kind === 'pending' ? (
              <div className="flex items-start gap-2 rounded-lg bg-lime-50 px-3 py-3 text-sm text-stone-700">
                <CheckCircle className="h-5 w-5 shrink-0 text-lime-700" />
                <div>
                  <p className="font-medium text-stone-800">{t('submittedTitle')}</p>
                  <p>{t('submittedBody')}</p>
                  {phase.warning && (
                    /* Written in English by lib/business-data.ts (not translated yet): marked English. */
                    <p lang="en" dir="ltr" className="mt-1 flex items-start gap-1 text-amber-700">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      {phase.warning}
                    </p>
                  )}
                  <button
                    type="button"
                    className="mt-2 text-sm font-medium text-lime-700 hover:underline"
                    onClick={() => {
                      setPhase({ kind: 'idle' })
                      setShowForm(false)
                    }}
                  >
                    {t('done')}
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* --- Core fields (always visible) --- */}
                <div>
                  <label htmlFor="biz-name" className="mb-1 block text-xs font-medium text-stone-600">
                    {t('fieldName')} <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="biz-name"
                    required
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    className={INPUT_CLASS}
                    dir={form.name ? 'auto' : dir(locale)}
                    placeholder={t('phName')}
                  />
                </div>
                <div>
                  <label htmlFor="biz-desc" className="mb-1 block text-xs font-medium text-stone-600">
                    {t('fieldDescription')}
                  </label>
                  <textarea
                    id="biz-desc"
                    value={form.description ?? ''}
                    onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                    className={INPUT_CLASS}
                    rows={3}
                    dir={form.description ? 'auto' : dir(locale)}
                    placeholder={t('phDescription')}
                  />
                </div>
                <div>
                  <label htmlFor="biz-address" className="mb-1 block text-xs font-medium text-stone-600">
                    {t('fieldAddress')}
                  </label>
                  <input
                    id="biz-address"
                    value={form.address ?? ''}
                    onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                    className={INPUT_CLASS}
                    dir="ltr"
                    placeholder="123 Main St"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="biz-city" className="mb-1 block text-xs font-medium text-stone-600">
                      {t('fieldCity')}
                    </label>
                    <input
                      id="biz-city"
                      value={form.city ?? ''}
                      onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                      className={INPUT_CLASS}
                      placeholder="Burlington"
                    />
                  </div>
                  <div>
                    <label htmlFor="biz-state" className="mb-1 block text-xs font-medium text-stone-600">
                      {t('fieldState')}
                    </label>
                    <input
                      id="biz-state"
                      value={form.state ?? ''}
                      onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))}
                      className={INPUT_CLASS}
                      placeholder="VT"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="biz-phone" className="mb-1 block text-xs font-medium text-stone-600">
                      {t('fieldPhone')}
                    </label>
                    <input
                      id="biz-phone"
                      value={form.phone ?? ''}
                      onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                      className={INPUT_CLASS}
                      dir="ltr"
                      placeholder="(802) 555-0100"
                    />
                  </div>
                  <div>
                    <label htmlFor="biz-website" className="mb-1 block text-xs font-medium text-stone-600">
                      {t('fieldWebsite')}
                    </label>
                    <input
                      id="biz-website"
                      type="url"
                      value={form.website ?? ''}
                      onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))}
                      className={INPUT_CLASS}
                      dir="ltr"
                      placeholder="https://example.com"
                    />
                  </div>
                </div>

                {/* --- Details section --- */}
                <Section title={t('sectionDetails')} open={!!openSections.details} onToggle={() => toggleSection('details')}>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="biz-category" className="mb-1 block text-xs font-medium text-stone-600">
                        {t('fieldCategory')}
                      </label>
                      <select
                        id="biz-category"
                        value={form.business_category ?? ''}
                        onChange={(e) => setForm((f) => ({ ...f, business_category: e.target.value || null }))}
                        className={INPUT_CLASS}
                      >
                        <option value="">{t('selectPlaceholder')}</option>
                        {BUSINESS_CATEGORIES.map((c) => (
                          <option key={c.value} value={c.value}>
                            {businessCategoryLabel(c.value, locale)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="biz-email" className="mb-1 block text-xs font-medium text-stone-600">
                        {t('fieldEmail')}
                      </label>
                      <input
                        id="biz-email"
                        type="email"
                        value={form.email ?? ''}
                        onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                        className={INPUT_CLASS}
                        dir="ltr"
                        placeholder="hello@example.com"
                      />
                    </div>
                  </div>
                  <div>
                    <span className="mb-1 block text-xs font-medium text-stone-600">{t('fieldCostModel')}</span>
                    <div className="inline-flex rounded-lg border border-stone-200 p-0.5" role="group" aria-label={t('fieldCostModel')}>
                      {COST_OPTIONS.map((opt) => {
                        const active = form.cost_model === opt.value
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            aria-pressed={active}
                            onClick={() =>
                              setForm((f) => ({ ...f, cost_model: f.cost_model === opt.value ? null : opt.value }))
                            }
                            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                              active ? 'bg-lime-700 text-white' : 'text-stone-600 hover:bg-stone-100'
                            }`}
                          >
                            {costModelLabel(opt.value, locale)}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="biz-zip" className="mb-1 block text-xs font-medium text-stone-600">
                        {t('fieldZip')}
                      </label>
                      <input
                        id="biz-zip"
                        inputMode="numeric"
                        value={form.zip_code ?? ''}
                        onChange={(e) => setForm((f) => ({ ...f, zip_code: e.target.value }))}
                        className={INPUT_CLASS}
                        dir="ltr"
                        placeholder="05401"
                      />
                    </div>
                    <div>
                      <label htmlFor="biz-radius" className="mb-1 block text-xs font-medium text-stone-600">
                        {t('fieldRadius')}
                      </label>
                      <input
                        id="biz-radius"
                        type="number"
                        min={0}
                        inputMode="numeric"
                        value={form.service_radius_miles ?? ''}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            service_radius_miles: e.target.value === '' ? null : Number(e.target.value),
                          }))
                        }
                        className={INPUT_CLASS}
                        placeholder="10"
                      />
                    </div>
                  </div>
                </Section>

                {/* --- Hours section --- */}
                <Section title={t('sectionHours')} open={!!openSections.hours} onToggle={() => toggleSection('hours')}>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        setHours((days) => {
                          const monday = days[1]
                          const copy = { closed: monday.closed, intervals: monday.intervals.map((iv) => ({ ...iv })) }
                          return days.map((d, i) => (i >= 2 && i <= 5 ? { closed: copy.closed, intervals: copy.intervals.map((iv) => ({ ...iv })) } : d))
                        })
                      }
                      className="text-xs font-medium text-lime-700 hover:underline"
                    >
                      {t('copyMonday')}
                    </button>
                  </div>
                  {hours.map((day, dow) => (
                    <div key={dow} className="rounded-lg border border-stone-100 p-2">
                      <div className="flex items-center justify-between">
                        {/* The day, shown once and spoken once: it is the switch's name. */}
                        <span aria-hidden="true" className="text-xs font-semibold text-stone-700">{hoursDayName(locale, dow)}</span>
                        <span className="inline-flex items-center gap-2">
                          {/* Named by the day alone, so the name never changes with the state
                              (aria-checked carries it). The state word sits outside, for sighted
                              members, as in components/org-form/hours-editor.tsx. */}
                          <button
                            type="button"
                            role="switch"
                            aria-checked={!day.closed}
                            aria-label={hoursDayName(locale, dow)}
                            onClick={() =>
                              setHours((days) => days.map((d, i) => (i === dow ? { ...d, closed: !d.closed } : d)))
                            }
                            // 24 x 44 with its transparent border: in forced-colors mode the border
                            // draws the track and outline-hidden leaves a visible focus outline.
                            className={`inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-lime-700 focus-visible:ring-offset-2 ${
                              day.closed ? 'bg-stone-500' : 'bg-lime-700'
                            }`}
                          >
                            <span
                              className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                                day.closed ? 'translate-x-0.5 rtl:-translate-x-0.5' : 'translate-x-5.5 rtl:-translate-x-5.5'
                              }`}
                              aria-hidden="true"
                            />
                          </button>
                          <span aria-hidden="true" className={`text-xs font-medium ${day.closed ? 'text-stone-600' : 'text-lime-800'}`}>
                            {day.closed ? t('hoursClosed') : t('hoursOpen')}
                          </span>
                        </span>
                      </div>
                      {!day.closed && (
                        <div className="mt-2 space-y-2">
                          {day.intervals.map((iv, ii) => (
                            <div key={ii} className="flex items-center gap-2">
                              <input
                                type="time"
                                aria-label={formatMessage(t('openTimeAria'), { day: hoursDayName(locale, dow) })}
                                value={iv.open}
                                onChange={(e) =>
                                  setHours((days) =>
                                    days.map((d, i) =>
                                      i === dow
                                        ? {
                                            ...d,
                                            intervals: d.intervals.map((x, j) =>
                                              j === ii ? { ...x, open: e.target.value } : x
                                            ),
                                          }
                                        : d
                                    )
                                  )
                                }
                                className={`${INPUT_CLASS} flex-1`}
                              />
                              <span className="text-xs text-stone-400">{t('hoursTo')}</span>
                              <input
                                type="time"
                                aria-label={formatMessage(t('closeTimeAria'), { day: hoursDayName(locale, dow) })}
                                value={iv.close}
                                onChange={(e) =>
                                  setHours((days) =>
                                    days.map((d, i) =>
                                      i === dow
                                        ? {
                                            ...d,
                                            intervals: d.intervals.map((x, j) =>
                                              j === ii ? { ...x, close: e.target.value } : x
                                            ),
                                          }
                                        : d
                                    )
                                  )
                                }
                                className={`${INPUT_CLASS} flex-1`}
                              />
                              {day.intervals.length > 1 && (
                                <button
                                  type="button"
                                  aria-label={t('removeInterval')}
                                  onClick={() =>
                                    setHours((days) =>
                                      days.map((d, i) =>
                                        i === dow ? { ...d, intervals: d.intervals.filter((_, j) => j !== ii) } : d
                                      )
                                    )
                                  }
                                  className="rounded p-1 text-stone-400 hover:text-red-600"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          ))}
                          <button
                            type="button"
                            onClick={() =>
                              setHours((days) =>
                                days.map((d, i) =>
                                  i === dow ? { ...d, intervals: [...d.intervals, { open: '', close: '' }] } : d
                                )
                              )
                            }
                            className="text-xs font-medium text-lime-700 hover:underline"
                          >
                            + {t('addInterval')}
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </Section>

                {/* --- Photos section --- */}
                <Section title={t('sectionPhotos')} open={!!openSections.photos} onToggle={() => toggleSection('photos')}>
                  {photoFailure && (
                    <p
                      role="alert"
                      lang={photoFailure.translated ? undefined : 'en'}
                      dir={photoFailure.translated ? undefined : 'ltr'}
                      className="text-xs text-red-600"
                    >
                      {photoFailure.text}
                    </p>
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    <PhotoSingleSlot
                      label={t('photoLogo')}
                      addLabel={t('addLogo')}
                      removeLabel={t('removeLogo')}
                      photo={logo}
                      busy={photoBusy.logo}
                      onSelect={(file) => handlePhotoSelect('logo', file)}
                      onRemove={() => removePhoto('logo')}
                    />
                    <PhotoSingleSlot
                      label={t('photoCover')}
                      addLabel={t('addCover')}
                      removeLabel={t('removeCover')}
                      photo={cover}
                      busy={photoBusy.cover}
                      onSelect={(file) => handlePhotoSelect('cover', file)}
                      onRemove={() => removePhoto('cover')}
                    />
                  </div>
                  <div>
                    <span className="mb-1 block text-xs font-medium text-stone-600">{t('photoGallery')}</span>
                    <div className="flex flex-wrap gap-2">
                      {gallery.map((g, i) => (
                        <div key={g.path} className="relative h-20 w-20 overflow-hidden rounded-lg border border-stone-200">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={g.url} alt="" className="h-full w-full object-cover" />
                          <button
                            type="button"
                            aria-label={t('removeGalleryPhoto')}
                            onClick={() => removePhoto('gallery', i)}
                            className="absolute end-0.5 top-0.5 rounded-full bg-black/60 p-0.5 text-white hover:bg-black/80"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                      <label
                        className={`flex h-20 w-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-stone-300 text-stone-500 hover:border-lime-400 hover:text-lime-700 focus-within:ring-2 focus-within:ring-lime-700 focus-within:ring-offset-2 ${
                          photoBusy.gallery ? 'opacity-60' : ''
                        }`}
                      >
                        {photoBusy.gallery ? (
                          <Loader2 className="h-5 w-5 animate-spin" />
                        ) : (
                          <>
                            <ImagePlus className="h-5 w-5" />
                            <span className="text-[10px]">{t('photoAdd')}</span>
                          </>
                        )}
                        <input
                          type="file"
                          accept={ACCEPT}
                          className="sr-only"
                          disabled={photoBusy.gallery}
                          onChange={(e) => {
                            void handlePhotoSelect('gallery', e.target.files?.[0])
                            e.target.value = ''
                          }}
                        />
                      </label>
                    </div>
                  </div>
                </Section>

                {/* --- Services section --- */}
                <Section title={t('sectionServices')} open={!!openSections.services} onToggle={() => toggleSection('services')}>
                  {services.map((s, i) => (
                    <div key={i} className="rounded-lg border border-stone-100 p-2 space-y-2">
                      <div className="flex items-center gap-2">
                        <input
                          aria-label={formatMessage(t('serviceNameAria'), { n: i + 1 })}
                          value={s.name}
                          onChange={(e) => setServices((rows) => rows.map((r, j) => (j === i ? { ...r, name: e.target.value } : r)))}
                          className={`${INPUT_CLASS} flex-1`}
                          dir={s.name ? 'auto' : dir(locale)}
                          placeholder={t('phServiceName')}
                        />
                        <button
                          type="button"
                          aria-label={t('removeService')}
                          onClick={() => setServices((rows) => rows.filter((_, j) => j !== i))}
                          className="rounded p-1 text-stone-400 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <input
                        aria-label={formatMessage(t('serviceDescriptionAria'), { n: i + 1 })}
                        value={s.description}
                        onChange={(e) =>
                          setServices((rows) => rows.map((r, j) => (j === i ? { ...r, description: e.target.value } : r)))
                        }
                        className={INPUT_CLASS}
                        dir={s.description ? 'auto' : dir(locale)}
                        placeholder={t('phServiceDescription')}
                      />
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => setServices((rows) => [...rows, { name: '', description: '' }])}
                    className="text-xs font-medium text-lime-700 hover:underline"
                  >
                    + {t('addService')}
                  </button>
                </Section>

                {/* --- Attributes section --- */}
                <Section title={t('sectionAttributes')} open={!!openSections.attributes} onToggle={() => toggleSection('attributes')}>
                  <div className="flex flex-wrap gap-2">
                    {BUSINESS_ATTRIBUTES.map((attr) => {
                      const active = !!attributes[attr.key]
                      return (
                        <button
                          key={attr.key}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setAttributes((a) => ({ ...a, [attr.key]: !a[attr.key] }))}
                          className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                            active
                              ? 'border-lime-600 bg-lime-100 text-lime-800'
                              : 'border-stone-200 text-stone-600 hover:border-lime-300'
                          }`}
                        >
                          {businessAttributeLabel(attr.key, locale)}
                        </button>
                      )
                    })}
                  </div>
                </Section>

                {/* --- Social section --- */}
                <Section title={t('sectionSocial')} open={!!openSections.social} onToggle={() => toggleSection('social')}>
                  {SOCIAL_PLATFORMS.map((p) => (
                    <div key={p.key}>
                      <label htmlFor={`social-${p.key}`} className="mb-1 block text-xs font-medium text-stone-600">
                        {p.label}
                      </label>
                      <input
                        id={`social-${p.key}`}
                        value={social[p.key] ?? ''}
                        onChange={(e) => setSocial((s) => ({ ...s, [p.key]: e.target.value }))}
                        className={INPUT_CLASS}
                        dir="ltr"
                        placeholder={p.base}
                      />
                    </div>
                  ))}
                </Section>

                <div className="flex gap-2 pt-1">
                  <Button
                    type="submit"
                    className="bg-lime-700 hover:bg-lime-800 text-white"
                    disabled={submitting || !form.name.trim()}
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 me-1 animate-spin" />
                        {t('submitting')}
                      </>
                    ) : (
                      t('submitForReview')
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setShowForm(false)
                      setPhase({ kind: 'idle' })
                    }}
                    disabled={submitting}
                  >
                    {t('cancel')}
                  </Button>
                </div>
              </>
            )}
          </form>
        )}

        <SectionSearch
          inputId="businesses-search"
          label={communityT(locale, 'searchBusinesses')}
          placeholder={communityT(locale, 'searchPlaceholder')}
          value={d.query}
          onChange={d.setQuery}
          onFocus={d.openChips}
        >
          {d.chipsOpen && chips.length > 0 && (
            <CategoryChips
              label={communityT(locale, 'category')}
              allLabel={communityT(locale, 'all')}
              options={chips}
              value={d.category}
              onChange={d.onCategoryChange}
              locale={locale}
            />
          )}
        </SectionSearch>
        {/* The count is announced once typing pauses; the visible copy is not read twice. */}
        <p role="status" aria-live="polite" className="sr-only" data-testid="businesses-result-count">
          {countText}
        </p>
        {countText && (
          <p aria-hidden="true" className="text-sm text-stone-700">
            {countText}
          </p>
        )}

        {/* Showcase list */}
        {loading ? (
          <div role="status" className="flex items-center justify-center py-10 text-stone-600">
            <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
            <span className="sr-only">{feedChromeT(locale, 'loadingMore')}</span>
          </div>
        ) : loadFailure ? (
          <div
            role="alert"
            lang={loadFailure.translated ? undefined : 'en'}
            dir={loadFailure.translated ? undefined : 'ltr'}
            className="rounded-lg bg-red-100 px-3 py-2 text-sm text-red-800"
          >
            {loadFailure.text}
          </div>
        ) : sorted.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 py-10 text-center text-sm text-stone-500">
            {t('empty')} {canSubmit ? t('emptyAddFirst') : ''}
          </div>
        ) : d.shown.length === 0 ? (
          <p className="rounded-xl border border-dashed border-stone-300 py-10 text-center text-sm text-stone-600">
            {communityT(locale, 'noMatchBusinesses')}
          </p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {d.shown.map((b) => {
              const label = labelFor(b)
              const addr = [b.city, b.state].filter(Boolean).join(', ')
              const fullAddr = [b.address, b.city, b.state, b.zip_code].filter(Boolean).join(', ')
              const extra = extras.get(b.id) ?? NO_TILE_EXTRAS
              const expanded = d.expandedId === b.id
              return (
                <li key={b.id} className={`flex flex-col gap-1 ${expanded ? 'md:col-span-2' : ''}`}>
                  <DirectoryTile
                    name={b.name}
                    openHref={`/s/business/${b.id}`}
                    phone={b.phone}
                    website={b.website}
                    locale={locale}
                    expanded={expanded}
                    onExpandedChange={(open, source) => d.onExpandedChange(open ? b.id : null, source)}
                    cover={
                      extra.coverUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={extra.coverUrl} alt="" loading="lazy" className="h-32 w-full object-cover" data-testid="business-cover" />
                      ) : undefined
                    }
                    avatar={
                      b.logo_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={b.logo_url} alt="" className={`${TILE_MEDIA_INITIAL_CLASS} object-cover`} />
                      ) : (
                        <div className={`${TILE_MEDIA_INITIAL_CLASS} bg-[#0f766e]`}>{b.name.trim().charAt(0) || <Leaf className="h-4 w-4" />}</div>
                      )
                    }
                    facts={
                      <>
                        {b.business_category && <span className="font-semibold text-stone-700">{businessCategoryLabel(b.business_category, locale)}</span>}
                        <OpenNowPill hours={extra.hours} locale={locale} />
                        {addr && (
                          <span className="flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                            <span lang="" dir="auto">{addr}</span>
                          </span>
                        )}
                        {label && <span>{label}</span>}
                      </>
                    }
                    description={b.description}
                    details={
                      <>
                        {fullAddr && fullAddr !== addr && (
                          <p className="flex items-start gap-1.5 text-sm text-stone-800">
                            <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                            <span lang="" dir="auto">{fullAddr}</span>
                          </p>
                        )}
                        {b.email && (
                          <TileLink
                            href={`mailto:${b.email}`}
                            control="email"
                            label={shareT(locale, 'email')}
                            itemName={b.name}
                            icon={<Mail className="h-4 w-4 shrink-0" aria-hidden="true" />}
                          />
                        )}
                        {extra.hours.length > 0 && (
                          <div>
                            <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-stone-700">{t('sectionHours')}</h4>
                            <dl className="text-sm">
                              {[0, 1, 2, 3, 4, 5, 6].map((day) => {
                                const intervals = extra.hours
                                  .filter((h) => h.day_of_week === day)
                                  .map((h) => hoursIntervalText(h, locale))
                                  .filter((x): x is string => x !== null)
                                return (
                                  <div key={day} className="flex flex-wrap justify-between gap-x-4 py-0.5 text-stone-800">
                                    <dt>
                                      <abbr title={weekdayLongText(day, locale)} className="no-underline">
                                        {weekdayShortText(day, locale)}
                                      </abbr>
                                    </dt>
                                    <dd className="text-end">{intervals.length > 0 ? intervals.join(', ') : t('hoursClosed')}</dd>
                                  </div>
                                )
                              })}
                            </dl>
                          </div>
                        )}
                      </>
                    }
                  />
                  {/* Admins only (renders nothing for anyone else). A sibling of the row link, never
                      inside it: an <a> may not contain another <a>. */}
                  <ClientAdminEditLink
                    target={{ kind: 'business', id: b.id }}
                    itemName={b.name}
                    source="showcase_row"
                    locale={locale}
                    lang={locale}
                    dir={dir(locale)}
                    className={`${ADMIN_EDIT_LINK_CLASS} self-end`}
                  />
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}

// Single-photo slot (logo / cover): enforces exactly one in the UI — once a photo is set only its
// thumbnail + remove render, so a second logo/cover can't be added (mirrors the DB partial-unique
// index). The add affordance reappears after removal.
function PhotoSingleSlot({
  label,
  addLabel,
  removeLabel,
  photo,
  busy,
  onSelect,
  onRemove,
}: {
  label: string
  /** "Add logo": the slot's visible text, a whole phrase in the member's language. */
  addLabel: string
  /** "Remove logo": the remove button's name. */
  removeLabel: string
  photo: UploadedPhoto | null
  busy: boolean
  onSelect: (file: File | undefined) => void
  onRemove: () => void
}) {
  return (
    <div>
      <span className="mb-1 block text-xs font-medium text-stone-600">{label}</span>
      {photo ? (
        <div className="relative h-24 w-full overflow-hidden rounded-lg border border-stone-200">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo.url} alt="" className="h-full w-full object-cover" />
          <button
            type="button"
            aria-label={removeLabel}
            onClick={onRemove}
            className="absolute end-1 top-1 rounded-full bg-black/60 p-0.5 text-white hover:bg-black/80"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <label
          className={`flex h-24 w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-stone-300 text-stone-500 hover:border-lime-400 hover:text-lime-700 focus-within:ring-2 focus-within:ring-lime-700 focus-within:ring-offset-2 ${
            busy ? 'opacity-60' : ''
          }`}
        >
          {busy ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <>
              <ImagePlus className="h-5 w-5" />
              <span className="text-[10px]">{addLabel}</span>
            </>
          )}
          <input
            type="file"
            accept={ACCEPT}
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              onSelect(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </label>
      )}
    </div>
  )
}
