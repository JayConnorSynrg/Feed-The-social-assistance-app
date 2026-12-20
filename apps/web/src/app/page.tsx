'use client'

// apps/web/src/app/page.tsx
// Root page - renders the FEED app with floating card layout
// Auth-aware: shows real user data when authenticated

import dynamic from 'next/dynamic'
import { FeedShell, usePanelContext } from '@/components/layout/feed-shell'
import { ChatPanel } from '@/components/panels/chat-panel'
import { OverviewPanel } from '@/components/panels/overview-panel'
import { FeedPanel } from '@/components/panels/feed-panel'
import { SettingsPanel } from '@/components/panels/settings-panel'
import { DocumentsPanel } from '@/components/panels/documents-panel'
import { WizardPanel } from '@/components/panels/wizard-panel'
import { ProgramsPanel } from '@/components/panels/programs-panel'
// EventsPanel, BusinessesPanel, OrganizationsPanel and PetitionsPanel are sections of FeedPanel
// (opened from the ☰ drawer through PANEL_ALIASES in feed-shell.tsx), not top-level panels.
import { useAuth } from '@/hooks/use-auth'
import { PanelErrorBoundary } from '@/components/layout/panel-error-boundary'
import { documentsAccess } from '@/lib/panel-access'

// MapPanel pulls supercluster + react-map-gl into its chunk. Map is not the
// default panel, so load it on demand to keep those deps out of the initial
// `/` bundle. ssr:false because Mapbox GL requires the browser.
const MapPanel = dynamic(
  () => import('@/components/panels/map-panel').then((m) => m.MapPanel),
  {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center h-64">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-[#4a5d23]/20 animate-pulse" />
          <div className="w-32 h-3 bg-stone-200 rounded animate-pulse" />
        </div>
      </div>
    ),
  }
)

// PanelId is the parameter type of setActivePanel, inferred from context — no
// need to re-export PanelType from feed-shell.
type PanelId = Parameters<ReturnType<typeof usePanelContext>['setActivePanel']>[0]

// Dynamic Panel Renderer - renders content based on active panel
function PanelRenderer({ canOpenDocuments }: { canOpenDocuments: boolean }) {
  // activePanel is the shell's effective panel: a Documents request the viewer may not open is
  // already Home here (feed-shell.tsx effectivePanel), so DocumentsPanel never mounts for them.
  const { activePanel, setActivePanel } = usePanelContext()
  const { profile } = useAuth()

  switch (activePanel) {
    case 'overview':
      return (
        <OverviewPanel
          userName={profile?.full_name || undefined}
          canOpenDocuments={canOpenDocuments}
          onNavigateToPanel={(panel) => setActivePanel(panel as PanelId)}
        />
      )

    case 'chat':
      return <ChatPanel onNavigateToMap={() => setActivePanel('map')} />

    case 'map':
      return (
        <MapPanel
          onNavigateToChat={(resourceContext) => {
            setActivePanel('chat')
          }}
        />
      )

    case 'programs':
      return <ProgramsPanel />

    case 'feed':
      return <FeedPanel />

    case 'settings':
      return <SettingsPanel />

    // Documents & Forms: only reached when documentsAccess is 'allowed' (lib/panel-access.ts).
    case 'documents':
      return <DocumentsPanel />

    // 'forms', 'messages', 'applications', 'petitions', 'events', 'businesses' are alias inputs —
    // setActivePanel resolves them to their parent panel + subtab before they reach
    // the switch. They never appear as activePanel, so these cases are intentionally absent.

    case 'wizard':
      return <WizardPanel />

    default:
      return (
        <OverviewPanel
          userName={profile?.full_name || undefined}
          canOpenDocuments={canOpenDocuments}
          onNavigateToPanel={(panel) => setActivePanel(panel as PanelId)}
        />
      )
  }
}

// Loading skeleton while auth initializes
function LoadingSkeleton() {
  return (
    <div className="flex items-center justify-center h-64">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 rounded-full bg-[#4a5d23]/20 animate-pulse" />
        <div className="w-32 h-3 bg-stone-200 rounded animate-pulse" />
      </div>
    </div>
  )
}

// Main Page Component
export default function HomePage() {
  const { user, profile, isAuthenticated, isAnonymous, loading, profileSettled, signOut } = useAuth()
  // Derived from auth on every render (the same FeedShell instance serves the loading and loaded
  // states, so nothing here may be captured once in state).
  const access = documentsAccess({
    loading,
    isAuthenticated,
    isAnonymous,
    profileSettled,
    userRole: profile?.user_role,
  })

  if (loading) {
    return (
      <FeedShell
        isAuthenticated={false}
        authLoading
        documentsAccess="pending"
        backgroundImage="/images/wheat-field-bg.jpg"
      >
        <LoadingSkeleton />
      </FeedShell>
    )
  }

  return (
    <FeedShell
      isAuthenticated={isAuthenticated}
      isAnonymous={isAnonymous}
      documentsAccess={access}
      userName={profile?.full_name || user?.email?.split('@')[0]}
      onSignOut={signOut}
      backgroundImage="/images/wheat-field-bg.jpg"
    >
      <PanelErrorBoundary>
        <PanelRenderer canOpenDocuments={access === 'allowed'} />
      </PanelErrorBoundary>
    </FeedShell>
  )
}
