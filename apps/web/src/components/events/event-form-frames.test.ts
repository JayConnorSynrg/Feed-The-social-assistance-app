// apps/web/src/components/events/event-form-frames.test.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// One form, two frames: the moderation console keeps its Radix dialogs (EventDialog around the
// same form body, laid out as before), the Events section frames the body as an in-panel view with
// a pinned footer; and the tile's ⋯ is variant C/D's popover (44 px trigger, 48 px rows, lime-700).

import { describe, it, expect, vi } from 'vitest'

vi.mock('react', async (orig) => (await import('@/test/mini-react')).miniReact(await orig()))
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({}) }))

import { mount } from '@/test/mini-react'
import { EventEditDialog, EventEditForm, type EditTarget } from './event-edit-dialog'
import { EventDatesDialog, EventDatesForm } from './event-dates-dialog'
import { EventDialog, footerClasses, keyboardInset } from './event-form-ui'
import { CARD_MENU_ITEM_CLASS, CARD_MENU_POPOVER_TRIGGER_CLASS, popoverClass } from '@/components/feed/card-actions-menu'

type El = { type: unknown; props: Record<string, unknown> }
const TARGET: EditTarget = {
  id: 'ev-1', org_id: 'org-1', title: 'Pantry', event_type: 'pantry', description: null, location_name: null, time_zone: 'America/New_York',
  is_active: true, recurrence: null, series_start_local: null, series_duration: null, announce_days_before: 7, next: null,
}

describe('moderation keeps the dialog frame around the shared form', () => {
  it('Edit event: EventDialog (title, focus return) around EventEditForm in the dialog layout', () => {
    const onCloseAutoFocus = () => {}
    const tree = mount(() => EventEditDialog({ open: true, onOpenChange: () => {}, locale: 'en', event: TARGET, onSaved: () => {}, onCloseAutoFocus })).tree() as El
    expect(tree.type).toBe(EventDialog)
    expect(tree.props).toMatchObject({ open: true, title: 'Edit event', onCloseAutoFocus })
    const body = tree.props.children as El
    expect(body.type).toBe(EventEditForm)
    expect(body.props).toMatchObject({ layout: 'dialog', surface: 'admin' })
  })

  it('Add dates: EventDialog around EventDatesForm in the dialog layout', () => {
    const tree = mount(() =>
      EventDatesDialog({ open: true, onOpenChange: () => {}, locale: 'en', event: { id: 'ev-1', title: 'Pantry', org_id: 'o', time_zone: 'UTC' }, initialDate: '2099-01-01', onAdded: () => {} }),
    ).tree() as El
    expect(tree.type).toBe(EventDialog)
    expect((tree.props.children as El).type).toBe(EventDatesForm)
    expect((tree.props.children as El).props.layout).toBe('dialog')
  })

  it('the dialog footer is unchanged; the view footer is pinned, safe-area aware, with 44 px buttons', () => {
    expect(footerClasses('dialog').bar).toBe('flex flex-wrap justify-end gap-2 pt-1')
    const v = footerClasses('view')
    expect(v.bar).toMatch(/\bsticky\b/)
    expect(v.bar).toContain('pb-[max(0.5rem,env(safe-area-inset-bottom))]')
    for (const b of [v.primary, v.secondary, v.danger]) {
      expect(b).toMatch(/\bmin-h-11\b/)
      expect(b).toMatch(/focus-visible:ring-lime-700/)
    }
  })

  it('the keyboard inset is the overlap of the on-screen keyboard (0 without one)', () => {
    expect(keyboardInset(844, null)).toBe(0)
    expect(keyboardInset(844, { height: 844, offsetTop: 0 })).toBe(0)
    expect(keyboardInset(844, { height: 500, offsetTop: 0 })).toBe(344)
  })
})

describe('the tile ⋯ is C/D\'s popover', () => {
  it('44 px trigger, 48 px rows, lime-700 rings', () => {
    expect(CARD_MENU_POPOVER_TRIGGER_CLASS).toMatch(/\bsize-11\b/)
    expect(CARD_MENU_POPOVER_TRIGGER_CLASS).toMatch(/focus-visible:ring-lime-700/)
    expect(popoverClass(CARD_MENU_ITEM_CLASS)).toMatch(/\bmin-h-12\b/)
    expect(popoverClass(CARD_MENU_ITEM_CLASS)).not.toMatch(/\bmin-h-9\b|ring-brand/)
  })
})
