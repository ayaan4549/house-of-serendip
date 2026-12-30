# House of Serendip — Repository instructions for Codex

Work only in `ayaan4549/house-of-serendip`, targeting `development/phase-1`. This project exists to create fair international retail and wholesale opportunities for artisans from every community across Sri Lanka.

## Cost / platform boundaries
- **Never invoke Lovable AI builder, send_message, project creation, paid generation or any action consuming Lovable development credits.** Lovable access only for read-only inspection/recovery.
- Work with native Codex tools and GitHub. No new paid subscriptions, paid APIs, usage upgrades or automatic purchases.
- Preserve recoverable code/assets; do not regenerate images or repeatedly audit completed steps.
- Do not touch other repositories or applications, especially GNEI Kitchen.
- Do not publish, merge to `main`, enable real payments, alter repository visibility, or change production settings without explicit user approval.
- Keep all credentials out of code, logs and commits.

## Product standards
- Strong mission/vision, Sri Lankan culture presented inclusively; authentic artisan stories/videos only with informed consent; sample profiles are labeled demonstrations.
- Artisan portal: Sinhala, Tamil, English switcher and localized interface, with review of financial/legal translations before release.
- Security boundaries for artisans and admins; use least privilege. Never imply EDB or government approval without verification.
- Progressive delivery: recover existing source → verified build → compelling non-transactional showcase → secure portals/database after hosting and requirements review.
- Update `HOUSE-OF-SERENDIP-PROJECT-AUDIT.md` with true observed status and tests after substantive work.

## Full-platform architecture rule (2026-12-19)
The owner wants a **complete B2C + B2B + artisan consignment e-commerce platform built once**, not a showcase that will later be discarded. Read `HOUSE-OF-SERENDIP-ECOMMERCE-BLUEPRINT.md` before Stage 3 or later work. Retain the existing TanStack Start/React/Node Hostinger foundation and design extensible domain modules, secure roles, shared catalogue/stock/order engine and multilingual maker portal from the beginning. **Incremental staged releases are required, but replacement architectures are not**. Use disabled/demo integrations for checkout, payment, settlement and shipping until each is explicitly approved. Never silently activate commercial features. Reuse staging URL and deploy each tested stage only after an approved stage brief; wait for review between stages.


## Centralised importing and supplier confidentiality (Stage 4A master brief)
The authoritative [owner master brief](docs/STAGE-4A-MASTER-BRIEF.md) and [commercial architecture](docs/COMMERCIAL-ARCHITECTURE.md) supersede commission/open-marketplace assumptions. House of Serendip alone controls imports, landed costing, stock, customer fulfilment, retail/wholesale pricing, margin and settlements. Supplier submits own minimum price and proposed products; approved versioned fixed supplier rates determine earnings independently of sell price. Consignment default, outright purchases supported, ownership separate from custody. No supplier access to confidential price records, customer PII, internal cost/margin, or other suppliers through UI/API/SSR/files/reports/notifications. Public advertised prices remain visible. Default deny and server-side scoped read/write repositories; no broad DB grants; block if provider isolation cannot be verified. The staged sequence is 4A preflight, 4B provisioning/auth/migrations (separate gates), 4C admin/onboarding/approval, 4D imports/costs/pricing/warehouse, 5 customer demo commerce, 6 multilingual supplier portal, 7 wholesale, 8 finance/QA, 9 readiness. Do not start another stage without explicit approval. Stage 4A is proposal-only; no DB creation, SQL execution, authentic personal data or live commerce. 
