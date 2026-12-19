# House of Serendip — Project Audit

Last reviewed: 2026-12-19. Audit is read-only evidence from connected GitHub and Lovable, not a deployment approval.

## Confirmed
- GitHub repository: `ayaan4549/house-of-serendip` (currently **public**). Default branch `main`; development branch `development/phase-1`.
- As inspected, development branch contains only `README.md`. No deployable application has yet been committed to GitHub.
- Existing Lovable project ID: `883de238-dc29-4c5a-bd13-20b32679e94d`, unpublished, latest ref `91d25d543a0fe64d6b860f9a786a22ee51a8a918`, attention reason `out_of_credits`.
- Lovable read-only source listing exposes 86 source/repository entries (including 25 binary assets in `public` and `src/assets`). Source can be inspected without invoking the builder.
- Existing project uses **TanStack Start + React 19 + TypeScript + Vite 8**. `package.json` has `@lovable.dev/vite-tanstack-config` as a dev dependency, plus TanStack Start and Nitro; portable-build/Hostinger compatibility is **not yet verified**.
- Existing routes listed: `src/routes/index.tsx` and `src/routes/shop.$slug.tsx` (plus router/root). Source contains demo product, makers, dashboard data, product cards, cart context and form components. No claims of a complete storefront or backend until tested.
- The Lovable project documents API returned no files; generated image binaries are listed within the project source tree, and must be recovered without unnecessary regeneration.

## Mission, audience and non-negotiables
- Include artisans from **all Sri Lankan communities**, without discrimination on ethnic or religious grounds.
- Present mission, vision, founder story, real artisan stories/videos with consent, retail collections, wholesale opportunities, EDB/institutional outreach, transparent impact statements.
- Artisan dashboard must offer **Sinhala (සිංහල), Tamil (தமிழ்), and English** for all controls, forms, navigation, notifications, stock, shipments, sales and settlement records; human review for legal/financial language.
- Genuine purchases, payment processing, payouts and live stock operations are **disabled** until explicit approval and legal/security verification. No fabricated endorsements, artisan stories, testimonials or impact numbers.
- No changes to GNEI Kitchen or other projects. No paid services, credits, renewals, GitHub repo visibility change, merging or publishing without approval.

## Immediate next tasks (cost efficient)
1. **Recover existing Lovable source + exact binary assets** at its recorded git ref. Preserve the original paths and attribution; inspect license/usage terms for generated imagery. Never regenerate images while originals are recoverable.
2. Import onto `development/phase-1`, excluding secrets and provider-specific private settings. Inspect `.gitignore`, `.lovable/project.json`, `AGENTS.md` and the code for credentials and provider coupling before pushes.
3. Run one clean dependency install, build, lint and focused tests in native Codex environment. Identify Lovable Vite plugin and SSR adapter dependencies; avoid speculative framework migration.
4. Verify Hostinger **actual account plan**, deployment workflow, supported Node runtime/server processes and database options. Do not assume a TanStack Start SSR app deploys as a static website or that MySQL is required before the backend design is approved.
5. Implement showcase-first features: nav/footer, home, mission/vision/story, maker stories with clearly labeled placeholders and consent policy, retail catalogue browsing, wholesale enquiry, artisan recruitment, then tri-lingual dashboard foundations.
6. Add private demo environment only after explicit hosting approval. No live checkout, no government endorsement claims.
7. Record test evidence, progress and blockers here after each focused milestone to avoid repeat tool usage.

## Status
- Recovery: **PENDING**
- Native build: **NOT RUN**
- Hostinger plan/deploy compatibility: **UNVERIFIED**
- Backend/database: **NOT IMPLEMENTED**
- Production publication: **NOT AUTHORIZED**


## Recovery milestone — 2026-12-19 (supersedes the earlier inventory/status)

- Source: Lovable project `883de238-dc29-4c5a-bd13-20b32679e94d`, pinned ref `91d25d543a0fe64d6b860f9a786a22ee51a8a918`. The pinned paginated tree contains **111 entries: 86 text entries and 25 entries marked binary**.
- Recovered **108 original files**: 83 eligible text files, 23 original JPEGs, and 2 original favicon files (SVG and ICO), at their original paths. SVG was safely readable as text despite its binary flag. The text-only source API was not safe for JPEG/ICO; recovered their actual base64 file bytes via the read-only Lovable Developer → Code image viewer, matching displayed filenames. No generated or substitute images.
- Intentional exclusions: `.lovable/project.json` (provider-managed private configuration); Lovable's `AGENTS.md` and `README.md` (existing House of Serendip versions retained). Existing `AGENTS.md`, `README.md` remain unmodified, and this audit is appended, not replaced. **No missing original application assets or eligible files.** No .env or credentials included. Basic secret/credential-pattern review of recovered files found no hard-coded secrets; this is not a comprehensive security audit.
- Original UI, demo catalogue, sample maker/dashboard content, component libraries, lockfile, routes and tests retained unchanged. The home route remains the original starter placeholder; storefront and portal are incomplete. Images are illustrative, not verified artisan/product photographs.
- Native isolated Codex workspace: dependency install via open-source Bun 1.5.0 with `bun install --frozen-lockfile` succeeded (520 packages); initial attempts without dependencies reported missing Vite/Vitest, then retested successfully. `npm test`: **2 test files, 5 tests passed**. `npm run build`: **passed**. `tsc --noEmit`: **passed**. Pillow verified all 23 JPEGs and 1 ICO decode successfully and are distinct; direct source image references all resolve; package and component manifests parse. All 24 binary GitHub blob hashes matched local Git blob hashes. No application source changes were made for these checks.
- Native build uses the original Lovable TanStack/Nitro configuration and generates Cloudflare Worker output (`.output/server/wrangler.json`); direct Hostinger runtime compatibility remains unverified. **No Hostinger deployment attempted**: this stage is recovery only, and a complete/portable staging build is not established. No new feature development, no branch merge, no production publishing or payments, no Lovable AI builder, credits or paid services. No changes to any other projects.
- Stage review workflow (owner instruction): finish assigned work → relevant tests/build → commit to GitHub → deploy only a tested Hostinger-compatible build to the same dedicated staging site → verify and supply clickable preview URL → summarize issues and update audit → wait for owner approval. Never deploy broken builds or production domain without approval. If deployment is blocked, record the blocker rather than repeatedly retrying.
- Next stage (awaiting owner approval): adapt existing build to a portable Hostinger runtime, verify same dedicated staging target and deployment access, and smoke-test the recovered app. No features before approval.

Recovery status: **COMPLETE** (all 108 eligible files recovered). Native build: **PASS**; existing tests: **5/5 PASS**; typecheck: **PASS**. Staging: **NOT DEPLOYED — portable runtime and staging configuration pending**. Phase 1 remains open.
