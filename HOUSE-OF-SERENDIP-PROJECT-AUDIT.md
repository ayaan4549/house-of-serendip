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


## Stage 2 — Independent Hostinger runtime, pre-deployment checks (2026-12-19)

- Reused Stage 1 commit `1ca294f7b7c5526bffa1497f08253cb0424e5572`; original 23 JPEG assets unchanged, favicon files unchanged. No recovery repeated.
- Replaced Lovable Vite configuration with standard Vite/TanStack Start, React, Tailwind and Nitro `node-server` preset; `npm start` runs `.output/server/index.mjs`. Node engine: 22.12+ in the 22 line or 24.x. Removed Lovable-specific package and error reporting runtime, vendor-only dependency allowlist and remote starter placeholder. Local staging placeholder links to an existing product example only; full homepage and storefront remain later-stage work. Removed provider-branded metadata and raw product error messages; no genuine purchases, backend, or database changes. Staging noindex/robots and baseline response security headers set. These are not authentication controls.
- Locked dependency audit initially flagged ws (high), semver 6/7 (moderate), minimatch 11 (low). Targeted Bun updates, frozen lockfile reinstall and follow-up Bun audit returned **0 reported advisories**. Existing five tests, TypeScript check and Node SSR build passed after updates.
- Native HTTP smoke: **21 routes passed**, including all 17 recovered product pages and their referenced JPEGs, home, unknown-product 404, robots and favicon; no-payment notice, no remote Lovable placeholder, noindex and applicable baseline security headers checked. No physical-device claims.
- Hostinger hPanel confirmed existing `active-white-grasshopper-90.hostingersite.com` belongs to this exact GitHub repo and Business Web Hosting, but uses PHP/HTML Git deployment into `public_html` from `main` (not a Node.js site). Hostinger documentation confirms website types cannot be converted in place. Owner explicitly approved a separate Node.js staging app under the same plan **only if free capacity exists**, retaining old site. Do not alter old site, main, other projects, billing, production domain, or purchase upgrades.
- Target for new Node staging: existing Business plan, temporary domain, GitHub `development/phase-1`, package manager Bun (locked dependencies), Node 24 (or supported 22.12+), build `npm run build`, entry `.output/server/index.mjs`. Staging URL and deployment outcome to be recorded after verification.

### Stage 2 — Staging deployment and acceptance evidence (2026-12-19)

- **Completed**: new dedicated staging app [venerable-deeppink-termite-14.hostingersite.com](https://venerable-deeppink-termite-14.hostingersite.com/) created under existing Business Web Hosting; hPanel shows plan resource usage 2%. No purchase, upgrade, or new subscription required. Previous PHP/HTML staging site retained.
- Hostinger deployment ID: `01a28e2f-3876-7efd-9efd-123221538da3`; status **Completed**, duration 12s; dashboard confirms repository branch `development/phase-1` and code commit `6fbafbd34ab4e95fae4277be93c0205481e24156`.
- Actual build configuration: Nitro, Node 24.x, Bun, root `./`, `bun run build`, output `.output`, entry `server/index.mjs`, no environment variables. No database or email service connected. Application loads over HTTPS.
- Live browser checks: homepage and linked recovered Elephant Parade Batik Wall Hanging product rendered successfully at 1280×800 and 390×844 viewport sizes; document scroll width equalled viewport width at both breakpoints; product image loaded (1100px natural width); noindex/nofollow metadata present and no-order/no-payment notice displayed. Browser emulation only, not physical-device tests.
- The homepage is a deliberately minimal, safe development preview. Product content is illustrative, not verified stock or actual artisan stories. No production domain publication, merging, payment processing, external database, Lovable AI credits, or additional services. No unrelated projects touched.
- Stage 2 outcome: **COMPLETE — awaiting owner review and Stage 3 approval**. Reuse this exact dedicated staging app for future deployments. Full public website, verified content, database compatibility/configuration, multilingual artisan portal, and broader acceptance/security testing remain future work. Noindex is not access control; staging is reachable via its temporary URL. Audit-only commit records evidence after deployment; application code is unchanged.

## Stage 3 — Permanent modular storefront foundation (2026-12-19)

- Approved Stage 3; started at `2b4f8cfa29c82814af3f19451141a97924f4b751` including current AGENTS and ecommerce blueprint. Retained the existing React/TanStack/Nitro infrastructure, 23 original JPEGs, original product details and all 17 sample products across six categories. Added responsive shared header/mobile menu/footer, homepage, collections, searchable/filterable/sortable catalogue and detail navigation, mission/vision/values, founder's stated purpose (full personal story pending approval), illustrative craft profiles, and help/partnership/trade pages. Product prices and stock are illustrative, no sales/endorsements/impact figures asserted.
- Permanent module seams and proposed shared domain contracts in `src/modules/catalogue`, `src/modules/commerce`, `src/modules/artisan`; public demo catalogue adapter and explicit demo flags for all sample products and makers. `/account`, `/wholesale`, `/artisan`, `/admin` stable routes, no enrolment/sign-in data collection or claims of access enforcement. Artisan preview supports en/si/ta switching; draft translations require review. No order/payment/payout/shipping paths, no live stock, no DB or auth implemented. Recovered cart module retained for Stage 5, not exposed.
- ADR: `docs/ARCHITECTURE.md` defines logical schema, tenancy, consignment ownership, money representation, inventory locking/idempotency, settlement ledger, audit, backup/recovery and stage boundaries. Official Hostinger Node/MySQL docs and the exact staging app's hPanel Databases page confirm native MySQL **included in your plan**. No database created/assigned or credentials viewed; exact quotas, engine/grants, connection tests, isolation, and backups/restore still require approved Stage 4 preflight.
- hPanel 12:09 scan found 21 newer advisories (7 high, 9 moderate, 5 unknown). Targeted Bun lockfile upgrades to seroval 1.9.4, seroval-plugins 1.9.1, js-yaml 4.3.3, flatted 3.6.1, form-data 4.0.7 cover 19 of those advisory patch thresholds. ws 8.23.4 is published 2026-12-18 17:26 UTC but minimumReleaseAge=86400 correctly blocks it until 24h; retained guard and existing ws 8.23.3, only transitive dev dependency of jsdom (npm ls ws), not found in server bundle by package-version scan. Two high ws advisories outstanding until age threshold; patch then retest before subsequent release. Bun audit separately returned {} (0 reported), not a comprehensive security verdict. No secret signature matches in TS source; no real commerce, no secrets, no database modifications.
- Final frozen lockfile installation, TypeScript, 16/16 automated tests on three files, production Nitro build and 33 local HTTP checks (all 17 product routes, home/catalogue/filter/search/sort, content/entry points, both non-English artisan locales, robots, unknown product 404; noindex and applicable response headers) PASS. Staging deployment/desktop and mobile browser evidence to follow.
