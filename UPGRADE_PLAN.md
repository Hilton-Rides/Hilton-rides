# Package Upgrade Plan

## 🚨 BREAKING CHANGES - DO NOT UPGRADE

### 1. **Next.js** (15.5.14 → 16.5.1)
- **MAJOR BREAKING:** Next.js 16 has breaking changes
- Requires React 19.3.1+ (compatible)
- Changes to App Router, Server Actions, Middleware
- Wait for stable release and migration guide
- **Decision:** Keep at 15.x for now

### 2. **TypeScript** (5.9.3 → 7.0.2)
- **MAJOR BREAKING:** TypeScript 7 is a major version
- May break type definitions and syntax
- Requires careful testing and fixes
- **Decision:** Keep at 5.x for now

### 3. **ESLint** (9.39.4 → 10.17.0)
- **MAJOR BREAKING:** ESLint 10 has config changes
- New flat config system required
- May break existing eslintrc.json
- **Decision:** Keep at 9.x for now

### 4. **@tanstack/react-table** (8.21.3 → 9.3.1)
- **MAJOR BREAKING:** API changes in v9
- Column definitions syntax changed
- Hook signatures changed
- **Decision:** Keep at 8.x for now

### 5. **Vitest** (4.0.18 → 5.1.2)
- **MAJOR BREAKING:** Vitest 5 has breaking changes
- Test runner API changes
- May affect test configuration
- **Decision:** Keep at 4.x for now

### 6. **jsdom** (29.0.1 → 31.3.0)
- **MAJOR BREAKING:** jsdom 31 has breaking changes
- May affect test environment
- **Decision:** Keep at 29.x for now

### 7. **@testing-library/jest-dom** (6.9.1 → 8.0.0)
- **MAJOR BREAKING:** Major version jump
- Matcher API changes
- **Decision:** Keep at 6.x for now

### 8. **@types/node** (20.19.37 → 26.6.12)
- **MAJOR BREAKING:** Node types for Node 26
- May introduce incompatible types
- Project uses Node 20
- **Decision:** Keep at 20.x for now

### 9. **nodemailer** (8.0.4 → 10.6.7)
- **MAJOR BREAKING:** Major version jump
- API changes in v10
- **Decision:** Keep at 8.x for now

### 10. **Lucide React** (0.577.0 → 1.91.0)
- **MAJOR BREAKING:** 1.x has breaking changes
- Icon names may have changed
- Import paths may have changed
- **Decision:** Keep at 0.x for now

### 11. **Framer Motion** (12.38.0 → 15.0.2)
- **MAJOR BREAKING:** Major version changes
- Animation API updates
- Layout animations changes
- **Decision:** Upgrade to 12.x latest only

### 12. **Swiper** (12.1.2 → 14.5.0)
- **MAJOR BREAKING:** Major version jump
- API and CSS changes
- **Decision:** Keep at 12.x for now


### 14. **react-chartjs-2** (5.3.1 → 6.0.0)
- **MAJOR BREAKING:** Major version change
- Component prop changes
- **Decision:** Keep at 5.x for now

### 15. **react-day-picker** (9.14.0 → 10.0.3)
- **MAJOR BREAKING:** Major version change
- Component API changes
- **Decision:** Keep at 9.x for now

### 16. **isomorphic-dompurify** (3.7.1 → 4.10.0)
- **MAJOR BREAKING:** Major version change
- DOMPurify API updates
- **Decision:** Keep at 3.x for now

## ✅ SAFE TO UPGRADE - Minor/Patch Versions

These are backward-compatible updates (semver minor/patch):

### Dependencies
- @hookform/resolvers: 5.2.2 → 5.9.2
- @radix-ui/react-dialog: 1.1.15 → 1.3.4
- @radix-ui/react-dropdown-menu: 2.1.16 → 2.2.4
- @radix-ui/react-label: 2.1.8 → 2.1.20
- @radix-ui/react-slot: 1.2.4 → 1.5.3
- @radix-ui/react-tabs: 1.1.13 → 1.2.4
- @radix-ui/react-tooltip: 1.2.8 → 1.4.4
- @react-email/components: 1.0.10 → 1.0.12
- @react-email/render: 2.0.4 → 2.3.2
- @supabase/ssr: 0.9.0 → 0.12.7
- @supabase/supabase-js: 2.99.3 → 2.120.0
- @tailwindcss/postcss: 4.2.2 → 4.3.5
- @tanstack/react-query: 5.91.3 → 5.108.7
- @upstash/ratelimit: 2.0.8 → 2.2.4
- @upstash/redis: 1.37.0 → 1.41.1
- chart.js: 4.5.1 → 4.6.3
- date-fns: 4.1.0 → 4.4.0
- postcss: 8.5.8 → 8.5.35
- radix-ui: 1.4.3 → 1.8.4
- react: 19.2.4 → 19.3.1
- react-dom: 19.2.4 → 19.3.1
- react-hook-form: 7.71.2 → 7.93.0
- schema-dts: 2.0.0 → 2.1.0
- shadcn: 4.1.0 → 4.24.1
- sonner: 2.0.7 → 2.0.8
- tailwind-merge: 3.5.0 → 3.7.3
- tailwindcss: 4.2.2 → 4.3.5
- yet-another-react-lightbox: 3.29.1 → 3.33.2
- zod: 4.3.6 → 4.6.7
- zustand: 5.0.12 → 5.1.0

### DevDependencies
- @axe-core/playwright: 4.11.1 → 4.14.1
- @playwright/test: 1.58.2 → 1.66.0
- @testing-library/react: 16.3.2 → 16.3.3
- @testing-library/user-event: 14.6.1 → 14.6.15
- @types/nodemailer: 7.0.11 → 8.0.2 (minor bump)
- @types/react: 19.2.14 → 19.3.3
- @types/react-dom: 19.2.3 → 19.3.0
- @vitejs/plugin-react: 6.0.1 → 6.3.1
- fast-check: 4.6.0 → 4.11.0

## 🔄 Recommended Upgrade Strategy

### Phase 1: Safe Minor/Patch Updates (Now)
Upgrade all packages listed in "SAFE TO UPGRADE" section above.

### Phase 2: Framework Updates (Q1 2027)
- Monitor Next.js 16 migration guides
- Test TypeScript 7 in a branch
- Plan migration timeline

### Phase 3: Testing Library Updates (Q2 2027)
- Upgrade testing libraries one at a time
- Update test configurations
- Verify all tests pass

### Phase 4: UI Library Updates (Q2-Q3 2027)
- Upgrade react-table v9
- Upgrade Lucide React v1
- Update icon imports and table code
