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
