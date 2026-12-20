'use client'

// Community → Messages sub-tab. Every string is read from lib/i18n-feed-messages.ts in the
// member's language (useProfileLocale); each root — and the confirm dialog, which renders in a
// portal — carries that language and its direction. Names and message bodies are shown as written
// (dir="auto", no page language). What is still English is marked English: a failure whose text
// came from the server.
//
// A confirmed decline, withdraw or end removes the button that opened the dialog (it belonged to
// the conversation's old status). Once the conversation shows its new status, focus moves to the
// thread heading — the other member's name; the inbox heading when no thread is open — and a
// polite status region says what happened. Focus is moved only when it was actually lost: a
// member who tabbed elsewhere while the request ran keeps their place.
//
// The review dialog returns focus to "Rate your experience" when it is closed unsent. A sent
// review removes that button, so focus goes to the thread heading and "Your review was
// submitted" is said — after the focus move, once the new state is on screen.

import { useState, useEffect, useRef, useCallback } from 'react'
import {
  MessageSquare,
  Send,
  Check,
  ArrowLeft,
  Clock,
  Loader2,
  Inbox,
  CheckCircle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { useAuth } from '@/hooks/use-auth'
import { CreateAccountPrompt } from '@/components/guest/create-account-prompt'
import { useConversations } from '@/hooks/use-conversations'
import { useReviews } from '@/hooks/use-reviews'
import { usePanelContext } from '@/components/layout/feed-shell'
import { ReviewModal } from '@/components/feed/review-modal'
import { MAX_STALKS, WheatStalkRatingDisplay } from '@/components/ui/wheat-stalk-rating'
import type { ReviewRow } from '@/hooks/use-reviews'
import { useProfileLocale } from '@/hooks/use-profile-locale'
import { dir, type Locale } from '@/lib/i18n'
import { formatMessage, splitMessage } from '@/lib/format-message'
import { formatClock, formatCount, formatDate } from '@/lib/i18n-intl'
import { browserTimeZone } from '@/lib/event-time'
import { feedChromeT } from '@/lib/i18n-feed-chrome'
import { cardT } from '@/lib/i18n-feed-card'
import { conversationError, conversationStatusLabel, isConversationStatus, messagesT, type FeedMessagesMessages } from '@/lib/i18n-feed-messages'
import { resourceCategoryLabel, resourceCategoryMessages } from '@/lib/i18n-resource-categories'
import { focusWasLost } from '@/lib/focus-lost'

/** A stored value FEED has no label for is shown as stored, which is English: mark it so. */
const englishIfUnlabelled = (labelled: boolean) => (labelled ? undefined : 'en')
const isResourceCategory = (category: string) => Object.prototype.hasOwnProperty.call(resourceCategoryMessages.en, category)

type ConfirmType = 'decline' | 'withdraw' | 'cancel' | 'complete'
/** The status a confirmed action leaves the conversation in, and what is said once it has it. */
const CONFIRMED_OUTCOME: Partial<Record<ConfirmType, { status: string; says: keyof FeedMessagesMessages }>> = {
  decline: { status: 'declined', says: 'announceDeclined' },
  withdraw: { status: 'cancelled', says: 'announceWithdrawn' },
  complete: { status: 'completed', says: 'announceEnded' },
}
/** Something that takes focus by script only: no tab stop, and a ring a keyboard user can see. */
const FOCUS_TARGET = 'rounded-sm focus:outline-hidden focus-visible:ring-2 focus-visible:ring-lime-700'

export function MessagesPanel() {
  const { user, isAnonymous } = useAuth()
  const locale = useProfileLocale()
  const { panelParams } = usePanelContext()
  const {
    conversations,
    pendingRequests,
    activeConversations,
    completedConversations,
    history,
    messages,
    selectedConversationId,
    selectConversation,
    sendMessage,
    acceptRequest,
    declineRequest,
    completeConversation,
    cancelConversation,
    withdrawRequest,
    isLoading,
    isSending,
    error,
  } = useConversations()

  const { fetchMyReviewForConversation } = useReviews()

  const [messageInput, setMessageInput] = useState('')
  const messagesContainerRef = useRef<HTMLDivElement>(null)
  type ConfirmAction = { type: ConfirmType; id: string } | null
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null)
  // The button that opened the confirm dialog: focus returns to it when the dialog closes.
  const confirmOpenerRef = useRef<HTMLElement | null>(null)
  // The confirmed action whose result has not shown yet, and what the status region says.
  const awaitedOutcomeRef = useRef<{ type: ConfirmType; id: string; sawLoading: boolean } | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const threadNameRef = useRef<HTMLParagraphElement>(null)
  const inboxHeadingRef = useRef<HTMLHeadingElement>(null)
  const openConfirm = (action: NonNullable<ConfirmAction>, opener: HTMLElement) => {
    confirmOpenerRef.current = opener
    // Empty again, so the same sentence is spoken the next time it is written.
    setAnnouncement('')
    setConfirmAction(action)
  }

  // The hook reports no result: the conversation taking its new status is the success. Then the
  // opener is gone (it belonged to the old status), so focus goes to something that stays and the
  // status region says what happened. A load that ends without the new status was a failure; the
  // alert banner speaks for it.
  useEffect(() => {
    const awaited = awaitedOutcomeRef.current
    if (!awaited) return
    const outcome = CONFIRMED_OUTCOME[awaited.type]
    const status = conversations.find((c) => c.id === awaited.id)?.status
    if (outcome && status === outcome.status) {
      awaitedOutcomeRef.current = null
      if (!confirmOpenerRef.current?.isConnected && focusWasLost(confirmOpenerRef.current)) (threadNameRef.current ?? inboxHeadingRef.current)?.focus()
      setAnnouncement(messagesT(locale, outcome.says))
      return
    }
    if (isLoading) awaited.sawLoading = true
    else if (awaited.sawLoading) awaitedOutcomeRef.current = null
  }, [conversations, isLoading, locale])

  // Review state for the selected completed conversation
  const [myReview, setMyReview] = useState<ReviewRow | null | undefined>(undefined) // undefined = not yet fetched
  const [reviewModalOpen, setReviewModalOpen] = useState(false)
  const [reviewLoading, setReviewLoading] = useState(false)

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTo({
        top: messagesContainerRef.current.scrollHeight,
        behavior: 'smooth',
      })
    }
  }, [messages])

  // Deep-link from map panel
  useEffect(() => {
    if (panelParams?.openConversationId && typeof panelParams.openConversationId === 'string') {
      selectConversation(panelParams.openConversationId)
    }
  }, [panelParams?.openConversationId, selectConversation])

  const selectedConv = conversations.find(c => c.id === selectedConversationId)
  const isVolunteer = selectedConv?.volunteer_id === user?.id
  // counterpartyDisplayName is the privacy-rule-computed name from the SECDEF
  // accessor: full name when the viewer is the SOURCER (volunteer) seeing the
  // SEEKER, first-name-only when the viewer is the SEEKER. We never assemble a
  // surname client-side. Fall back to the first-name base join, then 'User'.
  const unknownUser = messagesT(locale, 'unknownUser')
  const otherUserName = selectedConv
    ? (selectedConv.counterpartyDisplayName
        ?? (isVolunteer ? selectedConv.requester?.first_name : selectedConv.volunteer?.first_name)
        ?? unknownUser)
    : ''
  // A person's name is shown as written (lang=""); the fallback word is FEED's own text.
  const otherUserLang = otherUserName === unknownUser ? undefined : ''
  const [beforeWaitingName, afterWaitingName] = splitMessage(messagesT(locale, 'waitingForAccept'), 'name')
  const [beforeReviewName, afterReviewName] = splitMessage(messagesT(locale, 'reviewPromptBody'), 'name')
  const failure = error ? conversationError(error, locale) : null

  // Fetch review status when a completed conversation is selected
  const convIdForReview = selectedConv?.status === 'completed' ? selectedConv.id : null

  useEffect(() => {
    if (!convIdForReview) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMyReview(undefined)
      return
    }
    let cancelled = false
    setReviewLoading(true)
    fetchMyReviewForConversation(convIdForReview).then((result) => {
      if (!cancelled) {
        setMyReview(result)
        setReviewLoading(false)
      }
    })
    return () => { cancelled = true }
  }, [convIdForReview, fetchMyReviewForConversation])

  const checkReviewStatus = useCallback(async (convId: string) => {
    setMyReview(undefined)
    setReviewLoading(true)
    const result = await fetchMyReviewForConversation(convId)
    setMyReview(result)
    setReviewLoading(false)
    return result
  }, [fetchMyReviewForConversation])

  // The button that opened the review dialog, and what a sent review still has to do before it
  // is announced: hand focus to the thread heading (the dialog does, as it closes) and show the
  // submitted card (the re-read does). The sentence is written when both are done, so it always
  // follows the focus move.
  const reviewOpenerRef = useRef<HTMLElement | null>(null)
  const sentReviewRef = useRef<{ focused: boolean; shown: boolean } | null>(null)
  const announceSentReview = () => {
    const sent = sentReviewRef.current
    if (!sent?.focused || !sent.shown) return
    sentReviewRef.current = null
    setAnnouncement(messagesT(locale, 'announceReviewSubmitted'))
  }
  const focusAfterReview = () => {
    ;(threadNameRef.current ?? inboxHeadingRef.current)?.focus()
    if (sentReviewRef.current) sentReviewRef.current.focused = true
    announceSentReview()
  }

  const handleSend = async () => {
    if (!messageInput.trim()) return
    await sendMessage(messageInput.trim())
    setMessageInput('')
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleReviewSubmitted = async () => {
    setReviewModalOpen(false)
    setAnnouncement('')
    sentReviewRef.current = { focused: false, shown: false }
    if (selectedConv?.id) {
      const review = await checkReviewStatus(selectedConv.id)
      if (review && sentReviewRef.current) sentReviewRef.current.shown = true
      announceSentReview()
    }
  }

  // ── Guest gate — must come before empty-state (guests always have 0 conversations) ──
  if (isAnonymous) {
    return (
      <div lang={locale} dir={dir(locale)} className="h-full flex flex-col items-center justify-center p-6">
        <h2 className="mb-4 text-lg font-semibold text-stone-800">{messagesT(locale, 'title')}</h2>
        <CreateAccountPrompt message={messagesT(locale, 'guestPrompt')} linkLabel={feedChromeT(locale, 'createAccount')} />
      </div>
    )
  }

  // ── Empty State ──
  if (!isLoading && conversations.length === 0) {
    return (
      <div lang={locale} dir={dir(locale)} className="h-full flex flex-col items-center justify-center text-center p-8">
        <h2 className="mb-4 text-lg font-semibold text-stone-800">{messagesT(locale, 'title')}</h2>
        <div className="w-16 h-16 rounded-full bg-stone-100 flex items-center justify-center mb-4">
          <Inbox className="w-8 h-8 text-stone-400" />
        </div>
        <h3 className="text-lg font-semibold text-stone-700 mb-2">{messagesT(locale, 'emptyTitle')}</h3>
        <p className="text-sm text-stone-500 max-w-xs">
          {messagesT(locale, 'emptyBody')}
        </p>
      </div>
    )
  }

  return (
    <div lang={locale} dir={dir(locale)} className="h-full flex overflow-hidden">
      {/* ── Left: Conversation List ── */}
      <div className={`${selectedConversationId ? 'hidden md:flex' : 'flex'} w-full md:w-72 flex-shrink-0 flex-col border-e border-stone-200/50 overflow-y-auto`}>
        <div className="p-4 border-b border-stone-200/50">
          <h2 ref={inboxHeadingRef} tabIndex={-1} className={`font-semibold text-stone-800 flex items-center gap-2 ${FOCUS_TARGET}`}>
            <MessageSquare className="w-5 h-5" aria-hidden="true" />
            {messagesT(locale, 'title')}
          </h2>
        </div>

        {/* The spinner and its status are for the first load only; a refetch keeps the list on
            screen (and says nothing). */}
        {isLoading && conversations.length === 0 ? (
          <div role="status" className="flex items-center justify-center py-12">
            <Loader2 className="w-6 h-6 animate-spin text-stone-400" aria-hidden="true" />
            <span className="sr-only">{feedChromeT(locale, 'loadingMore')}</span>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto">
            {/* Pending Requests */}
            {pendingRequests.length > 0 && (
              <div>
                <div className="px-4 py-2 bg-amber-50">
                  <span className="text-xs font-medium text-amber-700 uppercase tracking-wider rtl:tracking-normal">
                    {formatMessage(messagesT(locale, 'sectionPending'), { n: formatCount(pendingRequests.length, locale) })}
                  </span>
                </div>
                {pendingRequests.map(conv => (
                  <ConversationCard
                    key={conv.id}
                    conversation={conv}
                    userId={user?.id ?? ''}
                    isSelected={conv.id === selectedConversationId}
                    onClick={() => selectConversation(conv.id)}
                    locale={locale}
                  />
                ))}
              </div>
            )}

            {/* Active */}
            {activeConversations.length > 0 && (
              <div>
                <div className="px-4 py-2 bg-green-50">
                  <span className="text-xs font-medium text-green-700 uppercase tracking-wider rtl:tracking-normal">
                    {formatMessage(messagesT(locale, 'sectionActive'), { n: formatCount(activeConversations.length, locale) })}
                  </span>
                </div>
                {activeConversations.map(conv => (
                  <ConversationCard
                    key={conv.id}
                    conversation={conv}
                    userId={user?.id ?? ''}
                    isSelected={conv.id === selectedConversationId}
                    onClick={() => selectConversation(conv.id)}
                    locale={locale}
                  />
                ))}
              </div>
            )}

            {/* Completed */}
            {completedConversations.length > 0 && (
              <div>
                <div className="px-4 py-2 bg-lime-50">
                  <span className="text-xs font-medium text-lime-700 uppercase tracking-wider rtl:tracking-normal">
                    {formatMessage(messagesT(locale, 'sectionCompleted'), { n: formatCount(completedConversations.length, locale) })}
                  </span>
                </div>
                {completedConversations.map(conv => (
                  <ConversationCard
                    key={conv.id}
                    conversation={conv}
                    userId={user?.id ?? ''}
                    isSelected={conv.id === selectedConversationId}
                    onClick={() => selectConversation(conv.id)}
                    locale={locale}
                  />
                ))}
              </div>
            )}

            {/* History */}
            {history.length > 0 && (
              <div>
                <div className="px-4 py-2 bg-stone-50">
                  <span className="text-xs font-medium text-stone-500 uppercase tracking-wider rtl:tracking-normal">
                    {formatMessage(messagesT(locale, 'sectionHistory'), { n: formatCount(history.length, locale) })}
                  </span>
                </div>
                {history.map(conv => (
                  <ConversationCard
                    key={conv.id}
                    conversation={conv}
                    userId={user?.id ?? ''}
                    isSelected={conv.id === selectedConversationId}
                    onClick={() => selectConversation(conv.id)}
                    locale={locale}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Right: Message Thread ── */}
      <div className={`${selectedConversationId ? 'flex' : 'hidden md:flex'} flex-1 flex-col`}>
        {selectedConv ? (
          <>
            {/* Thread Header */}
            <div className="p-4 border-b border-stone-200/50 flex items-center gap-3">
              <button
                onClick={() => selectConversation(null)}
                aria-label={messagesT(locale, 'backToList')}
                className="md:hidden text-stone-400 hover:text-stone-600"
              >
                <ArrowLeft className="w-5 h-5 rtl:rotate-180" aria-hidden="true" />
              </button>
              <div className="flex-1">
                <p ref={threadNameRef} tabIndex={-1} lang={otherUserLang} dir="auto" className={`font-medium text-stone-800 text-sm ${FOCUS_TARGET}`}>{otherUserName}</p>
                <div className="flex items-center gap-2 mt-0.5">
                  <Badge
                    lang={englishIfUnlabelled(isConversationStatus(selectedConv.status))}
                    className={`text-xs ${
                      selectedConv.status === 'active' ? 'bg-green-100 text-green-700' :
                      selectedConv.status === 'pending' ? 'bg-amber-100 text-amber-700' :
                      selectedConv.status === 'completed' ? 'bg-lime-100 text-lime-700' :
                      'bg-stone-100 text-stone-500'
                    }`}
                  >
                    {conversationStatusLabel(selectedConv.status, locale)}
                  </Badge>
                  {selectedConv.resource?.category && (
                    <span lang={englishIfUnlabelled(isResourceCategory(selectedConv.resource.category))} className="text-xs text-stone-600">
                      {resourceCategoryLabel(selectedConv.resource.category, locale)}
                    </span>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-2">
                {selectedConv.status === 'pending' && isVolunteer && (
                  <>
                    <Button size="sm" onClick={() => acceptRequest(selectedConv.id)} className="bg-green-600 hover:bg-green-700 text-white text-xs">
                      <Check className="w-3 h-3 me-1" /> {messagesT(locale, 'accept')}
                    </Button>
                    <Button size="sm" variant="outline" onClick={(e) => openConfirm({ type: 'decline', id: selectedConv.id }, e.currentTarget)} className="text-xs">
                      {messagesT(locale, 'decline')}
                    </Button>
                  </>
                )}
                {selectedConv.status === 'pending' && !isVolunteer && (
                  <Button size="sm" variant="outline" onClick={(e) => openConfirm({ type: 'withdraw', id: selectedConv.id }, e.currentTarget)} className="text-xs">
                    {messagesT(locale, 'withdraw')}
                  </Button>
                )}
                {selectedConv.status === 'active' && isVolunteer && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={(e) => openConfirm({ type: 'complete', id: selectedConv.id }, e.currentTarget)}
                    className="text-xs text-lime-700 hover:text-lime-800 border-lime-300"
                    data-testid="end-and-review-btn"
                  >
                    <CheckCircle className="w-3 h-3 me-1" /> {messagesT(locale, 'endAndReview')}
                  </Button>
                )}
              </div>
            </div>

            {/* Messages */}
            <div ref={messagesContainerRef} className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.map(msg => (
                <div
                  key={msg.id}
                  className={`flex ${msg.sender_id === user?.id ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[75%] rounded-2xl px-4 py-2.5 ${
                      msg.sender_id === user?.id
                        ? 'bg-[#4a5d23] text-white'
                        : 'bg-stone-100 text-stone-800'
                    }`}
                  >
                    {/* Written by a member: its own direction, no page language. */}
                    <p lang="" dir="auto" className="text-sm leading-relaxed">{msg.content}</p>
                    <p className={`text-[10px] mt-1 ${
                      msg.sender_id === user?.id ? 'text-white/60' : 'text-stone-400'
                    }`}>
                      {msg.created_at ? formatClock(msg.created_at, locale, browserTimeZone()) : ''}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Input area — active only; completed shows disabled hint */}
            {selectedConv.status === 'active' || (selectedConv.status === 'pending' && !isVolunteer) ? (
              <div className="p-4 border-t border-stone-200/50">
                {selectedConv.status === 'pending' ? (
                  <div className="flex items-center gap-2 text-sm text-amber-600 bg-amber-50 rounded-lg p-3">
                    <Clock className="w-4 h-4" />
                    <span>
                      {beforeWaitingName}
                      <bdi lang={otherUserLang}>{otherUserName}</bdi>
                      {afterWaitingName}
                    </span>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <Input
                      value={messageInput}
                      onChange={(e) => setMessageInput(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder={messagesT(locale, 'inputPlaceholder')}
                      aria-label={messagesT(locale, 'inputPlaceholder')}
                      dir={messageInput ? 'auto' : dir(locale)}
                      className="flex-1 text-stone-900 placeholder:text-stone-500"
                      maxLength={2000}
                    />
                    <Button
                      onClick={handleSend}
                      disabled={isSending || !messageInput.trim()}
                      aria-label={messagesT(locale, 'send')}
                      className="bg-[#4a5d23] hover:bg-[#3d4d1c] text-white"
                    >
                      {isSending ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Send className="w-4 h-4 rtl:-scale-x-100" aria-hidden="true" />}
                    </Button>
                  </div>
                )}
              </div>
            ) : selectedConv.status === 'completed' ? (
              /* ── Review prompt card (both parties see this) ── */
              <div className="p-4 border-t border-stone-200/50">
                {reviewLoading || myReview === undefined ? (
                  <div role="status" className="flex items-center justify-center py-3">
                    <Loader2 className="w-5 h-5 animate-spin text-stone-400" aria-hidden="true" />
                    <span className="sr-only">{feedChromeT(locale, 'loadingMore')}</span>
                  </div>
                ) : myReview !== null ? (
                  /* Already reviewed — show their rating */
                  <div
                    data-testid="review-submitted-card"
                    className="flex items-center gap-3 bg-lime-50 border border-lime-200 rounded-xl p-4"
                  >
                    <CheckCircle className="w-5 h-5 text-lime-600 flex-shrink-0" />
                    <div>
                      <p className="text-sm font-medium text-lime-800">{messagesT(locale, 'reviewSubmitted')}</p>
                      <div className="flex items-center gap-1 mt-1">
                        <WheatStalkRatingDisplay
                          value={myReview.rating}
                          size="sm"
                          testIdPrefix={`my-review-stalks-${selectedConv.id}`}
                          locale={locale}
                        />
                        <span className="text-xs text-lime-700" aria-hidden="true">{formatCount(myReview.rating, locale)}/{formatCount(MAX_STALKS, locale)}</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Not yet reviewed — show the prompt */
                  <div
                    data-testid="review-prompt-card"
                    className="bg-amber-50 border border-amber-200 rounded-xl p-4"
                  >
                    <p className="text-sm font-semibold text-stone-800 mb-1">
                      {messagesT(locale, 'reviewPromptTitle')}
                    </p>
                    <p className="text-sm text-stone-600 mb-3">
                      {beforeReviewName}
                      <span lang={otherUserLang} dir="auto" className="font-medium">{otherUserName}</span>
                      {afterReviewName}
                    </p>
                    <Button
                      size="sm"
                      data-testid="open-review-modal-btn"
                      onClick={(e) => {
                        reviewOpenerRef.current = e.currentTarget
                        setReviewModalOpen(true)
                      }}
                      className="bg-[#4a5d23] hover:bg-[#3d4d1c] text-white text-xs"
                    >
                      {messagesT(locale, 'rateExperience')}
                    </Button>
                  </div>
                )}
              </div>
            ) : null}
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-center p-8">
            <div>
              <MessageSquare className="w-12 h-12 text-stone-300 mx-auto mb-3" />
              <p className="text-sm text-stone-600">{messagesT(locale, 'selectConversation')}</p>
            </div>
          </div>
        )}
      </div>

      {/* What a confirmed action did, for a screen reader. Always on the page, so the text
          arriving in it is what gets spoken. */}
      <p role="status" aria-live="polite" data-testid="messages-action-status" className="sr-only">{announcement}</p>

      {/* Error display */}
      {failure && (
        /* The hook's own sentences read in the member's language; the server's text is English. */
        <div
          role="alert"
          lang={failure.translated ? undefined : 'en'}
          dir={failure.translated ? undefined : 'ltr'}
          className="absolute bottom-4 left-4 right-4 bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-600"
        >
          {failure.text}
        </div>
      )}

      {/* Confirm dialog for conversation actions */}
      <Dialog open={confirmAction !== null} onOpenChange={(open) => { if (!open) setConfirmAction(null) }}>
        {/* A portal: it does not inherit the panel's language, so it carries its own. */}
        <DialogContent
          lang={locale}
          dir={dir(locale)}
          closeLabel={cardT(locale, 'close')}
          className="sm:max-w-sm"
          onCloseAutoFocus={(e) => {
            // Back to the button that opened it, when that button is still on the page (after
            // a confirmed action it may be gone; then Radix decides).
            const opener = confirmOpenerRef.current
            if (opener?.isConnected) {
              e.preventDefault()
              opener.focus()
            }
          }}
        >
          <DialogHeader>
            <DialogTitle>
              {confirmAction?.type === 'decline' && messagesT(locale, 'confirmDeclineTitle')}
              {confirmAction?.type === 'withdraw' && messagesT(locale, 'confirmWithdrawTitle')}
              {confirmAction?.type === 'cancel' && messagesT(locale, 'confirmCancelTitle')}
              {confirmAction?.type === 'complete' && messagesT(locale, 'confirmCompleteTitle')}
            </DialogTitle>
          </DialogHeader>
          <DialogDescription className="text-sm text-stone-600">
            {confirmAction?.type === 'decline' && messagesT(locale, 'confirmDeclineBody')}
            {confirmAction?.type === 'withdraw' && messagesT(locale, 'confirmWithdrawBody')}
            {confirmAction?.type === 'cancel' && messagesT(locale, 'confirmCancelBody')}
            {confirmAction?.type === 'complete' && messagesT(locale, 'confirmCompleteBody')}
          </DialogDescription>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" size="sm" onClick={() => setConfirmAction(null)}>
              {messagesT(locale, 'keepChatting')}
            </Button>
            <Button
              variant={confirmAction?.type === 'complete' ? 'default' : 'destructive'}
              size="sm"
              data-testid="confirm-end-btn"
              className={confirmAction?.type === 'complete' ? 'bg-lime-700 hover:bg-lime-800 text-white' : ''}
              onClick={() => {
                if (!confirmAction) return
                awaitedOutcomeRef.current = { ...confirmAction, sawLoading: false }
                if (confirmAction.type === 'decline') declineRequest(confirmAction.id)
                else if (confirmAction.type === 'withdraw') withdrawRequest(confirmAction.id)
                else if (confirmAction.type === 'cancel') cancelConversation(confirmAction.id)
                else if (confirmAction.type === 'complete') completeConversation(confirmAction.id)
                setConfirmAction(null)
              }}
            >
              {confirmAction?.type === 'decline' && messagesT(locale, 'confirmDecline')}
              {confirmAction?.type === 'withdraw' && messagesT(locale, 'confirmWithdraw')}
              {confirmAction?.type === 'cancel' && messagesT(locale, 'confirmCancel')}
              {confirmAction?.type === 'complete' && messagesT(locale, 'endAndReview')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Review modal — conversation path */}
      {selectedConv && (
        <ReviewModal
          open={reviewModalOpen}
          onOpenChange={setReviewModalOpen}
          conversationId={selectedConv.id}
          // A person's name is shown as written; the fallback word is FEED's own text.
          revieweeName={otherUserName}
          revieweeNameLang={otherUserLang}
          revieweeRole={isVolunteer ? 'requester' : 'volunteer'}
          onSubmitted={handleReviewSubmitted}
          returnFocusRef={reviewOpenerRef}
          fallbackFocus={focusAfterReview}
        />
      )}
    </div>
  )
}

// ── ConversationCard sub-component ──
interface ConversationCardProps {
  conversation: {
    id: string
    volunteer_id: string
    requester_id: string
    volunteer: { first_name: string | null } | null
    requester: { first_name: string | null } | null
    resource: { name: string; category: string } | null
    status: string
    updated_at: string | null
    counterpartyDisplayName: string | null
  }
  userId: string
  isSelected: boolean
  onClick: () => void
  locale: Locale
}

function ConversationCard({ conversation, userId, isSelected, onClick, locale }: ConversationCardProps) {
  const isVolunteer = conversation.volunteer_id === userId
  // Privacy-rule-computed name (full for sourcer→seeker, first-only otherwise);
  // fall back to the first-name base join, then 'User'.
  const otherName = conversation.counterpartyDisplayName
    ?? (isVolunteer ? conversation.requester?.first_name : conversation.volunteer?.first_name)
  const categoryLabel = conversation.resource?.category
    ? resourceCategoryLabel(conversation.resource.category, locale)
    : null

  return (
    <button
      onClick={onClick}
      className={`w-full text-start px-4 py-3 border-b border-stone-100 transition-colors ${
        isSelected ? 'bg-[#4a5d23]/10' : 'hover:bg-stone-50'
      }`}
    >
      <div className="flex items-center justify-between">
        <p lang={otherName ? '' : undefined} dir="auto" className="text-sm font-medium text-stone-800 truncate">{otherName ?? messagesT(locale, 'unknownUser')}</p>
        <span className="text-[10px] text-stone-600">
          {conversation.updated_at ? formatDate(conversation.updated_at, locale, browserTimeZone()) : ''}
        </span>
      </div>
      {categoryLabel && (
        <span lang={englishIfUnlabelled(isResourceCategory(conversation.resource?.category ?? ''))} className="text-xs text-stone-600">{categoryLabel}</span>
      )}
    </button>
  )
}
