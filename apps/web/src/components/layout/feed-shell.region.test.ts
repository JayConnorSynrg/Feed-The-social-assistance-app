// feed-shell.region.test.ts — the panel content host is one named region whose
// name is the active panel's sidebar label.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { panelRegionLabel } from './feed-shell'

const source = readFileSync(fileURLToPath(new URL('./feed-shell.tsx', import.meta.url)), 'utf8')

describe('FeedShell panel region', () => {
  it('names the region after the active panel (menu labels, in the viewer locale)', () => {
    expect(panelRegionLabel('chat')).toBe('AI Assistant')
    expect(panelRegionLabel('map')).toBe('Resource Map')
    expect(panelRegionLabel('feed')).toBe('Community & Messages')
    expect(panelRegionLabel('documents')).toBe('Documents & Forms')
    expect(panelRegionLabel('settings')).toBe('Settings')
    expect(panelRegionLabel('overview', 'es')).toBe('Inicio')
  })

  it('the children host carries role="region" + aria-label from the active panel — exactly once', () => {
    // control: the host markup the pin anchors on exists
    expect(source).toContain("className={`flex flex-col ${growsWithCard ? 'min-h-full' : 'h-full'} lg:rounded-2xl lg:border lg:border-stone-200/50 lg:bg-[#faf9f6] lg:p-6 lg:shadow-sm`}")
    const host = source.match(/<div\s+role="region"\s+aria-label=\{panelRegionLabel\(activePanel, locale\)\}\s+className=\{`flex flex-col[^`]*`\}\s*>\s*\{documentsHeld \?[\s\S]*?children/)
    expect(host).not.toBeNull()
    expect(source.match(/role="region"/g)).toHaveLength(1)
    expect(source).not.toMatch(/<main\b|role="main"/)
  })
})
