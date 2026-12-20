// @vitest-environment jsdom
// apps/web/src/components/panels/feed-panel.quick-update.dom.test.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// The quick update (CreatePostCard): once a photo is attached the member can describe it, and the
// description reaches create_post as image_alt with the photo (it did through the sheet's General
// form before variant C). Without a photo nothing about a description is sent.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, createElement as el } from 'react'
import { createRoot, type Root } from 'react-dom/client'

const h = vi.hoisted(() => ({ photo: true }))
vi.mock('@/lib/logger', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
  logEvent: vi.fn(),
  withMetric: (_op: string, _l: unknown, fn: () => unknown) => fn(),
}))
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ rpc: vi.fn() }) }))
vi.mock('@/components/feed/post-image-picker', () => ({
  usePostImagePicker: () => ({
    imageUrl: h.photo ? 'https://cdn.example/p.jpg' : null,
    previewUrl: h.photo ? 'blob:preview' : null,
    imageUploading: false,
    imageError: null,
    fileInputRef: { current: null },
    handleFileSelect: () => {},
    clearImage: () => {},
    resetAfterPost: () => {},
  }),
  PostImagePickerField: () => null,
}))

import { CreatePostCard, quickUpdateInput } from './feed-panel'

let root: Root
let host: HTMLDivElement
const onPost = vi.fn(async () => 'p-new')

function mountCard() {
  act(() => root.render(el(CreatePostCard, { onPost, onCreated: () => {}, resourceOptions: [], onSafetyAlertClick: () => {}, locale: 'en', onAnnounce: () => {} })))
}
function fill(sel: string, value: string) {
  const e = host.querySelector<HTMLTextAreaElement>(sel)!
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(e, value)
    e.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

beforeEach(() => {
  ;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true
  Element.prototype.scrollIntoView = () => {}
  onPost.mockClear()
  h.photo = true
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

describe('quick update photo description', () => {
  it('with a photo: a labelled description field, sent with the photo as image_alt', async () => {
    mountCard()
    const alt = host.querySelector<HTMLTextAreaElement>('[data-testid="composer-image-alt"]')!
    expect(alt).not.toBeNull()
    expect(host.querySelector(`label[for="${alt.id}"]`)?.textContent).toBe('Photo description')
    fill('[data-testid="composer-content"]', 'Free apples at the corner')
    fill('[data-testid="composer-image-alt"]', '  A crate of red apples  ')
    await act(async () => {
      host.querySelector<HTMLButtonElement>('[data-testid="composer-post-btn"]')!.click()
      await new Promise((r) => setTimeout(r, 0))
    })
    expect(onPost.mock.calls).toEqual([['Free apples at the corner', null, null, 'https://cdn.example/p.jpg', 'A crate of red apples']])
    // ...and that is the create_post input FeedPanel sends.
    expect(quickUpdateInput('Free apples at the corner', null, null, 'https://cdn.example/p.jpg', 'A crate of red apples', 'en')).toEqual({
      postType: 'feed',
      fields: { content: 'Free apples at the corner', image_url: 'https://cdn.example/p.jpg', image_alt: 'A crate of red apples' },
      resourceId: null,
      lang: 'en',
    })
  })

  it('without a photo: no description field, and the input is exactly the plain update', () => {
    h.photo = false
    mountCard()
    expect(host.querySelector('[data-testid="composer-image-alt"]')).toBeNull()
    expect(quickUpdateInput(' Hello ', 'r1', 3, null, null, 'es')).toEqual({
      postType: 'feed', fields: { content: 'Hello', max_seekers: 3 }, resourceId: 'r1', lang: 'es',
    })
  })
})
