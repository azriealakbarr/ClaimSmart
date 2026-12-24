# O2G-Main Reference Benchmark & Maturation Guide for ClaimSmart

> Mandatory architectural, UI/UX, copywriting, and repository benchmark for maturing **ClaimSmart** from an initial v1 scaffold into a national/global hackathon-winning system.

## 1. Official `O2G-Main` Reference Repositories

When refining UI craft, copywriting tone, backend architecture, API contracts, or repository structure, inspect and align with these reference repositories:

1. **KapanDok (Healthcare / Hospital Operations & FHIR SIMRS Adapter):**
   - `https://github.com/O2G-Main/kapandok`
   - *Key files to study:* `AGENTS.md`, `PRODUCT.md`, `PROMPT-CODEX.md`, `.impeccable/design.json`, `docs/00-BRIEF.md`..`docs/09-MOCKUP-FASE0.md`, `docs/AI-PRIMITIVES.md`, `docs/brand/PANDUAN-LOGO.md`, `api/app/` (persistence, outbox, SSE, SIMRS FHIR adapter, contract tests).
2. **Pantara Ecosystem (Decision Support Engine, Soft Op AppShell, Design Resources, Hexagonal Backend):**
   - `https://github.com/O2G-Main/PANTARA-v1`
   - `https://github.com/O2G-Main/Pantara`
   - `https://github.com/O2G-Main/PANTARA-BACK`
   - *Key files to study:* `PANTARA-v1/docs/08-DESIGN.md`, `PANTARA-v1/docs/DESIGN-RESOURCES.md` (`21st.dev`, `shadcn/ui`, `React Bits`, `Sonner`, `Vaul`, `NumberFlow`), `Pantara/docs/proposal/COMPETITION-ALIGNMENT.md`, `PANTARA-BACK/internal/` (dual Postgres/SQLite migrations, clean ports & adapters).
3. **MilkGraph (Context Graph, FE-BE Integration Contract, Real-Time Two-Tab SSE, 3D/Visual Graph):**
   - `https://github.com/O2G-Main/Milkgraph` *(Note: `Milkgraph-Back` is private, with full backend spec documented in `Milkgraph/docs/04-API-CONTRACT.md` & `05-INTEGRASI-FE-BE.md`)*
   - *Key files to study:* `docs/01-PRD.md`, `docs/04-API-CONTRACT.md`, `docs/05-INTEGRASI-FE-BE.md`, `docs/08-DESIGN.md`, `@xyflow/react` evidence graph highlighting.
4. **AquaSeq Ecosystem (Strict Server-Only BFF + Dual Mock/Live Mode + Jury War-Room):**
   - `https://github.com/O2G-Main/AquaSeq-front`
   - `https://github.com/O2G-Main/AquaSeq-back`
   - `https://github.com/O2G-Main/AquaSeq-Mobile`
   - `https://github.com/O2G-Main/AquaSeq-Explaination`
   - *Key files to study:* `AquaSeq-front/docs/02-AGENT.md`, `07-RULES.md`, `08-DESIGN.md` (Area Landing vs Area Application split), `09-API-KONTRAK.md`, `AquaSeq-Explaination/README.md` & `docs/05_KILLER_QA_DEFENSE_JURI.md`.
5. **Progressio (Clean Architecture, Reusable Prompt Skills, Disposable Demo Runbook, QA Matrix):**
   - `https://github.com/O2G-Main/Progressio`
   - *Key files to study:* `docs/demo-runbook.md`, `docs/demo-test-matrix.md`, `Mobile/docs/AGENTS.md`, `Mobile/docs/SKILL.md`.

---

## 2. Gap Diagnosis: Why v1 Still Feels "AI-Generated" & How to Fix It

| Symptom in v1 Scaffold | How `O2G-Main` Solves It | Required Upgrade in ClaimSmart |
| :--- | :--- | :--- |
| **1. Explanatory "meta-copy" in UI** (e.g., *"Edit ICD-10 diagnoses below to test real-time clinical substantiation..."*, *"1. Pick a simulated claim bundle:"*) | Real hospital/industrial software (`kapandok`, `Milkgraph`, `AquaSeq-front`) never talks to the user like a tutorial demo. Every screen speaks as an **operational workstation** with concrete shift/facility metadata (`Metro General · Casemix Desk · Shift Morning · 24 Dec 2026`). | Strip all "demo tutorial" sentences from UI labels, subtitles, placeholders, and empty states. Write crisp clinical/audit operational microcopy (`Casemix Pre-Audit`, `Hold Refill`, `Align to DRG-392 ($680)`, `"Risk index 0-100, not fraud probability"`). |
| **2. Top-navbar marketing feel inside operational pages** (`/coder`, `/auditor`, `/fhir-inspector` share the same top horizontal bar as `/`) | `AquaSeq-front` & `PANTARA-v1` enforce a strict **Area Map (`Peta Area`)**: `/` uses an editorial showcase layout (`Area Landing`), whereas `/coder`, `/auditor`, and `/fhir-inspector` live inside a dedicated **Collapsible Sidebar AppShell (`Area Application`)** (`264px` expanded -> `76px` circular icon rail on desktop, focus-trapped drawer on mobile, top utility bar with Role Switcher pill + Notification badge + Account pill). | Separate `(marketing)/page.tsx` from `(workspace)/layout.tsx` with an animated collapsible sidebar (`21st.dev` / Soft Op style), compact operational top bar, and role context switcher (`Hospital Coder · Metro General` vs `Payer Verifier · National Health Plan`). |
| **3. Boxy repetitive border cards** (many stacked `border p-3` boxes of similar weight) | `kapandok` (`.impeccable/design.json`) & `Milkgraph` (`08-DESIGN.md`) place **borderless white clinical sheets (`--bg-surface`) over a soft stone/grey canvas (`--bg-canvas`)**, reserving borders only for inputs/tables, using **1 dark inverse focal card per screen** for the active incident/anomaly, and rendering structured data tables (`.data-table` transforming to `data-label` cards `< 768px`) instead of stacks of small bordered divs. | Redesign `/coder` and `/auditor` around clean surface elevation on `#F4F4F0` canvas, proper clinical tables, a single inverse focal anomaly banner per view, and an interactive **Cross-Claim & FHIR Evidence Graph** (`@xyflow/react` or structured SVG node-edge trace like `Milkgraph/telusuri`). |
| **4. Client-only `localStorage` state** | `kapandok/api`, `Milkgraph` (`05-INTEGRASI-FE-BE.md`), and `AquaSeq-front` support **`DATA_MODE=mock|live`** backed by a real server persistence layer (SQLite/Postgres), append-only audit log, CSV export, deterministic seed reset (`POST /api/v1/demo/reset`), and **Server-Sent Events (`GET /api/v1/events`)** so submitting a claim in Tab A (`/coder`) updates Tab B (`/auditor`) live without page reload. | Implement full `/api/v1/*` backend routes backed by persistent SQLite (or file/in-memory disposable DB with seed migrations), SSE real-time tab sync, CSV audit export, golden fixture contract tests, and role enforcement (`X-Demo-Role` / `httpOnly` session cookie). |
| **5. Missing O2G repository finishing artifacts** | O2G repos ship complete brand assets (`docs/brand/`), automated `@2x` Playwright verification screenshots (`docs/mockup/` + `VERIFIKASI.md`), `PRODUCT.md`, `.github/workflows/ci.yml`, and `docs/demo-runbook.md`. | Add SVG brand kit & favicons, Playwright screenshot script (`npm run shots`), `docs/demo-runbook.md`, and clean commit history with green GitHub Actions CI. |
