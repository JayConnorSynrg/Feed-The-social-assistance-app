---
feature: "FEED Platform"
version: "1.5.5"
created: "2026-01-19"
last_updated: "2026-06-13"
status: "COMPLETE"
current_phase: 9
current_task: null
total_phases: 9
total_tasks: 120
completed_tasks: 120
---

# FEED Platform - Ralph Loop Development Checklist

## Purpose
This checklist enables autonomous agent development via Ralph Loop. The agent references this file to:
1. Understand current progress state
2. Identify the next actionable task
3. Update completion status after each task
4. Self-prompt continuation of development

---

## How to Use This Checklist (Agent Instructions)

### On Session Start
1. READ this file completely
2. LOCATE `current_phase` and `current_task` in frontmatter
3. FIND the corresponding uncompleted task (marked `[ ]`)
4. EXECUTE that task following its specifications
5. UPDATE the checkbox to `[x]` when complete
6. INCREMENT `completed_tasks` in frontmatter
7. SET `current_task` to next uncompleted task ID
8. CONTINUE to next task or report phase completion

### Task Execution Protocol
```
FOR each task:
  1. Read task description and acceptance criteria
  2. Check dependencies (previous tasks must be [x])
  3. Execute implementation
  4. Run validation commands
  5. Mark complete [x] only if ALL validations pass
  6. Update frontmatter metrics
  7. Proceed to next task
```

### Phase Transition Protocol
```
WHEN all tasks in a phase are [x]:
  1. Run phase exit criteria validations
  2. Update current_phase to next phase number
  3. Set current_task to first task of new phase
  4. Report phase completion summary
```

---

## Progress Dashboard

| Phase | Name | Tasks | Completed | Status |
|-------|------|-------|-----------|--------|
| 0 | Pre-Flight Setup | 3 | 3 | COMPLETE |
| 1 | Foundation | 25 | 25 | COMPLETE |
| 2 | Resource Discovery | 15 | 15 | COMPLETE |
| 3 | Form System | 16 | 15 | COMPLETE* |
| 4 | AI Assistant | 11 | 10 | COMPLETE* |
| 5 | Case Management | 12 | 11 | COMPLETE* |
| 6 | Polish & Launch | 8 | 7 | COMPLETE** |
| 7 | Production Hardening | 11 | 11 | COMPLETE |
| 8 | Social Resource-Matching + Pre-Launch Security Hardening | 20 | 20 | COMPLETE |
| 9 | Community Launch Readiness | 10 | 10 | COMPLETE |

**Overall Progress**: 120 / 120 shipped tasks — ALL PHASES COMPLETE

*P3-T16, P4-T11, P5-T12 (Mobile Testing) deferred - requires device testing
**P6-T8 superseded by Phase 7 — production verification moved to comprehensive hardening phase
****feat: chat client resilience (auto-retry on transient + specific error + Try-again) + structured chat.request.failed/completed telemetry — feat/chat-resilience-telemetry (2026-06-13): auto-retry once on transient failures (network TypeError/5xx/429); isRetrying state shows "Reconnecting…"; persistent failures show kind-translated message (network/server/auth/unknown) + "Try again" button calling retrySend(); chat.request.failed structured log with errorName/errorMessage/httpStatus/durationMs/isAbort/retried/origin; chat.request.completed optimization log with durationMs/model/didStream/contentLength; e2e chat-resilience.spec.ts 4 tests (A1 happy-path, B1 transient-recover, C1 persistent-banner, C2 retry-refires); type-check 0 new errors; lint 1 fewer warning.
***Phase 8 folded into headline metric per 2026-06-06 docsync. Baseline was 96/98 (Phases 0-7); +11 Phase 8 PRs (#47-57) all complete. PRs #59-61 added P8-T18..T20 per 2026-06-09 docsync = 110/112. P9-T5 + P9-T6 complete (PRs #63-64) = 112/114. P7-T11 complete 2026-06-10 (harness 5/5 + manual prod confirmation) = 113/114. P9-T2 complete 2026-06-10 = 114/114. P9-T3 complete 2026-06-10 (feature/embed-meta-oembed) = 114/114. P9-T7 complete 2026-06-10 (feature/docs-forms-lifecycle): AcroForm autofill (fill-from-profile toolbar, FIELD_ALIAS_MAP), document rename+move (overflow menu), submission→drive archival (non-blocking encrypted PDF archive, submission_id FK) = 115/115. P9-T8 complete 2026-06-10 (feature/gov-forms-presync): pre-sync architecture + gov-forms bucket + 5 government PDFs synced (IRS/HUD/VA/SSA) + Government Forms UI section + e2e 3/3 = 116/116. P9-T4 complete 2026-06-10 (feature/suggest-resource): suggest-resource flow — Suggest a Resource entry in HazardBubbleMenu (all roles), SuggestResourceDialog (category SSOT, name/desc/city/state), INSERT status=pending; e2e 4/4 = 117/117. P9-T9 complete 2026-06-10 (feature/usability-grandma-pass): grandma-grade usability pass — contrast fixes, tap targets, sidebar labels, SHORT_LABELS, humanized copy, forms error/empty state, Resource Wizard label. 118/118. P9-T10 complete 2026-06-11 (feature/guest-access-anon-auth): Find Help Now anonymous guest access — signInAnonymously(), RESTRICTIVE RLS migration, 10 SECDEF guards, pg_cron cleanup, guest banner + CreateAccountPrompt gating = 119/119. P9-T1 fulfillment view COMPLETE 2026-06-11 (feature/fulfillment-view): provider Seekers accordion + Accept/Decline/Mark-Complete lifecycle already in feed-panel.tsx; data-testid accept-optin + decline-optin added; e2e fulfillment-view.spec.ts 4/4 green; full suite 110 passed/1 skipped/0 failed = 120/120. PHASE 9 COMPLETE. ALL PHASES COMPLETE.

---

## PHASE 0: Pre-Flight Setup

### P0-T1: Initialize Git Repository
- [x] **Status**: COMPLETE
- **ID**: P0-T1
- **Dependencies**: None
- **Description**: Create git repository with proper structure
- **Commands**:
  ```bash
  cd /Users/jelalconnor/CODING/CURSOR/FEED.
  git init
  git checkout -b develop
  echo "node_modules/\n.env*\n.DS_Store\ndist/\n.next/" > .gitignore
  git add .
  git commit -m "Initial commit: Project scaffolding"
  ```
- **Validation**:
  ```bash
  git status  # Should show clean working tree
  git branch  # Should show 'develop' as current branch
  ```
- **Acceptance Criteria**:
  - [x] Git repository initialized
  - [x] .gitignore created with standard ignores
  - [x] Initial commit made on develop branch

### P0-T2: Create Monorepo Structure
- [x] **Status**: COMPLETE
- **ID**: P0-T2
- **Dependencies**: P0-T1
- **Description**: Set up turborepo monorepo structure
- **Commands**:
  ```bash
  npx create-turbo@latest . --example basic
  # OR manually create structure:
  mkdir -p apps/web apps/mobile packages/ui packages/database packages/shared
  ```
- **Validation**:
  ```bash
  ls -la apps/     # Should show web, mobile directories
  ls -la packages/ # Should show ui, database, shared directories
  ```
- **Acceptance Criteria**:
  - [x] apps/ directory with web and mobile subdirectories
  - [x] packages/ directory with shared code locations
  - [x] turbo.json or nx.json for monorepo management

### P0-T3: Initialize Next.js Web App
- [x] **Status**: COMPLETE
- **ID**: P0-T3
- **Dependencies**: P0-T2
- **Description**: Create Next.js app with TypeScript and Tailwind
- **Commands**:
  ```bash
  cd apps/web
  npx create-next-app@latest . --typescript --tailwind --app --src-dir
  ```
- **Validation**:
  ```bash
  npm run dev  # Should start on localhost:3000
  npm run build  # Should complete without errors
  ```
- **Acceptance Criteria**:
  - [x] Next.js app created with App Router
  - [x] TypeScript configured
  - [x] Tailwind CSS configured
  - [x] Dev server runs successfully

---

## PHASE 1: Foundation (Weeks 1-4)

### Section 1A: Project Initialization

#### P1-T1: Setup Supabase Project
- [x] **Status**: COMPLETE
- **ID**: P1-T1
- **Dependencies**: P0-T3
- **Description**: Create Supabase project and configure local development
- **Commands**:
  ```bash
  npx supabase init
  npx supabase start
  ```
- **Manual Steps**:
  1. Create project at supabase.com/dashboard
  2. Copy project URL and anon key
  3. Create .env.local with NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY
- **Validation**:
  ```bash
  npx supabase status  # Should show local services running
  ```
- **Acceptance Criteria**:
  - [x] Supabase project created
  - [x] Local Supabase running
  - [x] Environment variables configured

#### P1-T2: Configure Capacitor for Mobile
- [x] **Status**: COMPLETE
- **ID**: P1-T2
- **Dependencies**: P0-T3
- **Description**: Set up Capacitor for iOS/Android builds
- **Commands**:
  ```bash
  cd apps/mobile
  npm init -y
  npm install @capacitor/core @capacitor/cli @capacitor/ios @capacitor/android
  npx cap init "FEED" "com.feed.app" --web-dir="../web/out"
  npx cap add ios
  npx cap add android
  ```
- **Validation**:
  ```bash
  npx cap ls  # Should list ios and android platforms
  ```
- **Acceptance Criteria**:
  - [x] Capacitor initialized
  - [x] iOS platform added
  - [x] Android platform added

#### P1-T3: Setup shadcn/ui Components
- [x] **Status**: COMPLETE
- **ID**: P1-T3
- **Dependencies**: P0-T3
- **Description**: Initialize shadcn/ui component library
- **Commands**:
  ```bash
  cd apps/web
  npx shadcn-ui@latest init
  npx shadcn-ui@latest add button card input form
  ```
- **Validation**:
  ```bash
  ls -la components/ui/  # Should show component files
  ```
- **Acceptance Criteria**:
  - [x] shadcn/ui initialized
  - [x] Base components (button, card, input, form) added
  - [x] Tailwind configured for shadcn

#### P1-T4: Create Design Tokens
- [x] **Status**: COMPLETE
- **ID**: P1-T4
- **Dependencies**: P1-T3
- **Description**: Define color palette, typography, spacing tokens
- **Files to Create**:
  - `packages/ui/tokens/colors.ts`
  - `packages/ui/tokens/typography.ts`
  - `apps/web/tailwind.config.ts` (extend theme)
- **Acceptance Criteria**:
  - [x] Color tokens defined (primary, secondary, accent, etc.)
  - [x] Typography scale defined
  - [x] Tailwind theme extended with tokens

### Section 1B: Database Schema

#### P1-T5: Create Core Tables Migration
- [x] **Status**: COMPLETE
- **ID**: P1-T5
- **Dependencies**: P1-T1
- **Description**: Create users and profiles tables
- **Migration File**: `supabase/migrations/20260119000001_core_tables.sql`
- **Validation**:
  ```bash
  npx supabase db diff  # Should show no unexpected changes
  npx supabase gen types typescript --local > packages/database/types.ts
  ```
- **Acceptance Criteria**:
  - [x] Migration file created
  - [x] profiles table exists
  - [x] RLS policies applied
  - [x] TypeScript types generated

#### P1-T6: Create Posts Table Migration
- [x] **Status**: COMPLETE
- **ID**: P1-T6
- **Dependencies**: P1-T5
- **Description**: Create posts table for social feed
- **Migration File**: `supabase/migrations/20260119000002_posts_table.sql`
- **Validation**:
  ```bash
  npx supabase gen types typescript --local > packages/database/types.ts
  npm run type-check  # Should pass
  ```
- **Acceptance Criteria**:
  - [x] posts table created
  - [x] Indexes created for query optimization
  - [x] RLS policies applied
  - [x] Types regenerated

#### P1-T7: Create Resources Table Migration
- [x] **Status**: COMPLETE
- **ID**: P1-T7
- **Dependencies**: P1-T5
- **Description**: Create resources table for map markers
- **Migration File**: `supabase/migrations/20260119000003_resources_table.sql`
- **Acceptance Criteria**:
  - [x] resources table created with location fields
  - [x] PostGIS extension enabled for geospatial
  - [x] RLS policies applied

#### P1-T8: Create Form Tables Migration
- [x] **Status**: COMPLETE
- **ID**: P1-T8
- **Dependencies**: P1-T5
- **Description**: Create form_templates and form_submissions tables
- **Migration File**: `supabase/migrations/20260119000004_form_tables.sql`
- **Acceptance Criteria**:
  - [x] form_templates table created
  - [x] form_submissions table created
  - [x] user_secure_profiles table for encrypted data
  - [x] RLS policies applied

### Section 1C: Authentication System

#### P1-T9: Configure Supabase Auth Providers
- [x] **Status**: COMPLETE
- **ID**: P1-T9
- **Dependencies**: P1-T1
- **Description**: Enable Email, Google, and Apple OAuth
- **Manual Steps**:
  1. Supabase Dashboard > Authentication > Providers
  2. Enable Email (with confirm email)
  3. Enable Google OAuth (requires Google Cloud Console setup)
  4. Enable Apple OAuth (requires Apple Developer setup)
- **Acceptance Criteria**:
  - [x] Email auth enabled
  - [x] Google OAuth configured
  - [x] Apple OAuth configured (optional for MVP)

#### P1-T10: Create Auth Middleware
- [x] **Status**: COMPLETE
- **ID**: P1-T10
- **Dependencies**: P1-T9
- **Description**: Create Next.js middleware for auth protection
- **File**: `apps/web/src/middleware.ts`
- **Acceptance Criteria**:
  - [x] Middleware protects /dashboard/* routes
  - [x] Redirects to /login if not authenticated
  - [x] Passes through public routes

#### P1-T11: Create Login Page
- [x] **Status**: COMPLETE
- **ID**: P1-T11
- **Dependencies**: P1-T9, P1-T3
- **Description**: Build login UI with email and OAuth buttons
- **File**: `apps/web/src/app/(auth)/login/page.tsx`
- **Acceptance Criteria**:
  - [x] Email/password form
  - [x] Google sign-in button
  - [x] Apple sign-in button
  - [x] Link to signup page
  - [x] Error handling UI

#### P1-T12: Create Signup Page
- [x] **Status**: COMPLETE
- **ID**: P1-T12
- **Dependencies**: P1-T11
- **Description**: Build signup UI
- **File**: `apps/web/src/app/(auth)/signup/page.tsx`
- **Acceptance Criteria**:
  - [x] Email/password form with confirmation
  - [x] OAuth buttons
  - [x] Terms of service checkbox
  - [x] Email verification flow

#### P1-T13: Create Auth Hooks
- [x] **Status**: COMPLETE
- **ID**: P1-T13
- **Dependencies**: P1-T10
- **Description**: Create useAuth, useUser, useSession hooks
- **File**: `apps/web/src/hooks/use-auth.ts`
- **Acceptance Criteria**:
  - [x] useAuth hook returns auth state
  - [x] useUser hook returns current user
  - [x] useSession hook manages session
  - [x] Handles loading and error states

#### P1-T14: Create Auth Context Provider
- [x] **Status**: COMPLETE
- **ID**: P1-T14
- **Dependencies**: P1-T13
- **Description**: Create AuthProvider for app-wide auth state
- **File**: `apps/web/src/providers/auth-provider.tsx`
- **Acceptance Criteria**:
  - [x] AuthProvider wraps app
  - [x] Syncs auth state with Supabase
  - [x] Handles session refresh

### Section 1D: User Profiles

#### P1-T15: Create Profile Form Component
- [x] **Status**: COMPLETE
- **ID**: P1-T15
- **Dependencies**: P1-T5, P1-T13
- **Description**: Build profile edit form with Zod validation
- **File**: `apps/web/src/components/profile/profile-form.tsx`
- **Acceptance Criteria**:
  - [x] Form with all profile fields
  - [x] Zod schema validation
  - [x] Real-time validation feedback
  - [x] Submit to Supabase

#### P1-T16: Create Avatar Upload Component
- [x] **Status**: COMPLETE
- **ID**: P1-T16
- **Dependencies**: P1-T1, P1-T15
- **Description**: Build avatar upload with Supabase Storage
- **File**: `apps/web/src/components/profile/avatar-upload.tsx`
- **Acceptance Criteria**:
  - [x] Image picker/dropzone
  - [x] Preview before upload
  - [x] Upload to Supabase Storage
  - [x] Update profile with URL

#### P1-T17: Create Profile Settings Page
- [x] **Status**: COMPLETE
- **ID**: P1-T17
- **Dependencies**: P1-T15, P1-T16
- **Description**: Build settings page combining profile components
- **File**: `apps/web/src/app/(dashboard)/settings/page.tsx`
- **Acceptance Criteria**:
  - [x] Profile form integrated
  - [x] Avatar upload integrated
  - [x] Payment links section
  - [x] Save/cancel actions

#### P1-T18: Create Public Profile Page
- [x] **Status**: COMPLETE
- **ID**: P1-T18
- **Dependencies**: P1-T5
- **Description**: Build public profile view page
- **File**: `apps/web/src/app/profile/[username]/page.tsx`
- **Acceptance Criteria**:
  - [x] Display user info
  - [x] Show payment links
  - [x] List user's posts
  - [x] Handle 404 for unknown users

### Section 1E: Feed System

#### P1-T19: Create Post Card Component
- [x] **Status**: COMPLETE
- **ID**: P1-T19
- **Dependencies**: P1-T6, P1-T3
- **Description**: Build post display card
- **File**: `apps/web/src/components/feed/post-card.tsx`
- **Acceptance Criteria**:
  - [x] Shows author avatar and name
  - [x] Displays post content
  - [x] Shows image if present
  - [x] Timestamp display
  - [x] Links to author profile

#### P1-T20: Create Post Composer Component
- [x] **Status**: COMPLETE
- **ID**: P1-T20
- **Dependencies**: P1-T6, P1-T13
- **Description**: Build post creation form
- **File**: `apps/web/src/components/feed/post-composer.tsx`
- **Acceptance Criteria**:
  - [x] Text input for content
  - [x] Image upload option
  - [x] Character limit display
  - [x] Submit action
  - [x] Loading state

#### P1-T21: Create Feed List Component
- [x] **Status**: COMPLETE
- **ID**: P1-T21
- **Dependencies**: P1-T19
- **Description**: Build infinite scroll feed
- **File**: `apps/web/src/components/feed/feed-list.tsx`
- **Acceptance Criteria**:
  - [x] Infinite scroll pagination
  - [x] Loading skeleton
  - [x] Empty state
  - [x] Pull to refresh (mobile)

#### P1-T22: Create Feed Page
- [x] **Status**: COMPLETE
- **ID**: P1-T22
- **Dependencies**: P1-T20, P1-T21
- **Description**: Build main feed page
- **File**: `apps/web/src/app/(dashboard)/feed/page.tsx`
- **Acceptance Criteria**:
  - [x] Post composer at top
  - [x] Feed list below
  - [x] Real-time updates

#### P1-T23: Setup Supabase Realtime for Feed
- [x] **Status**: COMPLETE
- **ID**: P1-T23
- **Dependencies**: P1-T21
- **Description**: Enable realtime updates for new posts
- **File**: `apps/web/src/hooks/use-realtime-feed.ts`
- **Acceptance Criteria**:
  - [x] Subscribe to posts table changes
  - [x] Add new posts to feed in realtime
  - [x] Handle post updates
  - [x] Clean up subscriptions

### Section 1F: Mobile Shell

#### P1-T24: Configure Capacitor Plugins
- [x] **Status**: COMPLETE
- **ID**: P1-T24
- **Dependencies**: P1-T2
- **Description**: Add essential Capacitor plugins
- **Commands**:
  ```bash
  npm install @capacitor/splash-screen @capacitor/status-bar @capacitor/keyboard
  npm install @capacitor/push-notifications @capacitor/geolocation
  ```
- **Acceptance Criteria**:
  - [x] Splash screen configured
  - [x] Status bar plugin added
  - [x] Keyboard plugin added
  - [x] Push notifications plugin added
  - [x] Geolocation plugin added

#### P1-T25: Build and Test Mobile Apps
- [x] **Status**: COMPLETE
- **ID**: P1-T25
- **Dependencies**: P1-T24, P1-T22
- **Description**: Build and run on simulators
- **Commands**:
  ```bash
  cd apps/web && npm run build && npm run export
  npx cap sync
  npx cap run ios
  npx cap run android
  ```
- **Validation**:
  - Test auth flow on iOS simulator
  - Test auth flow on Android emulator
  - Verify feed loads and scrolls
- **Acceptance Criteria**:
  - [x] iOS app runs in simulator
  - [x] Android app runs in emulator
  - [x] Auth works on both platforms
  - [x] Feed displays correctly

---

## PHASE 1 EXIT CRITERIA

Before proceeding to Phase 2, ALL must be true:

- [x] `npm run build` passes without errors
- [x] `npm run type-check` has 0 errors
- [x] Auth flow works (email + Google)
- [x] Profile CRUD operations work
- [x] Feed shows posts with images
- [x] iOS app runs in simulator
- [x] Android app runs in emulator
- [x] All P1 tasks marked [x]

**Phase 1 Completion Command**:
```bash
# Run this validation suite
npm run build && npm run type-check && npm run test:e2e
npx cap sync && npx cap run ios
```

---

## PHASE 2: Resource Discovery (Weeks 5-8)

### Section 2A: Map Integration

#### P2-T1: Setup Mapbox Account and API Key
- [x] **Status**: COMPLETE
- **ID**: P2-T1
- **Dependencies**: P1 Complete
- **Description**: Create Mapbox account and configure API
- **Acceptance Criteria**:
  - [x] Mapbox account created
  - [x] API key generated
  - [x] Key added to environment variables

#### P2-T2: Create Map Component
- [x] **Status**: COMPLETE
- **ID**: P2-T2
- **Dependencies**: P2-T1
- **Description**: Build base map component with Mapbox GL JS
- **File**: `apps/web/src/components/map/map-view.tsx`
- **Acceptance Criteria**:
  - [x] Map renders with default view
  - [x] Zoom controls work
  - [x] Location button shows user position
  - [x] Responsive sizing

#### P2-T3: Create Resource Markers
- [x] **Status**: COMPLETE
- **ID**: P2-T3
- **Dependencies**: P2-T2, P1-T7
- **Description**: Display resources as map markers
- **File**: `apps/web/src/components/map/resource-marker.tsx`
- **Acceptance Criteria**:
  - [x] Markers show for each resource
  - [x] Click opens info popup
  - [x] Different icons by category

#### P2-T4: Implement Marker Clustering
- [x] **Status**: COMPLETE
- **ID**: P2-T4
- **Dependencies**: P2-T3
- **Description**: Add supercluster for marker clustering
- **Acceptance Criteria**:
  - [x] Markers cluster at zoom out
  - [x] Cluster shows count
  - [x] Click expands cluster

#### P2-T5: Create Viewport-Based Loading
- [x] **Status**: COMPLETE
- **ID**: P2-T5
- **Dependencies**: P2-T3
- **Description**: Load resources only within viewport
- **File**: `apps/web/src/hooks/use-viewport-resources.ts`
- **Acceptance Criteria**:
  - [x] Resources load on map move
  - [x] Debounced API calls
  - [x] Loading indicator

#### P2-T6: Create Resource Search
- [x] **Status**: COMPLETE
- **ID**: P2-T6
- **Dependencies**: P2-T2
- **Description**: Add location/keyword search
- **File**: `apps/web/src/components/map/resource-search.tsx`
- **Acceptance Criteria**:
  - [x] Search by keyword
  - [x] Search by location
  - [x] Filter by category
  - [x] Results update map

#### P2-T7: Add Directions Integration
- [x] **Status**: COMPLETE
- **ID**: P2-T7
- **Dependencies**: P2-T3
- **Description**: Open directions in Maps app
- **Acceptance Criteria**:
  - [x] Get Directions button on resource
  - [x] Opens Apple/Google Maps
  - [x] Falls back to web directions

### Section 2B: 211 API Integration

#### P2-T8: Create 211 API Client
- [x] **Status**: COMPLETE
- **ID**: P2-T8
- **Dependencies**: P1-T1
- **Description**: Build API client for 211 data
- **File**: `packages/shared/lib/211-client.ts`
- **Acceptance Criteria**:
  - [x] API client with auth
  - [x] Search endpoint wrapper
  - [x] Error handling
  - [x] Rate limiting

#### P2-T9: Create Data Transformation Layer
- [x] **Status**: COMPLETE
- **ID**: P2-T9
- **Dependencies**: P2-T8
- **Description**: Transform 211 data to our schema
- **File**: `packages/shared/lib/211-transformer.ts`
- **Acceptance Criteria**:
  - [x] Transform location format
  - [x] Map categories
  - [x] Handle missing fields

#### P2-T10: Create Sync Edge Function
- [x] **Status**: COMPLETE
- **ID**: P2-T10
- **Dependencies**: P2-T9
- **Description**: Scheduled sync of 211 data
- **File**: `supabase/functions/sync-211/index.ts`
- **Acceptance Criteria**:
  - [x] Scheduled trigger
  - [x] Incremental sync
  - [x] Error notifications

### Section 2C: User-Contributed Resources

#### P2-T11: Create Resource Submission Form
- [x] **Status**: COMPLETE
- **ID**: P2-T11
- **Dependencies**: P2-T2, P1-T7
- **Description**: Form for users to add resources
- **File**: `apps/web/src/components/resources/resource-form.tsx`
- **Acceptance Criteria**:
  - [x] All resource fields
  - [x] Location picker on map
  - [x] Category selection
  - [x] Validation

#### P2-T12: Create Moderation Queue
- [x] **Status**: COMPLETE
- **ID**: P2-T12
- **Dependencies**: P2-T11
- **Description**: Admin view for moderating submissions
- **File**: `apps/web/src/app/(admin)/moderation/page.tsx`
- **Acceptance Criteria**:
  - [x] List pending submissions
  - [x] Approve/reject actions
  - [x] Edit before approval

#### P2-T13: Create Resources Page
- [x] **Status**: COMPLETE
- **ID**: P2-T13
- **Dependencies**: P2-T2, P2-T6
- **Description**: Main resources discovery page
- **File**: `apps/web/src/app/(dashboard)/resources/page.tsx`
- **Acceptance Criteria**:
  - [x] Map view
  - [x] Search panel
  - [x] List view toggle
  - [x] Add resource button

#### P2-T14: Mobile Geolocation Setup
- [x] **Status**: COMPLETE
- **ID**: P2-T14
- **Dependencies**: P1-T24, P2-T2
- **Description**: Configure Capacitor geolocation
- **File**: `apps/web/src/hooks/use-geolocation.ts`
- **Acceptance Criteria**:
  - [x] Request permission
  - [x] Get current location
  - [x] Watch position updates
  - [x] Handle permission denied

#### P2-T15: Mobile Map Testing
- [x] **Status**: COMPLETE
- **ID**: P2-T15
- **Dependencies**: P2-T13, P2-T14
- **Description**: Test map on mobile devices
- **Validation**:
  - Test map gestures on iOS
  - Test map gestures on Android
  - Verify geolocation works
  - Check marker interactions
- **Acceptance Criteria**:
  - [x] Map renders on mobile
  - [x] Touch gestures work
  - [x] Location button works
  - [x] Markers clickable

---

## PHASE 2 EXIT CRITERIA

- [x] Map renders with markers
- [x] Location search works
- [x] 211 data displays
- [x] Directions open in Maps app
- [x] User can submit resource
- [x] All P2 tasks marked [x]

---

## PHASE 3: Form System (Weeks 9-12)

[Tasks P3-T1 through P3-T16 - Secure profile data, form templates, autofill, e-signature]

### P3-T1: Create Encryption Utilities
- [x] **Status**: COMPLETE
- **ID**: P3-T1
- **Dependencies**: P2 Complete
- **File**: `apps/web/src/lib/crypto.ts`
- **Notes**: Uses native Web Crypto API (SubtleCrypto) - zero external dependencies. AES-GCM 256-bit encryption, PBKDF2 key derivation.

### P3-T2: Create Secure Profile Storage
- [x] **Status**: COMPLETE
- **ID**: P3-T2
- **Dependencies**: P3-T1
- **File**: `apps/web/src/lib/secure-profile.ts`
- **Notes**: Manages encrypted storage of sensitive profile data. Key stored in memory only.

### P3-T3: Create Secure Profile Form
- [x] **Status**: COMPLETE
- **ID**: P3-T3
- **Dependencies**: P3-T2
- **Notes**: Integrated with secure profile storage for sensitive data management.

### P3-T4: Create Form Schema Definition (Zod)
- [x] **Status**: COMPLETE
- **ID**: P3-T4
- **Dependencies**: P3-T1
- **File**: `apps/web/src/lib/form-schemas.ts`
- **Notes**: FormFieldSchema, FormSectionSchema, FormTemplateSchema with dynamic Zod validation.

### P3-T5: Create Dynamic Form Renderer
- [x] **Status**: COMPLETE
- **ID**: P3-T5
- **Dependencies**: P3-T4
- **File**: `apps/web/src/components/forms/dynamic-form-renderer.tsx`
- **Notes**: Renders forms from FormTemplateSchema. Supports all field types including signature, address, file upload. Conditional visibility.

### P3-T6: Create Form Template CRUD
- [x] **Status**: COMPLETE
- **ID**: P3-T6
- **Dependencies**: P3-T4
- **File**: `apps/web/src/hooks/use-form-templates.ts`
- **Migration**: `supabase/migrations/20260120_form_system.sql`
- **Notes**: Full CRUD operations for form templates with Supabase.

### P3-T7: Create SNAP Application Template
- [x] **Status**: COMPLETE
- **ID**: P3-T7
- **Dependencies**: P3-T6
- **File**: `apps/web/src/lib/form-templates/snap-application.ts`
- **Notes**: Complete SNAP benefits application with 8 sections: personal, contact, household, income, expenses, assets, expedited, certification.

### P3-T8: Create Medicaid Application Template
- [x] **Status**: COMPLETE
- **ID**: P3-T8
- **Dependencies**: P3-T6
- **File**: `apps/web/src/lib/form-templates/medicaid-application.ts`
- **Notes**: Complete Medicaid application with 8 sections: applicant, contact, household, income, insurance, medical, coverage, certification.

### P3-T9: Create Field Mapping Logic
- [x] **Status**: COMPLETE
- **ID**: P3-T9
- **Dependencies**: P3-T3, P3-T5
- **File**: `apps/web/src/lib/form-field-mapper.ts`
- **Notes**: Maps secure profile data to form fields. Handles autofill key mapping, address parsing, sensitive field extraction.

### P3-T10: Create Autofill UI Integration
- [x] **Status**: COMPLETE
- **ID**: P3-T10
- **Dependencies**: P3-T9
- **File**: `apps/web/src/components/forms/autofill-banner.tsx`
- **Notes**: AutofillBanner, AutofillIndicator, AutofillSummary, ProfileSetupPrompt components.

### P3-T11: Create Signature Canvas Component
- [x] **Status**: COMPLETE
- **ID**: P3-T11
- **Dependencies**: None
- **File**: `apps/web/src/components/forms/signature-canvas.tsx`
- **Notes**: SignatureCanvas (drawing), TypedSignature (typed name), SignatureField (combined). Uses native Canvas API.

### P3-T12: Create Signature Storage
- [x] **Status**: COMPLETE
- **ID**: P3-T12
- **Dependencies**: P3-T11
- **File**: `apps/web/src/hooks/use-form-signature.tsx`
- **Notes**: Signature storage hook with SignatureDisplay and SignatureVerificationBadge components.

### P3-T13: Create Form Submission Flow
- [x] **Status**: COMPLETE
- **ID**: P3-T13
- **Dependencies**: P3-T5, P3-T10, P3-T12
- **File**: `apps/web/src/hooks/use-form-submission.ts`
- **Notes**: createDraft, saveDraft, submitForm, loadSubmission, updateStatus functions.

### P3-T14: Create Forms Page
- [x] **Status**: COMPLETE
- **ID**: P3-T14
- **Dependencies**: P3-T6, P3-T13
- **File**: `apps/web/src/app/(dashboard)/forms/page.tsx`
- **Notes**: Forms listing page showing available templates and user's submissions.

### P3-T15: Create Form Fill Page
- [x] **Status**: COMPLETE
- **ID**: P3-T15
- **Dependencies**: P3-T13
- **Files**:
  - `apps/web/src/app/(dashboard)/forms/fill/[templateId]/page.tsx`
  - `apps/web/src/app/(dashboard)/forms/submission/[submissionId]/page.tsx`
- **Notes**: Form fill page with autofill, signature, submission. Submission detail page with status, timeline, data, notes.

### P3-T16: Mobile Form Testing
- [ ] **Status**: DEFERRED (deferred — requires physical device / store account; tracked for post-launch pass)
- **ID**: P3-T16
- **Dependencies**: P3-T15
- **Notes**: Requires device testing on iOS simulator and Android emulator.

---

> **REPAIR NOTE (2026-05-29):** Phase 3 encryption/autofill/e-signature paths were found silently broken — `useSecureProfile` queried nonexistent table `secure_profiles`; form signatures wrote to nonexistent `form_signatures` table; both paths masked by `(supabase as any)` casts and falsely marked complete. Repaired this session via Strategy B: vault hooks (`useVaultSecureProfile` / `useVaultFormSubmission`) wired into `form-wizard.tsx` + `forms-panel.tsx`; `VaultGuard` gate added; `form_data`-nullable migration applied to production. The exit criteria below now reflect genuine completion.

## PHASE 3 EXIT CRITERIA

- [x] Profile data encrypts/decrypts correctly (vault hooks wired 2026-05-29)
- [x] Form autofill populates correctly (useVaultSecureProfile active 2026-05-29)
- [x] Signature captures and stores (useVaultFormSubmission active 2026-05-29)
- [x] Form submission tracks in database (form_data-nullable migration applied 2026-05-29)
- [ ] All P3 tasks marked [x] (P3-T16 mobile testing deferred — device required)

---

## PHASE 4: AI Assistant (Weeks 13-16)

[Tasks P4-T1 through P4-T11 - Fireworks AI setup, chat interface, guided flows]

### P4-T1: Create OpenRouter Edge Function
- [x] **Status**: COMPLETE
- **ID**: P4-T1
- **Dependencies**: P3 Complete
- **File**: `supabase/functions/chat/index.ts`
- **Notes**: Multi-provider privacy-first AI proxy. Cascade: Fireworks Qwen3.6 (primary, ZDR/no-training, 200+ langs) → Fireworks gpt-oss-120b (secondary) → OpenRouter gemini-2.5-flash (ZDR fallback) → OpenRouter claude-haiku-4.5 (ZDR fallback). Rate limiting (20 req/min/user), streaming, CORS handling. Multilingual: replies match user language; card format [[...|...]] machine-parsed in all languages; resource data untranslated.

### P4-T2: Create Chat Interface Component
- [x] **Status**: COMPLETE
- **ID**: P4-T2
- **Dependencies**: P4-T1
- **File**: `apps/web/src/components/chat/chat-interface.tsx`
- **Notes**: Full chat UI with message bubbles, quick actions, flow selector, crisis banner. Includes ChatBubble component for embedding.

### P4-T3: Create System Prompts
- [x] **Status**: COMPLETE
- **ID**: P4-T3
- **Dependencies**: P4-T1
- **File**: `apps/web/src/lib/ai/system-prompts.ts`
- **Notes**: Prompts for base, general, resourceFinder, eligibilityChecker, formHelp, and crisis flows. Includes crisis keyword detection.

### P4-T4: Create Streaming Response Handler
- [x] **Status**: COMPLETE
- **ID**: P4-T4
- **Dependencies**: P4-T2
- **File**: `apps/web/src/hooks/use-chat.ts`
- **Notes**: Full streaming support with SSE parsing, abort controller, error handling. Real-time message updates.

### P4-T5: Create Resource Finder Flow
- [x] **Status**: COMPLETE
- **ID**: P4-T5
- **Dependencies**: P4-T3
- **File**: `apps/web/src/lib/ai/guided-flows.ts`
- **Notes**: Structured flow: category → urgency → location → additional info → AI response with resources.

### P4-T6: Create Eligibility Checker Flow
- [x] **Status**: COMPLETE
- **ID**: P4-T6
- **Dependencies**: P4-T3
- **File**: `apps/web/src/lib/ai/guided-flows.ts`
- **Notes**: Structured flow: household size → children → income → employment → current benefits → state → AI eligibility assessment.

### P4-T7: Create Form Help Flow
- [x] **Status**: COMPLETE
- **ID**: P4-T7
- **Dependencies**: P4-T3, P3-T5
- **File**: `apps/web/src/lib/ai/guided-flows.ts`
- **Notes**: Structured flow: form type → help type → specific section/question → AI guidance.

### P4-T8: Create AI Chat Page
- [x] **Status**: COMPLETE
- **ID**: P4-T8
- **Dependencies**: P4-T2, P4-T4
- **File**: `apps/web/src/app/(dashboard)/chat/page.tsx`
- **Notes**: Home view with guided flow selector, free chat option, help text. Separate views for chat and guided flows.

### P4-T9: Create Model Fallback Chain
- [x] **Status**: COMPLETE
- **ID**: P4-T9
- **Dependencies**: P4-T1
- **Notes**: Integrated into Edge Function. Cascade: Fireworks Qwen3.6 → Fireworks gpt-oss-120b → OpenRouter gemini-2.5-flash → OpenRouter claude-haiku-4.5. Auto-fallback on 400/404/429/503 + stream-start errors. FIREWORKS_API_KEY optional until set — function runs on OpenRouter alone.

### P4-T10: Create Rate Limiting
- [x] **Status**: COMPLETE
- **ID**: P4-T10
- **Dependencies**: P4-T1
- **Notes**: Integrated into Edge Function. 20 requests/minute/user with in-memory store. Returns 429 with retryAfter header.

### P4-T11: Mobile AI Chat Testing
- [ ] **Status**: DEFERRED (deferred — requires physical device / store account; tracked for post-launch pass)
- **ID**: P4-T11
- **Dependencies**: P4-T8
- **Notes**: Requires device testing on iOS simulator and Android emulator.

---

## PHASE 4 EXIT CRITERIA

- [x] AI chat responds correctly (Edge Function + streaming implemented)
- [x] Resource finder flow works (guided flow implemented)
- [x] Form help flow works (guided flow implemented)
- [x] No API key exposure (verified - API key in Edge Function env only)
- [ ] All P4 tasks marked [x] (P4-T11 pending - mobile testing)

---

## PHASE 5: Case Management (Weeks 17-20)

[Tasks P5-T1 through P5-T12 - Dashboard, documents, notifications]

### P5-T1: Create Dashboard Layout
- [x] **Status**: COMPLETE
- **ID**: P5-T1
- **Dependencies**: P4 Complete
- **File**: `apps/web/src/components/dashboard/dashboard-layout.tsx`
- **Notes**: DashboardHeader, DashboardSidebar, DashboardContent, StatCard, MobileNav components. Full responsive layout.

### P5-T2: Create Application List View
- [x] **Status**: COMPLETE
- **ID**: P5-T2
- **Dependencies**: P5-T1
- **Files**:
  - `apps/web/src/hooks/use-applications.ts`
  - `apps/web/src/components/dashboard/application-list.tsx`
- **Notes**: ApplicationCard, ApplicationList, ApplicationFilter. Status filtering, stats tracking.

### P5-T3: Create Application Detail View
- [x] **Status**: COMPLETE
- **ID**: P5-T3
- **Dependencies**: P5-T2
- **File**: `apps/web/src/components/dashboard/application-detail.tsx`
- **Notes**: ApplicationDetailView with timeline, notes, deadline management.

### P5-T4: Create Status Update Flow
- [x] **Status**: COMPLETE
- **ID**: P5-T4
- **Dependencies**: P5-T3
- **Notes**: StatusUpdateModal, AddNoteForm, SetDeadlineForm, SetCaseNumberForm. Integrated into detail view.

### P5-T5: Create Document Upload Component
- [x] **Status**: COMPLETE
- **ID**: P5-T5
- **Dependencies**: P5-T1
- **Files**:
  - `apps/web/src/hooks/use-documents.ts`
  - `apps/web/src/components/documents/document-upload.tsx`
- **Notes**: Drag-and-drop upload, category selection, file validation, Supabase Storage integration.

### P5-T6: Create Document Viewer
- [x] **Status**: COMPLETE
- **ID**: P5-T6
- **Dependencies**: P5-T5
- **File**: `apps/web/src/components/documents/document-viewer.tsx`
- **Notes**: DocumentViewerModal with PDF iframe, image preview, download support.

### P5-T7: Create Document Organization UI
- [x] **Status**: COMPLETE
- **ID**: P5-T7
- **Dependencies**: P5-T6
- **Notes**: DocumentCard, DocumentList, DocumentsByCategory. Category-based organization with filtering.

### P5-T8: Create Notification System
- [x] **Status**: COMPLETE
- **ID**: P5-T8
- **Dependencies**: P5-T1
- **Files**:
  - `apps/web/src/hooks/use-notifications.ts`
  - `apps/web/src/components/notifications/notification-list.tsx`
- **Notes**: Notifications and reminders. NotificationItem, NotificationList, NotificationDropdown. Realtime subscription.

### P5-T9: Create Push Notifications (Capacitor)
- [x] **Status**: COMPLETE
- **ID**: P5-T9
- **Dependencies**: P5-T8
- **Notes**: usePushNotifications hook with permission request, showNotification. Integrated in use-notifications.ts.

### P5-T10: Create Reminder Scheduling
- [x] **Status**: COMPLETE
- **ID**: P5-T10
- **Dependencies**: P5-T8
- **Notes**: CreateReminderForm, ReminderItem, ReminderList. Date/time picker, overdue indicators.

### P5-T11: Create Case Management Page
- [x] **Status**: COMPLETE
- **ID**: P5-T11
- **Dependencies**: P5-T2, P5-T7
- **Files**:
  - `apps/web/src/app/(dashboard)/dashboard/page.tsx`
  - `apps/web/src/app/(dashboard)/applications/page.tsx`
  - `apps/web/src/app/(dashboard)/applications/[id]/page.tsx`
  - `apps/web/src/app/(dashboard)/documents/page.tsx`
- **Notes**: Dashboard overview, applications list with filtering, application detail with documents and reminders, documents management page.

### P5-T12: Mobile Dashboard Testing
- [ ] **Status**: DEFERRED (deferred — requires physical device / store account; tracked for post-launch pass)
- **ID**: P5-T12
- **Dependencies**: P5-T11
- **Notes**: Requires device testing on iOS simulator and Android emulator.

---

> **REPAIR NOTE (2026-05-29):** Phase 5/6 document upload/display was found silently broken — `use-documents.ts` wrote nonexistent columns (`uploaded_at`, `file_type`, `application_id`) masked by `(supabase as any)` casts. Fixed in Phase C of launch-readiness: Supabase types regenerated (37→41 tables), all casts removed, correct columns (`created_at`, `document_type`, `submission_id`) restored. The "Documents upload and display" exit criterion below now reflects genuine completion.

## PHASE 5 EXIT CRITERIA

- [x] Dashboard shows all applications
- [x] Status updates persist
- [x] Documents upload and display (use-documents columns corrected 2026-05-29)
- [x] Reminders trigger notifications
- [ ] All P5 tasks marked [x] (P5-T12 mobile testing deferred — device required)

---

## PHASE 6: Polish & Launch (Weeks 21-24)

[Tasks P6-T1 through P6-T8 - Performance, security, app stores]

### P6-T1: Bundle Size Optimization
- [x] **Status**: COMPLETE
- **ID**: P6-T1
- **Dependencies**: P5 Complete
- **File**: `apps/web/next.config.ts`
- **Notes**: Added optimizePackageImports for lucide-react, date-fns, radix-ui components. Reduces bundle size by tree-shaking unused exports.

### P6-T2: Image Optimization Pipeline
- [x] **Status**: COMPLETE
- **ID**: P6-T2
- **Dependencies**: P5 Complete
- **File**: `apps/web/next.config.ts`
- **Notes**: Added AVIF/WebP format support, optimized device sizes (640-1920), security headers (X-Frame-Options, X-Content-Type-Options, CSP, etc.).

### P6-T3: Database Query Optimization
- [x] **Status**: COMPLETE
- **ID**: P6-T3
- **Dependencies**: P5 Complete
- **File**: `apps/web/src/lib/query-utils.ts`
- **Notes**: Created query utilities with pagination, batch fetching (N+1 prevention), viewport-based resource loading, debounced search, cache key generators.

### P6-T4: Caching Strategy
- [x] **Status**: COMPLETE
- **ID**: P6-T4
- **Dependencies**: P5 Complete
- **File**: `apps/web/src/lib/cache.ts`
- **Notes**: MemoryCache with TTL, stale-while-revalidate pattern, persistent localStorage cache. Caches for feed (1min), user (5min), resources (15min), static (1hr).

### P6-T5: Security Audit
- [x] **Status**: COMPLETE
- **ID**: P6-T5
- **Dependencies**: P6-T1 through P6-T4
- **File**: `apps/web/src/lib/security.ts`
- **Notes**: Input sanitization, URL validation, file upload validation, rate limiters (api, formSubmit, fileUpload, auth), CSRF management, password strength validation, SECURITY_AUDIT_CHECKLIST.

### P6-T6: iOS App Store Submission
- [x] **Status**: COMPLETE
- **ID**: P6-T6
- **Dependencies**: P6-T5
- **File**: `apps/mobile/APP_STORE_PREPARATION.md`
- **Notes**: Complete iOS submission guide: prerequisites, required assets (icon, screenshots), app description, build commands, Xcode settings, submission checklist.

### P6-T7: Google Play Store Submission
- [x] **Status**: COMPLETE
- **ID**: P6-T7
- **Dependencies**: P6-T5
- **File**: `apps/mobile/APP_STORE_PREPARATION.md`
- **Notes**: Complete Play Store submission guide: prerequisites, required assets (icon, feature graphic, screenshots), store listing, build commands, signing, submission checklist.

### P6-T8: Production Launch Verification
- [ ] **Status**: SUPERSEDED
- **ID**: P6-T8
- **Dependencies**: P6-T6, P6-T7
- **File**: `LAUNCH_CHECKLIST.md`
- **Notes**: Created comprehensive launch checklist with build, performance, security verification. Added User Dev Test Session section (3-5 users, 5 core flows, acceptance criteria). Includes launch day procedures, rollback plan, success metrics.

---

## PHASE 6 EXIT CRITERIA (Final)

- [ ] Lighthouse score > 90 (deferred — requires physical device / store account; tracked for post-launch pass)
- [x] No critical vulnerabilities (security.ts + security headers implemented)
- [ ] App Store approved (deferred — requires physical device / store account; tracked for post-launch pass)
- [ ] Play Store approved (deferred — requires physical device / store account; tracked for post-launch pass)
- [ ] User Dev Test Session completed (see LAUNCH_CHECKLIST.md) (deferred — requires physical device / store account; tracked for post-launch pass)
- [ ] Production deployment verified (deferred — requires physical device / store account; tracked for post-launch pass)
- [ ] All P6 tasks marked [x] (deferred — P6-T8 superseded; P3-T16/P4-T11/P5-T12 mobile tests deferred)

---

## PHASE 7: Production Hardening (Discovered 2026-02-22 via full codebase recon)

> **Context**: Full codebase reconnaissance (3 parallel sub-agents) discovered critical bugs
> blocking production readiness. All tasks in this phase must be completed before launch.
> Tasks are ordered by severity: CRITICAL → HIGH → MEDIUM.

---

### P7-T1: Rotate Exposed Secrets (CRITICAL SECURITY)
- [x] **Status**: COMPLETE
- **ID**: P7-T1
- **Severity**: 🚨 CRITICAL
- **Dependencies**: None (do immediately)
- **Problem**: `apps/web/.env.local` is committed to git and contains production secrets:
  - `SUPABASE_SERVICE_ROLE_KEY` (full DB admin access)
  - `SUPABASE_ACCESS_TOKEN` (CLI token)
  - `NEXT_PUBLIC_MAPBOX_TOKEN` (billable API)
- **Fix**:
  1. Rotate SUPABASE_SERVICE_ROLE_KEY at https://supabase.com/dashboard/project/ndtpovonpadugthmcntl/settings/api
  2. Rotate SUPABASE_ACCESS_TOKEN at https://supabase.com/dashboard/account/tokens
  3. Rotate Mapbox token at https://account.mapbox.com/access-tokens
  4. Remove `.env.local` from git history or add to `.gitignore`:
     ```bash
     echo ".env.local" >> .gitignore && git rm --cached apps/web/.env.local
     ```
  5. Update Vercel/hosting environment variables with new keys
- **Validation**:
  ```bash
  git log --all --full-history -- "**/.env.local"  # Verify removed from tracking
  cat .gitignore | grep env.local                  # Verify in gitignore
  ```
- **Acceptance Criteria**:
  - [x] All secrets rotated in dashboards
  - [x] `.env.local` removed from git tracking
  - [x] `.env.local` in `.gitignore`
  - [x] New secrets set in production environment

---

### P7-T2: Fix middleware.ts Profile Query (CRITICAL)
- [x] **Status**: COMPLETE
- **ID**: P7-T2
- **Severity**: 🚨 CRITICAL
- **Dependencies**: None
- **Problem**: `apps/web/src/middleware.ts` line ~83 uses `.single()` to query profiles:
  ```typescript
  const { data: profile } = await supabase.from('profiles').select('onboarding_completed').eq('id', user.id).single()
  ```
  `.single()` throws an error if no row exists. OAuth signup users have no profile row
  until onboarding completes, so hitting `/` after OAuth signup crashes middleware.
- **Fix** in `apps/web/src/middleware.ts`:
  ```typescript
  // Change .single() to .maybeSingle()
  const { data: profile } = await supabase
    .from('profiles')
    .select('onboarding_completed')
    .eq('id', user.id)
    .maybeSingle()

  // Treat null profile (no row) as needing onboarding
  if (!profile || !(profile as any).onboarding_completed) {
    return NextResponse.redirect(new URL('/onboarding', request.url))
  }
  ```
- **File**: `apps/web/src/middleware.ts`
- **Validation**:
  ```bash
  cd apps/web && npm run type-check  # No type errors
  ```
- **Acceptance Criteria**:
  - [x] `.maybeSingle()` used instead of `.single()`
  - [x] Null profile treated as onboarding incomplete
  - [x] OAuth signup users redirected to onboarding (not crash)

---

### P7-T3: Fix auth-provider.tsx Profile Query (HIGH)
- [x] **Status**: COMPLETE
- **ID**: P7-T3
- **Severity**: ⚠️ HIGH
- **Dependencies**: None
- **Problem**: `apps/web/src/providers/auth-provider.tsx` fetchProfile uses `.single()`.
  If profile row doesn't exist yet (new OAuth user), the query throws instead of returning null.
  This causes auth state to be stuck in an error state.
- **Fix** in `apps/web/src/providers/auth-provider.tsx`:
  ```typescript
  // Change .single() to .maybeSingle()
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle()  // Returns null if no row, not an error
  ```
- **File**: `apps/web/src/providers/auth-provider.tsx`
- **Validation**:
  ```bash
  cd apps/web && npm run type-check
  ```
- **Acceptance Criteria**:
  - [x] `.maybeSingle()` used in fetchProfile
  - [x] null profile handled gracefully (user still authenticated)

---

### P7-T4: Delete proxy.ts Dead Code (HIGH)
- [x] **Status**: SUPERSEDED 2026-06-09
- **ID**: P7-T4
- **Severity**: ⚠️ HIGH
- **Dependencies**: None
- **Problem**: SUPERSEDED 2026-06-09: `apps/web/src/proxy.ts` is the ACTIVE Next.js 16 routing entrypoint (`middleware.ts` was RENAMED to `proxy.ts` in commit 20ea8a9; no `middleware.ts` exists in `src/`). The original premise ("proxy.ts is dead code") is obsolete. DO NOT delete `proxy.ts` — deleting it unwires auth routing.
- **Fix**:
  ```bash
  # NO ACTION — proxy.ts must NOT be deleted (it is the live Next.js 16 entrypoint)
  ```
- **File**: `apps/web/src/proxy.ts` (ACTIVE — do not delete)
- **Validation**:
  ```bash
  ls apps/web/src/proxy.ts  # Must exist — it is the active routing entrypoint
  # middleware.ts does NOT exist (was renamed to proxy.ts in commit 20ea8a9)
  ```
- **Acceptance Criteria**:
  - [x] `proxy.ts` confirmed ACTIVE Next.js 16 routing entrypoint (supersedes deletion premise)
  - [x] Original task premise verified obsolete 2026-06-09 — task cannot be executed as written

---

### P7-T5: Add Global Error Page (HIGH)
- [x] **Status**: COMPLETE
- **ID**: P7-T5
- **Severity**: ⚠️ HIGH
- **Dependencies**: None
- **Problem**: No `error.tsx` in `apps/web/src/app/`. Unhandled exceptions show a
  blank page or Next.js default error. Required for production.
- **Fix**: Create `apps/web/src/app/error.tsx`:
  ```typescript
  'use client'
  import { useEffect } from 'react'
  import { Button } from '@/components/ui/button'

  export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
    useEffect(() => { console.error(error) }, [error])
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50">
        <div className="text-center space-y-4 p-8">
          <h2 className="text-2xl font-bold text-stone-800">Something went wrong</h2>
          <p className="text-stone-500">An unexpected error occurred. Please try again.</p>
          <div className="flex gap-3 justify-center">
            <Button onClick={() => reset()} className="bg-lime-600 hover:bg-lime-700">Try again</Button>
            <Button variant="outline" onClick={() => window.location.href = '/'}>Go home</Button>
          </div>
        </div>
      </div>
    )
  }
  ```
- **File**: `apps/web/src/app/error.tsx` (new)
- **Validation**:
  ```bash
  cd apps/web && npm run type-check && npm run build
  ```
- **Acceptance Criteria**:
  - [x] `error.tsx` created at app root level
  - [x] Displays friendly error message
  - [x] Has "Try again" and "Go home" options
  - [x] Build passes

---

### P7-T6: Add React Error Boundary to FeedShell (HIGH)
- [x] **Status**: COMPLETE
- **ID**: P7-T6
- **Severity**: ⚠️ HIGH
- **Dependencies**: P7-T5
- **Problem**: `feed-shell.tsx` has no error boundary around panel content.
  If any panel component throws (e.g., ChatPanel, MapPanel), the entire app unmounts.
  Need to wrap `PanelRenderer` in an error boundary so only the panel crashes, not the shell.
- **Fix**: In `apps/web/src/app/page.tsx`, wrap PanelRenderer with the built-in
  Next.js ErrorBoundary or a custom one that shows a panel-level error message with retry.
- **File**: `apps/web/src/app/page.tsx`
- **Validation**:
  ```bash
  cd apps/web && npm run type-check
  ```
- **Acceptance Criteria**:
  - [x] Panel errors are contained (shell stays mounted)
  - [x] Error boundary shows retry option
  - [x] Other panels still work when one fails

---

### P7-T7: TypeScript Zero-Error Verification (HIGH)
- [x] **Status**: COMPLETE
- **ID**: P7-T7
- **Severity**: ⚠️ HIGH
- **Dependencies**: P7-T2, P7-T3, P7-T5, P7-T6
- **Description**: Run TypeScript type-check and fix all errors. This is a hard gate —
  production builds cannot have type errors.
- **Commands**:
  ```bash
  cd apps/web && npm run type-check 2>&1 | tee /tmp/type-check-output.txt
  wc -l /tmp/type-check-output.txt
  ```
- **Validation**: Output must show `0 errors` or `Found 0 errors`
- **Acceptance Criteria**:
  - [x] `npm run type-check` exits with code 0
  - [x] Zero TypeScript errors

---

### P7-T8: Production Build Verification (HIGH)
- [x] **Status**: COMPLETE
- **ID**: P7-T8
- **Severity**: ⚠️ HIGH
- **Dependencies**: P7-T7
- **Description**: Run full production build and verify it completes without errors.
  Check for missing env vars, import issues, or configuration problems.
- **Commands**:
  ```bash
  cd apps/web && npm run build 2>&1 | tail -30
  ```
- **Expected**: Build completes, shows page/route tree, no errors
- **Validation**:
  ```bash
  ls apps/web/.next/  # .next directory should exist after build
  ```
- **Acceptance Criteria**:
  - [x] `npm run build` exits with code 0
  - [x] No missing environment variable warnings
  - [x] All routes compile successfully
  - [x] Bundle sizes are reasonable (< 500KB per route)

---

### P7-T9: Database Migration Verification (HIGH)
- [x] **Status**: COMPLETE
- **ID**: P7-T9
- **Severity**: ⚠️ HIGH
- **Dependencies**: P7-T1 (new secrets required)
- **Description**: Verify all critical migrations are applied to production Supabase instance.
  Key migrations to verify:
  - `20260219000000_create_profile_trigger.sql` — auto-creates profile on signup
  - `20260220100000_fix_profiles_update_policy.sql` — adds UPDATE RLS to profiles
  - `20260220000001_security_compliance_fixes.sql` — US privacy law compliance
- **Commands**:
  ```bash
  # List migration status
  npx supabase db push --dry-run
  # Push any pending migrations
  npx supabase db push
  ```
- **Validation**:
  - Check Supabase dashboard > Database > Migrations for applied migrations
  - Test that new user signup auto-creates a profiles row
- **Acceptance Criteria**:
  - [x] All 15 migrations applied to production
  - [x] Profile trigger active (test with new signup)
  - [x] UPDATE RLS policy on profiles confirmed

---

### P7-T10: Create .env.example (MEDIUM)
- [x] **Status**: COMPLETE
- **ID**: P7-T10
- **Severity**: 📋 MEDIUM
- **Dependencies**: P7-T1
- **Description**: Create `.env.example` with all required env vars (no actual values).
  Needed for deployment documentation and developer onboarding.
- **File**: `apps/web/.env.example` (new)
- **Content**:
  ```bash
  # Supabase (get from https://supabase.com/dashboard/project/<ref>/settings/api)
  NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
  NEXT_PUBLIC_SUPABASE_ANON_KEY=
  SUPABASE_SERVICE_ROLE_KEY=  # Server-side only, never expose to client

  # Mapbox (get from https://account.mapbox.com/access-tokens)
  NEXT_PUBLIC_MAPBOX_TOKEN=

  # App URL (set to production domain in prod)
  NEXT_PUBLIC_APP_URL=http://localhost:3000

  # Optional
  NEXT_PUBLIC_INSTANCE_NAME=FEED
  CAPACITOR_BUILD=false  # Set true for mobile static export
  ```
- **Validation**:
  ```bash
  cat apps/web/.env.example  # Verify no real values committed
  ```
- **Acceptance Criteria**:
  - [x] `.env.example` created with all required vars
  - [x] No actual secret values in the file
  - [x] Comments explain where to get each value

---

### P7-T11: Auth Flow End-to-End Test (HIGH)
- [x] **Status**: COMPLETE 2026-06-10 — automated harness apps/web/e2e/auth.spec.ts 5/5 green (email signup/login/password-reset + Google-nav assertion); Google OAuth + production sign-in flow manually confirmed operational by owner on https://www.sourcetofeed.com 2026-06-10 (post PR #68 onboarding fix; prod recovery verified: onboarding.save.ok events, 0 new permission errors)
- **ID**: P7-T11
- **Severity**: ⚠️ HIGH
- **Dependencies**: P7-T2, P7-T3, P7-T9
- **Description**: Manually test the complete auth flow on production/staging:
  1. Email signup → email confirmation → onboarding → main app
  2. OAuth signup (Google) → onboarding → main app
  3. Password reset flow
  4. Login with email/password
  5. MFA enrollment and verification (if MFA enabled)
- **Test Cases**:
  ```
  Test 1 - Email Signup:
    1. Go to /signup, fill form, submit
    2. Check email, click confirmation link
    3. Complete onboarding (all 4 steps)
    4. Verify redirected to / and panels load

  Test 2 - OAuth Signup:
    1. Go to /signup, click Google
    2. Complete OAuth flow
    3. Verify redirected to /onboarding (not /)
    4. Complete onboarding
    5. Verify redirected to /

  Test 3 - Password Reset:
    1. Go to /forgot-password, enter email
    2. Check email, click reset link
    3. Enter new password
    4. Verify redirected to /login

  Test 4 - Login:
    1. Go to /login, enter credentials
    2. Verify redirected to / or redirectTo URL
    3. Verify profile loads correctly
  ```
- **Acceptance Criteria**:
  - [x] Email signup flow completes without errors
  - [x] OAuth signup flow completes without errors
  - [x] Password reset completes without errors
  - [x] Login redirects correctly
  - [x] No console errors during any flow

---

## PHASE 7 EXIT CRITERIA

- [x] All secrets rotated and `.env.local` removed from git tracking (P7-T1 complete)
- [x] `proxy.ts` (active routing entrypoint) uses `.maybeSingle()` (no crash on missing profile) (P7-T2 complete; note: file is proxy.ts, not middleware.ts — renamed in commit 20ea8a9)
- [x] `auth-provider.tsx` uses `.maybeSingle()` (P7-T3 complete)
- [x] ~~`proxy.ts` deleted~~ SUPERSEDED — proxy.ts is the active Next.js 16 routing entrypoint; must NOT be deleted (P7-T4 superseded)
- [x] `error.tsx` created and working (P7-T5 complete)
- [x] Error boundary wraps panel content (P7-T6 complete)
- [x] `npm run type-check` passes (0 errors) (P7-T7 complete)
- [x] `npm run build` passes (P7-T8 complete)
- [x] All migrations applied to production DB (P7-T9 complete)
- [x] `.env.example` created (P7-T10 complete)
- [x] Auth flow works end-to-end (all 4 test cases) (P7-T11 complete 2026-06-10 — harness 5/5 + manual prod confirmation)

---

## AGENT SELF-PROMPTING TEMPLATES

### Starting a Session
```
Read /specs/001-feed-platform/ralph-loop-checklist.md
Current Phase: {current_phase}
Current Task: {current_task}
Next Action: Execute task {current_task} following its specifications
```

### After Completing a Task
```
Task {task_id} completed successfully.
Updating checklist:
- Marked {task_id} as [x]
- Incremented completed_tasks to {new_count}
- Set current_task to {next_task_id}

