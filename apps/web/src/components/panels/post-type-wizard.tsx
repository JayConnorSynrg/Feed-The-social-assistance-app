'use client'

// apps/web/src/components/panels/post-type-wizard.tsx
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// The "More: offer, request, poll, event, or petition…" wizard. Every post it creates goes through
// create_post (lib/post-rpc.ts — one checked server write, raw text, the member's language as
// posts.lang); a poll and its options are created in that same call. The fields are the shared
// PostFormFields the edit dialog also uses, so a post is created and edited with the same labels and
// limits. A member event carries its venue time zone (default: the device's zone). Petition drafts
// are not posts: they keep their own petitions draft path.

import React, { useState, useEffect, useMemo, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { usePostImagePicker, PostImagePickerField } from '@/components/feed/post-image-picker'
import { QUERY_TIMEOUT_MS } from '@/lib/vault'
import { logger, logEvent } from '@/lib/logger'
import { widthBucket } from '@/lib/panel-access'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import {
  X,
  Megaphone,
  HandHelping,
  Gift,
  BookMarked,
  BarChart3,
  CalendarDays,
  ShieldAlert,
  ScrollText,
} from 'lucide-react'
import type { Locale } from '@/lib/i18n'
import { browserTimeZone } from '@/lib/event-time'
import { createPost, type PostType } from '@/lib/post-rpc'
import { petitionBodyHash } from '@/lib/petition-hash'
import { composerT, type ComposerMessages } from '@/lib/i18n-feed-composer'
import { failureText } from '@/lib/i18n-feed-edit'
import { createSingleFlight } from '@/components/feed/composer-guards'
import { PostFormFields, firstInvalidControl } from '@/components/feed/post-form-fields'
import { EMPTY_DRAFT, createFields, validateDraft, type DraftErrors, type PostDraft } from '@/components/feed/post-edit-model'

// ---------------------------------------------------------------------------
// Public interface
// ---------------------------------------------------------------------------

export interface InlineComposerProps {
  /** A post was created: the feed shows it right away (the realtime insert is deduped by id). */
  onCreated: (postId: string) => void
  resourceOptions: Array<{ id: string; name: string }>
  onSafetyAlertClick: () => void
  locale: Locale
}

type PostTypeKey = 'general' | 'seeker_request' | 'source_offer' | 'resource' | 'poll' | 'event' | 'safety' | 'petition'

// ---------------------------------------------------------------------------
// Type cards
// ---------------------------------------------------------------------------

interface TypeCard {
  key: PostTypeKey
  label: keyof ComposerMessages
  icon: React.ComponentType<{ className?: string }>
  variant?: 'amber'
}

const TYPE_CARDS: TypeCard[] = [
  { key: 'general', label: 'typeGeneral', icon: Megaphone },
  { key: 'seeker_request', label: 'typeRequest', icon: HandHelping },
  { key: 'source_offer', label: 'typeOffer', icon: Gift },
  { key: 'resource', label: 'typeResource', icon: BookMarked },
  { key: 'poll', label: 'typePoll', icon: BarChart3 },
  { key: 'event', label: 'typeEvent', icon: CalendarDays },
  { key: 'safety', label: 'typeSafety', icon: ShieldAlert, variant: 'amber' },
  { key: 'petition', label: 'typePetition', icon: ScrollText },
]

const TYPE_TITLE: Record<PostTypeKey, keyof ComposerMessages> = Object.fromEntries(TYPE_CARDS.map((c) => [c.key, c.label])) as Record<
  PostTypeKey,
  keyof ComposerMessages
>

/** The post_type each structured form creates ('resource' = a plain post linked to a saved resource). */
const POST_TYPE_OF: Record<Exclude<PostTypeKey, 'safety' | 'petition'>, Exclude<PostType, 'petition' | 'resource_post'>> = {
  general: 'feed',
  seeker_request: 'seeker_request',
  source_offer: 'source_offer',
  resource: 'feed',
  poll: 'poll',
  event: 'event_post',
}

const SUBMIT_LABEL: Record<Exclude<PostTypeKey, 'safety' | 'petition'>, keyof ComposerMessages> = {
  general: 'submitUpdate',
  seeker_request: 'submitRequest',
  source_offer: 'submitOffer',
  resource: 'submitResource',
  poll: 'submitPoll',
  event: 'submitEvent',
}

const ERROR_BOX = 'rounded-md border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900'

// ---------------------------------------------------------------------------
// Structured post form (general / request / offer / resource / poll / event)
// ---------------------------------------------------------------------------

/** One post type's form (exported for its behaviour tests). */
export function StructuredForm({
  kind,
  locale,
  resourceOptions,
  onCreated,
  onDone,
}: {
  kind: Exclude<PostTypeKey, 'safety' | 'petition'>
  locale: Locale
  resourceOptions: InlineComposerProps['resourceOptions']
  onCreated: (postId: string) => void
  onDone: () => void
}) {
  const postType = POST_TYPE_OF[kind]
  const viewerTz = useMemo(() => browserTimeZone(), [])
  const [draft, setDraft] = useState<PostDraft>(() => ({ ...EMPTY_DRAFT, timeZone: kind === 'event' ? viewerTz : '' }))
  const [resourceId, setResourceId] = useState('')
  const [errors, setErrors] = useState<DraftErrors>({})
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  // Synchronous single-flight: a double tap creates one post.
  const gate = useRef(createSingleFlight())
  const picker = usePostImagePicker()
  const withImage: PostDraft = kind === 'general' ? { ...draft, imageUrl: picker.imageUrl } : draft

  const resourceName = resourceOptions.find((r) => r.id === resourceId)?.name ?? ''
  // A shared resource with no note reads as the resource's name.
  const submitDraft: PostDraft = kind === 'resource' && !draft.content.trim() ? { ...withImage, content: resourceName } : withImage
  const needsResource = kind === 'resource' && !resourceId
  const canSubmit = !submitting && !picker.imageUploading && !needsResource && submitDraft.content.trim().length > 0

  const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault()
      if (!canSubmit) return
      const found = validateDraft(postType, submitDraft, { original: null, facts: { pollVotes: 0, committedOptIns: 0, pollEndsAt: null }, viewerTz })
      setErrors(found)
      if (Object.keys(found).length > 0) {
        // Focus the first field with an error (its message is linked by aria-describedby).
        const target = kind === 'resource' ? 'resource_post' : postType
        requestAnimationFrame(() => firstInvalidControl(target, `wizard-${kind}`, found)?.focus())
        return
      }
      await gate.current.run(async () => {
        setSubmitting(true)
        setError(null)
        try {
          const res = await createPost(createClient(), {
            postType,
            fields: createFields(postType, submitDraft, viewerTz),
            resourceId: kind === 'resource' || (kind === 'source_offer' && resourceId) ? resourceId : null,
            lang: locale,
          })
          if (!res.ok) {
            setError(failureText(locale, res.failure))
            return
          }
          picker.resetAfterPost()
          onCreated(res.value)
          onDone()
        } finally {
          setSubmitting(false)
        }
      })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      {error && (
        <div role="alert" className={ERROR_BOX}>
          {error}
        </div>
      )}
      {kind === 'resource' && (
        <div>
          <Label htmlFor="wizard-resource">{composerT(locale, 'fieldResource')}</Label>
          <select
            id="wizard-resource"
            value={resourceId}
            onChange={(e) => setResourceId(e.target.value)}
            required
            className="mt-1 w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#4a5d23]"
          >
            <option value="">{composerT(locale, 'selectResource')}</option>
            {resourceOptions.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <PostFormFields
        postType={kind === 'resource' ? 'resource_post' : postType}
        draft={withImage}
        onChange={(next) => setDraft({ ...next, imageUrl: null })}
        mode="create"
        locale={locale}
        idPrefix={`wizard-${kind}`}
        errors={errors}
        photoSlot={
          kind === 'general' ? (
            <PostImagePickerField
              previewUrl={picker.previewUrl}
              imageUploading={picker.imageUploading}
              imageError={picker.imageError}
              fileInputRef={picker.fileInputRef}
              onFileSelect={picker.handleFileSelect}
              onClear={picker.clearImage}
              locale={locale}
            />
          ) : undefined
        }
      />
      {kind === 'source_offer' && resourceOptions.length > 0 && (
        <div>
          <Label htmlFor="wizard-offer-resource">{composerT(locale, 'linkResourceOptional')}</Label>
          <select
            id="wizard-offer-resource"
            value={resourceId}
            onChange={(e) => setResourceId(e.target.value)}
            className="mt-1 w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#4a5d23]"
          >
            <option value="">{composerT(locale, 'none')}</option>
            {resourceOptions.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <Button type="submit" disabled={!canSubmit} className="bg-[#4a5d23] text-white hover:bg-[#3a4d1a]">
        {submitting ? composerT(locale, 'posting') : composerT(locale, SUBMIT_LABEL[kind])}
      </Button>
    </form>
  )
}

// ---------------------------------------------------------------------------
// Petition draft (its own petitions path — not a post)
// ---------------------------------------------------------------------------

function PetitionDraftForm({ locale, onDone }: { locale: Locale; onDone: () => void }) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [summary, setSummary] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const gate = useRef(createSingleFlight())

  const isValid = title.trim().length >= 3 && description.trim().length >= 10 && summary.trim().length >= 3

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isValid) return
    await gate.current.run(async () => {
      setSubmitting(true)
      setError(null)
      try {
        const supabase = createClient()
        const {
          data: { user },
        } = await supabase.auth.getUser()
        if (!user) throw new Error('Not authenticated')
        // Raw text, like posts: React escapes on render. The draft hash covers the body as stored.
        const body = description.trim()
        const bodyVersionHash = petitionBodyHash(body)
        const { error: insertError } = await supabase
          .from('petitions')
          .insert({ created_by: user.id, status: 'draft', title: title.trim(), body, body_version_hash: bodyVersionHash, summary: summary.trim() })
          .abortSignal(AbortSignal.timeout(QUERY_TIMEOUT_MS))
        if (insertError) throw insertError
        setSubmitted(true)
      } catch (err) {
        logger.error('wizard.submit.error', err)
        setError(composerT(locale, 'submitFailed'))
      } finally {
        setSubmitting(false)
      }
    })
  }

  if (submitted) {
    // No auto-close (WCAG 2.2.1): the member closes it.
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-8 text-center">
        <ScrollText className="h-10 w-10 text-[#4a5d23]" aria-hidden="true" />
        <p role="status" className="text-sm text-stone-800">
          {composerT(locale, 'petitionSubmitted')}
        </p>
        <Button type="button" variant="outline" onClick={onDone}>
          {composerT(locale, 'close')}
        </Button>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {error && (
        <div role="alert" className={ERROR_BOX}>
          {error}
        </div>
      )}
      <div>
        <Label htmlFor="petition-title">{composerT(locale, 'fieldPetitionTitle')}</Label>
        <Input id="petition-title" dir="auto" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={composerT(locale, 'placeholderPetitionTitle')} className="mt-1" />
      </div>
      <div>
        <Label htmlFor="petition-summary">{composerT(locale, 'fieldPetitionSummary')}</Label>
        <Input id="petition-summary" dir="auto" value={summary} onChange={(e) => setSummary(e.target.value)} placeholder={composerT(locale, 'placeholderPetitionSummary')} className="mt-1" />
      </div>
      <div>
        <Label htmlFor="petition-description">{composerT(locale, 'fieldPetitionDescription')}</Label>
        <Textarea
          id="petition-description"
          dir="auto"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={composerT(locale, 'placeholderPetitionDescription')}
          className="mt-1 min-h-[120px]"
        />
      </div>
      <Button type="submit" disabled={submitting || !isValid} className="bg-[#4a5d23] text-white hover:bg-[#3a4d1a]">
        {submitting ? composerT(locale, 'submitting') : composerT(locale, 'submitPetition')}
      </Button>
    </form>
  )
}

// ---------------------------------------------------------------------------
// Inline composer (approved mobile variant C): type chips under the quick-update field; a chip
// expands that type's form in place, scrolled into view. × or Escape collapses it and returns focus
// to the chip. Safety hands off to the map's pin flow. One component for every width: the chip row
// scrolls sideways inside itself, never the page.
// ---------------------------------------------------------------------------

export function InlineComposer({ onCreated, resourceOptions, onSafetyAlertClick, locale }: InlineComposerProps) {
  const [selected, setSelected] = useState<Exclude<PostTypeKey, 'safety'> | null>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const chipRefs = useRef(new Map<PostTypeKey, HTMLButtonElement>())

  // Expanded: bring the form into view and focus its first field.
  useEffect(() => {
    const panel = panelRef.current
    if (!selected || !panel) return
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    panel.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' })
    panel.querySelector<HTMLElement>('form input, form textarea, form select')?.focus({ preventScroll: true })
  }, [selected])

  // A phone keyboard shrinks the visual viewport without resizing the layout (iOS): keep the field
  // being typed in, and the submit button when both fit, above the keyboard.
  useEffect(() => {
    const vv = typeof window !== 'undefined' ? window.visualViewport : null
    if (!selected || !vv) return
    const keepInView = () => {
      const panel = panelRef.current
      const active = document.activeElement
      if (!panel || !(active instanceof HTMLElement) || !panel.contains(active)) return
      active.scrollIntoView({ block: 'nearest' })
      const submit = panel.querySelector<HTMLElement>('button[type="submit"]')
      if (submit && submit.getBoundingClientRect().bottom - active.getBoundingClientRect().top < vv.height) {
        submit.scrollIntoView({ block: 'nearest' })
      }
    }
    vv.addEventListener('resize', keepInView)
    return () => vv.removeEventListener('resize', keepInView)
  }, [selected])

  const collapse = () => {
    const chip = selected ? chipRefs.current.get(selected) : null
    setSelected(null)
    chip?.focus()
  }

  const choose = (key: PostTypeKey) => {
    logEvent('feed.composer.open', { post_type: key, width_bucket: widthBucket(window.innerWidth) })
    if (key === 'safety') {
      setSelected(null)
      onSafetyAlertClick()
      return
    }
    setSelected((cur) => (cur === key ? null : key))
  }

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div role="group" aria-label={composerT(locale, 'wizardTitle')} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {TYPE_CARDS.filter((c) => c.key !== 'general').map((card) => {
          const Icon = card.icon
          const isAmber = card.variant === 'amber'
          const on = selected === card.key
          return (
            <button
              key={card.key}
              ref={(el) => {
                if (el) chipRefs.current.set(card.key, el)
                else chipRefs.current.delete(card.key)
              }}
              type="button"
              data-control="type-chip"
              data-testid={card.key === 'safety' ? 'composer-safety-alert-btn' : `wizard-type-${card.key}`}
              aria-expanded={card.key === 'safety' ? undefined : on}
              aria-controls={card.key === 'safety' || !on ? undefined : 'inline-composer-form'}
              onClick={() => choose(card.key)}
              className={`inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm font-medium transition-colors focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4a5d23] ${
                on
                  ? 'border-[#4a5d23] bg-[#4a5d23] text-white'
                  : isAmber
                    ? 'border-amber-300 bg-amber-50 text-amber-900 hover:border-amber-500'
                    : 'border-stone-300 bg-white text-stone-800 hover:border-[#4a5d23]'
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${on ? 'text-white' : isAmber ? 'text-amber-700' : 'text-[#4a5d23]'}`} aria-hidden="true" />
              {composerT(locale, card.label)}
            </button>
          )
        })}
      </div>

      {selected && (
        <div
          ref={panelRef}
          id="inline-composer-form"
          role="region"
          aria-labelledby="inline-composer-title"
          data-testid="inline-composer"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation()
              collapse()
            }
          }}
          className="scroll-mt-2 scroll-mb-4 rounded-xl border border-stone-200 bg-white p-4"
        >
          <div className="mb-3 flex items-center gap-2">
            <h3 id="inline-composer-title" className="min-w-0 flex-1 text-base font-semibold text-stone-900">
              {composerT(locale, TYPE_TITLE[selected])}
            </h3>
            <button
              type="button"
              data-control="composer-collapse"
              onClick={collapse}
              aria-label={composerT(locale, 'close')}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-stone-600 transition-colors hover:bg-stone-100"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          {selected === 'petition' ? (
            <PetitionDraftForm locale={locale} onDone={collapse} />
          ) : (
            <StructuredForm key={selected} kind={selected} locale={locale} resourceOptions={resourceOptions} onCreated={onCreated} onDone={collapse} />
          )}
        </div>
      )}
    </div>
  )
}