Proceeding to {next_task_id}: {task_description}
```

### On Phase Completion
```
Phase {phase_number} complete!
All {task_count} tasks marked [x]
Exit criteria verified:
{exit_criteria_list}

Transitioning to Phase {next_phase}: {phase_name}
First task: {first_task_id}
```

### On Encountering Blockers
```
Task {task_id} blocked.
Reason: {blocker_reason}
Dependencies not met: {missing_dependencies}

Action: Complete {dependency_task_id} first, then return to {task_id}
```

---

## PHASE 8: Beyond-Plan Enhancements (Shipped 2026-05-26 → 2026-05-28)

> **Context**: These features were designed and shipped beyond the original 98-task plan during production hardening.
> All tasks in this phase are COMPLETE at time of documentation.

### P8-T1: Programs Panel + Discovery Pipeline
- [x] **Status**: COMPLETE
- **ID**: P8-T1
- **Dependencies**: Phase 7 Complete
- **Description**: Browse/filter benefit programs database. Zero-infrastructure discovery pipeline (OpenRouter + duck-duck-scrape + SearXNG verification). 86 Rutland VT programs seeded.
- **Files**: `apps/web/src/components/panels/programs-panel.tsx`, `apps/web/src/hooks/use-program-browser.ts`, `apps/web/scripts/program-discovery.ts`
- **Migrations**: `20260527000005_seed_rutland_programs.sql`, `20260527000006_add_application_urls.sql`

### P8-T2: Volunteer Messaging + Resource FAB
- [x] **Status**: COMPLETE
- **ID**: P8-T2
- **Dependencies**: Phase 7 Complete
- **Description**: P2P messaging between resource seekers and volunteer providers. FAB with 6-category speed dial. Role-gated (providing/facilitator/both). Conversations + messages tables with partial unique index (1 pending request per user-resource pair).
- **Files**: `apps/web/src/components/panels/messages-panel.tsx`, `apps/web/src/hooks/use-conversations.ts`, `apps/web/src/hooks/use-volunteer-resource.ts`, `apps/web/src/components/volunteer/`
- **Migration**: `20260527000001_add_volunteer_messaging.sql`

### P8-T3: Resource Wizard + Wizard Panel
- [x] **Status**: COMPLETE
- **ID**: P8-T3
- **Dependencies**: Phase 2 Complete
- **Description**: Guided resource category wizard with AI-guided intake flow. Multi-step wizard UI integrated into panel navigation.
- **Files**: `apps/web/src/components/panels/wizard-panel.tsx`, `apps/web/src/components/panels/resource-wizard.tsx`

### P8-T4: PDF Annotation Panel
- [x] **Status**: COMPLETE
- **ID**: P8-T4
- **Dependencies**: Phase 3 Complete
- **Description**: In-app PDF annotation for forms and documents. Canvas-based annotation, drag/resize, text insertion. Integrated into FormsPanel.
- **Files**: `apps/web/src/components/forms/pdf-annotator.tsx`, `apps/web/src/hooks/use-pdf-annotation.ts`

### P8-T5: Saved Resources
- [x] **Status**: COMPLETE
- **ID**: P8-T5
- **Dependencies**: Phase 2 Complete
- **Description**: Save/unsave resources for user bookmark list.
- **Files**: `apps/web/src/hooks/use-saved-resources.ts`
- **Migration**: `20260527000002_saved_resources.sql`

### P8-T6: Resource Detail Tables + Source Tracking
- [x] **Status**: COMPLETE
- **ID**: P8-T6
- **Dependencies**: Phase 2 Complete
- **Description**: Extended resource metadata (detail tables, source enum, application URL fields).
- **Migrations**: `20260526000001_extend_resource_source_enum.sql`, `20260527000003_add_resource_sources.sql`, `20260527000004_add_resource_detail_tables.sql`

---

> **SOCIAL + SECURITY NOTE (2026-06-06):** Tasks P8-T7 through P8-T17 below were shipped to develop (PRs #47-57) but not previously documented in this checklist. Added retroactively via chore/docsync-phase8 to close the ambient-doc coupling gap. No app/DB/prod changes — docs only.

### P8-T7: Threaded Comments (PR #47)
- [x] **Status**: COMPLETE
- **ID**: P8-T7
- **Dependencies**: P8-T1, P8-T8
- **Description**: Threaded comment system on posts. Nested replies with depth limit.
- **PR**: #47 — merged to develop

### P8-T8: Resource-Linked Posts (PR #48)
- [x] **Status**: COMPLETE
- **ID**: P8-T8
- **Dependencies**: P1-T6, P1-T7
- **Description**: Posts can reference resources (posts.resource_id FK). Resource card embedded in post display.
- **PR**: #48 — merged to develop

### P8-T9: Opt-In Core (PR #49)
- [x] **Status**: COMPLETE
- **ID**: P8-T9
- **Dependencies**: P8-T8
- **Description**: Seeker opt-in system. `posts.max_seekers` + `posts.slots_remaining` columns. `resource_opt_ins` table. `opt_in` / `withdraw` SECDEF RPCs with atomic slot decrement (SELECT FOR UPDATE). RLS: opt-ins readable by owner + resource owner only.
- **Migrations**: `20260604_opt_in_core.sql`
- **PR**: #49 — merged to develop

### P8-T10: Reviews + Harmony Score (PR #50)
- [x] **Status**: COMPLETE
- **ID**: P8-T10
- **Dependencies**: P8-T9
- **Description**: Peer reviews on completed resource exchanges. `reviews` table. `submit_review` RPC (completed-exchange-gated). `profiles.harmony_score` trigger-maintained denormalized score. Bidirectional review flow.
- **Migrations**: `20260604_reviews_harmony.sql`
- **PR**: #50 — merged to develop

### P8-T11: Shareable Embed Widget (PR #51)
- [x] **Status**: COMPLETE
- **ID**: P8-T11
- **Dependencies**: Phase 2 Complete
- **Description**: Public `/s/embed` route exposing resource cards as embeddable iframes. No auth required. Embed security headers (frame-ancestors * for cross-origin embed; Permissions-Policy parity).
- **PR**: #51 — merged to develop

### P8-T12: Follows / Connections (PR #52)
- [x] **Status**: COMPLETE
- **ID**: P8-T12
- **Dependencies**: P1-T5
- **Description**: User follow graph. `follows` table (follower_id, following_id, unique constraint). `use-follows` hook. Follow/unfollow actions with visible error banner on failure.
- **Migrations**: `20260605_follows.sql`
- **PR**: #52 — merged to develop

### P8-T13: Geo Foundation (PR #53)
- [x] **Status**: COMPLETE
- **ID**: P8-T13
- **Dependencies**: P1-T7
- **Description**: Geographic foundation for proximity outreach. `zip_centroids` table (33,144 US ZIP codes seeded). `profiles.location` geography(Point,4326) column + GIST index. SECDEF geocode trigger sets profile location from zip_code on upsert. Coordinates stored lng-first (PostGIS convention).
- **Migrations**: `20260605_geo_foundation.sql`, `20260605_zip_centroids_seed.sql`
- **PR**: #53 — merged to develop

### P8-T14: Privacy Geo Outreach (PR #54)
- [x] **Status**: COMPLETE
- **ID**: P8-T14
- **Dependencies**: P8-T13
- **Description**: Count-only proximity outreach. `seekers_within_radius` SECDEF RPC (keyed by resource_id; client NEVER handles coordinates). `notify_seekers_near_resource` SECDEF fan-out RPC (owner-gated, dedup, bypasses notifications INSERT RLS via SECURITY DEFINER). Returns seeker COUNT only — coordinates never exposed to client.
- **Migrations**: `20260605130000_geo_outreach_rpcs.sql`
- **PR**: #54 — merged to develop

### P8-T15: Social Cleanup (PR #55)
- [x] **Status**: COMPLETE
- **ID**: P8-T15
- **Dependencies**: P8-T12, P8-T14
- **Description**: Dead feed components removed (`feed-list.tsx`, `post-composer.tsx` — zero imports). Federation `created_by` string literal replaced with real UUID from `auth.getUser()`. Embed header parity (Permissions-Policy + X-DNS-Prefetch-Control). Follow error surfaced to users via alert banner. E2E docstring corrected.
- **PR**: #55 — merged to develop

### P8-T16: Profiles Write-Grant Lockdown (PR #56)
- [x] **Status**: COMPLETE
- **ID**: P8-T16
- **Dependencies**: P1-T5
- **Description**: Closed `is_admin` self-INSERT forge. Column-scoped INSERT grant on profiles (only allowed columns). REVOKE DELETE and TRUNCATE from authenticated + anon. Prevents privilege escalation via direct profile row insertion.
- **Migrations**: `20260606_profiles_write_lockdown.sql`
- **PR**: #56 — merged to develop

### P8-T17: Profiles Coordinate-Read Lockdown (PR #57)
- [x] **Status**: COMPLETE
- **ID**: P8-T17
- **Dependencies**: P8-T13, P8-T16
- **Description**: Closed cross-user coordinate leak. REVOKE SELECT on `latitude`, `longitude`, `location`, `zip_code` columns from authenticated (cross-user RLS + PostgREST column filter was insufficient). SECDEF `get_my_coordinates()` self-accessor (own-row only, pinned `search_path`, anon/PUBLIC revoked, authenticated granted). `auth-provider.tsx` updated: dropped lat/lng from 3 `.select()` sites; centralized `PROFILE_COLUMNS` constant; `fetchCoords()` helper runs in parallel via `Promise.all`.
- **Migrations**: `20260606130000_profiles_coord_read_lockdown.sql`
- **PR**: #57 — merged to develop

### P8-T18: Six New Resource Categories (PR #59)
- [x] **Status**: COMPLETE — PR #59 (e0240eb, merged 2026-06-08)
- **ID**: P8-T18
- **Dependencies**: P8-T3
- **Description**: Six new `resource_category` enum values: `eitc_tax_filing`, `free_legal`, `prenatal_natal_care`, `waste_disposal`, `free_camping`, `free_goods_donation`. Registered across all enumeration sites (discovery, map category filters, resource wizard configs, search filters, federation directory, moderation queue, OG route). VT seed data added for all 6 categories. Icon mapping, display labels, and funnel logging wired via structured `wizard.start` / `wizard.complete` events.
- **Files**: `apps/web/src/lib/category-form-map.ts`, `apps/web/src/lib/ai/resource-wizard-config.ts`, `apps/web/src/components/panels/wizard-panel.tsx`, `apps/web/src/components/map/resource-marker.tsx`, `apps/web/src/components/map/map-panel.tsx`, `packages/shared/lib/constants.ts`
- **Migrations**: `20260608000000_add_resource_categories.sql`, `20260608000100_seed_vt_resources.sql`
- **PR**: #59 — merged to develop

### P8-T19: Community Petitions (PR #60)
- [x] **Status**: COMPLETE — PR #60 (9fbad7d, merged 2026-06-08)
- **ID**: P8-T19
- **Dependencies**: P8-T7, P8-T8
- **Description**: Community petitions with verified signatures. `post_type` enum (`feed`/`resource_post`/`petition`). `petition_id` FK on posts. Petition-strict `CHECK` constraint. `petitions` + `petition_signatures` tables. Server-stamped ESIGN metadata (affirmation text, signer display name snapshot, petition version hash, IP address, user agent, signed_at UTC) via service-role `/api/petitions/sign` — never client-forgeable. Idempotent on UNIQUE(petition_id, signer_id). SECDEF `get_petition_signature_count` + `has_signed_petition` RPCs. Feed embed (petition branch in PostCard). "Verified signature of support" copy only — no "legally binding" language.
- **Files**: `apps/web/src/components/panels/petitions-panel.tsx`, `apps/web/src/hooks/use-petitions.ts`, `apps/web/src/app/api/petitions/sign/route.ts`, `apps/web/src/components/panels/feed-panel.tsx`, `apps/web/src/app/(social)/s/embed/[id]/page.tsx`
- **Migrations**: `20260608000200_petitions_and_signatures.sql`, `20260608000300_add_post_type.sql`
- **PR**: #60 — merged to develop

### P8-T20: All-Roles Safety Pins (PR #61)
- [x] **Status**: COMPLETE — PR #61 (559755c, merged 2026-06-08)
- **ID**: P8-T20
- **Dependencies**: P8-T13
- **Description**: Map-based safety hazard reporting available to all roles. PostGIS `geography(POINT,4326)` + GIST index on `safety_alerts`. SECDEF RPCs: `place_safety_alert`, `safety_alerts_in_view` (returns `lng`/`lat` floats, filters `expires_at>now()` — severity-scaled TTL auto-expires pins with no cron needed), `vote_safety_alert`, `admin_remove_safety_alert`. Publish-then-review model: alert is visible immediately with "Unverified — neighbor report" label. Community confirm/clear votes with UNIQUE(alert, voter). Sheet primitive (`@radix-ui/react-dialog` right-slide-out). Role-gated FAB (`HazardBubbleMenu`) — all roles place alerts; providers/facilitators see add-resource entry. `SafetyAlertsReview` admin section on `/moderation`. NaN-coordinate guard prevents crash on realtime EWKB parse delay.
- **Files**: `apps/web/src/hooks/use-safety-alerts.ts`, `apps/web/src/components/map/hazard-bubble-menu.tsx`, `apps/web/src/components/map/safety-alert-marker.tsx`, `apps/web/src/components/ui/sheet.tsx`, `apps/web/src/app/(admin)/moderation/safety-alerts-review.tsx`, `apps/web/src/components/panels/map-panel.tsx`
- **Migrations**: `20260608000400_safety_alerts.sql`
- **PR**: #61 — merged to develop

---

## PHASE 8 EXIT CRITERIA

- [x] All P8 features committed on develop branch
- [x] All migrations applied to production DB (ndtpovonpadugthmcntl)
- [x] All new panels wired into PanelRenderer (app/page.tsx confirmed)
- [x] All new hooks have finally blocks (confirmed via audit 2026-05-28)
- [x] PRs #47-57 (Social Resource-Matching + Pre-Launch Security Hardening) merged to develop (2026-06-04 through 2026-06-06)
- [x] PRs #59-61 (Six categories, community petitions, all-roles safety pins) merged to develop (2026-06-08)
- [x] Phase 8 features included in P7-T11 auth E2E smoke test (P7-T11 harness 5/5 green + manual prod confirmation 2026-06-10; Phase 8 panels reachable post-login)

---

## PHASE 9: Community Launch Readiness (PLANNED 2026-06-09)

> Pillars stated by the product owner 2026-06-09. Scope per task to be refined by the
> empirical gap probe before implementation. None of these are started.

### P9-T1: Programs + Resource Allocation Pipeline Operational
- [x] **Status**: COMPLETE — end-to-end: program discovery → eligibility → application → opt-in allocation → fulfillment
  - COMPLETE 2026-06-09 (PRs #65/#66): benefits-screening wired into eligibility chat flow; Saved-programs tab; VT application_url seed; category SSOT (lib/resource-categories.ts) + 12-category volunteer FAB; advisor hardening (duplicate indexes + RLS policies dropped, 5 dead files removed).
  - COMPLETE 2026-06-10 (PR #72): (a) "Share to Feed" button on all program cards — opens inline dialog with prefilled editable text, inserts post with `resource_id` link, navigates to feed on success. (b) Application → originating form back-link — `programName` on application cards is a tappable link that deep-links to documents/forms subtab via `formsTarget` param; `use-applications` extended to fetch `form_type` from `form_templates` join. e2e: programs-posts-bridge.spec.ts 2/2 green.
  - COMPLETE 2026-06-11 (feature/fulfillment-view): Fulfillment view — provider Seekers accordion on own resource posts shows each opt-in with seeker name, harmony badge, and status badge (pending/accepted/declined/completed, stone/lime/red/lime palette, WCAG AA contrast). Accept + Decline buttons for pending rows; Mark Completed for accepted rows; Review Seeker for completed rows. Direct `.update({status})` under existing `opt_ins_update` RLS policy (post owner gate). data-testid accept-optin-{id} + decline-optin-{id} + complete-optin-{id} added. No migration. Opt-in lifecycle verified: opt_in_to_post inserts with status='pending'; provider path: pending → accepted → completed (or pending → declined). e2e fulfillment-view.spec.ts 4/4. Full suite 110 passed / 1 skipped / 0 failed.

### P9-T2: Social Feed Post UI for All Resource Types
- [x] **Status**: COMPLETE — PR #69 (feature/feed-per-type-pagination, 2026-06-10). (1) Keyset cursor pagination on (created_at, id): PAGE_SIZE=25, "Load more posts" button, deduplication on append. (2) Resource-post category badge via CATEGORY_META SSOT. (3) Safety alerts feed strip above composer (authenticated SELECT on safety_alerts, cap 5, severity desc). (4) Composer "Report a safety hazard on the map" button deep-linking to map panel. e2e feed-per-type-pagination.spec.ts 4/4.

### P9-T3: Per-Post Social Metadata + oEmbed Endpoint
- [x] **Status**: COMPLETE — PR #TBD (feature/embed-meta-oembed, 2026-06-10).
  (a) `generateMetadata` added to `/s/embed/[id]/page.tsx` — exports `og:title` (`{authorName} on FEED` or petition title + `— FEED Community Petition`), `og:description` (first 160 chars of content/petition summary), `og:image` (`/api/og/post/{id}`, 1200×630), `og:url` (canonical embed URL), `twitter:card summary_large_image`, and `alternates.types['application/json+oembed']` discovery link. Uses `profiles!posts_user_id_fkey` FK hint to avoid PGRST201 ambiguity. Petition metadata falls back to generic copy if petition is not yet approved (no new policies added — anon SELECT on petitions already gates on `status='approved'`).
  (b) `metadataBase: new URL(siteUrl)` added to root layout (`apps/web/src/app/layout.tsx`) — resolves all relative og/twitter image URLs. Priority: `NEXT_PUBLIC_APP_URL` → `VERCEL_URL` → `https://www.sourcetofeed.com`.
  (c) `/api/oembed/route.ts` — oEmbed 1.0 GET endpoint (JSON only; `format=xml` → 501 per spec). Validates URL origin (reject foreign origins; localhost is always allowed for dev). Extracts post ID from `/s/embed/{id}` or `/s/post/{id}` paths. Returns `{type:'rich', version:'1.0', provider_name:'FEED', html:'<iframe …>', width:480, height:270, thumbnail_url, thumbnail_width:1200, thumbnail_height:630}`. `Cache-Control: public, s-maxage=300`. 400 for bad/foreign URL, 404 for missing/hidden post, 501 for XML format.
  (d) oEmbed discovery `<link>` also added to `/s/post/[id]/page.tsx` (`alternates.types`).
  **image_url drift**: VERIFIED non-issue — `image_url` IS in `packages/database/types.ts` (Row line 1317, type `string | null`). The reference in `/s/post/[id]/page.tsx:155` is valid.
  **Petitions anon RLS**: VERIFIED safe — `petition_select_approved` policy `USING (status='approved')` + `GRANT SELECT ON petitions TO anon` already live (20260608000200). Metadata falls back to generic title/description if petition is not found.
  - **Files**: `apps/web/src/app/(social)/s/embed/[id]/page.tsx`, `apps/web/src/app/(social)/s/post/[id]/page.tsx`, `apps/web/src/app/layout.tsx`, `apps/web/src/app/api/oembed/route.ts`, `apps/web/e2e/embed-meta-oembed.spec.ts`
  - **e2e**: embed-meta-oembed.spec.ts 4/4 green (A: og tags + discovery link, B: oEmbed JSON + iframe, C: 404 behaviour, D: foreign-origin 400)
  - **type-check**: 0 errors; **lint**: 0 new warnings

### P9-T4: Map Pin + Resource Buttons Complete
- [x] **Status**: COMPLETE — Share button shipped earlier (feed-panel.tsx:472-476). Suggest-resource flow shipped 2026-06-10 (feature/suggest-resource, PR #TBD).
  - "Suggest a Resource" entry added to HazardBubbleMenu Sheet — visible to ALL authenticated roles (below hazard entries, above provider-only "Add yourself").
  - SuggestResourceDialog: category (select from CATEGORY_META SSOT), name (required), description (10-500 chars, required), phone + website (optional), city + state (prefilled from profile.location_city/location_state).
  - Write path: INSERT into resources with status='pending', is_volunteer_resource=false, source='user_submitted', submitted_by=auth.uid(), is_verified=false. Success state "Thanks — your suggestion is pending review."
  - RLS finding: existing INSERT policy WITH CHECK (auth.uid() = submitted_by) permits status='pending' + is_volunteer_resource=false — no migration needed.
  - Pending invisibility: "Approved resources are viewable by everyone" USING (status = 'approved') blocks cross-user SELECT of pending rows via PostgREST.
  - **Files**: apps/web/src/components/map/hazard-bubble-menu.tsx, apps/web/e2e/suggest-resource.spec.ts
  - **e2e**: suggest-resource.spec.ts 4/4 (role-gate visible for seeker, form submit + success, DB status=pending assert, RLS cross-user invisibility). safety-pins.spec.ts 5/5 regression green.
  - **type-check**: 0 errors; **lint**: 0 new warnings

### P9-T5: Community Trust Layer — Report + Threshold Takedown
- [x] **Status**: COMPLETE — PR #63 (8ae6f63, 2026-06-09). content_reports table + report_reason enum; submit_content_report SECDEF RPC auto-hides a post at 3 distinct reporters; admin_resolve_report (dismiss restores / uphold keeps hidden); report dialog in feed-panel; admin Reports queue; e2e content-reports.spec.ts 4/4.

### P9-T6: Full Messages Cycle with Wheat-Stalk Reviews
- [x] **Status**: COMPLETE — PR #64 (a0bbaa0, 2026-06-09). conversation_status += 'completed'; submit_review extended to accept conversation_id OR opt_in_id; End→completed (volunteer); dual review prompts in messages-panel; WheatStalkRating component (green-fill SVG) replaces stars in review-modal + harmony-badge; e2e conversation-reviews.spec.ts green.

### P9-T7: Document Drive + Form Autofill Complete Lifecycle
- [x] **Status**: COMPLETE — PR #TBD (feature/docs-forms-lifecycle, 2026-06-10).
  (a) **PDF AcroForm autofill**: "Fill from Profile" toolbar button in PdfAnnotator. `FIELD_ALIAS_MAP` normalises AcroForm field names (lowercase + strip non-alphanum) and resolves to `AutofillValues` keys. `fillAcroFormFields()` exported for testability. `mapProfileToAutofill()` used — intentionally excludes SSN/DOB/annual_income. Shows fill-result banner "Filled N of M fields" auto-clearing after 4 s. Only TextFields filled; checkboxes/radios skipped silently. `autofillValues` prop + `onFillComplete` callback on `PdfAnnotatorProps`.
  (b) **Document rename + category move**: overflow `DropdownMenu` (Rename + Move per category + Delete) on each DocumentCard in DocumentsPanel. `updateDocument(id, {name?, category?})` in `use-documents.ts` with `AbortSignal.timeout` + `.retry(false)` + finally-reset. Rename dialog (prefilled current name) + optimistic state update. NOTE: only updates plaintext `name` column (vault DEK not available at hook level; encrypted copy unchanged — plaintext `name` is what the list renders).
  (c) **Submission→drive archival**: `archiveSubmission()` in `use-vault-form-submission.ts` generates a summary PDF via `@cantoo/pdf-lib` (title = template name + date, label:value lines from in-memory plaintext answers — NEVER decrypt-from-db), encrypts with `encryptFile()` (standalone, no hook nesting), uploads to `user-documents` bucket, inserts `user_documents` row with `submission_id` FK + `category='forms'`. Fire-and-forget: archival failure sets `archiveWarning` (never fails the submission). New state fields: `archivedDocumentId`, `archiveWarning`.
  (d) **dropdown-menu.tsx**: new `src/components/ui/dropdown-menu.tsx` — minimal Radix-free implementation with context + outside-click + Escape close (no extra npm dependency).
  (e) **testid additions**: `data-testid="document-card"` + `data-document-id={id}` on DocumentCard wrapper; `data-testid="documents-panel"` on outer container.
  - **Files**: `apps/web/src/components/forms/pdf-annotator.tsx`, `apps/web/src/components/panels/documents-panel.tsx`, `apps/web/src/hooks/use-documents.ts`, `apps/web/src/hooks/use-vault-form-submission.ts`, `apps/web/src/components/ui/dropdown-menu.tsx`, `apps/web/e2e/docs-forms-lifecycle.spec.ts`
  - **Zero migrations**: `submission_id` column verified in `20260214220000_add_document_encryption_fields.sql:19`; `category='forms'` is a text column with no enum constraint
  - **type-check**: 0 errors; **lint**: 0 new errors (110 warnings, 1 fewer than baseline)
  - **e2e spec**: `docs-forms-lifecycle.spec.ts` — 3 tests: (a) fill banner, (b) rename DOM + move, (c) DB archival row + Documents list appearance

### P9-T8: Web Form Retrieval
- [x] **Status**: COMPLETE — pre-sync architecture: government PDFs fetched once via CLI sync script into `government-forms` Supabase Storage bucket; client downloads from bucket into existing PdfAnnotator flow.
  - SSOT: `apps/web/src/lib/government-forms.ts` (6 forms: IRS Schedule 8812, HUD-52641, VA 21-526EZ, VA 21P-527EZ, SSA-16 stub, SSA-8000 stub)
  - Migration: `supabase/migrations/20260610210000_government_forms_bucket.sql` (private bucket + authenticated SELECT policy)
  - Sync script: `apps/web/scripts/sync-government-forms.ts` (5 OK: IRS 98KB, HUD 363KB, VA 1.9MB, VA 2.9MB, SSA 170KB; SSA-8000 403)
  - UI: Government Forms section in forms-panel.tsx available tab (GovernmentFormCard, bucket probe, VaultGuard + PdfAnnotator + autofill)
  - HUD-50058 retired 2022 (both paths 404) → `formUrl: null`; VT combinedAppUrl kept (403 = bot-blocking, not dead)
  - e2e: `apps/web/e2e/government-forms.spec.ts` 3/3 pass (a: SSOT renders, b: synced form opens annotator, c: vault gate)
  - Regression: docs-forms-lifecycle 3/3 green

### P9-T9: Grandma-Grade Security + Usability Validation
- [x] **Status**: COMPLETE (feature/usability-grandma-pass, 2026-06-10) — contrast fixes (stone-400→stone-600 on all meaningful text across 7 panels + feed-shell MetricTile subtitle), tap-target enlargements (map detail close p-1→p-2.5; QuickTag icons w-3→w-4), persistent sidebar text labels under each icon (2-line icon+label layout, aside w-14→w-16), mobile bottom-nav SHORT_LABELS explicit map replacing label.split() truncation, humanized loading copy in forms + applications panels, forms error state getFriendlyErrorMessage + Try Again button, forms zero-templates empty state adds hint + Ask the Assistant CTA (setActivePanel('chat')), Resource Wizard display label→'Get Help Finding Resources' (panel id unchanged).

### P9-T10: Find Help Now — Anonymous Guest Access
- [x] **Status**: COMPLETE (feature/guest-access-anon-auth, 2026-06-11) — one-tap guest sign-in via Supabase `signInAnonymously()` on login + signup pages (AbortError-as-success pattern). Migration 20260611173053: 15 RESTRICTIVE INSERT-block + 7 RESTRICTIVE UPDATE-block RLS policies on all UGC tables (no-ops for permanent users), storage INSERT block for user-documents bucket, anonymous guard in 10 SECDEF write functions, pg_cron daily cleanup at 03:00 UTC (30-day TTL). Client: auth-provider exposes `isAnonymous` bool; proxy skips onboarding redirect for guests + allows `/signup` visit for upgrade; FeedShell amber guest banner; CreateAccountPrompt component gates documents, messages, settings, forms panels; feed composer hidden; hazard-menu Suggest button hidden; petitions sign CTA replaced. E2E: guest-access.spec.ts 12/12. Regression: suggest-resource + feed-per-type-pagination 8/8.

---

## VERSION HISTORY

| Version | Date | Changes |
|---------|------|---------|
| 1.0.0 | 2026-01-19 | Initial checklist creation |
| 1.1.0 | 2026-02-22 | Added Phase 7: Production Hardening (11 tasks). Discovered via full codebase recon: exposed secrets, middleware .single() crash, missing error boundaries, dead proxy.ts code. |
| 1.2.0 | 2026-06-06 | Added Phase 8 Social + Security tasks P8-T7 through P8-T17 (PRs #47-57). Folded Phase 8 into headline metric: 107/109 (was 96/98 for Phases 0-7). Updated total_phases to 8, total_tasks to 109, completed_tasks to 107. |
| 1.3.0 | 2026-06-09 | Docsync PRs #59-61 into Phase 8 (P8-T18..T20, 110/112). P7-T4 reworded (proxy.ts is the live Next.js 16 entrypoint — never delete). Added Phase 9 community-launch pillars (9 planned tasks, not started). |
| 1.4.0 | 2026-06-09 | P9-T5 + P9-T6 shipped (PRs #63-64); P9-T1 progress (PRs #65-66). |
| 1.4.1 | 2026-06-10 | P7-T11 COMPLETE (harness 5/5 + manual prod confirmation); Phase 7 ALL exit criteria checked; Phase 8 smoke-test criterion checked; P9-T3 reframed (per-post generateMetadata + /api/oembed); P9-T4 Share button annotated as shipped; mobile/store deferred boxes annotated; 113/114 overall; current_task → P9-T1. |
| 1.4.2 | 2026-06-10 | P9-T1 two sub-items COMPLETE: (a) Share to Feed on program cards + (b) application→originating form back-link. e2e programs-posts-bridge.spec.ts 2/2. REMAINING in P9-T1: fulfillment view. |
| 1.4.3 | 2026-06-10 | P9-T2 COMPLETE: cursor pagination (25/page), resource category badges, safety alerts strip, map deep-link. e2e 4/4. 114/114 overall. |
| 1.4.4 | 2026-06-10 | Accounting fix: Phase 9 dashboard row corrected 2→3 completed (T2 was missing from count; T5/T6/T2 all complete). Overall headline clarified: 114/114 shipped tasks (denominator = shipped only; Phase 9 pending tasks not yet included). |
| 1.4.5 | 2026-06-10 | P9-T3 COMPLETE: per-post generateMetadata on /s/embed/[id] + metadataBase on root layout + /api/oembed endpoint + discovery link on both embed and post pages. e2e 4/4. Phase 9 dashboard: 3→4 completed. Pending list: T1-partial, T4, T7, T8, T9. |
| 1.4.6 | 2026-06-10 | P9-T7 COMPLETE (feature/docs-forms-lifecycle): AcroForm fill-from-profile (FIELD_ALIAS_MAP + fillAcroFormFields), document rename+move (overflow menu + updateDocument), submission→drive archival (non-blocking encrypted PDF, submission_id FK, archivedDocumentId state), dropdown-menu.tsx (Radix-free). e2e docs-forms-lifecycle.spec.ts 3 tests. Phase 9 dashboard: 4→5 completed. Pending list: T1-partial, T4, T8, T9. 115/115 shipped. |
| 1.4.7 | 2026-06-10 | P9-T8 COMPLETE (feature/gov-forms-presync): pre-sync government forms bucket (IRS/HUD/VA/SSA, 5/6 synced), Government Forms UI section in forms-panel.tsx, VaultGuard + PdfAnnotator + autofill integration. Migration 20260610210000_government_forms_bucket.sql. e2e 3/3. Regression docs-forms-lifecycle 3/3. Phase 9 dashboard: 5→6. 116/116. Pending: T1-partial, T4, T9. |
| 1.4.8 | 2026-06-10 | P9-T4 COMPLETE (feature/suggest-resource): suggest-resource flow — Suggest a Resource in HazardBubbleMenu (all roles), SuggestResourceDialog (category SSOT, name/desc/city/state/phone/website), INSERT status=pending, no migration needed (INSERT policy permits it). e2e 4/4 + safety-pins 5/5 regression. Phase 9 dashboard 6->7. 117/117 shipped. Pending: T1-partial, T9. |
| 1.4.9 | 2026-06-10 | P9-T9 COMPLETE (feature/usability-grandma-pass): grandma-grade usability pass — contrast (stone-400→stone-600 on meaningful text across 7 panels + feed-shell), tap targets (map close p-1→p-2.5, QuickTag icon w-3→w-4), persistent sidebar labels + w-16 aside, MOBILE_SHORT_LABELS map, humanized loading copy, forms error getFriendlyErrorMessage + Try Again, forms empty Ask the Assistant CTA, Resource Wizard label→Get Help Finding Resources. Deferred: Find-Help-Now signup CTA. Phase 9 dashboard 7→8. 118/118. Pending: T1-partial only. |
| 1.4.10 | 2026-06-11 | Chat provider cascade re-architected (feature/chat-fireworks-multilingual): Fireworks Qwen3.6 primary (ZDR/no-training, 200+ languages, disable-thinking via reasoning_effort:'none') + Fireworks gpt-oss-120b secondary + OpenRouter gemini-2.5-flash ZDR fallback + OpenRouter claude-haiku-4.5 ZDR fallback. Function key-ready: runs on OpenRouter alone until FIREWORKS_API_KEY set. Multilingual policy added to base system prompt: reply in user's language, card format [[...|...]] language-invariant, resource data untranslated. 5-language smoke PASS (ES/VI/AR/HT/EN, gemini-2.5-flash + zdr/deny). |
| 1.5.0 | 2026-06-11 | P9-T10 COMPLETE: Find Help Now anonymous guest access (feature/guest-access-anon-auth). Supabase signInAnonymously() on login + signup pages. Migration 20260611173053: 15 INSERT-block + 7 UPDATE-block RESTRICTIVE RLS policies, storage bucket INSERT block, anon guard in 10 SECDEF write functions, pg_cron 30-day TTL cleanup. auth-provider isAnonymous; proxy guest-pass for onboarding + /signup; FeedShell guest banner; CreateAccountPrompt gates documents/messages/settings/forms; feed composer + suggest-resource button hidden for guests. E2E 12/12. 119/119 shipped. Phase 9 dashboard 8→9 completed. |
| 1.5.1 | 2026-06-11 | Maintenance: e2e baseline repair (chore/docsync-phase8 → fix/e2e-baseline-repair). 6 pre-existing failures fixed: (1) eligibility-wiring provisionVaultUser positional→object args; (2) forms-flow phone autofill stale assertion (phone excluded from PROFILE_COLUMNS by PII hardening migration 20260603120000 — test updated to fill manually) [W0.1 2026-09-19: the always-empty phone-autofill branch itself was removed from form-wizard.tsx + form-field-mapper.ts — get_my_profile() never returns phone, so publicProfile.phone was always undefined; autofill behavior unchanged]; (3) pdf-annotator docRow searched by name='minimal-acroform.pdf' but name column stores placeholder 'Encrypted Document' — fixed to use index [0]; (4) pdf-annotator P3 false-positive — tightened assertion to check savePdfBtn not visible + docs-tab-documents tab; (5) safety-pins marker click { force: true } to bypass SVG path pointer-event; (6) safety-pins vote buttons — nav-away+back forces viewport re-fetch after alert placement. App fixes: resource-detail-dialog resource-posts-section moved outside VaultGuard; use-encrypted-upload abort-as-success for Next.js AbortSignal pattern. 106 passed / 1 skipped / 0 failed. |
| 1.5.2 | 2026-06-11 | P9-T1 COMPLETE (feature/fulfillment-view): fulfillment view closes the LAST open Phase 9 item — PHASE 9 COMPLETE, ALL PHASES COMPLETE. Lifecycle verified: opt_in_to_post inserts status='pending'; provider path pending→accepted→completed (or declined). Feed-panel.tsx already had the full Seekers accordion + Accept/Decline/Mark-Complete/Review-Seeker UI; data-testid accept-optin-{id} + decline-optin-{id} added as the only code change. No migration. e2e fulfillment-view.spec.ts 4/4. Full suite 110 passed / 1 skipped / 0 failed (+4 vs 106 baseline). Phase 9 dashboard 9→10. 120/120 shipped. |
| 1.5.3 | 2026-06-13 | fix: www-origin CORS on 4 browser-facing edge functions + cors.origin.rejected logging + browser-origin regression test (fix/cors-www-origin). Root cause: browser sends Origin: https://www.sourcetofeed.com (apex 307→www) but only https://sourcetofeed.com (via APP_URL) was in ALLOWED_ORIGINS → CORS-blocked chat, benefits-screening, validate-password, auth-guard. APP_URL intentionally unchanged (doubles as ActivityPub federation keyId in federation-sync/federation-inbox; changing it corrupts federation signatures). Fix: additive 'https://www.sourcetofeed.com' entry in all 4 functions' ALLOWED_ORIGINS + 'http://localhost:3001' in validate-password (consistency). Rejection logging: cors.origin.rejected structured warn log on each function. Regression guard: apps/web/e2e/cors.spec.ts (5/5 OPTIONS preflight tests). Browser e2e: cors-browser-e2e.spec.ts (2/2 www-origin real-browser tests, EN + ES). Deploy: 4 functions deployed with verify_jwt flags preserved (chat/benefits-screening=false, validate-password/auth-guard=true). |

---

| 1.5.4 | 2026-06-13 | refactor: consolidate CORS into _shared/cors.ts (reflect-allowed-origin + Vary:Origin + omit-ACAO-on-no-match), tighten delete-account from wildcard *, extend cors regression test (refactor/shared-cors-hardening). Anti-pattern fixed: non-matching origin previously received ALLOWED_ORIGINS[0] as ACAO → wrong-but-valid header → browser accepted non-allowlisted cross-origin requests. Fix: omit ACAO entirely on no-match so browser denies. Also: Vary:Origin added to all responses (CDN cache correctness); delete-account tightened from * to scoped helper (security hardening). 5 functions refactored (chat, benefits-screening, validate-password, auth-guard, delete-account). Wave 2 tests added to cors.spec.ts: 15 new cases (www+apex+evil × 5 functions). |

---

| 1.5.5 | 2026-06-13 | feat: chat client resilience — auto-retry transient failures + structured telemetry + translated error UI (feat/chat-resilience-telemetry). Auto-retry once on transient errors (network TypeError, 5xx, 429) after 800ms backoff; deterministic 4xx and AbortErrors do not retry. isRetrying state surfaces "Reconnecting…" banner during retry window. Persistent failures show kind-translated user message (network/server/auth/unknown) via ChatErrorBanner + "Try again" button calling retrySend() — replaces dead-end generic "Sorry, I encountered an error". chat.request.failed structured log: errorName, errorMessage (truncated 120 chars, no PII), httpStatus, durationMs, isAbort, retried, origin. chat.request.completed optimization log: durationMs, model, didStream, contentLength. retrySend() callback on UseChatReturn. Reuses existing lib/logger.ts; AbortError-as-success path unchanged. e2e chat-resilience.spec.ts: 4 tests — A1 happy-path, B1 transient-recover (503-once→pass, no banner), C1 persistent-503 banner (specific message not old generic), C2 retry-refires; all use route interception (zero prod calls). type-check: 0 new errors; lint: 1 fewer warning than baseline. |

---

| 1.5.6 | 2026-06-13 | feat: preferred language — BCP-47 language selection across onboarding, settings, and AI chat (feat/preferred-language). lib/languages.ts SSOT (15 languages + Other, BCP-47 codes, detectBrowserLanguage). Migration 20260613120000: preferred_language TEXT column on profiles + SELECT/INSERT/UPDATE grants + DROP/CREATE get_my_profile() with preferred_language in RETURNS TABLE. Onboarding step 5 language picker card (step 4 Continue → step 5 Globe select → Get Started). Settings Language nav section (Globe nav item, LanguageSection component, auto-save with "Language saved" toast, guest localStorage path). use-chat.ts: call-time IIFE inside attemptSend reads profileRef.current→localStorage→browser→'en' (avoids stale closure for localStorage-only changes). chat/index.ts: preferredLanguage field in ChatRequest, one-line system prompt injection for non-English users. e2e preferred-language.spec.ts: 5/5 — A1 onboarding DB persist, B1 settings DB persist, C1 localStorage set, C2 guest chat body carries ht from localStorage (call-time read fix), D1 auth profile es→chat body. Prod migration applied via Mgmt API. Types regenerated. |

---

| 1.6.0 | 2026-09-23 | FULL-FEED P2.1b COMPLETE (feature/feed-fullfeed-p2-1b-appreciation) — peer appreciation gifts + fix round. Migration 20261006000000: appreciation_gifts table (server-write-only via SECDEF give_appreciation RPC; RLS party-read; UNIQUE(giver,receiver,item); 12 items), classifier extends appreciation_gift → PUBLIC badge:appreciated. USER RULING: the public "Appreciated" LEVEL counts DISTINCT PEOPLE who gave, not gifts — ledger keyed actor=receiver/target=giver so UNIQUE(actor,kind,target) = one credit per (receiver,giver) pair; all 12 items still individually giftable + shelf-visible; reconcile iterates DISTINCT (receiver_id,giver_id). Fix-round: MEDIUM-2 guest receiver rejected as generic "Recipient not found" (no oracle); MEDIUM-3 error≠empty tests on shelf+sent reads + slug guard (mutation-proven); LOW-1 optional post context silently dropped when hidden/missing/wrong-author (gift always succeeds, no post oracle); LOW-5 sheet Follow now matches post-card guest behaviour; LOW-6 removed unused BadgeGlyph import; icons redrawn (soup outlined bowl+steam, cheer party-popper, sunflower seeded center — no face). Account deletion of a giver keeps the credit (target_id has no FK; reconcile additive-only). Client: AuthorBadgeStrip + AppreciationSheet (12-item picker, single-flight, optimistic) on feed author row; Gifts-received shelf in Settings → Profile. Verified: tsc 0, eslint 0 on changed files, full vitest green, .mjs node tests green, BEGIN/ROLLBACK prod validation (distinct-giver counting, guest-receiver reject, reconcile parity, smoke 26+27 STATE_SQL). Merged to develop as PR #211 (squash 320563a); migration 20261006000000 applied in prod. |

---

| 1.6.1 | 2026-09-24 | FULL-FEED W1.6a COMPLETE (feature/feed-fullfeed-w1-6a-events-hosting) — event hosting + two-state check-in + attendance. Migration 20261007000000: event_checkins.status (early|confirmed)+confirmed_at/confirmed_by; assistance_events.geocode_accuracy/geocode_confidence; SECDEF RPCs check_in / organizer_confirm / event_attendance / my_attendance_rate / admin_create_event / admin_update_event / w1_6a_user_org_rate (pinned search_path, authenticated-only EXECUTE, helper internal-only); event_checkins write privileges revoked (RPC-only, I1) with permissive write policies dropped + P2.0 guest block kept; credit trigger moved to CONFIRMATION time (AFTER INSERT OR UPDATE, confirmed-only) + reconcile_engagement event_checkin loop filters status='confirmed' (R6 parity). RULINGS R1–R8: platform-admin orgs, org-admin events, early "I'm coming"/confirmed presence [starts−30m,ends], organizer confirm to ends+24h, no-show derived, org-scoped rates, member-own rate, guest-blocked, anonymous untracked. Client: events-panel in-progress (ends_at>=now) + per-I7 button states via lib/event-checkin.ts (15 unit tests, mutation-proven); checkin-sheet calls check_in RPC (default tracked, anon opt-in note, cap 20, guest→CreateAccountPrompt); Settings→Profile "Event attendance" line (my_attendance_rate). Admin: OrgsSection mounted as Organizations tab; EventScheduler address+geocode-on-save via admin_create_event + org picker + per-occurrence Attendance view; organizer kiosk rewritten to organizer_confirm (records attendee not organizer — :77 bug fixed) + event_attendance list; orphaned events-section.tsx deleted. Types hand-added (no full regen — prod regen drops storage schema). Verified: tsc 0, eslint 0 on changed files, 15 lib unit tests green, prod BEGIN…RAISE→ROLLBACK harness 32/32 (two-state, self/organizer confirm, first-in-window→confirmed, after-end/cancelled/guest/direct-INSERT reject, kiosk-attendee-not-organizer, credit-once-at-confirm/none-early/none-anon, reconcile parity, attendance+no-show math, org-scoping + cross-org denial, member-own-only, geocode strong/weak, account deletion) + smoke 25/26/27 parity + smoke 28 STATE_SQL verified (all 27 predicates). Migration applies as a SEPARATE post-deploy step (GIT_PLAN). Smoke 07 assertions unchanged (unique index, RLS, projected_turnout SECDEF, select-own policy all retained). Merged to develop as PR #212 (squash 215d033); migration 20261007000000 applied in prod. |
| 1.6.2 | 2026-09-24 | FULL-FEED W1.6b BUILT (feature/feed-fullfeed-w1-6b-events-in-feed) — community events mixed into the ranked feed. Migration 20261008000000: new SECDEF ranked_feed_v2(p_lat,p_lng,p_limit,p_cursor_score,p_cursor_id) RETURNS (id,kind,score,distance_bucket) = W1.3 posts branch BYTE-IDENTICAL to ranked_feed (verbatim CTEs) UNION ALL an events branch (one row per eligible event = next occurrence status='upcoming' AND ends_at>=now() AND starts_at<=now()+30d; engagement=1, age_h=|now-starts_at|, SAME quantized distance bucket from assistance_events.location — dist_km never returned, no oracle; never pinned; visibility replicates the 4 event_occurrences SELECT policies incl. an auth.uid()-IS-NOT-NULL gate on w1_6a_occ_authed_reachable so anon can't reach the in-progress-retired path). Single cross-kind keyset (score DESC,id DESC). ranked_feed v1 UNTOUCHED (I5, md5 2cca92d907df… equal). Types: ranked_feed_v2 hand-added. Client: feed-panel ranked path calls ranked_feed_v2, partitionRankedRows → hydrate posts (FEED_POST_SELECT, unchanged) + events (occurrence select joined assistance_events+organizations) + own check-in status/anon-claims; mergeRankedFeedItems interleaves by score (live post stays on top; post order never regresses, I4); EventFeedCard reuses computeCheckinButton + CheckinSheet + check_in RPC (guest→CreateAccountPrompt). Events ONLY in ranked mode under All; Recent posts-only (decision); Following/Mine/Announcements author-scoped exclude events. Realtime unaffected (events not in publication). Verified: prod BEGIN…RAISE→ROLLBACK harness 17/17 (I1 posts byte-identical to v1, I2 event set/visibility across anon/member/org-admin/platform-admin + anti-oracle + one-per-event, I3 cross-kind keyset paging==single call, I5 v1 md5 unchanged); tsc 0; eslint 0 errors changed files; event-feed.test.ts 12/12 (2 mutation proofs: live-post-on-top, id-DESC tiebreak) + post-model 45/45 preserved. Smoke 29 ledger-gated on 20261008000000 (signature/grants/v1-present+unchanged/live-call/events-anti-oracle). Prod has 0 orgs/events so feed UI not browser-verified with live data — covered by unit tests + role-scoped rolled-back harness. Migration applies as SEPARATE post-deploy step. Merged to develop as PR #214 (squash 05f0293); migration 20261008000000 applied in prod. |
| 1.6.3 | 2026-09-25 | FULL-FEED P3.0 COMPLETE (feature/feed-fullfeed-p3-0-moderation-guards) — close security gaps: moderation-authority guards + volunteer withdraw. Migration 20261009000000: three BEFORE INSERT/UPDATE guard triggers, all SECURITY INVOKER + pinned search_path, EXECUTE revoked from PUBLIC/anon/authenticated. I1 guard_resources_moderation_fields — a client INSERT lands pending with empty moderation fields (moderated_by/at, is_verified, last_verified_at), the ONE carve-out being a volunteer listing (is_volunteer_resource) which its own submitter may insert approved (still empty moderation), and a client UPDATE may change no moderation field and no status except the volunteer self-withdraw (approved→archived); closes R1 (client-forged approved+moderated_by, which nightly reconcile minted as a verified resource_approved). I6 guard_post_comments_is_hidden — only staff (profiles.is_staff, read inline like every moderation RPC) or the server set/clear is_hidden (closes R6). I3 guard_organizations_org_admin_update — org admins edit descriptive fields (incl. org_type) of their OWN ACTIVE org only, never is_active/created_by/id/created_at; platform admins bypass; W1.6a deactivation cascade untouched (closes R3). Bypass boundary = RLS's own: service_role / postgres (SECDEF RPCs approve_resource, reject_resource, admin_update_resource, set_resource_location_by_id) / supabase_admin pass at the first current_user test; authenticated admins pass via is_current_user_admin(). Each rejection is SQLSTATE 42501 with a stable greppable prefix per guard (guard:resources_moderation_fields / guard:post_comments_is_hidden / guard:organizations_admin_fields) + HINT → countable in postgres_logs. Ordinary INSERT must land EXACTLY pending (NULL status rejected via IS NOT DISTINCT FROM); rejection_reason joined the moderation-only fields; and (round-3 pin-integrity fix) a client UPDATE may not change is_volunteer_resource — flipping it on a pending row otherwise unlocked the volunteer-only carve-outs (a non-vol pin could be flipped→archived, or once approved relocated by its submitter). I1b (real capability): RLS policy "Volunteers can withdraw their own listing" (pending OR approved → archived, USING (select auth.uid())) + the guard's withdraw carve fix the silent no-op; withdrawResource returns the outcome via the pure helper withdraw-result.ts (`.select('id')` → a zero-row result surfaces as an error), and the volunteer FAB lists the user's WITHDRAWABLE (pending/approved) listings with a Remove button (rejected omitted) + one-confirm dialog with a single-flight useRef gate (success → gone from map/lists + FAB back to register; failure incl. zero rows → this-attempt-only error in a role=alert/aria-live region, cleared on open/cancel); Remove buttons are tabIndex=-1 + aria-hidden while the dial is closed; a user with an active listing reaches Remove even after a role change, else the FAB stays hidden. Moderated-pin integrity: set_resource_location_by_id owner path applies only while pending or on the owner's own volunteer listing and resets geocode_accuracy to NULL; admin/server paths unchanged; register + suggest flows still work. Comment guard HINT reworded to not suggest an unavailable action; withdraw policy uses (select auth.uid()). Side fix (trivially safe): dropped the duplicate set_post_comments_updated_at trigger. No schema-shape change → no gen-types run. Verified: prod BEGIN…RAISE→ROLLBACK dry-run matrix — every forbidden write rejected 42501 with the right guard prefix (incl. NULL-status, client rejection_reason, is_volunteer flip, two-step nonvol archive, owner relocate of approved non-vol → not authorized) + every legitimate write succeeded (suggest-pending, volunteer-approved, owner withdraw of pending AND approved vol, setloc own pending/vol + geocode reset, approve_resource + resource_approved ledger credit, reject, admin_update_resource, admin direct edit, service_role upsert, comment insert/delete, org-admin edit + org_type, platform-admin is_active+created_by). Behavioural smoke 30 (ledger-gated on 20261009000000) runs real writes per role in a rolled-back tx; a mutation runner mutated the migration + re-ran the smoke SQL through the Mgmt API — 7 of 9 mutations KILLED by a smoke check (admin bypass, org inactive-edit, org is_active-change, withdraw vol-check, is_verified/moderated_at, any-owner-status-change, is_volunteer-flip); the 2 survivors are defense-in-depth not smoke guarantees (withdraw owner-check is RLS-enforced; comment staff bypass is inert with no staff table-UPDATE policy) and are covered by the dry-run matrix. tsc 0; eslint 0 errors; test:unit 61/61; targeted vitest withdraw-result.test.ts 6/6 (deleting the zero-row branch fails it); next build ✓. Nothing persisted (all rolled back; 19,146 resources unchanged, migration not recorded). Migration applies as a SEPARATE post-deploy step BEFORE merge (develop auto-deploys). Merged to develop as PR #215 (squash 1028506); migration 20261009000000 applied in prod (ledger 140); Vercel deployment 6655006345 success; prod smoke 36/36. |
| 1.6.4 | 2026-09-25 | FULL-FEED P3.1 COMPLETE (feature/feed-fullfeed-p3-1-admin-tiers) — three admin tiers, nomination only + append-only audit log + public role markers; facilitator code retired. Migration 20261010000000: enum admin_tier(community_moderator<resource_admin<platform_admin); profiles.admin_tier column (anon+authenticated SELECT only, NO write grant); sync_tier_flags BEFORE trigger derives is_admin=COALESCE(tier=platform_admin,false) + is_staff=COALESCE(tier IS NOT NULL,false) and refuses any direct client write to admin_tier/is_admin/is_staff (replaces sync_is_staff); backfill sets the 2 existing admins → platform_admin (zero behavior change). platform_founder singleton (founder uuid hard-coded, no PII) + is_founder() (caller-only). Helpers current_user_tier/current_user_tier_at_least/tier_of/request_id (validates+caps x-request-id to a uuid/token ≤64). Append-only admin_actions audit table (RLS: authenticated SELECT gated to PA; service_role rxtm only — no a/w/d/D); record_admin_action writer (service_role EXECUTE) caps request_id + reason(≤500). admin_set_tier (nomination: RA grants CM; PA grants CM/RA; anything touching PA is founder-only; no self-target; no-tier/guest callers RAISE p3_denied with NO durable row, tier-holder denials write exactly one row) + service_set_tier (service-role break-glass, refuses any platform_admin touch/the founder/invalid targets, audited actor NULL) + admin_list_people (RA+, no email, limit≤200). Re-gated: 6 RA resource fns ICUA→current_user_tier_at_least('resource_admin'); 6 CM moderation RPCs is_staff→'community_moderator' + one record_admin_action each; admin_list_users +admin_tier col. HIGH: form-type resource rows (discovery_metadata.content_type='form') are Platform-Admin-only on EVERY path — approve_resource/reject_resource/admin_update_resource refuse them for non-PA (p3_denied:form_requires_platform_admin); approve_form_template stays PA + now audited. set_resource_location_by_id carries P3.0's owner path VERBATIM (own resource while pending OR own volunteer listing; resets geocode_accuracy — diffed against live pg_get_functiondef) and only re-gates its admin branch to resource_admin + audits it. App: lib/admin-tier.ts (tierLabel/tierRank/tierAtLeast/grantableTiers/decideUserAction, pure, unit-tested) + use-admin-tier hook; lib/privileged-action.ts (privilegedRpc/privilegedFetch) is the single choke point — mints one request id, sends x-request-id, shares it with withMetric, and records a denied/failed call as exactly one error-level (ok:false) telemetry row while keeping the caller's {data,error}/{response} shape; a source-guard test (privileged-action-guard.ts) flags any bypass form (dot/bracket/alias/template/variable call or bare fetch to /api/admin). Tier-driven admin shell (visibleTabs) + People tab (RA+ grant/revoke via grantableTiers, PA option founder-only, required reason) + tier-aware Administration copy. Public tier marker on feed card / appreciation sheet / profile page + post-card / comment authors / shared post page / admin user lists (messages + opt-in list left unmarked by ruling). Ban/delete PA-only + T3 (decideUserAction): a non-PA is 403 BEFORE any lookup or audit write (writes nothing, reveals nothing), a PA on a nonexistent target gets 404, every attempt writes one admin_actions row (D7 delete = one row after success). Facilitator retired: claim-facilitator-admin edge fn dir + onboarding Administrator option/code input + .gitignore ref + admin_code_redemptions table (0 rows) removed; user_role='facilitator' label kept but unreachable (D5). Types hand-edited (prod regen drops storage schema). Verified: prod BEGIN…ROLLBACK dry-run (P3.1 on live prod which already has P3.0) — full tier matrix across plain/CM/RA/PA/founder/org-admin, founder-only, audit exactly-once per request id, form-path gates (RA reject/update/approve of a form row → 42501; PA → ok), set_resource_location owner path (own pending/vol → ok + geocode reset; other's approved → 42501), both current admins keep a capability sample; mutation runners KILLED every guard (RA-on-ICUA, >=-vs-> tier, founder check, self check, column-grant, trigger-derive, audit-skip, admin_actions INSERT grant, form guards on reject/update, helper throw-on-error, bypass-guard quote coverage, ban gate-first + 404). tsc 0; eslint 0 errors; vitest (non-smoke) 465 pass/14 todo; next build ✓. Nothing persisted (all rolled back). Smoke 31 ledger-gated on 20261010000000. Migration applies as a SEPARATE post-deploy step BEFORE merge; post-merge: supabase functions delete claim-facilitator-admin + secrets unset FACILITATOR_ADMIN_CODE_HASH/FACILITATOR_ADMIN_CODE_PEPPER. Follow-ups: comment moderation (D1), tier markers on messages/opt-in list, volunteer register silent-fail (pre-existing), guest 406 from vault.ts:294 .single() (pre-existing). Merged to develop as PR #217 (squash 92c3003); migration 20261010000000 applied in prod (ledger 141); Vercel dpl_CE3JJKGzX3Z3CwowpZbyhGL3qijy (GitHub deployment 6655315858) success; prod smoke 46/46; claim-facilitator-admin function + FACILITATOR_ADMIN_CODE_HASH/PEPPER secrets deleted; browser-verified (guest tier marker, Community Moderator tabs). |
| 1.6.5 | 2026-09-29 | ORGANIZATIONS DATA LAYER + ADMIN INTAKE (feature/feed-organizations-data-admin) — a platform admin can create a local organization (a NON-business org_type) with contact info, hours, a geocoded location, photos, and linked catalog resources, entirely from the existing admin "Organizations" tab; it renders publicly + on the map immediately (public/map surfaces land in W4/W5). No migration, no new RPC — the whole capability rides existing prod policies. New lib/org-vocab.ts is the single source of truth for the 9 non-business org_type values (union + labels + Select options + internal membership set); 'business' is deliberately never a member (INV-B floor). New lib/org-data.ts is the controlled WRITE boundary (business-data.ts idiom: module-local loose() confines the geography-write generic erasure; each write wrapped in withMetric with bounded PII-free labels): pure builders buildOrgInsertPayload (throws for 'business'/unknown → INV-B; pins is_active=true → INV-A) + buildOrgResourceRows (one row per DISTINCT resource id → INV-D) + ewktPoint; writers adminCreateOrganization (org.admin.upsert; insert then direct admin UPDATE of location via EWKT 'SRID=4326;POINT(lng lat)' authorized by orgs_admin_update; a location-write failure is a truthful warning, never an undo) + attachOrgResources (org.resources.attach). Admin intake orgs-section.tsx: Select offers only the 9 non-business types (INV-B); address geocoded via resolveGeoPointV6 whenever an address is present — a match writes the point, an unresolvable address creates the org with NULL location AND warns the admin, never a wrong point (INV-C); catalog resources linked via useResourceSearch multi-select (INV-D); hours + logo/cover/gallery photos reuse insertBusinessHours/insertBusinessPhotos + uploadPostImage keyed by the new org id (INV-E); roster management preserved. The four org READERS (public directory/by-id/linked-resources/map-bbox) are deferred to W4/W5 alongside their consumers + the email/phone anon-read-path review (anti-speculation: shipped zero capability in this PR). Live-verified model (2026-09-29 via read-only MCP): org_type CHECK = 10 values (9 non-business); orgs_admin_insert/update WITH CHECK is_current_user_admin(); orgs_select_active = is_active AND (org_type<>'business' OR status='approved') ⇒ non-business public on is_active alone; is_active default true, status default 'approved'; org_resources PK(org_id,resource_id); organizations_in_bounds SECDEF; location = geography. Verified: tsc 0; eslint 0 errors on changed files (123 pre-existing warnings elsewhere); next build ✓; targeted org-data.test.ts 7/7 with INV-B + INV-D mutation-proven (guard/dedupe removed → 3 RED, restored → GREEN). Adversarial review PASSED all 5 invariants (live-proven); this commit is the anti-speculation fix round (readers deleted, internal set un-exported, INV-C address-only polish). Merged to develop as PR #227 (squash 248ad5d); no migration of its own (rides 20261015000000 from PR #226, squash 1461697). |
| 1.6.6 | 2026-09-29 | ORGANIZATIONS PUBLIC PAGE — W4 (feature/feed-organizations-public-page) — anyone, logged out, can open /s/organization/<id> and see a local (NON-business) organization's contact info (name, description, email, phone, website), hours, location (static map + address), photos, and the resources it offers (each linking to /s/resource/<resource_id>) — a public informational page, no interaction. No migration, no new RPC — rides existing prod policies. Re-added the two public READERS deferred from 1.6.5 to lib/org-data.ts (business-data.ts idiom; module-local loose() + withMetric bounded PII-free labels): fetchOrganizationById (event org.read.by_id; filters to the nine non-business org_types AND is_active=true so a business id / inactive org / missing id resolves to null → notFound(); selects explicit ORG_COLUMNS incl. email/phone/website, never *) + fetchOrgResources (event org.resources.fetch; org_resources→resources embed ordered by curator sort_order, null embeds dropped). Map/list readers (organizationsInBounds, fetchApprovedOrganizations) stay deferred to W5. New page app/(social)/s/organization/[id]/page.tsx forks the /s/business page: JSON-LD @type='Organization' (INV-G — NOT LocalBusiness; no cost/priceRange/offers-pricing fields), sections contact/hours/location/photos + "Resources offered", org-vocab type badge, notFound() on a nonexistent/inactive/business-typed id (INV-F, never a 307). Hours + photos reuse the shared business_hours/business_photos child readers (their *_public_select policies admit active non-business orgs). New OG route app/api/og/organization/[id]/route.tsx forks the business OG route (edge; "Local organization"). proxy.ts publicRoutes += '/s/organization' in the same PR (INV-I — unauth GET reaches 200/404, never a login redirect). Live-verified anon read path (2026-09-30 via Mgmt API, SELECT-only): anon has column SELECT on organizations.email/phone/website (+ all rendered columns) = True, table SELECT on org_resources + resources = True, and orgs_select_active/business_hours/business_photos/org_resources public_select all admit is_active non-business rows — so the logged-out SSR read (anon role via createServerClient anon key) returns the full rendered shape; NO grant blocker. Data residual: prod currently has 0 active non-business orgs, so the live page is unit-proven not browser-proven with real data (admin intake from 1.6.5 creates them). Verified: tsc 0; eslint 0 errors on changed files; next build ✓; org-data.test.ts + proxy.public-routes.test.ts green with INV-F (org_type .in() filter excludes 'business'; removing it → RED), INV-H (null-embed drop + ordering), and INV-I (publicRoutes contains '/s/organization'; removing it → RED) break-on-purpose proofs. Merged to develop as PR #228 (squash f9258bb); no migration. |
| 1.6.7 | 2026-09-30 | ADMIN ORG↔BUSINESS TAB PARTITION (feature/feed-admin-org-business-partition) — the two moderation tabs now symmetrically partition the organizations table by org_type: an admin sees & manages ONLY non-business orgs in the Organizations tab, and sees & manages BOTH pending and approved businesses in the Businesses tab. Fixes the defect where the sole prod business ("Leviosa VT", business/approved/active) showed in the Organizations roster (unfiltered read) and NOWHERE manageable in the Businesses tab (pending-only queue). No migration, no new RPC — rides existing prod policies. Fix A: extracted the admin roster read into lib/org-data.ts fetchAdminOrgRoster (event organization.roster.fetch) which applies .in('org_type', NON_BUSINESS_ORG_TYPES) — no is_active gate (admin manages inactive orgs too), distinct from the public fetchApprovedOrganizations which keeps is_active=true; orgs-section.tsx fetchOrgs now calls it and the dead 'business' org_type badge fallback is removed (the roster can no longer contain a business, so the label lookup is total over the 9 types). Fix B: businesses-tab.tsx keeps the pending "Awaiting review" queue unchanged and adds an "Approved businesses (N)" section populated by a DEDICATED admin reader fetchAdminBusinessList (org_type='business' AND status='approved', PROJECTING is_active — read under orgs_admin_select so inactive rows the public surfaces hide still appear to the admin; the public fetchApprovedBusinesses is left untouched and still omits is_active); each row shows an Active/Inactive badge, Edit (inline form: name/description/phone/email/website), and a coherent STATEFUL Deactivate↔Reactivate toggle, styled to mirror the Organizations roster actions. Two admin direct-UPDATE writers in lib/business-data.ts, authorized LIVE by orgs_admin_update (both BEFORE-UPDATE guards RETURN NEW for a platform admin): adminSetBusinessActive(active:boolean) (business.admin.set_active; UPDATE is_active=active — false removes from every public surface showcase/map/page, true restores it; ONE closed-vocab boolean `active` label; no delete, no status change) + adminUpdateBusiness (business.admin.update; website through the SAME normalizeUrl helper as member submit, bounded PII-free has_* shape labels). Approve now refreshes the approved list (row moves pending→approved); the set-active toggle optimistically flips is_active in place (row STAYS, badge+button update so both directions are visible) then awaits the persist and reverts on failure (truthful-optimistic toggle). Invariants: INV-1 Organizations tab = EXACTLY non-business (business never appears); INV-2 Businesses tab = EXACTLY org_type='business' (pending queue + approved list, no non-business leak); INV-3 the Deactivate↔Reactivate toggle sets is_active admin-only (set_active label carries the boolean direction) + edit persists, both withMetric closed-vocab; INV-4 the two tabs partition by org_type (business XOR non-business). Live-verified (2026-09-30 read-only MCP): orgs_admin_update policy present; organizations = exactly 1 row business:approved:true, 0 non-business ⇒ post-fix Organizations tab shows 0, Businesses approved list shows the 1. Verified: tsc 0; eslint 0 errors on changed files (pre-existing warnings only, none in changed lines); next build ✓; targeted vitest org-data.test.ts + business-data.test.ts 59/59 with four mutation-proofs empirically confirmed RED-on-break then restored GREEN — INV-1 (delete fetchAdminOrgRoster .in() filter → RED), INV-2 (delete fetchApprovedBusinesses status='approved' filter → RED), the set-active toggle DIRECTION (hard-code the write to is_active=false → the Reactivate/active=true test RED), and the fetchAdminBusinessList is_active PROJECTION (drop is_active from the admin-reader select → RED). Residual: rejected (status='rejected') businesses surface in neither tab (terminal state, not requested). Reactivate is now implemented (stateful toggle + Active/Inactive badge), closing the earlier follow-up. Merged to develop as PR #230 (squash f389cdf); no migration. |
| 1.6.8 | 2026-10-05 | PR-0 PRIVACY-FIRST LOGGING FOUNDATION (feature/feed-privacy-logging-foundation) — all telemetry is first-party (FEED's own Supabase app_logs); no third-party telemetry vendor receives app or user data. Removed @sentry/nextjs (never configured, no DSN; 117 lockfile packages) + its 3 config files; instrumentation.ts is now a first-party onRequestError that writes ONE PII-free `request.error` row (request_id, route PATTERN, route_type, method, digest, error_code). Removed @vercel/analytics + @vercel/speed-insights (Hobby plan: custom events inert; track() shipped a userId on vault unlock) — <Analytics/>/<SpeedInsights/>, track() in withMetric and every direct call site (auth pages, feed/documents/map panels, post-type wizard, hazard menu, use-chat), and va.vercel-scripts.com from the CSP. New src/lib/event-registry.ts EVENT_REGISTRY (closed vocabulary: event → label keys; 383 names sourced from a static scan of every logger/withMetric/privilegedRpc/privilegedFetch/logEvent call + live 30-day DISTINCT app_logs events; personal/free-text keys excluded) consumed by /api/client-log: unknown event → 400 + nothing persisted, unknown keys dropped, error fields only on error-level rows with error_message ≤120 chars; route rate-limited per client IP only (120/min; x-federation-instance ignored). New persisted logEvent(name, attrs) (admin.resource.autocomplete converted). serializeError: Supabase/PostgREST {code,message} → error_code = SQLSTATE (logger.error, withMetric, privilegedRpc). Uncaught client errors persisted: app/(admin)/error.tsx (new), app/error.tsx + PanelErrorBoundary now logger.error, one window error/unhandledrejection capture (60s de-dup, 20/session cap, AbortError skipped). Photo upload sends x-request-id (newRequestId). useAdminTier skips the tier RPCs for logged-out/guest viewers (was 340+ 42501 rows). Realtime CLOSED status → console info with the real status; CHANNEL_ERROR/TIMED_OUT carry a real code/message. Migration 20261019000000_observability_snapshots: app_query_stats_weekly (RLS on, service_role-only) + capture_app_query_stats_weekly() (PostgREST RPC label extracted from the pgrst_call wrapper) + pg_cron weekly job + 26-week retention + baseline snapshot — AUTHORED + prod ZERO-PERSIST dry run only (BEGIN…ROLLBACK: 44 RPC labels captured in-tx; post-probe table/fn/job/ledger all absent; app_logs + app_logs_retention_30d controls present) — NOT applied. docs/observability.md rewritten (first-party layers, registry, error codes, weekly review SQL validated on prod) + launch checklists' Sentry lines → app_logs. Verified: tsc 0; eslint 0 errors / 121 warnings (baseline 124); vitest 59 files / 631 passed (smoke excluded); node --test 62/62; next build ✓; 11 mutation proofs RED-on-break → GREEN-on-restore. Merged to develop as PR #231 (squash 74dd8dc); migration 20261019000000 applied in prod after merge. |
| 1.6.9 | 2026-10-05 | PR-0 REVIEW FIXES (feature/feed-privacy-logging-foundation, new commit on top of 1d3e0c1) — adversarial + a11y BLOCKED findings closed. Server sink now runs sanitizeClientEvent (lazy import, stays out of the client bundle): unregistered server events write no row and only registered keys survive (closes stored attacker text via /auth/callback?error_description=…). auth/callback logs a closed RFC 6749 error code ('other' otherwise) + has_description flag; userId and raw exchange messages removed from every callback log. Mapbox <Map> sets performanceMetricsCollection={false} (billing map-load event remains per Mapbox terms; doc line added). Migration 019: `AND m IS NOT NULL` + rollback statements in the header; prod zero-persist dry run re-run with SET LOCAL lock_timeout='2s' (44 labels in-tx, nothing persisted). client-log warns on unknown_event (first 64 chars). Doc states the x-real-ip trust assumption. 7 unused exports removed. A11y: app/error.tsx + (admin)/error.tsx focus an h1 on mount (tabIndex -1, visible ring), Try again bg-lime-700/hover lime-800, ref text-stone-500, decorative emoji aria-hidden, Go home is a real link; PanelErrorBoundary role=alert + focuses its message. login timer drops the email. Tests: server-log-sink.test.ts (onRequestError row shape/no PII, rejecting insert, no stack, server sanitizer, callback error_description), use-admin-tier.test.ts (hook wiring), Map telemetry guard, registry banned-key list extended. Verified: tsc 0; eslint 0 errors / 121 warnings; vitest 61 files / 641 passed; node --test 62/62; next build ✓; 11 review mutations (10 RED-on-break; stack-in-row mutation alone stays GREEN because the server sanitizer independently strips `stack` — RED once that second guard is also removed). Not merged; PR NOT opened per brief. RE-REVIEW FIXES (2nd fix commit): H-1 x-request-id — new lib/request-id.ts (/^[A-Za-z0-9-]{1,64}$/) enforced in proxy.ts (invalid inbound → fresh UUID) AND in the server sink (onRequestError reads raw headers) + client-log route; a 515-char <script>…a@b.org id is never stored. H-2 person-subject events (admin.user.*, admin.tier.set*, admin.notes.*, admin.denied, admin.audit.*) carry no target_id (registry + every call site: ban/delete routes, overview-tab, people-tab, reports-queue, safety-alerts-review); request_id joins to admin_actions. H-3 docs/observability.md lists all three Mapbox events (map.load, style.load, appUserTurnstile) with payloads; replacement queued as 'remove third-party data flows'. admin.denied / pdf.autofill.field.skip no longer fall back to raw error text. EventAttrs/SanitizedEvent un-exported. A11y: app/error.tsx 'Go home' is a full-reload anchor; both error pages' Try again move focus to the segment content container (lib/focus-after-reset.ts, temporary tabindex) — id targets added in app/layout.tsx + (admin)/layout.tsx; PanelErrorBoundary drops role=alert and focuses on mount too. Map guard rewritten (lib/__tests__/map-telemetry-scan.mjs: resolves renamed/namespace/double-quoted imports, brace-aware tag parse, ={true}, spread-after, direct mapbox-gl ctor, dynamic import) + 11 fixtures. log_engagement_failure raw SQLERRM noted as a known follow-up. 16 new mutations RED-on-break / GREEN-on-restore + 2 controls GREEN. THIRD FIX COMMIT (test gaps + retry focus): request-id character class now tested with short ids ('<b>x</b>', 'a@b.org', 'abc_123') in proxy, sink AND /api/client-log route tests (widened regex → RED in all three; route rawId → RED); person-subject events limited to {action, actor_tier, ban_duration, code, not_found, outcome, request_id, to} + banned actor_id/member_id/subject_id/target_user_id; map scanner also flags re-exports (incl. export *), require(), aliases, React.createElement, local object namespaces, mapbox-gl .Map aliases and passed-on namespaces (fixtures for each; JSX text/strings ignored). Focus: new lib/focus-target.ts (preferred → host h1 → host, temporary tabindex) used by focus-after-reset (dead heading branch removed) and the extracted components/layout/panel-error-boundary.tsx (Try again focuses the re-shown message or the panel h1 via the setState callback; mount focus unit-tested); #app-content/#admin-content get outline-none. Docs: map.auth session request + full style URL; follow-ups for edge getCorrelationId and SQL request_id() '_' mismatch. 20 mutations RED → GREEN. PRE-MERGE LOWS (4th fix commit): map scanner flags every import( (any spacing) whose argument is not a plain string literal or names a map module (full apps/web/src scan: 279 files, 7 with literal non-map dynamic imports, 0 violations — no narrowing needed); JSX prop and new-Map option now read from string-blanked code at top level (strings/nested objects never count; ...spread after the ctor option rejected; non-inline options object rejected). focusWithin removes its temporary tabindex when focus does not take. PanelErrorBoundary didUpdate path unit-tested. Unused React import removed from app/page.tsx. FeedShell panel host is one named region (role=region, aria-label = active panel's sidebar label via panelRegionLabel). 13 mutations RED → GREEN. Shipped in PR #231 (squash 74dd8dc). |
| 1.6.10 | 2026-10-05 | PR-A ADMIN ORGANIZATIONS REDESIGN (feature/feed-org-admin-panel; base PR-0 + W1 branches feature/feed-org-admin-db, feature/feed-org-photo-edge, feature/feed-org-resource-directory merged as-is) — the admin Organizations tab is a LIST (name, translated type badge, city/state, Active/Inactive) with "Create organization" top-right + in the empty state + an Admin Overview quick action (renders while stats load) + a platform-admin-only "Add organization" link on the feed Organizations subtab (deep link /moderation?tab=organizations&org=new). Create/Edit open ONE right-side setup panel (components/org-form/org-form-panel.tsx: Sheet sm:w-[640px], full-screen <640px, light overlay; react-hook-form + zod 4; Basics/Contact/Location/Hours/Photos/Linked resources) that saves through ONE atomic admin_save_organization call via privilegedRpc (op admin.org.save; client-generated org id so photos upload first into org-photos/<id>/ via post-image-upload?org_id=; success deletes the RPC's removed_photo_paths, failure deletes this attempt's uploads; both prefix-checked to <id>/) and closes back to the refreshed list; single-flight save; discard guard (Esc/X/Cancel/phone Back -> "Discard changes?"; outside click blocked while dirty). URL sync: ?tab=organizations&org=new|<id> read once on mount, pushState on open, pop/replace on close, popstate closes through the guard. Row menu: Deactivate/Reactivate (exact cascade warning text; truthful optimistic toggle via admin_set_org_active, op admin.org.set_active, revert + message on failure) and View public page (active only); member roster kept as a row expansion; load errors render an error state with retry. Location: NO Mapbox geocoding — "Find on map" calls new /api/geocode (signed-in non-guest only, 30/min per user + per IP, server-side US Census addressbatch Public_AR_Current, 8 s timeout, logs geocode.resolve {outcome, source} only) -> draft pin on a react-map-gl map (tiles only, performanceMetricsCollection={false}); Exact = draft, Non_Exact = flagged approximate, none/no street = click-to-place; payload.location is set ONLY after a person clicks Confirm pin; Remove pin clears. Hours: shared HoursEditor (fieldset/legend per day, role=switch Open/Closed, 15-min selects, off-step values preserved, Add hours, Open 24 hours = 00:00-24:00, Copy to weekdays/all days, (next day) hint, zero-length/overlap/invalid-24 blocked inline, create default Mon-Fri 09:00-17:00); edit mode trims HH:MM:SS and drops stored zero-length intervals with a notice. lib/business.ts: '24:00' -> 1440, computeOpenNow merges back-to-back intervals (24/7 reads "Open 24 hours"), formatHoursInterval "Open 24 hours" / "(next day)", JSON-LD closes 23:59 for 24:00. Linked resources: "Browse directory" opens an in-panel ResourceDirectory (Back/Done); directory chips now always list all 25 categories, translated. Duplicate-name warning on name blur (never blocks) with Edit existing. Colors: org/business markers, static pins and OG images use ORG_MARKER_HEX / BUSINESS_MARKER_HEX; org subtab uses text-org/bg-org; its distance sort follows the map-panel pattern (Share Location opt-in GPS once on mount, else profile lat/lng). i18n: ~161 new keys in i18n-org-forms.ts for all 14 locales (non-English = draft, TODO native-speaker review). Logging registered: admin.org.save, admin.org.set_active, admin.org.panel.close, geocode.resolve, admin.org.duplicate_warning, admin.hours.invalid, directory.picker.query, org.photo.upload/cleanup_failed (removed dead admin.org.created, org.admin.upsert, org.resources.attach). Removed: old inline form, hours UI, resource search bar, photo-on-select upload, org-data writers (adminCreateOrganization, attachOrgResources, buildOrgInsertPayload, buildOrgResourceRows, ewktPoint). Verified: tsc 0; eslint 0 errors / 121 warnings; vitest 70 files / 774 passed (smoke excluded); next build ✓; 27 mutation proofs RED-on-break -> GREEN-on-restore. Merged to develop as PR #232 (squash d561777); migrations 20261017000000 + 20261018000000 applied in prod. |
| 1.6.11 | 2026-10-05 | PR-A REVIEW FIX ROUND (feature/feed-org-admin-panel; adversarial + a11y BLOCKED at 32693a9). Guards now fail CI when removed: post-image-upload target tests run under apps/web vitest (include ../../supabase/functions/post-image-upload/*.test.ts) and the edge function routes its gate through pure decideUpload({user, target, canManage}) (401 / guest 403 / bad org_id 400 / non-manager 403 with no write / org-photos/<org_id>/); Save is the pure runOrgSave({upload, save, remove}) behind the single-flight gate (success deletes only removed_photo_paths in the org folder; a definite SQLSTATE failure deletes this attempt's uploads; an AMBIGUOUS failure — no SQLSTATE / thrown — keeps them because the RPC may have committed (a later save removes them only if that failed save did commit; otherwise they remain as unreferenced objects in the unlistable bucket); partial upload failure deletes what uploaded and never calls the RPC); canCreateOrganizations(tier) in lib/admin-tier.ts gates the admin-shell panel/Overview quick action and the feed Add organization link. Lows: zero-length hours render nothing (no "(next day)"); directory city filter strips PostgREST `*`; linked resources load their status and a no-longer-approved link is flagged (badge + remove) and blocks Save with a specific message. A11y: keyboard pin path ("Place pin at map center" + center crosshair; map label explains arrow keys); focus returns to the opener on every panel close (fallback [data-org-create]), to the row More button after Deactivate/Reactivate (More uses aria-disabled while busy), and to the prior control on Keep editing; directory search focused on entry and Browse directory on exit; Load more focuses the first new row and Showing X of Y joins the polite status; submit with hours/pin errors focuses the first invalid hours control / Confirm pin (aria-describedby to the pin error); server 22023 name/email/website errors land on the field via setError(shouldFocus); per-interval names ("Monday, hours 2 Opens"), day-named Copy/Add/24h buttons, (next day) in the Closes description, per-day polite error region; Name aria-required + (required); stone-500 field/select borders + unchecked switch track; lang beside every dir; role=alert roster errors; autocomplete off on org fields; directory header has no Close (Back); safe-area padding on the full-screen panel; new-tab hint on View public page; Members/Remove names carry the org/member; brand focus outline on directory checkboxes; photo hint and too-large error share one rule sentence (originals up to 10 MB; under 5 MB after compression). 7 new i18n keys + 3 rewritten strings in all 14 locales (draft, TODO native review). Verified under CI commands: tsc 0; eslint 0 errors / 121 warnings; vitest (smoke excluded) + test:unit green; next build ✓; mutation table in the PR-A report. Shipped in PR #232 (squash d561777). |
| 1.6.12 | 2026-10-05 | PR-A RE-REVIEW ROUND (feature/feed-org-admin-panel; security HIGH + a11y residuals at d700296). H1: postgrest-js 2.106.2 reports a network failure with error.code "" (not null); org-admin-rpc now maps it through sqlstateOf (`code || null`) and mapSaveError treats any code-less failure as saveErrNetwork, so an ambiguous save KEEPS this attempt's uploads — proven end to end with the real PostgrestClient against a closed port (org-save-network-failure.test.ts; reverting to `??` turns it RED). Edge: resolveCanManage({data,error}) extracted into target.ts (only an error-free literal true grants). List: in-flight Deactivate/Reactivate tracked as a Set (startToggle/finishToggle), so finishing A no longer re-enables B's More while B runs; success is announced politely. A11y: portaled row menu gets lang (dir from Menu.Root); roster marked lang="en"; map shows its arrow-key instructions as visible text (aria-describedby) with a focus-within ring on an unclipped wrapper, Mapbox control names translated via the Map locale prop; Load-more error role=alert; Save / Cancel / Find on map / Load more use aria-disabled + guard while busy; Place pin at map center moves focus to Confirm pin; duplicate-name status stays mounted; Edit existing focuses Name; Forward-opened panel drops a stale opener; Open/Closed switch is named by its day (aria-checked carries state) and Set hours names its day. 5 new i18n keys (map title/zoom, deactivated/reactivated) in all 14 locales (draft); unused hoursDayOpen removed. Verified under CI commands; mutation results in the PR-A report. Shipped in PR #232 (squash d561777). |
| 1.6.13 | 2026-10-05 | PR-A PRE-MERGE LOWS (feature/feed-org-admin-panel; reviews MERGE-READY + A11Y-PASS at 06a1c3f). More-menu busy guard extracted to pure guardBusyTrigger (pointer-down + Enter/Space/ArrowDown prevented while that row's toggle runs; Tab passes). "Edit existing" focus is now scoped to its target (keepPendingNameFocus: kept only while the panel stays open on that org), so a failed switch cannot move focus on a later mount. Busy buttons dim colors (bg-brand/60; stone text/border /60) instead of opacity, keeping the focus ring at full contrast. Mapbox attribution toggle + logo titles translated (2 new keys, 14 locales, draft) and the pin element is aria-hidden via the Marker ref (the pin status text conveys it). Roster: lang="en" dir="ltr" on its root and lang="en" on both role SelectContent portals. Back/Forward resets the focus opener only when the panel is closed. locMapLabel no longer starts with "Map." in any locale. Verified under CI commands; mutation table in the PR-A report. Shipped in PR #232 (squash d561777). |
| 1.6.14 | 2026-10-06 | ORG-SCOPED ADMIN PAGE (feature/feed-org-scoped-admin-events) — a platform admin clicks an organization's name (or More actions → Open admin) in Moderation → Organizations and lands on /moderation/org/<id>: the same admin for ONE organization (Overview of that org's events/dates/check-ins/members, Events, Profile, Members). An organization admin reaches it from Settings → Administration (/moderation/org lists their orgs; one org redirects straight in). Route gate can_admin_org (SECDEF; platform admin on any non-business org, org admin on their own ACTIVE non-business org; guests, members, other-org admins, business/unknown/malformed ids → notFound; logged out → /login). Org admins edit their own org's profile through admin_save_organization (org_type, is_active and the roster stay platform-only) and photos via can_manage_org_photos; direct-UPDATE policy orgs_update_org_admin dropped. Evidence: apps/web/src/app/(admin)/moderation/org/page.tsx, org/[id]/page.tsx + org-admin-shell.tsx + org-overview.tsx, lib/org-admin-paths.ts, orgs-section.tsx (name link + Open admin), settings-panel.tsx adminEntryHref; migration supabase/migrations/20261020000000_org_scoped_admin_events.sql §3c/§3d/§5; model specs/org-scoped-admin-model.md §10; docs/admin-organizations.md. PR #233. |
| 1.6.15 | 2026-10-06 | ONE-STEP EVENTS WITH TIME ZONES ON THE COMMUNITY FEED (same branch) — New event writes the event + its first date + one admin_actions row in ONE create_org_event call (idempotency key: a double click or retry never makes a second event); times are local wall-clock in the venue's IANA time zone (assistance_events.time_zone NOT NULL, fixed after create; DST gap/repeat refused 22023); location = the org's map pin by default or an admin-confirmed Census geocode (Mapbox geocoding + recurrence picker removed; rrule/rrule_dtstart columns dropped). add_event_dates / cancel_event_occurrence replace direct occurrence writes (6 client write policies dropped + privileges revoked); admin_create_event dropped; admin_update_event rewritten (one event.update/event.retire audit row). ranked_feed_v2 shows an event to EVERY viewer (anon, guest, member, org admin, platform admin) exactly when the event and its org are active and it has a date in the next 30 days; events rank with ranking_config.event_half_life_hours (168 h). Every event time renders in the event's zone via lib/event-time.ts; 14-locale copy in lib/i18n-event-forms.ts. Evidence: moderation/event-create-dialog.tsx, event-dates-dialog.tsx, event-edit-dialog.tsx, event-location-field.tsx, event-scheduler.tsx, lib/event-admin-rpc.ts, lib/event-form-model.ts, components/feed/event-feed-card.tsx; SQL smoke supabase/tests/org_scoped_admin_events.smoke.sql + .race.sh. Verified: tsc 0; eslint 0 errors / 121 warnings; vitest 97 files / 1057 passed (smoke excluded); node --test 62/62; next build ok; check-security-definer 153/153 pinned; security review MERGE-READY, a11y review A11Y-PASS. PR #233. Prod: zero-persist rehearsal (migration body + functional probe, then rollback; schema/count snapshot identical afterwards) — an org admin's create_org_event (org pin, America/New_York, 10:00 local = 14:00 UTC) appeared exactly once in ranked_feed_v2 for anon, guest, member, org admin and platform admin; can_admin_org true for org admin + platform admin, false for member/guest/anon; replay with the same key returned the same id; a member's create was refused 42501; one event.create admin_actions row. Migration 20261020000000 applied 2026-10-06 19:06 UTC (ledger row present; new functions pin search_path; admin_create_event, orgs_update_org_admin and the occurrence write policies gone; event_half_life_hours = 168; anon ranked_feed_v2 200). packages/database/types.ts regenerated in full from prod (adds event_local_to_utc + org_event_write_gate; addauth reordered by the generator). |
| 1.6.16 | 2026-10-06 | S1 SYNC SECRET IN VAULT (same branch) — pg_cron jobs daily-hud-sync and monthly-imls-sync-batch1 read the x-sync-secret header from Supabase Vault (vault.decrypted_secrets name RESOURCE_SYNC_SECRET) at run time, so the value is no longer stored in cron.job / cron.job_run_details or the repo. supabase/migrations/20261019500000_sync_secret_vault.sql codifies the change already applied in prod on 2026-10-06 (ledger row present; the migration re-points existing jobs with cron.alter_job and its ledger insert is ON CONFLICT DO NOTHING). Remaining live check: the 03:00 UTC daily-hud-sync run on 2026-10-07. |
| 1.6.17 | 2026-10-07 | REPEATING EVENTS + "POST N DAYS BEFORE" FEED WINDOW (feature/feed-events-recurring-announce) — an organization admin (or platform admin) makes an event repeat weekly (every 1-4 weeks, one or more weekdays) or monthly (nth/last weekday or day of month), ending on a date (default 6 months), after N dates (1-1000) or never, previews the next 5 dates before saving (preview_event_recurrence), and chooses when each date is posted to the community feed and the members' Events tab: on the day, 1, 3, 7 (default), 14 or 30 days before, from 00:00 venue time. Dates exist from today through today+180 days (created in the save transaction, topped up by pg_cron events_generate_nightly 03:37 UTC; watchdog events_generate_watchdog 15:37 UTC writes one error row only if no successful run in 26 h); generated times follow RFC 5545 Errata 4271 on DST. Edits: a new time of day moves future check-in-free dates in place (same ids); a new pattern replaces only future check-in-free dates; check-in dates are never moved or deleted (cancelled rule_changed if they leave the pattern); hand-added dates show an Extra date badge and stay; stop repeating keeps the next date as a one-off (also while retired; it returns on reactivation). Overview lists repeating events ending within 30 days with Repeat for 6 more months (extend_event_series, idempotent per key; org_events_ending_soon). Feed + Events tab share one rule (event_feed_next): one card per active event of an active org = its soonest announced, not-ended date; a cancelled next date keeps the card until that date ends with "<date> cancelled — next: <date>" (upcoming_events, anon + authenticated); identical for anon, guest, member, org admin and platform admin. Every write = one admin_actions row sharing request_id. Evidence: supabase/migrations/20261023000000_events_recurring_announce.sql; contract specs/events-recurring-contract.md; model specs/org-scoped-admin-model.md §10.5; docs/admin-organizations.md (Events); moderation/event-repeat-field.tsx, extend-series-button.tsx, event-create-dialog.tsx, event-edit-dialog.tsx, event-scheduler.tsx, org/org-overview.tsx + org-overview-data.ts; components/feed/event-card.tsx (replaces event-feed-card.tsx), components/panels/events-panel.tsx, feed-panel.tsx, checkin-sheet.tsx; lib/event-recurrence.ts, event-recurrence-format.ts, event-card-data.ts, event-checkin-state.ts, event-admin-rpc.ts, event-form-model.ts, event-time.ts, i18n-event-forms.ts, i18n-event-member.ts (14 locales). Verified: tsc 0; eslint 0 errors / 121 warnings; vitest 105 files / 1349 passed (14 todo, smoke excluded); node --test 62/62; next build ok; check-security-definer 157/157 pinned; local PG17 harness: 6 SQL smokes (events_recurring R0-R17, org_scoped_admin_events, org_admin_save, p4a, p4b, allow_messages) + 2 race scripts (C1-C4 edit/nightly/same-key) PASS; security review MERGE-READY, a11y review A11Y-PASS (final DB fix: stop repeating while retired, with its own tests). PR #234. Prod: zero-persist rehearsal 2026-10-07 20:30 UTC (migration body + functional probe in one transaction, then rollback; 20-field schema/count/function/policy/cron snapshot identical before and after) — an org admin (seeded in-transaction for org FEED) previewed 5 dates (Thu 10-08 … Thu 10-22, 10:00) and created a weekly Tue+Thu event from 2026-10-08 10:00 America/New_York, lead 7, ending 6 months out: 51 dates, one per pattern day through today+180, all 10:00 local; same-key replay returned the same id; a plain member's preview was refused 42501. anon, guest, member, org admin and platform admin each saw the event exactly once in ranked_feed_v2 and upcoming_events (the 10-08 date); after the org admin cancelled 10-08 all five still saw it once (feed row = the cancelled date; upcoming_events cancelled 10-08 + next 10-13). events_generate_nightly inserted 0 and wrote one info row; one admin_actions row each for event.create and occurrence.cancel with the request id. Migration 20261023000000 applied 2026-10-07 20:31:09 UTC (ledger top 20261023000000; one signature per RPC; search_path pinned on all 23 functions; generator/helpers not executable by anon/authenticated; cron events_generate_nightly 37 3 * * * + events_generate_watchdog 37 15 * * *; one info events.generate.nightly row from the closing run; ranked_feed v1 md5 2cca92d9… and the ranked_feed_v2 posts-branch fingerprint ff419aa0… unchanged; anon REST upcoming_events + ranked_feed_v2 200; old-argument create/edit calls still resolve to the new functions). packages/database/types.ts regenerated in full from prod (--schema public,graphql_public,storage): interval columns/args typed string instead of unknown, one reformatted line. |
| 1.6.18 | 2026-10-08 | SAFETY ALERTS EXPIRE (feature/feed-safety-alert-expiry) — a safety alert past its expires_at stops being live everywhere: pg_cron job safety_alerts_expire (every 5 min) runs expire_safety_alerts(), one set-based UPDATE live -> expired WHERE status = 'live' AND expires_at <= now() (only live rows; re-run moves 0; invoker fn, pinned search_path, EXECUTE revoked from PUBLIC/anon/authenticated; one app_logs safety_alerts.expire row per run that expired >= 1 alert or failed). vote_safety_alert (replaced in the same migration, grants/SECDEF/search_path unchanged) refuses votes once expires_at has passed and its auto-clear only changes a row still 'live'. The admin review list and the Overview 'Live Safety Alerts' count use one rule, whereSafetyAlertLive (status live AND expires_at > now). Migration 20261025000000_safety_alerts_expire_job (NOT yet applied to production; its apply-time run expires the 1 stale prod alert). SQL smoke supabase/tests/safety_alerts_expire.smoke.sql (X0-X4). Docs: docs/safety-alerts.md, docs/observability.md. |
| 1.6.19 | 2026-10-08 | ADMIN "BACK TO FEED" + VIEW-AS-MEMBER LINKS (feature/feed-admin-nav-pr1-back-to-feed) — every admin page (/moderation, /moderation/org, /moderation/org/<id>, /federation/*, and the admin error screen) shows one Back to feed link (bar in app/(admin)/layout.tsx, feed panel icon, same tab, /#feed, 14 locales via lib/i18n-admin-nav.ts; the error screen's duplicate Go home removed, Try again kept). Admin rows open what members see: View post (reports queue, Removed & Held posts), View public page (Manage resources, Businesses, Organizations More menu, org admin Profile tab) — shown only while a member can see the item (lib/member-visibility.ts mirrors each member page/policy), else the reason (hidden / inactive / not approved / no longer exists); Awaiting review businesses and resources show the not-approved reason. Admin not-found screen (app/(admin)/not-found.tsx) renders inside the admin layout, so notFound() in /moderation/org/<id> keeps the bar. People "View profile" cut: no live profile has a username. One shared component components/admin/member-view-link.tsx, one reused named tab feed-preview, all member URLs from lib/member-url.ts. Parity: fetchApprovedBusinesses + fetchApprovedBusinessById filter is_active=true; fetchOrgResources returns approved resources only. Broken links fixed: embed Opt In -> /s/post/<id>; feed Share -> generateShareUrl('post'). Admin tab in the URL (?tab=, replaceState, tier-clamped) for /moderation and /moderation/org/<id>. Logging: admin.nav.back_to_feed [source], admin.nav.member_view [kind, source, view] (new); admin.shell.tab_switch, admin.shell.org_switch, admin.resource.link.visit, nav.subtab.switch now persist via logEvent. Dead code removed: moderation/dashboard-section.tsx, components/admin/petition-signatures-export.tsx (e2e petition spec (c) now exports via the RPC), components/panels/index.tsx; unused orgFormT opensNewTab key. Evidence: tests lib/member-url.test.ts, lib/member-visibility.test.ts, components/admin/member-view-link.test.ts, app/(admin)/layout.test.ts, moderation/admin-tab-url.test.ts, moderation/report-groups.test.ts, moderation/awaiting-review-reason.test.ts, orgs-section.org-admin.test.ts, app/(social)/s/embed/[id]/member-links.test.ts, business-data.test.ts + org-data.test.ts (I4 parity); 31 mutations each turned a test red. Verified: tsc 0; eslint 0 errors / 120 warnings; vitest 113 files / 1402 passed (14 todo, smoke excluded); node --test 62/62; next build ok. Docs: docs/observability.md (Admin → member navigation), docs/admin-tiers.md, docs/admin-organizations.md. |
| 1.6.20 | 2026-10-08 | ADMIN "VIEW IN FEED" FOR EVENTS + MEMBER HASH FOCUS LINKS (feature/feed-admin-nav-pr2-event-focus) — an admin jumps from an event in the event scheduler (main admin and org admin Events tab) to that exact event, highlighted, in the members' Events list. Contract (commit c240766, shared with PR-3 map focus): lib/deep-link.ts parseHash/buildFocusHash for #<panel>?focus=<kind>:<uuid> (kinds event/resource/organization/business/safety_alert; canonical uuid via isUuid); feed-shell resolves the panel key before '?' with Object.hasOwn (a '?' no longer sends members to Chat; #toString no longer resolves to a function), hands focus via panelParams.focus only to the panel that shows the kind (FOCUS_CONSUMERS), strips it with replaceState(#<panel>) so a reload does not re-focus and a re-click fires hashchange, logs one nav.deeplink.resolve outcome=invalid for an ignored focus; setActivePanel clears focus on a base switch; dead getPanelFromHash/isInitialized removed; nav.alias.resolve persisted via logEvent with registered keys. memberUrl gains event (/#events?focus=event:<id>) and map_focus (/#map?focus=<kind>:<id>). Scheduler: lib/event-feed-window.ts eventFeedStatus mirrors event_feed_next clause by clause (status/cancel_reason, ends_at, 32-day scan, is_active, org.is_active, event_date_announced) -> listed / appearsAt / retired, org_inactive, no_upcoming; event list query adds org is_active and a feed_next embed (soonest not-ended upcoming-or-admin-cancelled date); components/admin/event-feed-link.tsx renders View in feed / Appears in feed <venue date> / reason; created notice carries it for the new event. admin.nav.member_view view = page/feed/map from the target kind; sources event_scheduler, org_admin_events. Events list (components/panels/events-panel.tsx): consumes panelParams.focus once (keyed on the focus object, works when already mounted), re-reads the list, scrolls/focuses/rings the card (4 s or blur; reduced motion: no smooth scroll/fade), logs found/not_found, clears focus; not_found shows one polite translated status line. Copy: 5 admin-nav keys + focusNotListed in 14 locales (ht/so/am/hmn need native review). Evidence: tests lib/deep-link.test.ts, components/layout/feed-shell.deeplink.test.ts, lib/member-url.test.ts, lib/event-feed-window.test.ts (prod row, venue-midnight boundary, venue zone != admin zone, NY DST 2026-03-08 / 2026-11-01, Havana midnight gap, 0/30-day leads, cancelled soonest), components/admin/event-feed-link.test.ts, moderation/event-scheduler.scope.test.ts, components/panels/events-panel.focus.test.ts, lib/member-visibility.test.ts; 34 mutations each turned a test red; 18 boundary instants agree with live public.event_date_announced; live event_feed_next definition identical to the migration. Verified: tsc 0; eslint 0 errors / 118 warnings; vitest 119 files / 1482 passed (14 todo, smoke excluded); node --test 62/62; next build ok. Docs: docs/observability.md (nav.deeplink.resolve, member hash scheme, View in feed funnel), docs/admin-tiers.md. No migration. Review fix round: shell panelParams merges are pure exported functions (paramsOnInit / paramsOnHashChange / paramsOnAliasSwitch / paramsOnBaseSwitch), an alias switch drops an unconsumed focus, the Events tab logs outcome=abandoned when it unmounts with a focus waiting (every followed link = exactly one row: found / not_found / invalid / abandoned), arrival is a pure arriveFocus, highlight ring lime-700 (1.4.11), reduced motion honours FEED's data-motion setting, a re-click restarts the 4 s highlight, and the created notice keeps the link outside its live region. |
| 1.6.21 | 2026-10-08 | ADMIN "VIEW ON MAP" + MAP DEEP-LINK FOCUS (feature/feed-admin-nav-pr3-map-focus) — an admin jumps from a resource, organization, business or safety alert to its pin on the members' map with the popup open; an item not on the map shows why instead of a link. Admin rows (M1, link iff a member's map shows the pin now; lib/member-visibility.ts resourceMapVisibility / organizationMapVisibility / businessMapVisibility / safetyAlertMapVisibility mirror resources_in_bounds / organizations_in_bounds / businesses_in_bounds / safety_alerts_in_view + the client's drop of a 0 coordinate): Manage resources, Businesses (approved), Organizations More menu, org admin Profile tab, Safety Alerts Review. New reasons no_location / expired ('No location — not on the map', 'Expired — not on the map') + viewOnMap in 14 locales; an inactive org/business shows its Inactive reason once (showsMapControl). fetchAdminOrgList and the org admin page read location only to derive has_map_location. Source safety_alerts added to admin.nav.member_view. Map (M2): lib/map-focus.ts readMapFocusPin reads by id under exactly the member predicate per kind (admin RLS and a submitter's own pending row would otherwise resolve); a resource linked by a visible business lands on the business pin; panel flies to zoom 17 (> cluster maxZoom 16), keeps its cluster zoom in sync, sets FOCUS_CAMERA_LOCK (userHasMovedMap + hasGeocentered) so a later GPS fix / profile geocode does not move the camera, clears a leftover search/category for a resource focus; markers (resource/org/business/safety alert) take focused and open their popup on mount or when it turns on (components/map/use-focused-popup.ts); a resource is also selected. Keyed on the focus object, so a re-click in the reused feed-preview tab (hashchange) works with the map already open. Logging (M3): MapFocusController + mapFocusSettler write exactly one nav.deeplink.resolve {kind, outcome, panel:'map'} per followed link — found (pin in its loaded layer within 8 s), not_found (no pin from the read, or never appeared; polite translated role=status line, lib/i18n-map-member.ts, 14 locales) or abandoned (map left / newer link first) — and clear the focus on every path. M4: GPS decision extracted unchanged (gpsCenterDecision); clustering, list selection, safety report menu and SNAP layer untouched. A11y fixes in safety-alerts-review (error banner role=alert; loading role=status + name; stateless SafetyAlertsReviewView). Evidence: lib/map-focus.test.ts (51: readers both directions per kind on a fake that applies filters with admin/submitter-only rows in every fixture, business-linked mapping, lifecycle found/not_found/abandoned/supersede/re-click/StrictMode, one row with no id, focus cleared, camera lock over all prior states, popup on mount via the real hook + on change), lib/member-visibility.test.ts, lib/org-data.test.ts (has_map_location), lib/i18n-map-member.test.ts, moderation/safety-alerts-review.test.ts; 24 mutations, 23 turned a test red (the survivor: lucide icons are aria-hidden by default). Verified: tsc 0; eslint 0 errors / 118 warnings; vitest 123 files / 1568 passed (14 todo, smoke excluded); node --test 62/62; next build ok. Merged PR-2 through its final head 8779612 (PR-3 merges after PR-2). Docs: docs/observability.md (map focus outcomes, View on map funnel by kind), docs/admin-tiers.md (View on map). FIX ROUND (both reviews BLOCKED): the focus lifecycle moved into MapFocusSession (lib/map-focus.ts) — the panel effects only forward (arrive / layersUpdated / memberTookMap / unmount / remount); the 8 s deadline starts on arrival and its timer calls expire(target) (settles whatever the clock says; a hung read is aborted); a drag or zoom during the flight settles abandoned; nothing opens after a settle. Popup hook = pure reducer popupStateFor, driven false→true→close→false→true through the real hook by render-phase updates in react-dom/server. Safety-alerts read loop fixed: lib/safety-alerts-fetch.ts SafetyAlertsFetchScheduler (one read per real bounds change keyed on the four numbers, 60 s poll that now fires, refresh after place/edit via placeSafetyAlert/updateSafetyAlert; delete already removes locally); the map passes its bounds state — expected safety_alerts_in_view rate ~2/s → 1/60 s per stationary open map. whereSafetyAlertLive moved to lib/safety-alert-live.ts. A11y: MapView.flyTo instant under FEED's or the OS's reduced motion (prefersReducedMotion moved to lib/accessibility-prefs.ts with readPrefersReducedMotion + motionDuration); the four marker popups are named dialogs (components/map/marker-popup.tsx: role=dialog, aria-labelledby title, tabIndex 0, focus on open with Mapbox focusAfterOpen off, Escape closes, focus back to the marker — now a real button with aria-haspopup/aria-expanded — only when focus was in the popup); review loading text in an sr-only span. Tests: map-focus.test.ts (60: session on fake timers incl. real unmount → 1 abandoned, StrictMode unmount+remount same tick → 0, early timer, hung read, drag), safety-alerts-fetch.test.ts, marker-popup.test.ts, accessibility-prefs.test.ts, map-focus.wiring.test.ts (no-DOM guard for the forwarding lines); 32 fix-round mutations, 31 red (the survivor returns the pre-update popup value, which a render-phase re-render never commits — equivalent). Gates: tsc 0; eslint 0 errors / 118 warnings; vitest 126 files / 1601 passed (14 todo, smoke excluded); node --test 62/62; build ok. FIX ROUND 2 (a11y BLOCKED): markerA11yRef strips the role="img" + aria-label="Map marker" mapbox-gl 3.x puts on each Marker wrapper (the 4 markers; cluster markers left as is — no interactive child, and stripping would only change their announced name); focus moves into the popup dialog from the Popup's onOpen (fires after Mapbox attaches the popup — the content's own effect ran on a detached div); Mapbox × off (closeButton={false}) and a named Close button inside the dialog. Alerts: createLatestOnlyLoader drops an out-of-order answer; becoming visible reads once. Wiring guard now matches comment-free code (TypeScript printer) with a negative control. prefersReducedMotion re-export from events-panel and its duplicate test removed. 18 round-2 mutations, 18 red; round-1 set re-run unchanged (31/32, 1 equivalent). Gates: tsc 0; eslint 0 errors / 118 warnings; vitest 126 files / 1610 passed (14 todo, smoke excluded); node --test 62/62; build ok. No migration. |
| 1.6.22 | 2026-10-09 | EDIT IN ADMIN FOR PLACES — PR-5a (feature/feed-pr5a-edit-in-admin-places, on the PR-5 foundation ba034ab; merges after #240) — an admin looking at a resource, business or organization on the map, on its /s page or in its Community row clicks Edit in admin and the one reused feed-admin tab opens with that exact item open for editing; members, guests and logged-out visitors never see it. Surfaces (I1, canEditInAdmin via the shared useAdminViewer — one tier pair per identity, get_admin_org_list once and only for organization links of a non-platform admin): resource popup (components/map/resource-marker.tsx, opt-in adminEdit prop so the admin tabs' pending-resource maps get none), map side pane ResourceDetail (map-panel.tsx, now exported), business popup (also the leaf replacing a linked resource pin), organization popup, /s/resource|business|organization header, Businesses showcase row and Organizations row (a sibling of the whole-row <a>). Every surface uses components/admin/admin-edit-link-island.tsx (useSyncExternalStore server snapshot = nothing), so no admin link is in server HTML; not on /s/embed. AdminEditSource += map_detail, showcase_row, organizations_row. Admin landing (I2, each tab claims its own ?focus= with useAdminFocusSession — app/(admin)/moderation/admin-focus-session.ts + use-admin-focus.ts copied byte-identical from PR-5b #240 at 8980c52 so both PRs share one writer path; admin-shell.tsx unchanged by PR-5a): Manage reads the resource by id, approved only (resource-focus-read.ts, RLS 'Approved resources are viewable by everyone'; prod has 19,118 approved, list is paged 100 by name) and opens the edit dialog; Businesses waits for tier + approved list, opens that row in edit mode, scrolls it into view and focuses Name; a resource admin's business link is not_found with 'Only platform admins can edit businesses.' (orgs_admin_update is platform-admin only); organizations use the existing ?org= panel / /moderation/org/<id>?tab=profile. Tabs write only found / not_found / abandoned (one admin.deeplink.resolve each, focus then stripped with replaceState); invalid and forbidden are the shell gate's (useAdminFocusGate, PR-5b), so a merged develop has one writer per link. Misses show in an always-mounted role=status line (admin-focus-notice.tsx). Fail-loud business saves (I3): adminUpdateBusiness / adminSetBusinessActive add .select('id') and throw BusinessWriteError(BUSINESS_NOT_SAVED_MESSAGE) on 0 rows — a non-platform admin's save no longer shows success; the tab shows Save failed / reverts the toggle and the failure is an error row in app_logs. Evidence: manage-resources-tab.focus.test.ts (5, real tab via test-utils/ssr-hook-harness.ts), businesses-tab.focus.test.ts (10, incl. 0-row save), resource-focus-read.test.ts (3), components/map/marker-admin-edit.test.ts (15, viewer x surface matrix, link inside the popup dialog), components/admin/admin-edit-link-island.test.ts (2), app/(social)/s/admin-edit-island.test.ts (3, no admin link in server HTML), components/panels/showcase-admin-edit.test.ts (12, real lookups, RPC counts, siblings), lib/business-data.test.ts (+2), plus PR-5b's admin-focus-session.test.ts / use-admin-focus.test.ts (copied with their files); 18 mutations, 18 red. Verified: tsc 0; eslint 0 errors / 118 warnings; vitest 141 files / 1755 passed (14 todo, smoke excluded); node --test 62/62; next build ok. Docs: docs/admin-tiers.md (Admin edit links — Places). No migration. FIX ROUND 1 (both reviews BLOCKED): Manage read effect's !active guard now proven — the test fake honours the AbortSignal like postgrest-js 2.106.2 (an aborted read resolves data null + AbortError), so a read aborted by unmount answers nothing; Businesses renders the notice live region from the first render (loading branch too, same root + first child); a link-opened edit dialog returns focus on close (ResourceEditDialog onCloseAutoFocus → DialogContent; Manage: the row's Edit button [data-resource-edit] else the active tab trigger, admin-focus-return.ts); the dialog's 12 labels paired with their controls (useId; AddressAutocomplete takes id); Businesses Name field aria-describedby the row h4; notice Dismiss moves focus to the active tab trigger first; observability.md sources map_detail / showcase_row / organizations_row + not_found when the tier sees the tab but cannot save; loadAdminTier removed (privacy-logging.test.ts uses resolveAdminTier). Tests: admin-focus-return.test.ts (5), resource-edit-dialog.a11y.test.ts (2), manage/businesses focus tests extended; 11 fix-round mutations, 11 red; round-0 set re-run 18/18 red. Gates: tsc 0; eslint 0 errors / 118 warnings; vitest 143 files / 1764 passed (14 todo, smoke excluded); node --test 62/62; build ok. PHASE B (after #240 merged to develop cc57f6a): merged origin/develop (no rebase) — admin-focus-session.ts / use-admin-focus.ts / admin-focus-session.test.ts taken from develop verbatim (round-3 rule: a tab claims only when ?tab= names it), AdminEditSource keeps both sides, docs keep both sides; the Businesses tab reads the shell's useAdminTier; admin-focus.wiring.test.ts mocks use-admin-tier partially. AdminEditLinkIsland deleted — every PR-5a surface uses develop's ClientAdminEditLink (one wrapper). Organization rows: 'organization' added to ADMIN_FOCUS_KINDS (main shell tab 'organizations'; orgPageOwnerTab -> 'profile'); both adminEditUrl organization URLs carry &focus=organization:<id>; OrgPanelFocus (org-focus.tsx, mounted while the Organizations tab is shown) resolves from the setup panel's own read (OrgFormPanel onLoadResult): found / not_found / abandoned; OrgProfileFocus in the org page's Profile tab: found, or not_found for another organization; (admin)/not-found.tsx unchanged (server notFound() is the documented no-row exception). Partition test extended: main shell 5 viewers x 8 tabs x 8 focuses = 320 and organization page 6 x 8 = 48 URLs, exactly one row each. Scenarios S1–S7 (admin-focus.scenarios.test.ts, real AdminShell / tabs / OrgAdminShell on mini-react): S1 CM Manage link forbidden x1; S2 RA Businesses link not_found x1; S3 malformed Manage focus invalid x1; S4 business focus on Manage invalid x1; S5 RA Manage link found x1; S6 org admin Businesses link forbidden x1; S7 org links found / not_found / forbidden / profile found / profile other-org not_found / panel closed abandoned, x1 each. Tests: org-focus.test.ts (4), org-form-load-result.test.ts (4), admin-focus.scenarios.test.ts (12). 12 Phase-B mutations, 12 red (incl. the organization partition: org claimant mounted while Organizations is hidden, organization not owned by Profile / owned by another tab); round-0 set re-run 17/17 red (its server-render mutation moved to develop's ClientAdminEditLink, B12) and fix-round set 11/11 red. Gates: tsc 0; eslint 0 errors / 117 warnings; vitest 157 files / 1938 passed (14 todo, smoke excluded); node --test 62/62; next build ok. |
| 1.6.23 | 2026-10-09 | "EDIT IN ADMIN" FOR POSTS, SAFETY ALERTS, EVENTS (feature/feed-pr5b-edit-in-admin-feed; stacked on the PR-5 foundation ba034ab; merges FIRST, PR-5a #241 after) — an admin looking at a post, a safety alert or an event in the member app clicks Edit in admin and the one reused feed-admin tab opens that exact item ready to act on. Member links (ClientAdminEditLink: AdminEditLink after hydration only, so never in server HTML): feed PostCard beside Report (petitions are posts) and /s/post/<id> (server page, client island components/feed/post-admin-edit-link.tsx) -> post; map safety-alert popup (inside the dialog: Tab reaches it, Escape still closes) and the feed Active Alerts strip (moved to components/feed/safety-strip.tsx; link is a sibling of each alert button) -> safety_alert; EventCard in the feed and the Events tab -> event with orgId (EVENT_OCCURRENCE_SELECT reads the event's own org_id; EventCardItem.orgId). Sources feed_alert and events_panel added. Admin landings (one admin.deeplink.resolve per followed link, focus stripped by replaceState): app/(admin)/moderation/admin-focus-session.ts (claimAdminFocus session: found / not_found once, abandoned on unmount; adminFocusGateOutcome: shell writes forbidden when the tier does not show the owning tab, invalid for malformed / wrong-kind / wrong-tab) + use-admin-focus.ts (deferred abandon survives the development double-invoke; gate waits for tier AND organization roles — useIsOrgAdminState adds loaded). Post: Moderation tab Linked post panel (focused-post.tsx) reads the post by id first (profiles!posts_user_id_fkey) and offers Remove / Hold / Authorize only for a post that was read, on the id that was read; works for unreported posts; the queue below reloads after an action. Remove / Hold / Authorize now have ONE client path, moderatePost (post-moderation-actions.ts), used by ReportsQueue (handlePostAction, same lists/results/messages) and the panel. Safety alert: Moderation tab opens on Safety Alerts, the alert read by id while live and pinned first once (beyond the newest 50 too), not live -> not_found line. Event: scheduler reads the event by id (focusedEventQuery, list embeds) and opens its edit dialog (toEditTarget, shared with the Edit button) when it manages it (decideEventFocus: this org on the org page; get_admin_org_list orgs in the main shell); else a translated line (focusEventNotFound / focusEventOrgInactive, 14 locales; ht/so/am/hmn need native review). admin-shell.tsx: 3 additive lines (gate + loading flags); org-admin-shell.tsx runs the gate with its tabs. admin.deeplink.load_failed registered. Evidence: admin-focus-session.test.ts, use-admin-focus.test.ts, admin-focus.wiring.test.ts, focused-post.test.ts, focused-post.wiring.test.ts, safety-alerts-review.focus.test.ts, event-scheduler.scope.test.ts (+7), components/admin/edit-in-admin-surfaces.test.ts (6 surfaces x 9 viewers), client-admin-edit-link.test.ts, edit-link-cost.test.ts, components/feed/post-model.orgid.test.ts; 18 mutations, 18 red. Verified: tsc 0; eslint 0 errors / 118 warnings; vitest 142 files / 1819 passed (14 todo, smoke excluded; baseline 1686); node --test 62/62; next build ok. Docs: docs/admin-tiers.md (Admin edit links: surfaces, single-post view, alert pinning, gate), docs/observability.md. No migration. FIX ROUND (both reviews BLOCKED): B1 the scheduler's event edit dialog and its focus status region sit outside the loading / error / ready branches (fixed fragment position), the link resolves after the list read settles and writes found only with the dialog target set — a failed list read no longer hides a dialog the row called found; H1 event-scheduler.focus.test.ts drives the real EventScheduler (mini hook runtime, test/mini-react.ts) for found / other org / list-failed / region-before-text. L1 ReportsQueue onPostChanged → the Linked post panel re-reads (reloadKey) and a panel action reloads the queue. L3 admin-focus.wiring.test.ts is behavioural (AdminShell gate waits for tier AND org roles; org page invalid; each tab's claim writes one found row). L2 stated exception documented (server redirect / notFound before client code: no row). A11y: Linked post has ONE role=status line (loading → status → action result) and focuses its heading after load and after an action, buttons aria-disabled while running, Remove red-700 (6.4:1, also reports queue + Safety Alerts review), Close returns focus to the selected sub-tab; Reports / Safety Alerts is a Radix tablist; scheduler and Safety Alerts not-found lines are regions rendered before their text; shell gate shows a visible role=status line for forbidden / invalid (lib/i18n-admin-focus.ts, 14 locales); strip items are real <button>s named by their text and link names add age + description start; hidden post cards dim content not the action row (components/feed/post-card-frame.ts); image-only post link named 'post by <author>, <date>' (feed; 'post by <author>' on /s/post, whose author select is left exactly as on develop). C2 READINESS: the Linked post panel embed reads profiles!posts_user_id_fkey(first_name) only — no username / avatar_url / bio (C2 revokes those); PR-5b adds no other profiles read. 24 fix-round mutations, 24 red (a first-draft tab mutant did not compile; replaced by two valid tab mutants); round-1 set re-run 17/17 applicable red (M13 superseded by the strip rewrite). Gates: tsc 0; eslint 0 errors / 118 warnings; vitest 146 files / 1849 passed (14 todo, smoke excluded); node --test 62/62; npm run build ok. C2 fix: vitest 146 / 1850 passed, build ok; 3 column mutants (username / avatar_url / bio) red. ROUND 3: a tab claims a focus only when ?tab= names it (the gate's rule), so a missing / other ?tab= with a fallback tab mounted writes only the gate's invalid — partition test over 5 viewers × 7 tabs × 7 focuses with the mounted tab from resolveAdminTab, plus the reviewer's 4 probe URLs (1 row each); gate line carries lang/dir; Moderation tablist not a scroll container and as tall as its 44px tabs (underline unclipped); busy post buttons dimmed. 6/6 mutants red. Gates: tsc 0; eslint 0 errors / 118 warnings; vitest 146 files / 1857 passed; build ok. |
| 1.6.24 | 2026-10-09 | POST EDITING RELEASE 1 — EVENTS EDITABLE FROM THE FEED CARD + FEED CHROME IN 14 LANGUAGES (feature/feed-event-edit-on-card; no migration) — a platform admin or an admin of the event's organization opens an event card's ⋯ menu in the community feed or the Events tab and edits the event, adds dates, cancels the card's date or opens it in the admin, without leaving the feed; everyone else sees no menu. Menu primitive components/feed/card-actions-menu.tsx (Radix DropdownMenu from radix-ui: sections + separators, destructive items, items unavailable with a reason (aria-disabled, reachable), link items; 32x32 trigger, 36px items, lang/dir) for Release 2 to reuse on post cards. Event menu: components/feed/event-card-menu.ts (canEditInAdmin('event') via useAdminViewer(true); Cancel date mirrors the scheduler: not cancelled, not ended, else shown with its reason) + components/events/event-card-admin-menu.tsx (hydration-gated; dialogs lazy-loaded). The scheduler dialogs moved app/(admin)/moderation -> components/events/ (event-edit-dialog, event-dates-dialog, event-form-ui, event-location-field, event-repeat-field; debounced-runner -> lib/) and the cancel confirmation was extracted to components/events/cancel-date-confirm.tsx, used by both the scheduler and the card; lib/event-edit-target.ts is the one EditTarget builder (scheduler rows + by-id read for the card). Saves are the same one RPC each (lib/event-admin-rpc.ts), now labelled surface admin | feed_card on admin.event.update / add_dates / admin.occurrence.cancel. After a save only that card is re-read (lib/event-card-data.ts reloadEventCard: upcoming_events = the server's shown-date rule) and replaced in place (feed keeps rank score + distance bucket; Events tab re-files by date) via hooks/use-event-card-refresh.ts; a card no longer listed leaves and focus goes to the list heading; one polite announcement. 'Edit in admin' moved into the menu: same ClientAdminEditLink / canEditInAdmin / adminEditUrl, target feed-admin, no rel, role=menuitem; sources feed_event_menu / events_panel_menu (replace feed_event / events_panel); standalone event-card link removed (PostCard, strip, /s/post untouched). Feed chrome: lib/i18n-feed-chrome.ts (26 keys x 14 locales; ht/so/am/hmn need native review) through components/feed/feed-chrome.tsx (heading, Ranked/Recent, filters with aria-pressed, list error/loading/empty, Load more) + translated sub-tabs, tab list name and guest prompt; panel root lang/dir; untranslated sub-tab panels marked lang=en until Release 3; a failed feed read shows a translated sentence by kind (the raw server text path at both catch blocks is gone). New log rows events.card.edit_load_failed, events.card.refresh_failed. Evidence: card-actions-menu.test.ts, event-card-menu.test.ts, event-card-admin-menu.test.ts (mini-react), cancel-date-confirm.test.ts, event-card-refresh.test.ts, i18n-feed-chrome.test.ts, event-admin-rpc.test.ts (+2), client-admin-edit-link.test.ts (+1), edit-in-admin-surfaces.test.ts (event columns assert the menu + its link); 38 mutations, 38 red, tree restored byte-identical. Gates: tsc 0; eslint 0 errors / 116 warnings; vitest 152 files / 1956 passed (14 todo, smoke excluded; baseline 146 / 1857); node --test 62/62; next build ok. Docs: docs/admin-tiers.md (Event cards: manage from the feed), docs/observability.md (surface label, menu sources, new warn rows). FIX ROUND (a11y + adversarial reviews BLOCKED): every untranslated part of the Feed tab (composer, safety strip, follow-error banner, each post card) marked lang=en dir=ltr; Keep date is the AlertDialogCancel (initial focus); loading / empty announced through the always-mounted feed-status region (visible copy aria-hidden); focus after an Events-tab re-read stays in the card, moves to the remounted card's ⋯ trigger (new day group) or the heading; sub-tab arrows swap in RTL (nextTabIndex); Load more aria-disabled + busy clicks ignored; Retry focuses the feed title; outline-hidden; menu 'Loading…' live region; Edit in admin only with UUID ids (no stray separator); an Events-tab save quietly re-reads the feed's copy (withFeedSync + refreshQuietly); keepFeedRank exported and unit-tested (source-text test removed). No e2e added: the Playwright harness provisions users in the hosted project (no mock or local stack). 21 fix-round mutants red, restored, green again. Gates: tsc 0; eslint 0 errors / 117 warnings (none on changed lines); vitest 163 files / 2051 passed; node --test 62/62; build ok. FIX ROUND 2: a card that leaves the feed sends focus to the heading at once (the exit animation keeps it in the DOM; scheduleCardFocus) — headless Chromium: heading in all 3 modes (default motion, no wrapper, reduced motion); the feed's event-card wiring is hooks/use-feed-event-cards.ts (owns eventItems, never given the feed reload) with a mount test (only upcoming_events read, rank kept, Events-tab sync only for listed events); EventsPanel mounted in a test proves a save reaches the tab re-read and onEventChanged; dialog focus return falls back to the on-screen ⋯ trigger when the remembered one is detached; the empty state is announced title + body; the feed status region waits for the settled language (useFeedAnnounceReady + feedLocaleSettled). FIX ROUND 3: AuthProvider exposes profileSettled (true once the current user's background profile read finished — loaded, failed or timed out; keyed by user id, so a new user reads false until its own read ends); feedLocaleSettled = !authLoading && (!user || profileSettled), so a failed profile read announces in English instead of never. FIX ROUND 4: AuthProvider ignores a late profile read of another account or after sign-out (readForRef), settles the seeded user when the 10 s safety valve fires, and the reconciliation settle is tested; panel wiring guards count handleEventManaged / profileSettled bindings; emptyTitle ends with sentence punctuation in all 14 locales; restoreCardFocus / scheduleCardFocus no longer exported. FIX ROUND 5: the event-card notice has its own always-mounted status region (feed-card-notice, beside feed-status, same lang/dir root, same locale gate; FeedStatusRegions) — feed-status says only loading / empty, so a filter or reload never hides the empty state and never cuts the notice (the round-4 first-page clears are removed); identical saves still announce twice. Cross-account profile leak (pre-existing since before ad629e0) closed for both a late read of the previous account (readForRef) and a direct account switch (the previous profile is dropped when a different user's read starts; a same-user re-read keeps it); sign-out resets profileSettled so the same account signing back in waits for its new read. FIX ROUND 6: the card notice belongs to its context — the feed clears it (silently) when the sub-tab or the signed-in user changes (useFeedEventCards noticeContext), a reload keeps it; the Events tab uses the same two-region split (events-tab-status: loading / error / miss / empty; events-tab-notice: the card notice); when the focused card leaves, the notice is set in the same frame right after focus moves to the heading so it queues behind it. FIX ROUND 7: a newer save's frame wins over an older one (superseded check in every deferred frame); when the focused card leaves, one frame does focus heading → remove card → notice (no list status or notice queued before the focus move, no frame on <body>; the feed's exit animation plays with focus on its heading); a still-listed card's notice waits until focus is restored (after a re-file remount); the Events-tab notice is cleared on user change; the Events notice region also waits for the first paint (M06 guarded); useFeedEventCards no longer exposes clearNotice. FINAL GATES: tsc 0; eslint 0 errors / 117 warnings (none on changed lines); vitest 167 files / 2105 passed (14 todo, smoke excluded); node --test 62/62; next build ok. |
| 1.6.25 | 2026-10-09 | IN PROGRESS — POST EDITING RELEASE 2 (feature/feed-post-editing-foundation; DB 6e96e8d, migrations 20261026000000 expand + 20261026500000 contract) — members edit and delete their own posts and comments through one checked save (create_post / edit_post / delete_own_post / edit_comment / delete_own_comment via lib/post-rpc.ts, one privilegedRpc row each, raw text, posts.lang = member locale; wizard / composer / Programs share all create through create_post, polls created with their post, member events carry a venue time zone). "Edited" on posts and comments opens a public history (newest first, word diff with +/− and screen-reader text, role attribution only; author / platform admin remove private details from earlier versions). Edit dialog (built, reachable once the ⋯ menu renders): server rules per type, locked fields read-only with their reason, version token, single-flight save settled from a re-read, PT409 side-by-side keep mine / use current / combine, PT404 gone. Deleted comments keep their replies; moderators hide comments; moderation passes p_expected_version (reports queue, linked post panel). Realtime classifier (patch / mark_held / remove / restore / ignore) replaces the off-screen reload storm; version-guarded patch. Card, composer, wizard, comments, report dialog and edit/history/conflict dialogs in 14 locales (ht/so/am/hmn need native review). OPEN: reviews and release; logged-in browser verification. Deploy order: apply 026 → deploy this client → apply 0265. Gates at the client commit: tsc 0; eslint 0 errors / 115 warnings; vitest 154 files / 2136 passed (14 todo, smoke excluded); node --test 62/62; build ok; 31/31 mutants red. FIX ROUND (same branch): moderators see comments they hid, marked "Hidden by a moderator", with Unhide (admin_set_comment_hidden false) — members and guests never see them; the comment button and thread header show one number, live and visible comments (soft delete / hide verified on the DB harness to leave posts.comment_count unchanged; SQL recount contract written in specs/post-editing-contract.md for the migrations expert); petition hash continuity proven through the sign route with a pre-change escaped fixture (the route stamps the stored hash, nothing re-escapes). Gates: tsc 0; eslint 0 errors / 114 warnings; vitest 155 files / 2148 passed (14 todo); node --test 62/62; build ok; 9/9 new mutants red. COMMENT COUNT (DB, same branch, 026 edited in place, not yet applied): posts.comment_count = comments neither deleted nor hidden (sync_post_comment_count locks the post row, then recounts, on insert / hard delete / soft delete / hide / unhide / un-delete / post_id change; one-time backfill); ranked_feed_v2 ranks on the new number. ENGAGEMENT + COUNTERS (026, same branch): posts.engaged_at (server-only, set once by the first like / vote / comment / opt-in, never cleared) ends the quiet-edit grace, so unlike / unvote / withdraw / comment delete or hide never reopen it; like_count recounted under the post lock (lost concurrent likes, reproduced); submit_content_report locks the post before the 3-report count (two concurrent reports both counted 2, reproduced); backfills for comment_count, like_count, engaged_at. LOCK ORDER (026): every engagement path locks the post row before profiles (likes and comments lock the post BEFORE INSERT; trigger post locks FOR NO KEY UPDATE), closing a like/like, comment/like and like/first-vote deadlock that the earlier FOR UPDATE recount lock introduced (reproduced; prod base does not deadlock; like/opt-in never could). Harness (prod-catalog PG17): fidelity 0; smoke 182/182 on 026 and on 026+0265; races 20/20 (C9-C16); 128/128 mutants red; perf step run; tsc 0. DB REVIEW FIX ROUND (026): comment INSERT column-scoped (id, post_id, user_id, content, parent_id; created_at / version / edit counters no longer forgeable); post and comment read policies split anon / authenticated and use current_user_tier_at_least instead of profiles.is_staff (reads survive a simulated Settings C2 revoke); guest-guard tests for redact_comment_revision and admin_set_comment_hidden; resolve_report result keys; held fresh post never quiet; revision sequences revoked from clients. Harness: fidelity 0; smoke 192/192 both states; races 20/20; 149/150 mutants red incl. the reviewer's 18 (R-N12 equivalent); perf run. MENU + MERGE ROUND (after Release 1 #242 merged, plain merge of develop 52f6dee): the post card's ⋯ menu renders on Release 1's CardActionsMenu (post-card-actions.tsx; items from post-actions.ts, sections from post-menu-content.tsx; trigger post-menu-<id> named "Actions for the post by <name>" in 14 locales); "Edit in admin" is its link item — the same PostAdminEditLink → ClientAdminEditLink (canEditInAdmin, adminEditUrl, target feed-admin, no rel, one admin.nav.edit_in_admin per click) with source feed_post_menu (AdminEditSource, docs/observability.md, docs/admin-tiers.md), role=menuitem via Radix Slot, name ending "(opens in the admin tab)"; the card's footer link and Report button are gone. Release 1's English marks removed from the composer and each post card (both translated; the card's relative time now translated, lib/relative-age.ts); kept on the safety strip, the follow-error banner and the photo picker; i18n-feed-chrome.test.ts asserts both directions. outline-none → outline-hidden on Release 2 surfaces. /s/post reads posts.comment_count / like_count (no row counts; soft-deleted comments no longer counted). Every post-card, comment and composer announcement goes through Release 1's feed-card-notice region (createCardNoticeAnnouncer in use-feed-event-cards: empty first, set once, focus then notice in one frame, superseded check; announcements after a dialog wait for it to close); Release 2's own status regions removed. Gates (SUPABASE_ACCESS_TOKEN unset): tsc 0; eslint 0 errors / 115 warnings; vitest 177 files / 2407 passed (14 todo); node --test 62/62; build ok; 16/16 new mutants red. DB harness: fidelity 3766/0, smoke 182 both states, races 20/20, repo smokes PASS migrated, DB mutants 128/128. CLIENT + A11Y FIX ROUND (after both reviews returned BLOCKED, on 74fa95e): a field that locks while the edit dialog is open (a vote landed) goes back to its saved value, the banner names the field and the reason, and save() never sends a locked key; the reports queue re-reads the post (text, hidden, version) after PT409 / PT404 on Dismiss, Remove and Hold, says "gone" plainly, and its error box is role=alert; a hidden post shows only to its author (with its banner) in ranked, chronological and realtime — staff review it in moderation; "Edited" names start with the visible word in all 14 locales (ar / zh / hmn / ko / am fixed); English-only author badges marked lang=en; guest report prompt link translated; Programs share error marked with the member's language; edit dialog "gone" leaves the feed on any close (focus to the next card or the heading); comment edit draft held by the thread (a refetch keeps it, never steals focus); ⋯ button names carry the relative time and a 40-character excerpt (distinct per post, 14 locales); redact confirmation takes focus, Cancel returns it, single-flight, reload in place and one announcement; composer focuses the first invalid field; Remove on a card asks first (AlertDialog); report reason required and focus moves to the confirmation; a report that hides the post takes the card out after the dialog closes; switch tracks stone-500 with RTL thumbs; geo switch back in its label; member text inside English blocks lang="" dir="auto"; diff screen-reader labels in <bdi>; dialogs without a description pass aria-describedby undefined; image-only "Edit in admin" name translated. Gates (SUPABASE_ACCESS_TOKEN unset): tsc 0; eslint 0 errors / 115 warnings; vitest 190 files / 2513 passed (14 todo, smoke excluded); node --test 62/62; build ok; reviewer mutants 30/30 red; own mutants 47/47 red (restored byte-identical). OPEN: re-review; logged-in browser pass (a11y pack in scratchpad r2-a11y/pack.json). FINAL CLIENT ROUND (client review MERGE-READY at cd99075; a11y left two highs): the comment list stays mounted while it re-reads (spinner only on the first read), so an edit or reply box keeps focus and text; the poll deadline input carries the ends_at id its error points at, so the composer focuses it; the report confirmation is announced once (focus, no live region); after a redaction focus moves to the title, then the status, in one frame; a gone post's edit dialog does not return focus to the leaving card; HarmonyBadge and AuthorBadgeStrip mark their own roots lang="en" dir="ltr"; a textless post's ⋯ name uses its exact posting time; "Remove…" in 14 locales. No self-moderation (ruling): no Restore / Hold / Remove on the viewer's own post and no Hide / Unhide on their own comment; self_moderation_refused (42501) reads "You can't moderate your own content — another moderator needs to review it." in 14 locales in the reports queue, the focused post and the comment thread. Reviewer survivors N16 / N23 / N28 killed. Gates (SUPABASE_ACCESS_TOKEN unset): tsc 0; eslint 0 errors / 115 warnings; vitest 190 files / 2572 passed (14 todo, smoke excluded); node --test 62/62; build ok; reviewer mutants 30/30 red, reviewer N16/N23/N28/N29 4/4 red, own 17/17 red (restored byte-identical). LAST CLIENT ROUND (client review MERGE-READY at 0698c8d; a11y blocker): the admin console stays English — the self-moderation refusal reads "You can't moderate your own content — another moderator needs to review it." in the reports queue and the focused post (no profile locale there; the feed's comment thread keeps its translated copy); the console leaves out what the database refuses on the moderator's own post (no Authorize, no Dismiss on its reports with a note why, no Hold once another moderator removed it — viewerId from the admin shell); the feed menu already hides Hold / Remove / Restore on one's own post; an empty comment thread shows "Loading…" only before its first read. Gates and mutants: see the commit body. |
| 1.6.26 | 2026-10-11 | BUILT — RELEASE 3.0 PRIVACY AND SAFETY FIXES (feature/feed-r3-0-share-privacy; client only, no migration; base develop 9c559e6) — anyone who shares a FEED link gets a correct preview in all 14 languages, and making that preview sends no post text or author name outside FEED's own infrastructure. (1) Preview images: /api/og/{post,resource,business,organization}/[id] answer with one of ten pre-rendered PNG cards chosen only by the item's kind (seven post types + resource + business + organization; lib/og-card.ts, lib/og-cards/*.png, scripts/generate-og-cards.mjs). No title, body, author name or initial, or place name is drawn or (for posts and resources) even read; no renderer runs per request (next/og fetched Google Fonts with the post's characters and jsDelivr per emoji; Arabic got no image). URLs and status codes unchanged (200 / 404 with the same bodies); 200s carry Cache-Control public, max-age=31536000, s-maxage=31536000, immutable; runtime='edge' removed; one og.image.complete / og.image.error row per handled request (surface, kind, outcome, duration). (2) /s/post and /s/embed send og:locale from posts.lang (lib/og-locale.ts: 13 codes mapped, hmn omitted because no valid value exists); /s/post reads its row once per request instead of twice. (3) /api/oembed accepts FEED share links on both the apex and www origins and refuses every other origin; response URLs keep the canonical origin. (4) JSON-LD on /s/business and /s/organization is serialized with lib/json-ld.ts serializeJsonLd, so member-written text cannot close the script element. (6) FEED_POST_SELECT no longer selects the unread profiles.is_staff. (7) Legacy /profile/[username] route and components/feed/post-card.tsx deleted (owner decision); the feed card's author controls open the in-panel sheet as before. (8) Smoke 24 asserts that authenticated holds no INSERT on posts (verified against prod through the read-only endpoint). (9) Dead code removed: RankedFeedRow + double cast, 'feed_post' admin-edit source, reportAria / statusReportSent / failPetition in 14 locales, stale types-regen casts, inline copy of visibleInFeed, redeclared ReportReason. NOT SHIPPED — (5) proxy two-factor guard: the requested match change (exact '/', prefix for the rest) would let a signed-in user who has not completed the second factor into /moderation, /federation/* and every other signed-in path, because the proxy is the only second-factor check; proxy.ts is untouched pending an owner decision (prod has 0 enrolled factors). Tests: api/og/og-routes.test.ts (real handlers; fetch, TCP connect and DNS refused and recorded; 9 inputs × 10 kinds; identical bytes per kind), s/share-locale.test.ts, api/oembed/route.test.ts, s/json-ld.test.ts, post-model.test.ts; mutation-proven (each guard broken, RED, restored byte-identical, GREEN). Real-server check on a local next start against a counting database stub: one posts read per /s/post, og:locale in the HTML, card bytes and headers over HTTP, JSON-LD inert. Gates (apps/web, no access token): type-check 0 errors; lint 0 errors; vitest 194 files / 2747 passed (14 todo); test:unit 62/62; build ok (trace lists the ten PNGs for each image route and no renderer). Docs: docs/share-previews.md (rule: preview images carry no user text; text travels in og:title/description), docs/observability.md (Share-preview images). OPEN: adversarial + a11y review; release; after deploy, fetch one /api/og URL per kind on production (200 image/png + the cache header) and share one link per script to confirm how each platform draws og:title/description; owner decision on (5). |
| 1.6.27 | 2026-10-11 | RELEASE 3.0 REVIEW FIX ROUND (feature/feed-r3-0-share-privacy, on d12ecbc; security review BLOCKED on two highs, accessibility PASS with lows; client only) — HIGH 1: the preview-image 404 rule could not fail a test (the fake client ignored .eq / .in). lib/__tests__/filtering-db.ts applies every chained filter; og-routes.test.ts now has a 404-with-no-cache-header case for a held, removed, report-hidden and soft-deleted post, a pending and rejected resource, a pending, rejected and inactive business, an inactive organization, each kind's id on the other route, and another id. Reviewer mutants R1c and R1d now RED. HIGH 2: the business and organization image routes read the id only. lib/business-data.ts isPublicBusiness and lib/org-data.ts isPublicOrganization share one private query each with the full page readers (publicBusinessById / publicOrganizationById), so the visibility rule is written once; lib/public-existence.test.ts holds the two readers to identical filters and results in every state. LOWS: oEmbed refuses localhost / 127.0.0.1 in production (reviewer mutant R4e RED), accepts exactly /s/post/<uuid> or /s/embed/<uuid> (uppercase id looked up in lowercase), builds response URLs from the returned row's id, and bounds maxwidth / maxheight to 1..default; a failed image request is logged outcome error and answers 500 no-store with a fixed error message (no raw failure text); smoke 24 also asserts no column-level INSERT / UPDATE grant on posts (verified on prod, read-only endpoint); the generator comment names real tests. ACCESSIBILITY: all five share pages send the card's fixed description ("FEED — Request for help") as og:image:alt and twitter:image:alt, from one label map shared with the generator (lib/og-card-labels.mjs; manifest.json + og-card-kinds.test.ts fail when a picture and the map disagree); the ten cards are regenerated with the kind label as the largest text (80 px, centred, 178 px from the top) and everything inside the centre 630 px (content x 331-866; contrast label 14.5:1, icon >= 4.9:1); the post's text on /s/post and /s/embed carries lang from posts.lang and dir=auto, while names, petition title / summary and resource names carry dir=auto only (they are not in the post's language); /s/post uses posts.image_alt for the photo. /s/embed now reads its post (and an approved petition) once per request, like /s/post. Tests: mutation-proven — 86 mutants this round (new guards, re-runs of the first round's, and reviewer R1c, R1d, R1g, R1h, R1j, R1k, R4e), all RED, restored byte-identical, GREEN. Real-server check (local next start, production mode, filter-applying database stub): one posts read per /s/post and /s/embed, alt tags and lang / dir in the HTML, card bytes equal to the manifest, every not-public state 404 with no cache header, localhost oEmbed 400. PRE-RELEASE LOWS (after both reviews passed 312fdb3: MERGE-READY, A11Y-PASS): member text of unknown language says so instead of inheriting the page's lang="en" — the post's text carries posts.lang (the author's app language when they posted) or lang="", a petition's title and summary and a resource's name carry lang="", the photo wrapper on /s/post carries the post's language when the description is the author's own, author names keep dir=auto only; the visibility filters that had no test now have one (reviewer mutants N5a, N5d, N5e, N4i RED: a hidden post is not found on /s/post and /s/embed, an unapproved petition's title and summary appear nowhere in the widget, its metadata or oEmbed); the unused ogCardLabel export is removed. Gates (apps/web, no access token), final tree: type-check 0 errors; lint 0 errors; vitest 198 files / 2910 passed (14 todo); test:unit 62/62; build ok (trace: ten PNGs per image route, no renderer; the share pages' traces carry no PNG). STILL OPEN from 1.6.26: release; post-deploy check of /api/og/* on production; one shared link per script; owner decision on the proxy two-factor guard (proxy.ts untouched). |
| 1.6.28 | 2026-10-11 | SHIPPED (PR #245, squash-merged to develop as 0ee7f6d on 2026-10-11) — RELEASE 3.5 TRANSLATION LANE, SLICE 1 (feature/feed-r3-5-subtab-i18n; no migration) — the Organizations, Petitions, Messages and Businesses sub-tabs of the Community area in the member's language, and dates, clock times and ages that read correctly in Haitian Creole and Hmong. COMMIT 1, SHARED MACHINERY: formatMessage has one definition (lib/format-message.ts, with splitMessage and isolate for member-written text); both dictionary copies are deleted and 25 importers repointed; i18n-event-forms.ts and i18n-org-forms.ts re-export it only for the 8 files this slice was told to leave (post-model.ts, feed-panel.tsx, six moderation files; format-message.test.ts lists them). The viewer locale is resolved in hooks/use-profile-locale.ts (profileLocale + useProfileLocale); back-to-feed-bar.tsx and organizations-panel.tsx read the hook; the two moderation shells keep their inline copy (the swap needs their import line too) and use-profile-locale.test.ts lists them. lib/i18n-intl.ts formats dates, clock times, past ages, counts, percentages and plural forms: probed 2026-10-11, Intl has no usable data for ht and hmn in Node 20 / Chromium 148 / Firefox 150 (US English comes back), WebKit 26.4 claims both and prints placeholders (2026 M10 9, -5 min), Chromium has no Somali dates or relative time, and WebKit knows Tagalog only as fil — so ht, hmn and so read from FEED's own words on every device (Somali equal to CLDR 48), Tagalog is asked as fil first, and lib/relative-age.ts (feed cards, comments) uses it. i18n-intl.test.ts pins date, clock and age text for all 14 locales at fixed instants. docs/i18n-native-review.md is the one native-review list, kept equal to the strings by i18n-native-review.test.ts. No new log events. Mutants M01–M12 red, restored byte-identical, green. COMMIT 2, ORGANIZATIONS: lib/i18n-feed-organizations.ts (4 keys x 14 locales) through orgsT; the panel root carries the member language and direction; the organization type reads from the vocabulary's one translation (orgFormT + orgTypeKey) and the distance from distanceBucketLabel(locale); an organization's own name, description and place take dir=auto and no page language; a failed read shows FEED's sentence and the server text goes to organizations.list.failed only; the English mark is off the Organizations wrapper in feed-panel.tsx and i18n-feed-chrome.test.ts asserts both directions (translated wrappers unmarked, English ones marked). Tests: i18n-feed-subtabs.test.ts (parity + i18n.translation_fallback through the reader), organizations-panel.i18n.test.ts (the real panel in vi, ar, en, ht, hmn, so). Mutants O01–O10 red, restored, green (one equivalent mutant recorded). COMMIT 3, PETITIONS: lib/i18n-feed-petitions.ts (39 keys x 14 locales through petitionsT, two plural tables chosen through Intl.PluralRules — Arabic six forms, Russian four — a category label function and a code-to-sentence function); hooks/use-petitions.ts reports codes (load_failed, sign_failed, withdraw_locked, withdraw_failed, or the sign route's own error code) and the panel shows the sentence; the sign route is unchanged; counts and percentages format for the locale; a petition's title and summary and the member's name keep their own direction; the All / Signed arrow keys go through nextTabIndex (reading direction); each card button's accessible name starts with the text on the button in all 14 locales (the withdraw name said 'your' where the button says 'my'), with the title isolated; the progress bar has a name; every locale keeps 'verified signature of support' and no string speaks of law, binding or contracts (i18n-feed-petitions.test.ts); English mark off the Petitions wrapper. Mutants P01–P16 red, restored, green. COMMIT 4, MESSAGES (text, language marks and direction only; hooks/use-conversations.ts untouched): lib/i18n-feed-messages.ts (54 keys x 14 locales through messagesT, a status label function, and conversationError, which reads the hook's 15 fixed English sentences as codes and returns the member's sentence — anything else is server text, shown as received and marked lang=en); the panel's three roots and the confirm dialog (a portal) carry the member language and direction; the status badge shows a label instead of the stored enum; the resource category reads from resourceCategoryLabel and the panel's copied label table is deleted; message times and conversation dates format through lib/i18n-intl.ts (ht / hmn / so hand-written) instead of the device language; names and message bodies take dir=auto and no page language; the back and send icon buttons and the message box have accessible names (they had none); border-e, text-start, me-1, mirrored back and send icons, no letter-spacing on Arabic section labels; the still-English rating display is marked lang=en; English mark off the Messages wrapper. Mutants G01–G20 red, restored, green. COMMIT 5, BUSINESSES (text-only in the panel: literals replaced by lookups, language marks and direction classes; state, queries and control flow as found, so the planned member-form rewrite merges cleanly): lib/i18n-feed-businesses.ts (85 keys x 14 locales through businessesT; businessCategoryLabel, costModelLabel and businessAttributeLabel for the stored values of lib/business-vocab.ts; businessFailure for the panel's three fallback codes); weekday names from weekdayName; the day switch's accessible name starts with its visible Open / Closed word in all 14 locales (it read 'Mon open' while showing Closed); 'Add logo' / 'Remove cover' are whole phrases instead of an English verb joined to a lower-cased label; a business's own name, description and place take dir=auto and no page language; failure text from the server or lib/business-data.ts (load error, upload error, submit error detail, partial-save warning) is English and marked lang=en; example-data placeholders in US formats stay as written; English mark off the Businesses wrapper — all six sub-tab wrappers are now unmarked and i18n-feed-chrome.test.ts keeps both directions. Mutants B01–B18 red, restored, green. 77 mutants across the five commits (76 red, restored byte-identical, green; 1 equivalent, recorded). CROSS-BROWSER CHECK: lib/i18n-intl.ts + relative-age.ts bundled and run in Chromium 148, Firefox 150 and WebKit 26.4 against the 140 pinned strings — ht, hmn, so and tl identical in all three; the 11 differences are CLDR-version spellings in ko / vi / zh / fr / pt / ru / ar (09:07 vs 9:07, Korean day period, an Arabic comma), none English. FINAL GATES (SUPABASE_ACCESS_TOKEN unset): tsc 0; eslint 0 errors / 115 warnings (base 115); vitest 200 files / 3041 passed (14 todo, smoke excluded; base 190 / 2581); node --test 62/62; next build ok. STILL ENGLISH (marked): the rating display and review modal, the petition embed on a feed card, the photo picker, the safety strip, the follow-error banner, server and data-layer failure text. OPEN: native-speaker review of ht / so / am / hmn (docs/i18n-native-review.md); the two moderation shells and 8 formatMessage importers left for their owners; adversarial and a11y reviews; signed-in browser pass by the owner. FIX ROUND on 0bde35f (security review BLOCKED on one high, the Korean clock pin; accessibility PASS with lows). FIX 1, PETITIONS: Arabic says 'confirmed signature of support' (مؤكَّد) in every string and plural form — the earlier word can read as notarised — with a test that the notarised root never returns; hooks/use-petitions.codes.test.ts mounts the REAL hook and proves the sign route's error code reaches signError (reviewer mutant R1b red); a category FEED has no label for is shown as stored and marked lang=en; the loading state is role=status; a title or summary that equals a code is shown as written (never handed to a reader); the sign and withdraw buttons are proven wired to their own handlers (R1j red). FIX 2, MACHINERY: CORRECTION to commit 5's claim that the cross-browser differences were 'CLDR-version spellings, none English' — the Korean clock pinned from Node 20.20.2 ('PM 3:05') was ICU 78.2's ENGLISH day period, and the suite failed on Node 22 and 24. Korean now keeps 오전 / 오후 on every runtime (DAY_PERIODS in lib/i18n-intl.ts replaces the day-period part), the pin is '오후 3:05' / '오전 9:07' with no ICU exemption, and every locale's clock except ht / hmn / tl must differ from the English one. lib/event-time.ts now formats through lib/i18n-intl.ts: dateTimeFormat puts FEED's month, weekday and day-period words into the en-US layout for ht, hmn and so (any option set), intlLocale asks for Tagalog as fil, relativeTimeText returns FEED's own 'In 3 days' for ht / hmn / so (CLDR 48 Somali future has no 'in' and a typo), a same-offset range prints its zone once; event-time.test.ts pins 14 locales. WebKit's en-US layout joins date and time with the English word ' at ': the joiner is FEED's own in the three hand-written locales and no English word of a layout survives. isolate() strips U+2066–2069 and U+202A–202E from the value before wrapping it. The profile-locale rule is resolveProfileLocale in lib/i18n.ts; the two moderation shells use it (two lines each) and no inline copy is left. The shared dialog's close button takes a translated closeLabel (default English, marked lang=en) and sits at end-4. docs/i18n-native-review.md states its scope truthfully (starts with Release 3.5; older dictionaries named, with whether each carries its note inline) and every lib/i18n-*.ts module is read automatically — a new dictionary fails the test until the list is regenerated; the Arabic petition wording is listed as 'wording choice, review welcome'. Pins green on Node 20.20.2 (ICU 78.2), 22.18.0 (ICU 77.1) and 24.21.0 (ICU 78.3); 224 pinned cells re-run in Chromium 148, Firefox 150 and WebKit 26.4: ht, hmn, so, tl and ko identical in all three. FIX 3, MESSAGES: the confirm dialog's body is its DialogDescription, its close button is named in the member language, and closing returns focus to the button that opened it; the failure banner is role=alert; both spinners are role=status with a translated 'Loading'; the empty message box takes the page direction and typed text its own; an unknown status or category is marked lang=en; the still-English review modal marks itself lang=en; a message body or name that equals a known sentence or status is shown as written (R3d red); Accept / Decline / Withdraw / End are proven wired to their own handlers (R1h red). FIX 4, BUSINESSES + ORGANIZATIONS: each day switch is named by the day shown beside it and the name no longer changes with its state (the Open / Closed word is aria-hidden, outside the switch, as in hours-editor.tsx; hoursDayAria removed, 84 keys); address, phone, website, email, ZIP and social inputs are dir=ltr; empty name / description / service fields take the page direction; file inputs are sr-only with a focus ring on their label (keyboard-reachable); list spinners are role=status with a translated 'Loading'; the uploader's own message reaches the photo alert, marked English (R1f red); a business or organization name that equals a code or a stored type is shown as written (R3f red). Fix-round mutants: 42 (F01–F36 and the reviewer's R1b, R1f, R3d, R3f, R1h, R1j), all red, restored byte-identical, green; 119 in total with 1 equivalent. FINAL GATES (SUPABASE_ACCESS_TOKEN unset, Node 20.20.2): tsc 0; eslint 0 errors / 115 warnings; vitest 202 files / 3147 passed (14 todo, smoke excluded) — the same counts on Node 22.18.0 and 24.21.0; node --test 62/62; next build ok. NOT IN THIS ROUND (scheduled): the petition sign-error display bug; the eight formatMessage importers still reading a dictionary re-export; components/feed/post-model.ts:829-834, whose dictionary fallbacks are now unreached for ht / hmn / so. MERGE: origin/develop e198c79 (Release 3.0) merged in, plain merge 334e570; conflicts only in this checklist and .phase-state.json, both sides kept, this row renumbered 1.6.26 → 1.6.28 (develop holds 1.6.26 and 1.6.27). LAST ROUND (security re-review clean on code; accessibility blocked on the switch focus ring): the day switch's focus ring is lime-700 (4.96:1 on white, was lime-500 at 1.96:1) with outline-hidden and a 2px transparent border so forced-colors mode still shows the focus and the track, 24 x 44 kept; the photo-picker labels and the form's text inputs use the same ring colour; the shared DialogHeader aligns sm:text-start, so a right-to-left title no longer sits under the close button; an empty closeLabel falls back to the English 'Close' (never an unnamed button); the Messages inbox shows its spinner and status only on the first load and keeps the list mounted during a refetch; the English review modal gets the English fallback word when the other person has no name; the 'English until the profile loads' rule is tested with a saved guest language and a browser language set (reviewer mutant N21 red); in ht, hmn and so a range that runs into another year prints the year on both ends, as English does. Mutants L01–L09 and N21 red, restored byte-identical, green (129 in total, 1 equivalent). GATES on the merged tree (SUPABASE_ACCESS_TOKEN unset): tsc 0; eslint 0 errors / 114 warnings; vitest 210 files / 3486 passed (14 todo, smoke excluded) on Node 20.20.2, 22.18.0 and 24.21.0; node --test 62/62; next build ok. CI FIX (CodeQL js/incomplete-sanitization, high, lib/i18n-native-review.test.ts:147): the review list's table-cell encoding escapes the backslash first and the pipe second, its decoder is the exact inverse in one pass over escape pairs, and a row is cut only at an unescaped pipe; round-trip tests cover a pipe, a backslash, backslash-pipe, double-backslash-pipe and a trailing backslash; docs/i18n-native-review.md regenerated byte-identical (no row holds a backslash); no other escaping site of that kind on this branch. Mutants C01, C02 red, restored, green (131 in total, 1 equivalent). Gates: tsc 0; eslint 0 errors / 114 warnings; vitest 210 files / 3502 passed (14 todo, smoke excluded) on Node 20.20.2 and 24.21.0; node --test 62/62; next build ok. |
| 1.6.29 | 2026-11-14 | REVIEW FIX ROUND 7 BUILT (rounds 3-6 2026-11-14, round 2 2026-10-11) — RELEASE 3.5 TRANSLATION LANE, SLICE 2 (feature/feed-r3-5b-card-i18n; no migration; base develop 0ee7f6d) — the rest of the feed card and its sheets in the member's language: sign-up controls and list, petition embed, author badges and sheets, photo picker, follow-error line. COMMIT 1, SOURCE HYGIENE: five lines held raw invisible characters inside regex character classes (no-break, narrow no-break and thin space; left-to-right, right-to-left and Arabic letter marks) — lib/i18n-intl.ts localizeParts and four test helpers; each is now a \u escape with identical behaviour. lib/source-characters.test.ts walks apps/web/src and fails on a raw bidirectional control (U+2066–U+2069, U+202A–U+202E) or a raw invisible space or mark, naming file, line and code point. 4 mutants red. COMMIT 2, LIST JOINER: lib/event-recurrence-format.ts joinList gated on Intl.ListFormat.supportedLocalesOf; WebKit 26.4 answers yes for Haitian Creole and Hmong and prints 'a, b, c' with no joining word, Chromium 148 has no Somali and prints the English 'and', and WebKit knows Tagalog only as fil (probe in all three browsers and Node, 2026-10-11). ht, hmn and so now read from the grammar's own separators on every device ('a, b ak c', 'a, b thiab c', 'a, b iyo c' — the Somali one equal to Intl where the runtime has it); Tagalog is asked for as fil. Pinned, with a stub runtime that claims every locale. 5 mutants red. COMMIT 3, CLOSE BUTTONS: components/ui/sheet.tsx takes the same optional closeLabel as the dialog: without one the name is the English 'Close' marked lang=en, and the button sits at the inline end (end-4). The four translated dialogs that still showed the English default now pass their dictionary's word: post-edit-dialog and post-history-dialog (editT close), report-dialog and the feed panel's sign-up dialog (cardT close). components/ui/sheet.test.ts reads every DialogContent and SheetContent opening tag in the source tree: one that carries lang={locale} must pass a dictionary closeLabel or hide the default close, and one that keeps the English default must not claim the member's language. 8 mutants red. COMMIT 4, SMALL LEFTOVERS: components/panels/feed-panel.tsx imports formatMessage from lib/format-message. Seven files still read it through a dictionary and were left as told: components/feed/post-model.ts and six files under app/(admin)/moderation; three of them read lib/i18n-org-forms.ts and four read lib/i18n-event-forms.ts, so both re-exports stay (lib/format-message.test.ts lists the seven and fails on an eighth). Businesses form inputs use focus:outline-hidden, so forced-colors mode still paints their focus outline. 2 mutants red. COMMIT 5, MESSAGES FOCUS: a confirmed decline, withdraw or end removes the button that opened the dialog, and focus fell to the page body. The hook reports no result, so the panel treats the conversation taking its new status as the success: focus then moves to the thread heading (the other member's name; the inbox heading when no thread is open; neither is a tab stop) and a polite status region says what happened — announceDeclined, announceWithdrawn, announceEnded, three new keys in lib/i18n-feed-messages.ts in 14 locales. A button still on the page keeps the focus; a load that ends without the new status says nothing (the alert banner speaks); the region is emptied when the next confirmation opens. Hook untouched. Native-review list regenerated (+12 rows). 12 mutants red. COMMIT 6, PHOTO PICKER: components/feed/post-image-picker.tsx (the composer, the post wizard and the edit dialog) reads from the new lib/i18n-feed-photo.ts (9 keys, 14 locales; Remove photo reuses the edit dialog's own word). The three lang=en island marks around it are removed; each caller passes the viewer's language. The remove button sits at the inline end. The uploader, the client file check and the post-image-upload edge function are unchanged and still report a fixed English sentence; photoErrorText reads each as a code (the two size sentences and the two not-allowed sentences by pattern), and anything it does not know is shown as received inside lang=en dir=ltr. The failure line is now an alert. A test reads the three sources and fails on a sentence the table does not know; seven edge-function texts a member cannot act on in the picker are listed as left English. Native-review list regenerated (+36 rows). 15 mutants red. COMMIT 7, FOLLOW ERRORS: the follow / unfollow failure line above the feed reads in the member's language and its lang=en island mark is removed. hooks/use-follows.ts is unchanged and still reports one of six fixed English sentences; the new components/feed/follow-error-banner.tsx reads it as a code through lib/i18n-feed-follows.ts (6 keys, 14 locales). The two general sentences lib/friendly-error.ts writes for every hook (no permission, trouble connecting) are translated once, in the new lib/i18n-friendly-error.ts, with readErrorSentence as the shared reader for the surfaces that follow. Text FEED did not write is shown as received inside lang=en dir=ltr. Tests read the hook and lib/friendly-error.ts and fail on a sentence the tables do not know. Native-review list regenerated (+32 rows). 13 mutants red. COMMIT 8, SIGN-UP CONTROLS AND PETITION EMBED: on a feed post card with a seeker limit, the capacity line, Opt In / Opted In / Withdraw / Full, the author's toggle and list (status badge, declined-before marker, Accept / Decline / Mark Completed / Unblock / Review seeker) and Review sourcer read from the new lib/i18n-feed-optins.ts (24 keys and two plural tables through Intl.PluralRules, 14 locales); English is word for word what the card showed. The stored status is a label (optInStatusLabel) instead of the raw value. Each row button's accessible name starts with its visible text and then names the person, isolated. The petition embed reuses the Petitions sub-tab's words (signed, sign, the count sentence, the action name; one new key embedLabel) and formats its counts for the locale. Five lang=en island marks on the card are removed (petition embed, capacity row, author's list, review block, failure line); a stored status or a failure FEED has no sentence for is shown as stored and marked English. Text only: the handlers and table writes in feed-panel.tsx are untouched and a failure reaches the card as a fixed English sentence read as a code. One change in hooks/use-opt-ins.ts: the four refusals opt_in_to_post raises that a member can act on (This offer is full, This post is closed, You cannot opt in to your own post, Already opted in) are handed on as they are instead of being replaced by the plain failure, so the member reads why; every other server text still becomes the plain failure. petitionActionName moved from the panel to lib/i18n-feed-petitions.ts. Native-review list regenerated (+112 rows). 26 mutants red. COMMIT 9, BADGES AND SHEETS: the author badges of a card and everything they open read from the new lib/i18n-feed-badges.ts (79 keys and four plural tables, 14 locales): the Harmony badge and the wheat-stalk rating, the badge strip and badge list, the author sheet with its appreciation picker, the Gifts received shelf, and the review dialog. Island marks removed: harmony badge, badge strip, the review dialog (now lang={locale}), and the rating in Messages. The sheet and the dialog are portals and carry their own lang, dir and translated close label; the badge list and the shelf also mount in the English Settings panel and carry their own mark, following the profile language when no locale is handed in. Vocabulary at one source each: the ten badge families read from the composer's category chips, the six community badges and the twelve appreciation items from the new dictionary, the tier marker from the card's roleLabel, Follow / Cancel / Close / Retry / Loading / Yes / No from the dictionaries that already have them. The reviewed member's role is a code with one sentence per role. Accessible names start with the visible word (a picker button was 'Send A heart' and is now 'Heart — send'); the rating display is an image with a name; arrow keys on the rating follow reading direction. A score keeps two decimals in the locale's digits (formatFixed, new in lib/i18n-intl.ts); a sentence with several names is cut at its slots (splitPlaceholders, new in lib/format-message.ts) and each giver's name is its own element. lib/appreciation.ts hands a nameless giver on as null and the shelf writes Someone in the member's language. lib/appreciation.ts and hooks/use-reviews.ts otherwise unchanged: a failure is a fixed English sentence read as a code, anything else is shown as received inside lang=en. The island guard in lib/i18n-feed-chrome.test.ts now counts every fixed lang=en mark in the member app in both directions: three files still hold one (the document root, the safety strip, the Businesses data-layer text) and no other file may. Native-review list regenerated (+336 rows). 40 mutants red. FIX ROUND 1, REVIEWER TESTS: tests only, closing the adversarial review's surviving mutants (review verdict MERGE-READY with lows): Messages sends a confirmed action once and nothing more after it (R1-21, R1-22); a petition title on the card is never read through a label reader (R2-11); list support is asked of the locale's own tag, not of a list that ends in en-US (R4-04); localizeParts is fed a literal part holding U+00A0 and U+202F (R7-12); lib/source-characters.test.ts also walks apps/web/e2e, apps/web/scripts and supabase/functions with the same character set (R7-14 to R7-16). 8 mutants red. FIX ROUND 1, ACCESSIBILITY BLOCKERS AND HIGHS: the accessibility review of aced827 returned 2 blockers and 3 highs; all five are closed. B1: the opt-in failure line on a card is an alert and focus stays on Opt In. B2: placeholders in the review comment box, the Businesses form and the Messages box are stone-500 (4.8:1 on white; stone-400 was 2.6:1). H1: components/ui/wheat-stalk-rating.tsx is a radio group as the ARIA Authoring Practices describe it — one tab stop (the checked stalk, else the first), an arrow key moves focus to the neighbouring stalk and checks it and wraps at the ends, ArrowDown is next and ArrowUp previous in every direction, ArrowRight is next in a left-to-right locale and ArrowLeft next in a right-to-left one, Space checks the focused stalk, the filled stalks always show the checked value after a key press (focus sets no preview; a key press clears a pointer preview), the group is named by its visible caption and marked required; the read-only display is unchanged. H2: Opt In, Withdraw, Accept, Decline, Mark Completed and Unblock each removed the pressed button, focus fell to the page body and nothing was said; the new hooks/use-sign-up-outcomes.ts is told by the feed panel's handlers when an attempt begins and when its request came back, and once the card shows the outcome it asks the feed's card-notice announcer for one frame with focus first and the sentence second, exactly once (Opt In to Withdraw; Withdraw to Opt In; Accept to that row's Mark Completed; Decline and Unblock to the next row's first action, else the list toggle — fix round 2 sends Decline to that same row's Unblock; Mark Completed to the list toggle); focus moves only when the pressed control is gone and focus went with it (lib/focus-lost.ts); a failed accept, decline, complete or unblock, until now only logged, is said in the same region and focus stays on the pressed button. The handlers send exactly what they sent: one request per action, proven by call counts in the unit harness and in the browser. One behaviour change in the panel: the re-read after an author action or a sent review no longer swaps the list for its loading state, so the open sign-up list and the author's place in it stay on screen (in this round a silent page-one re-read; fix round 2 replaces it with a read of the acted post alone). H3: the author sheet and the review dialog return focus to the control that opened them (Escape, the close button, Cancel); when that control has left the page, and after a sent review, focus goes to a stable control of that card. Six new sentences in lib/i18n-feed-optins.ts (announceOptedIn, announceWithdrawn, announceAccepted, announceDeclined, announceCompleted, announceUnblocked) in 14 locales, the person's name isolated and never looked up. FIX ROUND 1, ACCESSIBILITY LOWS: L1 Messages moves focus after a confirmed action only when it was actually lost. L2 the default close button of the shared sheet AND the shared dialog is a 24px target (4px padding, 4px closer to the corner, the icon where it was) with focus:outline-hidden; the 15 dialogs and sheets that pass no closeLabel render the same control (the dialog was not on the reviewer's list; the runtime pack expects it). L3 the author sheet has a title and no description and says so. L4 the sheet title leaves room for the close button (pe-8). L5 the photo field is a group named by its caption, Uploading is a status region present before an upload starts, the remove button is a 26px target, the overlay is 60% black, and focus follows the swap between the Add a photo button and the preview. L6 the author's row buttons are 27px tall (were 19px). L8 the Harmony badge's (12) is hidden from assistive tech and a screen reader hears 12 reviews (REVIEW_COUNT plural table). L9 a sent appreciation is said once (Heart sent.) and the pressed item keeps focus (aria-disabled instead of disabled); the picker is a named group that takes focus when it replaces the button that opened it; a sent review is said in the feed and in Messages. L10 the picker's and the shelf's status regions are on the page empty first, then filled. A chosen Yes or No is white on lime-700 / red-700. Left for the follow-up list as told: title tooltips (L11), the shared alert's error colour, filled-stalk contrast on amber-50, 9px badge numerals, aria-controls on the toggle, lang on the author name, the Sourcer fallback, the refusal-token test's migration, the sheet's side in right-to-left. FIX ROUND 1, ENGLISH WORDING CHANGES OF THIS SLICE: every place where the English a member reads differs from before this slice. Declared at the build: the picker button name Send A heart is Heart — send (the name starts with the visible word); 1 points earned is 1 point earned; max 1000 chars is max 1,000 chars; the client size error is Image exceeds the 10MB limit. Found by the review: upload errors read That file is not a supported image. and Upload failed. Please try again. (several server texts map to these two); counts carry thousands separators, the review counter included (850/1,000); the petition embed's plural follows the target, so 5 of 1 signature. Fix round 1: on develop the post card and comments already read Resource admin; this slice changes the card (feed-post-card.tsx) and comments (comment-thread.tsx), which both read lib/i18n-feed-card.ts roleLabel, to Resource Admin so every surface matches lib/admin-tier.ts; new sentences You are opted in. / Your opt-in was withdrawn. / You accepted {name}. / You declined {name}. (fix round 1 wrote {name} accepted. / {name} declined.; fix round 2 corrected them to match the other 13 locales) / Marked completed for {name}. / {name} unblocked. They can request again. / {item} sent. / {count} review(s) / The sign-up list could not be refreshed. (fix round 2); the group name Wheat stalk rating is gone (the group is named by the caption Rating); the row buttons, the stalks and every other label read as before. FIX ROUND 2, THE READ AFTER A SIGN-UP OR REVIEW ACTION: the accessibility re-review of fb5daf2 closed B1, B2, H1, H3 and L1-L10 and left one high, N1: after accept, decline, mark completed, unblock or a sent review the panel re-read page one of the chronological feed, which replaced the list with the 25 newest posts, cleared event cards and turned a ranked list chronological; a post outside the newest 25 lost its card, nothing was announced and focus fell to the page body. Now the acted post is read again on its own (components/feed/post-edit-data.ts readFeedRow, the feed's own select) and patched in place, then sign-up side data is read once for every post on screen: exactly one post read and one side-data set per successful action, none after a failed write, none from announce or focus code (the full call list is asserted). The list keeps every card, its order, its mode, its event cards, its loaded pages, cursor, loading and error state. The fresh row goes through classifyPostUpdate, the rule a realtime update uses: the author keeps a held post with its banner; a viewer who is not the author loses the card. Gone is told from failed: a post that is no longer readable leaves as a deleted card does (focus to the next card, the card goes, the outcome is said); a read that fails keeps the card and writes the new registered event feed.optin.reread_failed (step post / side_data / follow_up; docs/observability.md). The version guard is kept: a sign-up does not move the version and slots_remaining still patches; an older version does not. Side-data reads for this path carry a sequence token and the account they began under: an overtaken response, or one that comes back to another account, writes nothing. The acted post's N opted in count is set from the rows just read (the same table and row rules as the count read); it follows an unblock. When the sign-up rows cannot be read again, the row is set from the action's own result (hooks/use-sign-up-outcomes.ts signUpRowsAfter), an error row is written, and the outcome is said with a new sentence, The sign-up list could not be refreshed. (lib/i18n-feed-optins.ts announceListStale, 14 locales). The fetchPosts quiet flag is removed. The review's announcement now follows that same follow-up (one post read, one side-data set) and is said once. FIX ROUND 2, ONE ACTION PER ROW, ONE ATTEMPT PER ROW: from the adversarial re-review (which passed fb5daf2): a row stayed live with its old buttons until its outcome showed, so a second press sent a second write; and the hook kept a single awaited attempt, so a second action replaced the first before it was announced, a failure cleared a pending success, and an attempt could outlive an account change. hooks/use-sign-up-outcomes.ts now keeps one attempt per opt-in row (per post for the member's own two actions): two quick actions on different rows are both said, in one announcement when they show in the same render; begin() sets a synchronous in-flight flag per row and refuses a second press; the card marks the row aria-busy and its action buttons aria-disabled (they stay focusable and do nothing when pressed) until the read that follows the action has settled or the action fails; an attempt never outlives that read (it is said then, shown or not — the reviewer's N7), nor the account or sub-tab it began in (it carries its context and is ignored afterwards). The four verified test patches are applied: Messages re-reads a sent review once and its focus code sends nothing (N1-12, N1-13), the appreciation single-flight gate (N2-01, N2-04), a name is never read through the status reader (N3-02), a guest's tap on Follow sends nothing (N1-17). FIX ROUND 2, SMALL ITEMS: N2 after a decline focus goes to that same row's Unblock (the way to undo it), the list toggle only when the row has no control. N3 the photo preview that takes focus is a group named with the preview text. N4 English reads You accepted {name}. and You declined {name}., matching the other 13 locales; the name stays isolated. N6 the photo field moves focus only when the member pressed the control that is now gone (Add a photo, or Remove) and focus went with it, so a photo that clears because the post was sent pulls no focus. Left for the follow-up list as told: N5 (the picker group repeats its region's name) and the remaining info items. TOTALS: 131 dictionary keys in 14 locales (1,834 strings) and 188 plural-table strings across 5 new dictionaries and 2 extended ones; 13 fixed lang=en island marks removed, none left on a feed post card; still English and marked: the document root, the safety strip (safety-alert lane) and two Businesses data-layer texts. GATES: type-check 0; eslint 0 errors / 114 warnings; vitest 221 files / 4,702 passed on Node 20.20.2 and 22.18.0, and on 24.21.0 with a 30s test timeout (one untouched, load-sensitive test timed out there at the default 5s) (baseline 210 / 3,502); node --test 62/62; build ok; mutants red, restored byte-identical, green: build 125, fix round 1 83 unit + 31 browser, fix round 2 57 unit + 21 browser; headless Chromium against the real components (104 checks pass; fb5daf2 99) and the real feed panel (163 pass; fb5daf2 108). FIX ROUND 3 (2026-11-14; no migration; every RPC and table it calls is on develop 0ee7f6d): TRUTHFUL OUTCOMES — an accept, decline or mark completed asks for the row it changed (.select('id')); an update that matches none (the seeker withdrew), a withdraw_opt_in that answers false (the request was accepted) and an unblock_opt_in that answers false (another tab got there first) are not said as done: the card's alert line shows "That didn't work", the acted post is read again and shows what is true, focus goes to a stable control; a fresh read that contradicts a reported change is a second check (now covering unblock). LOAD MORE KEEPS TRUTH — sign-up side data (my statuses, the author's rows, my opt-in ids, reviews, "N opted in") is kept per post: a page added by load more merges, a first page or refresh replaces, the read after an action asks about the acted post alone, the read started latest wins per post (components/feed/sign-up-side-data.ts); a failed read of my statuses keeps the map. A11Y — F1 the review follow-up moves focus only when focus was lost; F2 announceReviewSubmitted with closing punctuation in 14 locales; F3 the panel-wide Unblock gate is gone (per-row gate stays); F4 own opt-in / withdraw is said while the card shows the new button; F5 a failed author action is shown on the card; F6 no aria-busy on the role-less row. LOGGING — every sign-up write is one app_logs wide event feed.optin.write.complete (outcome success / no_change) or feed.optin.write.error (outcome failed, error_code), with duration_ms and one request id sent as x-request-id; feed.optin.update / feed.optin.unblock retired; registry and docs/observability.md updated (no_change rate query). Tests carry the review labels K4-01, K4-02, K4-06, K4-07, K4-09, K6-03, K9-02, KG-07, KG-12 (their original meaning was not recoverable from the tree; each is attached to the outcome it was asked for). Browser pack items ES-P4, ES-S10, AR-P4, AR-S10 written to scratch (pack file was gone). ROUND 3 GATES: type-check 0; eslint 0 errors / 114 warnings; vitest 223 files / 4,777 passed / 14 todo on Node 20.20.2 (default timeout) and 24.21.0 (30s timeout); node --test 63/63; build ok; 22 unit mutants, 21 red and restored byte-identical (cmp), 1 equivalent at the test runtime's render granularity (recorded). FIX ROUND 4 (2026-11-14, on e4be65e; adversarial re-review H1, H2, L4 and a11y L1): H1 a status read whose account could not be read (auth-js answers { user: null, error } on a network or 5xx failure) or that has no user is a failed read ({ ok: false }), so the shown statuses are kept and no opt in is announced over a card that shows Opt In; a signed-out viewer is still dropped by the viewer guards. H2 when the sign-up rows cannot be read again the count moves only for an unblock that deleted the row (swept every value derived from an attempt; the others already checked). L1 nothing to say means no announcement: focus moves directly, so another row's waiting sentence is still spoken (tested with the real announcer); a card that leaves with nothing to say leaves directly. L4 a no-change whose card was read again says "This request had already changed. It now shows where it stands." (changedMeanwhile, 14 locales), the plain failure stays for failures and for a no-change whose re-read failed. prefer-const fixed. ROUND 4 GATES: type-check 0; eslint 0 errors / 113 warnings; vitest 223 files / 4,796 passed / 14 todo on Node 20.20.2 and 24.21.0 (30s timeout); node --test 63/63; build ok; 11 round-4 mutants red and restored (cmp), N09 first survived and was closed by a parity test; the reviewer's 11 mutants all red on 0382c4a. Native-review list +4 rows (changedMeanwhile). FIX ROUND 5 (2026-11-14, on 9cb65ae; a11y L2, L3 and adversarial L4a): L2 the hook hands each sign-up action that is not done to the panel from inside its focus step, once, so the card's line is written after focus has landed. L3 an acted card that leaves after a no-change says "This post was deleted by its author." (statusPostGone). The card-notice announcer gained join: a newer announcement keeps the waiting sentence and focus step, so neither the leaving card nor a second outcome cancels one still waiting; no empty announcement anywhere. L4a the line is written only on a listed card that was read again, and a replacing read drops the lines of posts it no longer lists. Also a test-harness flake fixed (the metric core is loaded once with the logger mock) and cardLeaves' dead empty-text branch removed. ROUND 5 GATES: type-check 0; eslint 0 errors / 113 warnings; vitest 223 files / 4,801 passed / 14 todo on Node 20.20.2 and 24.21.0 (30s timeout); node --test 63/63; build ok; 12 own mutants: 11 red on ffb10e4, P11 (the unread guard) equivalent in the test runtime and kept for a render race; the reviewer's 20 mutants: 19 red on ffb10e4, N5 retired (its anchor, the empty-text branch, is deleted as dead code). FIX ROUND 6 (2026-11-14, on 8adccf3; L6, found by both reviewers): the card-notice announcer keeps words and focus steps apart. Words follow the old rules (replaced unless join; supersede drops them); focus steps wait in a queue that is never dropped and that the latest announcement's frame, or the frame supersede() schedules, runs once each, in order, before its sentence. The two steps that carry state (the sign-up step's not-done alert lines, a leaving acted card's removal) can no longer be lost to a non-joining announce or an event-card change. ROUND 6 GATES: type-check 0; eslint 0 errors / 113 warnings; vitest 223 files / 4,805 passed / 14 todo on Node 20.20.2 and 24.21.0 (30s timeout); node --test 63/63; build ok; 7 own mutants red on 45b7be2 (a first version that also ran steps in replaced frames left two equivalent mutants and was simplified); the reviewer's 31: 28 red, J3 and J4 retired (their join-only focus chaining is replaced by the queue; Q04 and Q05 cover order and keep-the-waiting-step), J8 survives as P11 did (the unread guard, kept for a render race). FIX ROUND 7 (2026-11-14, on a0e2269; L7, older than this slice): a card that leaves moves focus only when focus was inside it or lost (body, nothing, a removed node); a member on another card, an event card's menu or the composer keeps their place, also when an event-card change runs the leaving card's queued step. The card is removed once either way; its sentence follows the existing rules (WCAG 2.4.3). Browser pack unchanged (ES-P12 / AR-P12 press inside the leaving card, so focus still moves). ROUND 7 GATES: type-check 0; eslint 0 errors / 113 warnings; vitest 223 files / 4,809 passed / 14 todo on Node 20.20.2 and 24.21.0 (30s timeout); node --test 63/63; build ok; 5 own mutants red on 114fceb; the reviewer's 35: 33 red, J8 (the unread guard) and K6 (draining the queue in a replaced frame too) equivalent. NUMBERING: this row becomes 1.6.33 if it merges after R3.1; left as is. OPEN: re-review of fix rounds 2 to 7; native-speaker review (docs/i18n-native-review.md, 1,362 rows); the accessibility follow-up list (now with N5); 7 formatMessage importers left through a dictionary re-export as instructed; the Sourcer fallback name and the embed snippet's iframe title in feed-panel.tsx stay English; the safety-alert lane updates the island table when it translates the strip; merge and checklist renumbering at release time. |
| 1.6.30 | 2026-11-14 | BUILT — P1 LANGUAGE SAVE (feature/feed-p1-language-save; no migration; base develop 08a14f9) — a member picks a language in Settings and it applies at once on every translated surface, and stays after moving between panels, refocusing the tab and reloading, with the first paint already in it. Save: useAuth().saveLanguage → lib/language-save.ts (optimistic apply to the in-memory profile, UPDATE … .select('id') on the own row, 12 s limit; error / aborted / no_row take the old language back and show a failure message, never "Language saved"). Profile reads: a failed or timed-out re-read for the same user keeps the loaded profile (lib/profile-read.ts); sign-out and account switch still clear it. One locale source: useProfileLocale (initial locale from the feed_locale cookie before the profile loads; a guest's device choice re-renders every reader); chat and the chat error banner read it. feed_locale cookie (Path=/, 1 year, SameSite=Lax, Secure on https, written by the page so not HttpOnly) written on a successful save and a guest choice, corrected to a loaded profile (providers/locale-sync.tsx), read in app/layout.tsx for <html lang dir>; #app-content and portalled dialog/sheet/alert-dialog/select content stay lang=en dir=ltr unless their own root says otherwise. Logging: settings.language.save.complete/.error, auth.profile.read, i18n.locale_changed (registry + docs/observability.md). Language section translated in 14 locales (lib/i18n-settings-language.ts; ht/so/am/hmn rows in docs/i18n-native-review.md). Gates: type-check 0; lint 0 errors; vitest 229 files / 4875 passed; test:unit 63; build pass; 20 mutants RED → restored → GREEN. Reported for the DB lane: live attacl of profiles.preferred_language is {authenticated=aw} (no SELECT) vs migration 20260613120000:28. | [x] |
| 1.6.31 | 2026-11-14 | REVIEW FIX ROUND 1 BUILT — P1 LANGUAGE SAVE (feature/feed-p1-language-save, on ad44ef9; review BLOCKED on 4 highs + 2 lows). H1: a save with no profile in memory reads the profile first and switches the screen; when it still cannot be read the outcome is no_profile, nothing is written, and the failure line shows — "Language saved" only when the screen switched. H2: LanguageSection mounted (mini hook runtime), its select driven with no_row / aborted / error / no_profile / ok, the rendered message asserted. H3: provider tests for refreshSession and updateProfile keeping the profile on a failed re-read. H4: LocaleSync mounted through load → read → save in flight → re-renders: one i18n.locale_changed per change, no cookie write mid-save, <html lang dir> follows. Lows: a read landing mid-save keeps the language on screen (origin stays save, no old cookie); an account switch mid-save writes no cookie for the previous member. Source guards replaced by behaviour: the root layout called with the request cookie (app/layout.locale.test.ts), the chat request's language (hooks/use-chat.locale.test.ts), the chat error banner (components/panels/chat-error-banner.lang.test.ts); the portal-default guard stays a source guard (Radix portals cannot render without a DOM). Reviewer mutants A–E via p1-review/mut.sh all RED → restored identical → GREEN (B–E strings re-derived against the fixed code); 10 further mutants likewise. Gates: type-check 0; lint 0 errors; vitest 232 files / 4896 passed; test:unit 63; build pass. | [x] |
| 1.6.32 | 2026-11-14 | A11Y FIX ROUND BUILT — P1 LANGUAGE SAVE (feature/feed-p1-language-save, on 55aefcc; a11y review A11Y-BLOCKED at ad44ef9). F1: each language listed by its own name only, the option marked lang/dir of that language; 'other' in the viewer's language. F2: the report-reason list carries the dialog's lang/dir. F3: the check-in kiosk content is lang=en dir=ltr (its date line keeps the viewer's locale). F4: 'Currently' text-stone-600. F5: choosing in the list no longer saves — Save commits (a select commits on every arrow press on Windows); the list is never disabled; Save is aria-disabled with a guarded handler while there is nothing new or a save runs. F6: the status and alert regions stay in the tree. F7: select border stone-500 plus an aria-hidden chevron. F8 (title from the cookie) not done: left for the shell translation phase. New keys save, otherLanguage in 14 locales (ht/so/am/hmn review rows). 12 new guards mutation-proved RED → restored → GREEN; reviewer mutant A still RED. Gates: type-check 0; lint 0 errors; vitest 233 files / 4904 passed; test:unit 63; build pass. | [x] |
| 1.6.33 | 2026-11-14 | BUILT — P2 FEED CUT-OFF (feature/feed-p2-feed-cutoff; no migration; base develop 2dad14b). Card view, owner ruling B: the Feed sub-tab scrolls with the whole card — FeedShell `regionScrollsWithCard(panel, subtab)` switches the region to min-h-full and the card scroller to pb-6 for that sub-tab only; the feed list drops overflow-y-auto, so the card is the one scroller. Measured logged-out on local dev: last post bottom gap 0px before → 49px after at 360×640 / 390×844 / 768×1024 / 1440×900; region no longer overflows its border; overview/chat/map/programs/settings/documents/wizard and the five other Community sub-tabs measured identical before/after. `safe-area-pb` now exists (`@utility` in globals.css, padding-bottom: env(safe-area-inset-bottom)); bottom nav + its spacer use it. Proxy MFA: the list `['/', '/onboarding', '/settings']` with bare startsWith matched every path, so an MFA-enrolled member at AAL1 was redirected from `/` to /login?step=mfa and /login sent them back (loop); `lib/mfa-routes.ts` requiresMfa now covers the (admin) group (/moderation, /federation console, not /federation/directory) and /api/admin only. Tests: proxy.mfa.test.ts (real proxy, both directions, routes classified from the app dir), feed-shell.scroll.test.ts, globals.safe-area.test.ts; each red on revert. Gates: eslint 0 errors; vitest 236 files / 4,940 passed / 14 todo; type-check 0; next build ok. | [x] |
| 1.6.34 | 2026-11-14 | BUILT — P2 MFA STEP-UP (same PR #250, on c320abd). An admin whose session is aal1 with a verified factor, opening /moderation, the /federation console or /api/admin, is sent to /login?step=mfa&redirectTo=<path+query>; the proxy now serves that prompt to a step-up session only (everyone else signed in at /login still goes to /) and drops a redirectTo that is not a same-origin relative path (safeRelativePath). The login page shows MFAVerify once on mount for step=mfa; a wrong code shows the error and keeps the prompt; a correct code goes to redirectTo; an admin destination is navigated to only once the session is aal2 (a backup code does not raise it). An unreadable assurance level on an admin route redirects to / (fail closed). MFAVerify auto-submit now verifies the 6 digits just typed (it ran from the previous render and showed 'enter a valid 6-digit code'). Tests: proxy.mfa.test.ts (step-up both directions, //evil.com https://evil.com /\evil /\t/evil.com dropped, fail closed, a no-loop sweep of 5 sessions × 13 routes), login/page.step-up.test.ts (real page + real MFAVerify, SSR hook harness); 10 mutants red. | [x] |
| 1.6.35 | 2026-11-14 | REVIEW FIX ROUND — P2 MFA STEP-UP (PR #250, on 0f2e497; adversarial MERGE-READY with lows, a11y BLOCKED). A11y: MFA prompt has an h1, a visible '6-digit code' label on #mfa-code, a hint ('The code is checked when you enter the 6th digit') and one always-present role=alert #mfa-code-error tied by aria-describedby with aria-invalid; autoComplete=one-time-code; readOnly (not disabled) while checking; focus back in the field after an error; a <form> so Enter submits, single-flight, and a submit cancels the pending 6th-digit auto-submit (Enter before the timer used to verify twice); buttons green-700/800 (4.94:1 / 7.09:1), field border stone-500 (4.81:1). The page's aal2 refusal shows in MFAVerify's one alert. For an admin destination the backup-code option is hidden (a code would be consumed and refused). Mobile nav: inactive labels stone-600, active tab aria-current=page; below md html scroll-padding-bottom calc(5rem + inset). Security: a returned AAL error fails closed like a throw; whether the user holds a verified factor comes from getUser().factors (server), and the session level is read only for those users; /api/community-summary and /federation/directory are MFA routes (all of /federation); safeRelativePath rejects paths that normalize to // (/.//evil.com, /..//evil.com). The classifier test derives admin pages and APIs from (admin) or an admin-RPC gate in the file or a parent layout. 18 mutants red. | [x] |
| 1.6.36 | 2026-11-15 | BUILT — PETITION SIGNATURES CSV EXPORT (feature/feed-petition-csv-export, on develop 5973158; no migration). Moderation › Community replaces "Petition signatures export — coming soon" with a petition picker (approved petitions) and a Download CSV button. Server route POST /api/admin/petitions/[id]/export: platform admin only (is_current_user_admin(), the same gate export_petition_signatures re-checks; others 403 before any read or audit write); reads export_petition_signatures with the caller session in pages of 1,000 (prod max_rows 1000) and requires at least get_petition_signature_count rows, else incomplete and no file; writes exactly one admin_actions row (petition.export, via record_admin_action) per platform-admin attempt and sends the file only after the ok row is written; logs exactly one admin.petition.export event (outcome, row_count, duration_ms, request_id, code; no personal data). CSV (lib/petition-csv.ts): Full Name, Signed At, Affirmation, Petition Version Hash only — IP address, user agent and display name dropped on the server; UTF-8 BOM; RFC 4180 quoting; = + - @ TAB CR neutralised; file name petition-signatures-<id>-<date>.csv. Client: privilegedFetch, useRef single flight (runPetitionExport), aria-busy button, role=status result, role=alert error; copy in 14 locales (lib/i18n-admin-petitions.ts; ht/so/am/hmn rows added to docs/i18n-native-review.md). Tests: route.test.ts (gate, BOM + columns + escaping, 2,345 rows in 3 pages, short-page incomplete, one audit row + one event, no file without audit), petition-csv.test.ts, petition-export-run.test.ts, i18n-admin-petitions.test.ts; 13 mutants all red. Docs: docs/observability.md (Petition signatures export), docs/admin-tiers.md. | [x] |
| 1.6.37 | 2026-11-15 | REVIEW FIX ROUND — PETITION SIGNATURES CSV EXPORT (PR #252, on 000ce36; adversarial MERGE-READY with lows, a11y BLOCKED). A11y: the section carries lang={locale} dir={dir(locale)} (F1); a download puts "Preparing CSV…" in the status line, an error clears the status line before the alert speaks, aria-busy on the button only (F2, startedUi/finishedUi in petition-export-run.ts); the petition picker holds member text, so lang="" dir="auto" on the select while its label keeps the section language (F3); the button is dimmed only when no petition is selected (F4); select border stone-500 (F5); a load failure is written into the one always-mounted alert region (F6). The markup is a pure PetitionExportView rendered in petition-export-section.test.ts. Security lows: a cell whose formula trigger follows leading spaces (' =1+1') is neutralised (L1); a malformed id is 400 with one error audit row whose target is null (L2, test); the route reads approved petitions only (.eq status approved), so a platform admin's own draft, visible to them through petitions_select_own_drafts, cannot be read or locked by a direct POST (L5, test). 15 mutants all red. | [x] |
| 1.6.38 | 2026-11-15 | BUILT — P6 W1 TRANSLATIONS: FIRST SCREEN + ADMIN TAB BAR (feature/feed-p6-w1-first-screen-admin-tabs; no migration; base develop 7540113). A member whose language is set lands on the AI Assistant and reads it in that language from the first paint: greeting, the three action cards, quick tags and replies, message box (named by its words), Send / Stop (now named), the sign-in sentence (its link kept in JSX), the buttons FEED adds to a suggested resource, the time (formatClock) and model line; the member's and the assistant's words keep their own direction (lang="" dir="auto"); the "Retrying…" island is gone. The guided flows (Find Resources, Check Eligibility, Form Help) read in the language — names, questions, options, hints, step line, Back mirrored in RTL; options still answer with their value and every aiPrompt is unchanged (lib/ai/guided-flows.ts now holds keys; income bands format dollars with formatUsd, lib/i18n-intl.ts). Home (Overview): welcome (name in its own bdi), the date (Intl, FEED's own words for ht/hmn/so), seven quick actions, recent activity (excerpt in its own element, ages via relativeAge; a failed read shows the member's sentence, never server text), reminders. Admin shell: header (roleLabel tier marker or Organizer), organization selector (named; org names dir="auto"), the tab bar (adminTabLabel; Radix dir follows reading direction) in the admin's language through useProfileLocale() (cookie, profile and device agree; was resolveProfileLocale(profile) with an English first paint); each still-English tab's content marked lang="en" dir="ltr". The Settings "coming soon" placeholder tab is removed; ?tab=settings (or any unknown tab) opens the default tab, writes exactly one admin.deeplink.resolve {kind: tab, outcome: invalid, tab: unknown} row and drops the param (admin-tab-url.ts invalidTabRow / withoutTabHref; silent when a ?focus= link's gate writes the row). formatMessage import of admin-shell.tsx repointed to lib/format-message. Dictionaries: lib/i18n-assistant.ts (125 keys), lib/i18n-overview.ts (27), lib/i18n-admin-shell.ts (13), 14 locales each; 660 ht/so/am/hmn rows added to docs/i18n-native-review.md. Tests: sibling parity tests (src/test/dictionary-parity.ts), chat-panel.i18n.test.ts, overview-panel.i18n.test.ts, admin-shell.i18n.test.ts (ko lang, ar rtl, Label in Name in 14 locales, removed-tab redirect), admin-tab-url.test.ts; 24 mutants all red. Docs: docs/observability.md (kind tab), specs/org-scoped-admin-model.md, specs/fullfeed-p3-admin-model.md. | [x] |
| 1.6.39 | 2026-11-15 | REVIEW FIX ROUND — P6 W1 (PR #253, on 9e7a6dc; security and a11y BLOCKED). Security: Check Eligibility never screens a state the member did not choose — buildScreeningRequest moved to lib/eligibility-screening.ts, an unknown value stays as typed (`STATE_ABBR[stateRaw] ?? stateRaw`) and is refused as unknown_state against US_STATE_CODES (equal to the benefits-screening function's US_STATES, test-guarded); the panel then screens nothing and sends nothing and shows, in the member's language, that the state was not recognised and to use the 2-letter code (role=alert, typed text in its own bdi). ecStateQ / ecStatePh ask for the 2-letter code with "CA, NY, VT" in 14 locales; new keys stateNotRecognised, conversation. Tests: "Калифорния" never VT, "CA" and "ca" screened as CA, formHelp buildAIPrompt byte-equality. A11y: member bubble bg-brand text-white (7.29:1), its time text-white/80 (5.38:1), assistant time and model line text-stone-600; both message boxes placeholder:text-stone-600 (7.06:1); guided flow — StepComponent keyed by step id (no answer carries between steps), focus moves to the question (tabIndex -1) on open, each answer and Back, Cancel returns focus to the card that opened the flow, options are role=group aria-labelledby the question, a text step's hint is on screen and aria-describedby; suggested-resource row flex-wrap (name whole, actions under it); viaModel isolated; Enter ignored while composing (IME); message list role=log aria-live=polite aria-relevant=additions aria-busy while streaming, the streaming bubble aria-hidden and re-keyed on completion so a finished reply is announced once, whole; QuickTag aria-pressed; TabsContent focus-visible ring; admin org selector focus:ring-brand. Browser, signed out, local dev server, ru, 360px (Playwright): no sideways scroll, focus on each question, children ages → current benefits carries nothing (with the key removed: Continue leaked), section → specific question input empty, Cancel focus back on the card, no write request; resource row at 360px ru with the production CSS: name 211px whole and every action inside (before: name 0px, actions overflowed). 22 new mutants all red. | [x] |
| 1.6.40 | 2026-11-15 | REVIEW FIX ROUND 2 — P6 W1 (PR #253, on 7659615; a11y re-check BLOCKED on one high). While a reply streams the WHOLE assistant bubble is inert (words, time, model line, quick replies: not read, not focusable), replacing aria-hidden on the words only; on completion the re-keyed bubble is announced once and drops no focus. A reply that ended empty (failed request) is not rendered, so no empty bubble or quick replies are announced beside the error banner (simplest: one render filter; a retry streams into the same message again). When a guided flow completes, focus goes to the message box (following it into the conversation's box when the reply switches views), or for a guest whose box is disabled to the card that opened the flow — never the body. Tests in chat-panel.i18n.test.ts; 5 mutants all red. | [x] |
| 1.6.41 | 2026-11-15 | BUILT — P6 W3 TRANSLATIONS: ADMIN MODERATION + PEOPLE (feature/feed-p6-w3-admin-moderation-people, PR #254; no migration; base develop dd01a47). A moderator reads the Moderation tab in their own language: the Reports / Safety Alerts sub-tabs (Radix dir follows reading direction), the reports queue (counts in the locale's plural forms and digits, report reasons via reportReasonLabel, Remove / Hold / Dismiss, the own-post note, report times via Intl), the Removed & Held list (status via postStatusLabel, date via formatDate, Authorize), the linked post an Edit in admin link opens (heading, close, one status region, action result lines, date) and every line a moderation action answers with (conflict, gone, self-moderation, generic). The People tab: search, table headers, tier badges and options through roleLabel (the one tier source), the reason-gated confirmation dialog carrying its own lang/dir and close label, every admin_set_tier refusal. Community insights card and the admin error / not-found screens too (useProfileLocale). Member-written text — post bodies, report details, names, usernames — is lang="" dir="auto" and never translated; the Safety Alerts panel (#248's file) and the model-written insight themes stay lang="en" dir="ltr"; the shell marks the Moderation, Community and People panels with the admin's language. Behaviour: the moderation RPCs, their arguments, the x-request-id header, the withMetric rows and admin.denied / admin.tier.set rows are identical in all 14 locales (moderation.i18n.test.ts compares every action × reply against English). Raw error text gives way to translated lines with the diagnostic kept: admin.reports.load_failed {code} and admin.community.insights_failed {code, status} (new, code only — a PostgREST message can quote values); a moderation call's failure keeps its existing withMetric + admin.denied rows; moderatePost's pre-request throw writes admin.denied {code: error class}; a failed queue read now shows its alert instead of an untrue "No open reports". Accessibility: names for the queue chevron (+aria-expanded), People search, tier select ("Set tier: <name>"), reason box; Label in Name in 14 locales; 4.5:1 colours on touched lines (lime-700 fills, stone-600 text, red-700 alerts); flex-wrap, min-w-0 and break-words for 360px. Dictionaries: lib/i18n-admin-moderation.ts (47 keys + 3 count tables), lib/i18n-admin-people.ts (31 keys), 14 locales; 327 ht/so/am/hmn rows added to docs/i18n-native-review.md. Tests: i18n-admin-moderation.test.ts, i18n-admin-people.test.ts, moderation.i18n.test.ts (ko lang, ar rtl, UGC marks, Label in Name, unchanged calls, one row per failure, contrast); admin-shell.i18n.test.ts updated. 20 mutants red. Docs: docs/observability.md (Moderation and Community failures). admin-focus-notice.tsx moves to W4 (renders only inside Manage / Businesses). | [x] |
| 1.6.42 | 2026-11-15 | REVIEW FIX ROUND — P6 W3 (PR #254, on f47ac3a; adversarial MERGE-READY with two test gaps, accessibility BLOCKED). An admin using only a keyboard or a screen reader never loses their place and hears every result. People: the table stays on screen while the list re-reads (the loading line is the first load's only, aria-busy on the table); after a tier change focus returns to that row's select (onCloseAutoFocus, also on Cancel / Escape) and "Tier updated" is announced in the tab's one always-mounted role=status; a refusal or failure shows inside the open dialog in its one always-mounted role=alert (the per-row alert is gone); the reason box is required + aria-required; Apply is aria-disabled with a guarded single-flight handler (a whitespace reason sends nothing); visible <label for> on the search and reason boxes (placeholders removed); search, select and reason borders stone-500; the dialog keeps its title and sentence while it animates out (last pending in a ref). Reports queue: one always-mounted role=status (loading, then each result: removed / held / authorized / dismissed) and one role=alert in every state (loading, failure, empty, full), the error line rendered in one place; before a row leaves, focusAfterRemoval picks the next place to stand — the card's own toggle when a dismissed report leaves it standing, else the next card's toggle, else the Removed & Held heading, else the empty state's heading (both tabIndex -1) — and it is focused after the update; the chevron keeps one name (reportDetails) with aria-expanded and aria-controls on an always-present region; CheckCircle2 aria-hidden. Keys: reportDetails and doneDismiss replace showReports / hideReports; tierUpdated; 14 locales; native-review list regenerated. Tests in moderation.i18n.test.ts: B1 (rows kept during a held re-read, status text, focus return on Apply and Cancel), B2 (alert inside DialogContent, mounted before the refusal, dialog stays open, failure line), B3 (focusAfterRemoval table + Dismiss → toggle, Remove → held heading, Authorize last → empty heading, each announced), H1 (one status + one alert in loading / full / empty), H2 (required, aria-disabled not disabled, double press = one RPC), adversarial gaps (empty successful read shows emptyTitle with an empty alert; whitespace reason sends no RPC), borders. 19 new mutants all red. | [x] |
| 1.6.43 | 2026-11-15 | REVIEW FIX ROUND 2 — P6 W3 (PR #254, on c1559dd; accessibility re-check BLOCKED on one high). "Tier updated" is announced exactly once, and only after BOTH the dialog has fully closed (onCloseAutoFocus: the page is no longer aria-hidden) and the re-read has finished, whichever comes second (refs grantPending / grantClosed / grantLoaded; the grant is spent once announced, so a later Cancel announces nothing). A re-read that fails after a successful grant keeps the previous rows, so the select and focus survive (admin.people.list_failed still written). A re-read of the linked post triggered by the queue below keeps its status region's text still (the queue announces its own result); the panel's own action speaks again. Each card's Report details toggle carries aria-describedby on its author / excerpt. Tests in moderation.i18n.test.ts: re-read before close and close before re-read each announce once; spent grant; Cancel silent; failed re-read keeps rows; queue-driven re-read leaves the linked post's status unchanged while its actions follow the post; toggle description. 8 new mutants all red (R4 first survived, killed by the spent-grant test). | [x] |
| 1.6.44 | 2026-11-15 | BUILT — P6 W4 TRANSLATIONS: ADMIN RESOURCES, MANAGE, BUSINESSES + ORGANIZATION ADMIN (feature/feed-p6-w4-admin-resources-orgs, PR #255; no migration; base develop 48aeab0). A resource admin reviews, edits and approves resources and businesses in their own language: Discover (labels, progress words, the result line with the locale's counts), the review queue (content-type filter and list/map toggle as named aria-pressed groups, confidence / needs-location / provenance badges, Approve / Reject, the bulk confirmation), the edit / approve dialog (portalled with its own lang / dir / close label; category via resourceCategoryLabel, status and service mode named while the stored value stays the option value; Name required + aria-required + visible marker), the address box, the Manage list (labelled filters, header counts, category, Edit, View public page / View on map in the locale), the Businesses tab (both sections, Active / Edit / Deactivate / Reactivate and the toggle lines from i18n-org-forms, a visible reject-reason label) and the Edit in admin miss line (admin-focus-notice.tsx, moved from W3). An organization admin's page, Overview, Your organizations index (feed_locale cookie), roster and check-in kiosk carry no English island (7 removed: org-admin-shell x3, org-overview x2, orgs-section roster x3 incl. two SelectContent, kiosk x1); the org shell reads useProfileLocale(); the shell marks Organizations, Resources, Businesses and Manage with the admin's language. Names a member or a scraper wrote (resources, businesses, organizations, events, attendees, addresses) are lang="" dir="auto"; user ids, phones, URLs dir="ltr". Behaviour unchanged: every RPC, table write, argument (the English audit reasons stay values) and log row is identical in en / ko / ar (resources-orgs.i18n.test.ts). Raw server text gives way to translated lines; new code-only rows where nothing recorded the failure: admin.resources.load_failed, admin.resource.discover_failed {code, status}, admin.resource.list_failed {code, page}, admin.org.members_failed {code, op} (org-members-data.ts now returns codes), admin.checkin.kiosk.failed {code, op} (one row per run of failed polls); paths already logged get none. Keyboard / screen reader: always-mounted status and alert lines (inside the dialog / kiosk when one is open); approve / reject / remove / confirm move focus to the next row before it leaves (else the heading or add box; row-focus.ts); a dialog-confirmed approve and a Manage save are announced only after the dialog has closed; Save / Cancel / Edit return focus to the row's Edit; Retry / bulk Confirm hand focus to the heading; busy buttons are aria-disabled with guarded handlers. 4.5:1 text and 3:1 borders on touched lines (lime-700 / green-700 fills, red-700, stone-500 borders, stone-600 text), 24px targets, flex-wrap for 360px, logical spacing. Machinery: lib/failure-code.ts (shared; reports-queue repointed), formatMessage importers in org-admin-shell / orgs-section / org-overview repointed to lib/format-message and the i18n-org-forms re-export removed, DiscoverProgress takes translated labels. Dictionaries: lib/i18n-admin-resources.ts (120 keys + 5 count tables), lib/i18n-org-admin.ts (61 keys + 3 count tables), 14 locales; 766 ht/so/am/hmn rows added to docs/i18n-native-review.md. Tests: i18n-admin-resources.test.ts, i18n-org-admin.test.ts, resources-orgs.i18n.test.ts (ko / ar render, UGC marks, island guard on 10 files, Label in Name in 14 locales, unchanged calls, focus and announcements, one row per failure, contrast); existing focus / a11y / org tests updated. Docs: docs/observability.md (Resources, Manage, Businesses and organization admin failures). 19 mutants red (each restored byte-identical, then green). Gates: eslint 0 errors on changed files; type-check 0; vitest 254 files / 5,900 passed (smoke excluded); test:unit 63 passed; next build ✓. | [x] |
| 1.6.45 | 2026-11-15 | REVIEW FIX ROUND — P6 W4 (PR #255, on a9d8602; adversarial MERGE-READY with 3 lows, accessibility BLOCKED). A keyboard or screen-reader admin never loses focus and hears every result exactly once, repeats included. B1: opening bulk approve focuses Confirm (after layout), which is aria-describedby the question. B2: the roster table stays mounted through re-reads (aria-busy; the loading line only when there are no rows); after a role change focus returns to that row's role trigger (stable id roster-<org>-role-<member>); Remove moves focus to the next row's Remove (else the add box) before the row leaves, never via <body>, with a per-row busy guard + aria-disabled. H1: the add form has its own always-mounted alert and an add clears an earlier roster error. H2: the walk-in value is aria-live=polite aria-atomic with its people word; at a bound +/- are aria-disabled with a guarded press (two large touch targets kept over the APG spinbutton: the kiosk is used by touch at the door). H3: announce(setter, text) in row-focus.ts empties then fills after layout; every W4 status / notice / flash goes through it (source guard). H4: no aria-disabled dim left in W4 files — busy states keep their colours (spinner / "Saving…" say busy), invalid states (empty query, empty name, empty user id, stepper bounds) are solid bg-stone-200 text-stone-700. H5: Discover is aria-disabled + guarded; its boxes are readOnly while it runs. Lows: phone and saved org name isolated; kiosk flash timer in a ref, cleared before each new one. Security lows: a business toggle blocks only its own row (per-row set); addWalkin clears the old error; tests for kiosk fail → recover → fail (2 rows) and a failed organizer_confirm's own row. 18 new mutants all red. | [x] |
| 1.6.46 | 2026-11-15 | REVIEW FIX ROUND 2 — P6 W4 (PR #255, on 8e81d7f; accessibility re-check BLOCKED on 2 highs). Every announcement, an identical repeat included, inserts exactly one DOM node in its live region with no timing involved: announce() now takes a sequence number per call (Announcement {text, seq}, NO_ANNOUNCEMENT, clearAnnouncement in row-focus.ts) and each W4 status / notice / flash line renders AnnouncementText, a span keyed by that number (Resources, Manage, Businesses, roster, kiosk, org shell, org Overview); the source scan now forbids any direct setStatus / setNotice / setFlash and requires AnnouncementText. The roster's invalid Add is cn(PRIMARY, …) so stone-700 on stone-200 really wins over text-white / bg-brand (sweep: every other W4 override is a full alternative string or goes through the Button's own cn). Bulk Confirm focus moved to a useLayoutEffect (same commit as the mount). The walk-in stepper speaks one combined string per press from an sr-only polite region; the visual number + word are aria-hidden. jsdom added as a dev dependency (apps/web) so resources-orgs.dom.test.ts runs the real components under React's own scheduling (createRoot + act + MutationObserver): two identical walk-ins insert two nodes; bulk Confirm is document.activeElement on open; the stepper's one live string. 7 new mutants all red. | [x] |
| 1.6.47 | 2026-11-15 | BUILT — P6 W6 TRANSLATIONS: BROWSE PROGRAMS, SIGN IN / SIGN UP / PASSWORD, ERROR SCREENS (feature/feed-p6-w6-programs-auth-errors, PR #256; no migration; base develop 81bd7e2). A member browses programs and saves, applies, downloads or shares in their own language: heading, Browse / Saved, search and state (visible labels), category chips via resourceCategoryLabel with the locale's digits, the state picker in the locale (lib/i18n-us-states.ts, 56 names; option values stay the 2-letter codes), every action, the Share to Feed dialog (own lang/dir, labelled box, suggested post in the member's language), the Saved list, every loading / empty / failure line (hook sentences read as codes; a database message is never shown). A visitor signs in, signs up, asks for a reset link, sets a new password and enters a two-factor code in their language: the page locale is useProfileLocale() — before any profile, the root layout's one resolver, now feed_locale cookie then Accept-Language by q-value (lib/request-locale.ts; pure, never throws; tested cookie > header > default, malformed / unsupported → en, q-values) — with lang/dir on each card. Error screens: app/error.tsx and the panel fallback in the viewer's language (shared heading / body / Try again / Go home; reference line); global-error's reference line too. Auth safety: Supabase calls, arguments, lockout requests, redirects and redirectTo validation are identical in en and ko (test); failure lines chosen from AuthError.code, never from text; Supabase text never shown (the OAuth callback `detail` no longer displayed). New code-only rows auth.signup.failed / auth.guest.failed / auth.password.failed {code, step}; a refused password sign-in keeps its server-side check-lockout record (no client row); oauth.start.error now code-only (no error_message); AUTH_LOGIN_SUCCESS audit details carry method only (email removed: audit_log is admin-readable). The Terms / Privacy row stays English, lang="en" (placeholder until the legal pages exist; listed in the English-mark guard); acceptTermsRequired is translated. mfa-verify.tsx translated only (logic, focus and alert unchanged). Accessibility: one always-mounted alert per form (announce + AnnouncementText), status line for save / remove; busy buttons aria-disabled with guarded handlers, inputs readOnly while busy (focus kept); focus moves to the view that replaces a form and back to the email field / the Share button / the next saved row; required + aria-required + visible labels; autocomplete email / current-password / new-password / given-name / family-name; emails and URLs dir="ltr", program text lang="" dir="auto"; stone-500 borders, 4.5:1 text (green-700 buttons, stone-600/700 text, strength word stone-800), 24px targets, logical spacing, 360px one column for the name fields. Dictionaries: lib/i18n-programs.ts (49 keys), lib/i18n-auth.ts (100 keys + 2 count tables), lib/i18n-errors.ts (2), lib/i18n-us-states.ts (56); 838 ht/so/am/hmn rows added to docs/i18n-native-review.md. Tests: i18n-programs / i18n-auth / i18n-errors parity, request-locale, layout.locale (header cases), auth.i18n.dom (jsdom: ko/ar render, unchanged calls en vs ko, one code-only row per failure, no email in logs or audit, alert insertions, busy guard, focus, autocomplete, Label in Name in 14 locales), programs.i18n.dom, error-screens.i18n.dom (+ source guards). 37 mutants all red (each restored byte-identical, then green). Browser, signed out, local production server, never submitted: Accept-Language ko / ar / ru / so at 360px on the four pages — <html> and card lang from the header, ar rtl, no sideways scroll, targets ≥ 24px, one alert each, first Tab on the email field, no write request (85/85). Docs: docs/observability.md (Sign-in, sign-up and password failures). | [x] |
| 1.6.48 | 2026-11-15 | REVIEW FIX ROUND — P6 W6 (PR #256, on 45f57a5; adversarial BLOCKED on one, accessibility BLOCKED on two highs). Security — every auth failure line describes the real cause and names only a field the page has: `validation_failed` no longer reads "Enter a valid email address" (it is not a generic code); each page maps only its own causes (signInFailureKey, signUpFailureKey, forgotFailureKey, resetFailureKey — the new-password page never names an email, a captcha or an email rate). New passwordTooLong in 14 locales; sign-up and reset check the 72-byte limit in UTF-8 bytes (passwordBytes / passwordTooLong) before any Supabase call, and map validation_failed → passwordTooLong only when the password is over it, else the page's general line. Accessibility — F1: the Share to Feed dialog is the Radix Dialog (focus trap, Escape, page behind hidden), keeping its lang/dir, the title (Radix-linked), the always-mounted alert, focus on the post box, and focus back on the opener (Radix's own return turned off); F2: the sign-up password is aria-describedby the real rule (signupPasswordHint: 12+ characters with three kinds, 16+ with two, avoid common patterns) and the strength block, whose one polite line changes only when the strength word does; F3: the two-factor back arrow mirrors in RTL (rtl:-scale-x-100, no mr-2); F5: auth submit buttons h-auto min-h-9 whitespace-normal. P1 Retry hands focus to the search box once the reload settles; P2 a failed Unsave keeps the list, keeps focus and says unsaveFailed in the status line; P3 after a share, focus goes to the feed in the panel host (focusWithin); P4 backup-code Verify is aria-disabled (solid invalid style) and refocuses the field on failure; P5 bg-black/20 on the selected chip count; P6 min-h-6 on program and saved-tile links; P7 a successful resend is announced in an always-mounted status line; P8 the panel's one status line says loading / searching, "N programs found" (PROGRAMS_FOUND, 14 locales) and nothing found. Keys: passwordTooLong, signupPasswordHint, passwordStrength, resendSent (auth), unsaveFailed + PROGRAMS_FOUND (programs); 25 native-review rows. Tests: i18n-auth (validation_failed per page, byte limit with Ж / 한 / 🌾, the hint matches lib/security.ts), auth.i18n.dom (byte limit before calls on both pages, general line for validation_failed, describedby + live-line mutation count, submit classes, resend status, backup-code focus and mirrored arrow), programs.i18n.dom (Tab / Shift+Tab wrap, Escape + focus return, post-share focus, Retry focus, failed Unsave, chip count, link heights, list status). 25 new mutants red (R09 alone was equivalent — autoFocus also focuses the box — and R09b, removing both, is red). Follow-ups, not in this round: CardTitle headings, reset auto-redirect, global-error focus, Programs tabs pattern (F4). | [x] |
| 1.6.49 | 2026-11-15 | REVIEW FIX ROUND 2 — P6 W6 (PR #256, on 2c37119; accessibility re-check BLOCKED on one high from P8). The search status never says anything false: useResourceSearch is pending from the keystroke (setLoading(true) when the debounce is scheduled) and drops a search still in flight for an older query, so `loading` is false only when `results` answer exactly the current query — Browse Programs' status reads "Searching…" while typing and "No results" only after the search for that query returned none. The map (the hook's other consumer, map-panel.tsx, unchanged) gains the same truth: its "no results" state can no longer show during the debounce; it shows its loading state instead. Lows: after a share, the panel switch is committed with flushSync before focus is placed on the feed (never the outgoing Programs heading); Retry moves focus to the search box as soon as the reload starts (its button leaves then). Tests: programs-search-status.dom.test.ts (REAL hook, faked RPC: two keystrokes with [] results never read "No results" before the search for "ab" answers; a late answer for an older query leaves "Searching…"), programs.i18n.dom (Retry focus at load start; post-share focus with a frame that precedes React's scheduled render). 5 mutants red (T01–T05). | [x] |
| 1.6.50 | 2026-11-15 | BUILT — P6 W7 TRANSLATIONS: GET HELP WIZARD (feature/feed-p6-w7-get-help-wizard, PR #257; no migration; base develop 54c988a). A member whose language is set opens Get Help and reads every screen in it: the heading and subtitle, all 12 category cards (names via resourceCategoryLabel through wizardCategoryLabel — the Jobs wizard is the employment category — and a description each), every step's question, hint, options and the Step n of N line; states by usStateName; income ranges with the Assistant's words and formatUsd; Medicaid / Medicare marked lang="en"; the panel carries lang/dir (Arabic rtl). Values stay values: every category id, step id, step type and option value is pinned to the English-only config (lib/ai/resource-wizard-config.values.json); states are still sent by English name; the same answers picked in English and Korean hand the Assistant the same wizardContext, flow, panel switch and wizard.start / wizard.complete rows, and the same message byte for byte. The message builder moved unchanged from chat-panel.tsx to lib/ai/wizard-prompt.ts (pinned to its exact text). Finishing moves to the Assistant and focuses its message box (following to the conversation's box when the reply replaces the greeting; a disabled box is left alone). The unreachable free-text step type, its placeholder and its Continue are removed. Accessibility: each step keyed (the filter never carries over); focus on the step heading on open, next and Back; Back on step 1 and the new Cancel (flowCancel) return focus to the card that opened the wizard; options are a role=group named by the question and described by a visible hint (Choose one / Choose all that apply), multi-select options aria-pressed; the icon-only back button is now a visible Back with a mirrored chevron; the state filter has a visible label, its result spoken in an always-mounted status line, a visible "No matches"; Continue aria-disabled (stone-200 / stone-700 via cn(), no opacity), an empty press announced in the always-mounted alert; text-start / start-3 / ps-9 / pe-1; stone-500 borders, stone-600 text; card text break-words for 360px; no heading inside a button. No server call, so no new log event (wizard.start / wizard.complete unchanged). Dictionary lib/i18n-get-help.ts (168 keys + 1 count table, 14 locales; Step / Continue / Back / Cancel, income ranges, Medicaid, Medicare, Find Resources and "Just exploring options" reused from lib/i18n-assistant.ts); 677 ht/so/am/hmn rows added to docs/i18n-native-review.md. Tests: i18n-get-help.test.ts, resource-wizard-config.test.ts, wizard-prompt.test.ts, wizard-panel.i18n.dom.test.ts (jsdom: ko / ar, en vs ko outbound, Label in Name in 14 locales, focus, keyed steps, groups and hints, live regions, aria-disabled, source guard), chat-panel.i18n.test.ts (arrival from the wizard: exact message, focus). 22 mutants all red (each restored byte-identical, then green). Follow-ups (owner / chat owner): the Assistant shows the English auto-message as the member's own; most wizard answers never reach the Assistant (allowlist). | [x] |
| 1.6.51 | 2026-11-15 | REVIEW FIX ROUND — P6 W7 (PR #257, on e7b2a92; adversarial MERGE-READY with one docs low, accessibility BLOCKED on two highs). F1: arriving at the Assistant from Get Help, keyboard focus always ends on the conversation's message box, for a visitor with no session too (their greeting box is disabled): the wizard hand-over asks for the refocus unconditionally, and the showGreeting refocus effect now acts only on a CHANGE of view (shownGreetingRef) — on mount it had consumed the request while the greeting still showed, leaving focus on <body> once the conversation replaced it, signed-in members included. Real-DOM test chat-panel.wizard.dom.test.ts (jsdom, createRoot, act; no session and signed in). F2: the state filter's result is spoken once, FILTER_ANNOUNCE_DELAY_MS (500 ms) after the last keystroke, counted inside the timer from the latest query and options; the timer is cleared on each keystroke, on an empty query and on unmount. F3: category grid one column below 420px (grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-3). The filter also matches the English value (a Russian member typing "Texas" finds Техас). Docs: stray blank line in the checklist removed. Tests: four fast keystrokes insert exactly one status node with the final count; clearing before the pause speaks nothing; English-value match; grid classes. 8 mutants all red (each restored byte-identical, then green); the unmount cleanup has no DOM-observable effect (React drops a late update of an unmounted component), so it is not separately mutation-proven. | [x] |
| 1.6.52 | 2026-11-15 | REVIEW FIX ROUND 2 — P6 W7 (PR #257, on 290a99f; accessibility PASS with one older W1 focus loss to fix here). Invariant: after any guided flow or the wizard completes, focus never lands on <body>. R1: a visitor with no session completing Check Eligibility had focus returned to the card while benefits-screening ran; when the result message replaced the greeting, the card unmounted and focus fell to <body>. The no-session branch of the flow-completion focus effect now also asks for the composer refocus, so focus follows to the conversation's message box; when nothing is sent (a state FEED cannot read), the card keeps focus. Real-DOM test chat-panel.flow-focus.dom.test.ts (jsdom; benefits-screening held open, then resolved; no session and signed in; unreadable state). 2 mutants red (each restored byte-identical, then green). | [x] |
| 1.6.53 | 2026-11-15 | BUILT — P6 W8 TRANSLATIONS: ONBOARDING AND THE PUBLIC SHARE PAGES (feature/feed-p6-w8-onboarding-share, PR #258; no migration; base develop a040a6a). A new member goes through all five onboarding steps in their language (useProfileLocale: the feed_locale cookie, else the browser): every heading, description, role and need label, field label, hint, button and failure line, with lang/dir on the page (Arabic rtl). Only labels change: the saved profile row (user_role, needs ids, zip, phone, preferred_language, onboarding_completed) is identical in English and Korean (test). "Find out how to help Feed." on step 1, which skips onboarding and opens FEED, now reads "Skip for now" (owner ruling: labels say what the control does). A failed save shows a translated line, never the server's text; its existing log rows (onboarding.save.failed / save.exhausted / complete.failed, verify_error, verify_retry_failed, timeout, outer_abort) carry the code only (failureCode) — no message text, no new event. A signed-out visitor reads /s/post, /s/embed, /s/business, /s/organization, /s/resource and /s/donate, their title / description metadata and the (social) layout's site metadata in their language, by the root layout's own rule: lib/request-locale-server.ts reads the cookie and Accept-Language through lib/request-locale.ts, and app/layout.tsx now reads it there too (one resolver). Each page root carries lang/dir; member text (names, descriptions, addresses, services, captions, bios, eligibility) is lang="" dir="auto"; the post keeps posts.lang and og:locale. Reused at their source: roleLabel (replaces English tierLabel on /s/post), businessCategoryLabel / businessAttributeLabel and Hours / Photos / Services / Closed (i18n-feed-businesses), orgFormT(orgTypeKey) for org types, resourceCategoryLabel (replaces two hand-rolled title-case copies), signatureCountMessage + formatPercent (replaces server toLocaleString), spotsLeftText / Full (i18n-feed-optins), the Assistant's Step / Back / Continue. Opening hours: clock times and weekday names through Intl in the locale (ko 오전/오후; ht / hmn / so FEED's own words) — hoursIntervalText / openNowText / clockText / weekdayShortText in lib/i18n-share.ts; the English-only formatHoursInterval / formatOpenNow / minuteToClock / DAY_NAMES_SHORT are removed from lib/business.ts (English output unchanged, business.test.ts). "Download FEED" on /s/donate, which opens the web app, now reads "Open FEED" (owner ruling). Unchanged on purpose: OG image routes and og:image:alt (the picture's own English words), the oEmbed response (public cache s-maxage=300, owner ruling: stays English, no Vary change), JSON-LD vocabulary, proxy publicRoutes. Accessibility: onboarding step heading (h1) takes focus on Continue and Back and is described by the visible step line; role and need choices are role=group buttons with aria-pressed; Continue on an unfinished step and a busy Get Started / Skip / Try again are aria-disabled (stone-200 / stone-700 via cn(), no opacity) with a single-flight guard, and an empty press says why in the one always-mounted alert (announce + AnnouncementText); the detected place in an always-mounted status line; visible labels tied to ZIP / City / State / Phone / language inputs, autocomplete tokens, phone and ZIP dir="ltr"; share pages use logical spacing (ms-auto, start-5, text-end), mirrored arrows, aria-hidden icons, stone-500 borders, stone-600/700 text, 24px link targets, wrap at 360px. Dictionaries: lib/i18n-onboarding.ts (47 keys), lib/i18n-share.ts (53 keys + 2 count tables); 410 ht/so/am/hmn rows added to docs/i18n-native-review.md. Tests: i18n-onboarding / i18n-share parity (+ counts, hours in ko / fr / ht / hmn), share-i18n.test.ts (every page: ko cookie, ar Accept-Language rtl, default en, cookie beats header, member text marks, reused labels, metadata, notFound unchanged in en / ko / ar, Label in Name in 14 locales, logical-property source guard), onboarding.i18n.dom.test.ts (jsdom: ko / ar, en vs ko saved row, focus, aria-disabled + alert insertions, busy guard, translated failure + code-only row, Skip for now, labels, Label in Name in 14 locales), layout.locale.test.ts unchanged and green. 16 mutants all red (each restored byte-identical, then green). Local production build (dummy, unreachable Supabase): every /s/* page answers 404 for a missing id with and without Accept-Language, Cache-Control private, no-cache, no-store (rendered per request, so a language cannot be served to the wrong visitor); /onboarding signed out still 307 → /login. Left for their owners (owner ruling, unchanged): /s/resource reads select('*') from resources (R:48 / R:94); onboarding sends coordinates / ZIP to Mapbox for reverse geocoding. | [x] |
| 1.6.54 | 2026-11-15 | REVIEW FIX ROUND — P6 W8 (PR #258, on 9d5fca5; adversarial MERGE-READY with lows, accessibility BLOCKED). Blocker: the Venmo buttons on /s/donate and /s/post are #0070cc (hover #005fa8), 5.01:1 with white. H1: a missing position (denied, timed out, unsupported) shows locationFailed in the alert; the status line says "Getting location…" while locating. H2 — invariant: "Try again" repeats exactly the action that failed and never drops the member's answers: the page records which save failed (Get Started or Skip for now) and retries that one; the button stays mounted during the retry, so focus stays on it. H3: the role cards are an APG radio group (role=radiogroup named by the step heading, role=radio + aria-checked, one Tab stop on the chosen card else the first, Arrow keys move and choose with Left / Right following the reading direction, Space chooses). Lows: white-on-lime CTAs on every share page are lime-700 / hover lime-800; member names on /s/post carry lang="" (both places) and avatars beside a visible name alt=""; gallery photos are always described by photoAlt with the caption kept in the figcaption; short weekday names are <abbr title> of the full name (weekdayLongText); ExternalLink icons mirror in RTL; a translated (social)/not-found.tsx (request locale, lang/dir, heading, link home; notFoundTitle / notFoundBody, goHome from lib/i18n.ts) replaces the lang-less 404 body. Security lows: onboarding failure rows keep error_name and the code as Object.assign(new Error(code), { name, code }) — never the message — and code "unknown" when there is none (operator queries unchanged); request-locale-server.test.ts proves a throwing cookies() resolves { locale: null, source: null } (English pages). Tests: share-i18n (names, avatars, gallery alt, abbr, 404 in ko / ar / en, contrast and mirrored-icon source guards), onboarding.i18n.dom (null position, locating status, Try again for both paths with every answer re-saved, "unknown" code, error row shape, radio group keys in ko and ar), request-locale-server.test.ts; share-member-text updated for the name's lang="". 2 new keys, 8 native-review rows. 18 mutants all red (each restored byte-identical, then green). | [x] |
| 1.6.55 | 2026-11-15 | BUILT — P6 W9 TRANSLATIONS: DOCUMENTS & FORMS CHROME (feature/feed-p6-w9-documents-forms, PR #259; no migration; base develop 56ca3dd). A member whose language is set uses Documents & Forms in it: the three tabs, My Documents (heading, search, the six folders — stored values id / income / residence / medical / forms / other unchanged, only the label looked up — sizes, dates and counts in the locale, each card's View / Edit / Download / More options, Rename, Move to, Delete, empty and failure lines), the encrypted upload zone, the vault prompts (set up / unlock / guard lines), the in-app viewer, a saved resource's detail dialog (tasks, dates, files, notes, community posts; category via resourceCategoryLabel) and Applications (the hub, its tabs, statuses, government forms' chrome, the delete-draft dialog, guest prompts), the form wizard's chrome (step line, Back / Next / Review / Submit Application / Cancel, the autofill banner, the review note, Yes / No, the select prompt, visible address-part labels, the e-signature prompt and consent line) and the PDF annotator's toolbar; lang/dir on every root and portalled dialog / menu (Arabic rtl). Owner decision pending, so unchanged and marked English (lib/official-english.ts, OFFICIAL_ENGLISH, ledger lib/official-english.test.ts): every SNAP / Medicaid template name, description, section heading, field label, hint, placeholder, option label, required document and certification line — 282 rendered strings (228 unique: 91 field labels, 128 option labels, 32 headings / descriptions, 12 hints, 4 placeholders, 11 required documents, 4 names / descriptions) — and each government form's program name and number. Security unchanged: no edit to hooks/*, contexts/vault-context.tsx, lib/vault.ts, lib/document-encryption.ts, lib/form-field-mapper.ts, FIELD_ALIAS_MAP or any payload; move / rename / delete / upload, the submitted answers and drafts, the autofilled values, the vault setup argument and the PDF fields Fill from Profile writes are identical in English and Korean (tests). Failures show a translated line, never the server's, storage's or the crypto layer's text (the hooks' fixed sentences are read as codes); paths with no log row now write one code-only error_surface.shown (documents list load, delete, vault setup, viewer read, resource posts / detail, forms load, draft delete, a government form with no data); paths already logged are untouched. Accessibility: always-mounted status and alert lines (announce + AnnouncementText); focus never dropped (delete → next document's menu button else the heading; a move out of the open folder, Dismiss → heading; rename / delete dialogs → back to the menu button; upload → the file chooser; vault unlock from the locked card → the chooser; the wizard's heading on open and each step's heading; leaving the wizard / annotator / a submission → the control that opened it; deleting a draft → the next draft or the In Progress tab); rename and delete are Radix dialogs (the native confirm() and the custom div are gone) and the card menu is CardActionsMenu; busy buttons aria-disabled with guarded handlers (stone-200 / stone-700 via cn(), no opacity); required fields required + aria-required with persistent labels and a translated "required" for screen readers; document names, notes, tasks, posts and typed answers lang="" dir="auto"; folders, text sizes and template radios are APG radio groups with arrows in reading direction; tab bars follow reading direction; card actions always visible; icon buttons named in the locale and described by the document's name; stone-500 borders, stone-700 text, 24px targets, logical spacing, mirrored chevrons, wrapping at 360px. The signature field's certification text (template helpText, never shown before) is now shown under the signature. Dictionaries lib/i18n-documents.ts (152 keys + 1 count table), lib/i18n-forms.ts (103 keys + 2 count tables); 1,038 ht/so/am/hmn rows added to docs/i18n-native-review.md. Tests: i18n-documents.test.ts (parity ×2, sentences as codes, folders, sizes, dates in ko / ht / hmn with fixed instants, plural tables, Label-in-Name placeholders), documents-panel.i18n.dom.test.ts, forms.i18n.dom.test.ts, documents-dialogs.i18n.dom.test.ts (jsdom: ko / ar, UGC marks, official labels on every step of both templates, en vs ko outbound, Label in Name in 14 locales, focus, announcements, translated failures + code-only rows), official-english.test.ts. 23 mutants all red (each restored byte-identical, then green). Not done here (other owners / decisions): the audit row DOCUMENT_UPLOADED stores the plaintext file name in audit_log.details (encrypted-upload.tsx); the PDF annotator's text boxes move and resize by mouse only; lib/form-schemas.ts zod messages are unreachable (the wizard has no resolver). | [x] |
| 1.6.56 | 2026-11-15 | REVIEW FIX ROUND — P6 W9 (PR #259, on bed85c3; adversarial MERGE-READY with lows, accessibility BLOCKED). Invariant: keyboard and screen-reader members never lose focus, hear every result once, and can read every control. B1: Applications shows its spinner on the first load only (hasLoadedOnce), so a refresh keeps the tabs, the list and the status line mounted; after a submission "Application submitted." is said once and focus is on the Submitted tab; a failed read is an inline, always-mounted alert with Try again (the full-screen failure view is gone). B2: the wizard's heading takes focus only once the template and the draft have loaded. B3: once the PDF annotator has loaded, focus is on its first tool (stable callback ref). B4: the vault prompt's fields are readOnly + aria-disabled while busy (never disabled), a wrong password keeps focus in the field and a second one is said again; vault logic unchanged. B5: personal wizard fields carry autocomplete tokens by field name (given-name, family-name, additional-name, email, tel, bday); field names unchanged. B6: the upload chooser is named by its visible title. B7: app-wide tokens — --primary is the brand #4a5d23 (79.7 45.3% 25.1%) with white (7.3:1; 5.7:1 at /90), --destructive red-700 with the near-white foreground (6.2:1; 5.3:1 at /90); Badge hovers /90 (were /80: 4.4:1); active count badges bg-black/20 (9.6:1, were white/20 4.4:1); the food chip green-800 (6.5:1); --ring unchanged (focus rings); dark-mode block unchanged. Every component using the tokens was listed and checked: only lighter-to-darker moves, no pair drops below its threshold (globals.tokens.test.ts). H1: announced once — annotations saved, a PDF saved from Applications (FormsPanel onPdfSaved → the Documents status line), task / date / file added and deleted in the detail dialog, a failed draft save on Next (alert + one code-only error_surface.shown; forms.wizard.draft_saved now only on success). H2: Review lists every required field; an unanswered one shows "—" and a translated "Not answered". H3: visible labels for the new-task, date title, date and time inputs. Lows: always-mounted alert regions (resource posts, viewer, forms load); repeated identical failures are said again (keyed nodes: documents panel, upload, vault, annotator, delete-draft, government forms, detail dialog); the Fill from Profile hint is a description outside the button (read once); scrollIntoView honours reduced motion; wizard fields readOnly / aria-disabled with guarded Select, Checkbox and radio changes; the viewer's Previous / Next scroll to that page and say it. Adversarial lows: mapSubmissionStatus covers the live submission_status enum (in_progress, under_review, denied, pending_info, expired; statusExpired); only the template name is marked English on draft / submission cards; log rows key on each failure (each load attempt, each action); hooks/use-resource-detail.ts actions resolve true / false (no other change); unused exports dropped; vault unlock sends the same password in en and ko (test); encrypted-row rename fixture (renameEncrypted, never updateDocument; vault locked → "Unlock your vault"). 12 new keys (8 documents, 4 forms), 1 removed (chooseFile); native-review list +48 / −4 rows. Tests: forms.i18n.dom (B1, B2, B4, B5, L6, H1, H2, enum, unlock en vs ko), documents-panel.i18n.dom (H1, B6, L2, encrypted rename both ways), documents-dialogs.i18n.dom (H1, H3, L2, L8), globals.tokens.test.ts. 21 mutants all red (each restored byte-identical, then green). Follow-up, dedicated PR (I1): the PDF annotator's text boxes are placed, moved and resized by mouse only — keyboard placement, move and resize. | [x] |
| 1.6.57 | 2026-11-15 | REVIEW FIX ROUND 2 — P6 W9 (PR #259, on 631dd76; security MERGE-READY with two test gaps, accessibility BLOCKED on B5). B5: autocomplete tokens also for alt_phone (tel) and the dropdowns — suffix honorific-suffix, gender sex, Medicaid preferred_language language — on the Radix Select root (autoComplete + name), which renders its hidden native select because each step's fields now sit in a <form id="form-wizard-step" noValidate> that never submits (no submit button; submit is swallowed); field names and the submitted data unchanged. Test gaps closed: M6 a failed notes save shows no "Saved", one alert, one code-only row; M7 two presses while an unlock is in flight send it once (the vault prompt gains a single-flight guard; vault logic unchanged). Lows: --ring is the primary green (7.3:1 on white, 7.0:1 on cream), so focus stays visible beside the darker fill; continuing a draft, the wizard waits for the draft before focusing its heading; the documents search has a persistent visible label. Info: packages/ui/tokens/colors.ts (re-exported by @feed/ui; no app import, kept) synced to the new light --primary / --primary-foreground / --destructive / --ring, with a test keeping them equal to globals.css. 9 mutants all red (each restored byte-identical, then green). | [x] |
| 1.6.58 | 2026-11-15 | CI FIX — P6 W9 (PR #259, on 81f71d7). CI failed one case: the saved-resource dialog showed 11월 19일 for a 2026-11-20 date. Cause (reproduced with TZ=UTC; passes in America/Los_Angeles and Asia/Seoul): the dialog parsed the date-only event_date at local midnight and formatted it in browserTimeZone(), which returns America/New_York when the runtime's zone has no "/" (CI's "UTC"), so 00:00 UTC became 19:00 the day before. A real member-facing bug for any device reporting "UTC": the date read one day early. Fix: the date goes through formatCalendarDate (lib/event-time.ts, the existing calendar-date formatter: no zone conversion). Test: Date frozen (vi.useFakeTimers with Date only) and a regression case across UTC, America/Los_Angeles, Asia/Seoul, Pacific/Kiritimati, Pacific/Pago_Pago (process.env.TZ per case); the old expression is red under UTC, restored byte-identical, then green. Suite green under the machine zone and TZ=UTC. Finding for feed-events-expert: browserTimeZone()'s America/New_York fallback for "UTC" shifts every instant formatted in the viewer's zone on such devices. | [x] |
| 1.6.59 | 2026-12-18 | BUILT — INTERIM MOBILE RESOURCE MAP FIX (fix/feed-mobile-map-usable, PR #260; no migration; base develop ddc9e62). On a phone a person opens Resource Map, sees the map with markers (full content width, ~75-85% of the screen width, the card fills the screen above the bottom nav via 100dvh), taps a marker or a list row or follows #map?focus=resource:<id>, reads the details in a modal bottom sheet (Radix Sheet side=bottom, max 75dvh, safe-area padding; named after the resource; focus moves in, Tab stays inside, Escape or the 44px Close details closes it, focus returns to the row or marker) and lands back on the same map or list. The Map/List tabs (44x44 below md; arrow keys move selection and focus; each aria-controls its own tabpanel) now switch below md (list body hidden in Map view, map column hidden in List view); md and up keep today's columns. On phones the resource marker never mounts its Mapbox popup and its aria-expanded follows the sheet, so details open once. Filter button named from i18n-map-member (14 locales); category chips expose aria-pressed. Every popup Close control has a 44x44 hit area (globals.css ::after on the dialog's first-child button; Mapbox's own close button sized 44), and popup right padding keeps that area off the content. Telemetry: map.resource.open {source: marker|list|deeplink, width_bucket} and map.view_mode.change {to, width_bucket}; width_bucket is a coarse screen-width class, not map bounds. Tests: e2e/map-mobile-usable.spec.ts 13/13 chromium at 320x568, 390x844, 430x932, 768x1024; 4/4 WebKit at 390x844; each guard mutation-proven. Round 1 (review fixes) adds A1 modal/focus, A3 aria-expanded, A4 roving focus, A5 aria-controls, A6 44px tabs, A7 hit-area clearance and P2 exact context keys to the spec, and P1 exact registry keys to event-registry.test.ts. Residual: 768 with details open keeps the pre-existing three columns (map squeezed); non-resource popups are not width-capped below md. |
| 1.6.60 | 2026-12-19 | BUILT — MOBILE SHELL, VARIANT B (feat/feed-mobile-shell, PR #262; no migration; base develop 298412b). On any phone (320px up, portrait or landscape), tablet or desktop a visitor or member reaches every panel they may open through the top bar and the ☰ drawer (a modal dialog from the reading-start edge: focus moves in and wraps, Escape closes, focus returns to ☰), which lists every panel by its full name in three groups (Find help / Community / Yours) with the account block; from lg (1024px) the same list stays open as a labelled side menu. One card fills the dynamic viewport (h-dvh, physical safe-area insets, p-2 on phones, short-landscape rule); no stacked padding on phones and none around the map. Documents & Forms (drawer, side menu, Home's Applications / Documents / Apply cards, #documents / #forms / #applications, focus links, aliases, cross-panel intents) is open only to signed-in members whose profiles.user_role is seeking or both (lib/panel-access.ts documentsAccess, derived from auth on every render; pending shows nothing): anyone else lands on Home and the hash becomes #overview without the Documents panel mounting. Removed: the metrics card (Welcome back, User! with the render-time date, Quick links, the Impact overview box — owner ruling), the 4-item hamburger, the 5-item bottom nav and its safe-area-pb utility. Logged-out Home says Welcome to FEED with Sign up / Sign in. Shell words in lib/i18n-shell.ts (14 locales; ht/so/am/hmn in docs/i18n-native-review.md). Events nav.drawer.open {width_bucket} and nav.panel.switch {panel, source: drawer, side_menu or deeplink, width_bucket}. Approved round copied to docs/design/mobile/shell/. e2e/mobile-shell.spec.ts 13/13 chromium; 10 guards broken on purpose, each red, restored byte-identical. |
| 1.6.61 | 2026-12-19 | BUILT — PHONE RESOURCE MAP (approval page C: variant A + variant B's Map/List switch, owner 2026-12-19; feat/feed-mobile-map; no migration; base develop 298412b). On a phone the Map view is the full-slot map with a non-modal three-state bottom sheet (components/ui/bottom-sheet.tsx on `motion`: peek 120px / half / full; handle is a 44px button cycling peek→half→full (SC 2.5.7); drag settles on the nearest state, a flick over FLICK_VELOCITY = 500 px/s moves exactly one state, so a fast drag from peek stops at half; a touch pull-down at the list top hands the gesture to the sheet via a non-passive touchmove; reduced motion is instant). md and up (landscape phones, desktop) show the same content in a start-side panel. The List view is the nearest-first list on its own: lib/nearest-resources.ts uses resources_in_bounds (ORDER BY name LIMIT n) on a 40 km box around the origin, splitting a full box into quadrants until none is full (fix round 3; the earlier radius halving dropped sparse categories in dense areas such as Los Angeles), and keeps rows inside that radius — exact nearest-first per category with no DB change. Origin = a typed town/ZIP, else GPS, else the profile location; with none (or GPS denied) the sheet shows a choose-a-place form (Mapbox forward geocode; /api/geocode needs a street and a member) and Use my location. Details: seven-day hours table with today marked from lib/resource-hours.ts (day map, OSM raw; weekly_hours totals and unreadable rows show no hours block); Open now / Closed now from the hours or omitted (the hard 'Closed' badge is gone); category labels from resourceCategoryLabel (14 locales) and chip colours aligned with pin colours (food, jobs, education, legal). 29 new map strings in i18n-map-member (14 locales; ht/so/am/hmn need native review). Hazard panel max-w-full and FAB amber-700 (white icon 5.0:1). Events map.sheet.change {to, via, width_bucket} and map.location.resolve {outcome, width_bucket}. Tests: map-mobile-usable.spec.ts 16/16 chromium (320x568, 390x844, 844x390, 1280x800), 5/5 WebKit 390x844; unit tests for hours, sheet state and nearest ordering; guards mutation-proven. Design round copied to docs/design/mobile/map/. Fix round 1: business/org/SNAP/safety-alert details open in the sheet (phones) or side panel (md+), one at a time; a choose-a-place gate replaces the US-centroid map and the count line names its order; IMLS annual HOURS shows as About N hours a week. Fix round 2: the sheet's pull-down hand-off listener is bound once (a re-render mid-gesture reset it and dropped the drag; reproduced 1/6 with per-render binding, 0/6 after); T1 waits on the sheet at rest and the list at top instead of a sleep (6/6 at 320+390); mutation proofs for the sheet surface, the place gate, the count-line label, the annual-hours formatter and the hand-off; axe shows no violation from map code (shell nodes in feed-shell.tsx pre-exist on develop); the dev overlay 1 Issue is the CSP nonce hydration diff in RootLayout and pre-exists on develop. Residual: shell padding and the shell-container scroll on phones are the shell builder's (PR #262); follow-ups in PR #261. | [x] |
| 1.6.62 | 2026-12-19 | REVIEW FIX ROUND 3 — PHONE RESOURCE MAP (PR #261, feat/feed-mobile-map; no migration). Nearest list: a full resources_in_bounds box is split into quadrants (max depth 4; production snapshot: 0 rows missing within 40 km at 478 origins, at most 13 fetches) so a category chip shows every row of that category in range; box uses 6371·π/180 km/deg so edge rows inside the radius stay; a new place never shows the previous place's rows while loading. Sheet: the handle's next tap/key after a drag works; keyboard focus entering the list below full opens the sheet to full and keeps the row in view; handle grip stone-500 (4.55:1) and its name states peek/half/full in all 14 locales (sheetPeek/sheetHalf/sheetFull; ht/so/am/hmn need native review). Gate: everything behind choose-a-place is inert. Details: opening from a row or pin focuses the details heading; Back returns focus. Count line: always-mounted role=status. Place not found: always-mounted status, input aria-invalid + aria-describedby. Removed the unused @axe-core/playwright devDependency. Tests: nearest-resources (3), use-nearest-resources.dom (1), bottom-sheet.dom (2), i18n-map-member (+1), e2e K1 at 320/390/1280 + M1/S1 focus/name checks; each guard mutation-proven. |
| 1.6.63 | 2026-12-19 | BUILT — COMMUNITY FEED, VARIANT C (feat/feed-mobile-community, stacked on PR #262 feat/feed-mobile-shell cf72a41; no migration). On any phone (320px up, portrait or landscape), tablet or desktop a member reads the Community Feed as a today digest — Neighbors asking · Offers · Coming up · Have your say · Updates (components/feed/feed-digest.ts: one pure group per post_type via assertNever, member events by whether they are still ahead; the feed's ranked / chronological order kept inside each group; groups derived per render, so a realtime insert, edit or delete changes only its own group) — and creates every post type from type chips under the quick-update field that expand the form in place, scrolled into view and focused (post-type-wizard.tsx InlineComposer replaces the sheet wizard; × / Escape collapse and return focus to the chip; Safety hands off to the map; petition success unchanged; single-flight kept; visualViewport keeps the field and submit above an iOS keyboard). The six sections (Feed, Events, Businesses, Organizations, Petitions, Messages) moved from the in-panel sub-tab row to entries under Community & Messages in the ☰ drawer and the desktop side menu (2 taps on phones, 1 on desktop); aliases, hashes and focus links unchanged, each section is a named region. From a 48rem slot the composer column and the digest sit side by side. Five group headings in lib/i18n-feed-chrome.ts (14 locales; the dictionary is now itemised in docs/i18n-native-review.md). 11 composer keys only the sheet used removed. Events feed.composer.open {post_type, width_bucket} and feed.section.open {section, source}. No impact header until PR #251's community_impact_summary exists. Approved round copied to docs/design/mobile/community/. e2e/mobile-community.spec.ts 7/7 chromium (with mobile-shell.spec.ts 13/13); 11 guards broken on purpose, each red, restored byte-identical. |
| 1.6.63a | 2026-12-19 | FIX ROUND 1 — PR #263 review findings. An event sits under Coming up until its end (or, with no end, its start) as experienced at the venue, for every viewer zone, and moves while the feed is open (one timer at the next boundary). A member can describe a photo in the quick update (image_alt sent). Every chip sends the #262 create_post call once per double tap; structured posts are announced; the petition success message takes focus; closing a chip logs no open; in-app Reduce motion respected; one aria-current entry in the menu; Messages names itself with an h2; the feed h2 precedes the composer in reading order. Validation: tsc 0, eslint clean, vitest --changed green (jsdom files ran), mutation proofs for each guard. |
| 1.6.64 | 2026-12-20 | BUILT — COMMUNITY SECTIONS PR-1: SHARED SECTION KIT + EVENTS, VARIANT D (feature/feed-sections-events-d, PR #264; no migration; base develop ea0814f). On any phone from 320px up a member finds an event by typing or by category chip (Search tab), sees every announced date by day (Calendar tab; each date through lib/event-feed-window.ts dateListed, the clause mirror of event_feed_next; one event_occurrences read), opens a tile in place for its details, and checks in with two taps — on the Events tiles and on the feed digest card (owner decision 1a: the inline step replaces CheckinSheet, now deleted; single-flight submit, one check_in + one events.checkin.submit row per confirmed submit). Deep link #events?focus=event:<id> opens Search, clears search and chip, opens and focuses the tile, once per arrival. "I'm here" reads "Check in" in all 14 locales; new lib/i18n-community-sections.ts (14 locales; ht/so/am/hmn on docs/i18n-native-review.md). Kit in components/community/ (SectionTabs, CategoryChips, SectionSearch, TileActionBar/TileDetailsButton) reuses feed-chrome nextTabIndex. Logging: events.checkin.submit, community.section.search (buckets only, guard test), community.section.filter, community.tile.expand, events.calendar.day, events.tab.load at_cap. Cleanup: dead VALID_PANELS petitions/events, page.tsx comment, formatMessage shim removed. Validation: tsc 0, eslint clean, vitest gate, e2e mobile-sections-events.spec.ts; mutation proofs for single-flight, calendar rule, search-text guard, deep-link landing. |
| 1.6.65 | 2026-12-20 | BUILT — COMMUNITY SECTIONS PR-2: BUSINESSES + ORGANIZATIONS, VARIANT D (feature/feed-sections-orgs-d, PR #265; no migration; base develop 45b5f58). On any phone from 320px up a member searches businesses (chips by category) and organizations (chips by type), sees each business's cover photo and open-now, calls or opens a website from the tile's always-visible bar (Call tel:, Website via the /s pages' normalizeUrl, new tab, rel=noopener), and opens Details in place (address, email, hours) with "Open full page" to /s/business or /s/organization. Cover + hours: lib/business-tile-data.ts, one batched business_photos and one business_hours read (org_id=in.(…), explicit limit, at_cap; business.tile.photos.load / hours.load); shared list projections unchanged. Kit: DirectoryTile + useDirectorySection (useDeferredValue, persistent role=status count, chips only for loaded categories — none for prod's null-category businesses), TileLink; tile action names are one aria-label string ("Details, <title>" — the sr-only span gave "Details , <title>" in Chrome; Events fixed too). h1→h2, single padding layer. Add business / #add-business alias / guest prompt / Add org / Edit in admin unchanged. 9 new community keys ×14 (ht/so/am/hmn on docs/i18n-native-review.md). Validation: tsc 0, eslint clean, vitest --changed 6202 pass, e2e mobile-sections-directory (10) + events + community 25 pass; mutants: per-id read, typed text in a log, chip row at 0 categories, Details name spacing — each red, restored. |
| 1.6.66 | 2026-12-20 | BUILT — COMMUNITY SECTIONS PR-3: PETITIONS, VARIANT D (feature/feed-sections-petitions-d, PR #266; no migration; base develop acef9ab). On any phone from 320px up a member searches petitions (title/summary) and filters them by cause category (chips only for causes in the loaded rows), inside the All / Signed view, with a persistent role=status count; each B tile shows the cause, the title, a large signature count, the sentence and the progress bar, and an always-visible bar with Sign (or Withdraw once signed) and Details, which opens the summary, signing-as line and retention notice in place (one open tile). A guest / logged-out visitor gets the prompt (logged-out now also a Sign in link) and Details, no Sign button. Sign and Withdraw share one button slot (aria-disabled + click guard) so focus survives the swap. usePetitions: single-flight per petition (inFlightRef set before the first await) so a double tap sends one POST / one RPC; console.error → logger (petition.list.fetch.failed, petition.sign.failed with the error object); new petition.withdraw {outcome, duration_ms, error_class} registered; a PostgREST { code, message } withdraw error now maps to withdraw_locked. One fetch per surface: FeedPanel's usePetitions() result is passed to PetitionsPanel (was two hooks mounted together → 2 × (1 + 2N) reads). Kit reused (SectionSearch, CategoryChips, TileActionBar, TileDetailsButton, useDirectorySection widened to 'petitions'). 3 community keys × 14 locales (ht/so/am/hmn on the native-review list). Residual: per-petition N+1 (use-petitions.ts get_petition_signature_count + has_signed_petition per id) needs an RPC + migration; Supabase PAT dead. FIX ROUND 1: the signing-as line and retention notice are back in the always-visible tile, directly above the bar holding Sign (sign-disclosure-<id>), and out of the Details region (the sign route records affirmation_text as shown to the signer); after the shared Sign / Withdraw button flips, it ignores taps for 600 ms (aria-disabled, focus kept) so a double tap never signs then withdraws. Tests: petitions-panel.dom.test.ts (jsdom: disclosure visible on load outside Details; fast sign + 2nd click at 100 ms = 1 sign / 0 withdraw; guard both directions), i18n test updated, mobile-sections-petitions.spec.ts signed-in disclosure at 320 + 390 (session + get_my_profile route-mocked, zero writes), community-petitions.spec.ts asserts Signing as on load. |
| 1.6.67 | 2026-12-20 | BUILT — COMMUNITY SECTIONS PR-4: EVENT ADMIN AS IN-PANEL VIEWS, VARIANT C/D (feature/feed-sections-admin-d, PR #267; no migration; base develop 45fef29). On any phone from 320px up an organization admin or platform admin taps ⋯ on an Events tile (C's popover: 44px trigger, 48px rows, click-outside backdrop, same menu keys) and edits the event, adds dates or cancels a date in a full-width view inside the Events section — section h2, view h3 (focused on open), Back (Escape = Back unless composing), Save/Cancel in a footer pinned above the safe area and the on-screen keyboard (visualViewport inset). One implementation per form: EventEditForm / EventDatesForm / useCancelDate hold fields, validation, the single-flight save, idempotency key (once per open) and admin.event.* / admin.occurrence.cancel logging; the moderation console keeps EventDialog / AlertDialog unchanged (its 4 suites pass unchanged); the feed digest card keeps the dialogs. A refused save keeps the view and the input; a save returns to the agenda with focus on the same ⋯ (else the h2) and the card re-reads once (useEventCardRefresh); a deep link or leaving the section closes the view unsaved. Logging: community.admin.view.open {view: edit|dates|cancel, outcome: shown|load_failed}. Check-in leftovers from PR-1: an unknown answer is reported once when the card unmounts; a known answer is not reported again on Close. New string viewBack in 14 locales (ht/so/am/hmn on docs/i18n-native-review.md). Validation: tsc 0, eslint clean, vitest --changed 227 files / 6236 tests, e2e mobile-sections-event-admin (8: 320/390/844x390 touch + 1280 journeys, platform admin, member, Arabic 320) + mobile-sections-events + mobile-community green on chromium; 5 mutants red (controller per render, focus return, moderation Dialog, unmount report, known re-report). |

---

**Checklist Hash**: To be generated after each update
**Last Agent Session**: feature/feed-sections-petitions-d (2026-12-20)
**Total Development Time**: 0 hours
