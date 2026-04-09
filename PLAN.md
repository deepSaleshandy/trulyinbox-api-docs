# TrulyInbox Developer Docs — Implementation Plan

## Goal

Build `trulyinbox-api-docs/` — a fumadocs developer documentation site for the TrulyInbox Partnership API, modeled after the working `saleshandy-api-docs/`.

## Architecture

Next.js 15 + fumadocs-ui. At runtime, fetches OpenAPI spec from `SPEC_URL` (pointing to trulyinbox-edge's partnership-only Swagger JSON endpoint), dereferences it via SwaggerParser, caches 1h. MDX stubs act as routing pointers; `APIPage` renders each endpoint from the live spec. Code samples use `X-Api-Key` header (not Bearer). Brand is TrulyInbox orange (#FD853A → #FB6414).

**Tech Stack:** Next.js 15, React 19, fumadocs-core/mdx/openapi/ui v14, @scalar/api-client-react, Tailwind CSS, TypeScript, @apidevtools/swagger-parser

---

## Context

- `trulyinbox-edge` NestJS app already has a partnership-only Swagger doc mounted at `/partnership/api-doc`
- Raw OpenAPI JSON is auto-served at `/partnership/api-doc-json` (NestJS Swagger behavior)
- `trulyinbox-api-docs/` is currently empty — this plan builds it from scratch
- Reference implementation: `saleshandy-api-docs/` (working, production)

### Confirmed Environment Values

| Variable | Staging | Production |
|----------|---------|------------|
| `SPEC_URL` | `https://norma-edge.trulyinbox.com/partnership/api-doc` | `https://lupus-edge.trulyinbox.com/partnership/api-doc` |
| `API_BASE_URL` | `https://norma-edge.trulyinbox.com` | `https://lupus-edge.trulyinbox.com` |

> **Note:** Requires `SH_SWAGGER_DOCS=1` in trulyinbox-edge production (leo) environment to expose the swagger JSON endpoint.

### Key Differences vs saleshandy-api-docs

| Item | SalesHandy | TrulyInbox |
|------|-----------|------------|
| Auth header in code samples | `Authorization: Bearer YOUR_API_KEY` | `X-Api-Key: YOUR_API_KEY` |
| Brand color | Blue (#244cd2) | Orange (#FD853A / #FB6414) |
| Logo | `public/logo.png` | SVG component (TrulyInboxIcon) |
| CI SERVICE_NAME | `api-docs` | `ti-api-docs` |
| Sidebar active color | `#eff6ff` / `#244cd2` | `#fff4ee` / `#fb6414` |
| Metadata title | "Saleshandy API Reference" | "TrulyInbox Partnership API" |

---

## File Map

### Copy verbatim from `saleshandy-api-docs/`
- `source.config.ts`
- `app/source.ts`
- `app/docs/layout.tsx`
- `app/docs/[[...slug]]/page.tsx`
- `app/api-reference/layout.tsx`
- `app/api-reference/styles.css`
- `app/api/search/route.ts`
- `app/api/ping/route.ts`
- `app/api/proxy/route.ts`
- `lib/generate-code-samples.ts`
- `components/code-samples-sidebar.tsx`
- `components/try-it-out-trigger.tsx`
- `components/api-responses-section.tsx`
- `components/method-badge.tsx`
- `components/sidebar-badges.tsx`
- `components/sidebar-theme-switcher.tsx`
- `next.config.mjs`
- `tsconfig.json`
- `postcss.config.js`
- `tailwind.config.js`
- `patches/` folder
- `scripts/` folder

### Modify from `saleshandy-api-docs/`
- `package.json` — name = `trulyinbox-api-docs`
- `app/layout.tsx` — metadata title, icon = `/icon.svg`
- `app/layout.config.tsx` — nav title (already empty, keep same)
- `app/globals.css` — active colors → orange; `--color-fd-primary` → orange HSL
- `app/api-reference/[[...slug]]/page.tsx` — auth header X-Api-Key; metadata "TrulyInbox Partnership API"; specWithDefaults title
- `lib/openapi-loader.ts` — remove SalesHandy-specific `GetAllEmailAccountDto` schema fix
- `components/sidebar-header.tsx` — replace `<Image logo.png>` with `<TrulyInboxIcon>`
- `content/docs/authentication.mdx` — TrulyInbox URL, X-Api-Key examples, TI error format
- `content/docs/errors.mdx` — TrulyInbox error format (`error_code`/`message`/`details`)
- `.github/workflows/staging.yaml` — SERVICE_NAME=ti-api-docs
- `.github/workflows/production.yaml` — SERVICE_NAME=ti-api-docs

### Create new
- `components/trulyinbox-icon.tsx` — brand SVG component (orange gradient)
- `public/icon.svg` — TrulyInbox icon for favicon
- `content/api-reference/meta.json`
- `content/api-reference/introduction.mdx`
- All content/api-reference section folders (see Content Structure below)
- `content/docs/index.mdx`, `content/docs/meta.json`
- `content/docs/rate-limits.mdx`
- `.env.local.example`
- `.github/workflows/staging.yaml`, `production.yaml`

---

## Content Structure

### API Reference Endpoints (20 MDX files)

```
content/api-reference/
├── meta.json                          # sidebar nav
├── introduction.mdx
├── system.mdx                         # category stub
├── system/
│   ├── meta.json
│   ├── health.mdx                     # GET /v1/health
│   └── rate-limit.mdx                 # GET /v1/rate-limit
├── email-accounts.mdx
├── email-accounts/
│   ├── meta.json
│   ├── list.mdx                       # GET /v1/email-accounts
│   ├── status.mdx                     # GET /v1/email-accounts/{id}/status
│   ├── bulk-status.mdx                # POST /v1/email-accounts/bulk-status
│   └── tokens.mdx                     # GET /v1/email-accounts/{id}/tokens
├── warmup.mdx
├── warmup/
│   ├── meta.json
│   ├── get-settings.mdx               # GET /v1/warmup-settings/{id}
│   ├── update-settings.mdx            # PATCH /v1/warmup-settings/{id}
│   ├── start.mdx                      # POST /v1/warmup-settings/{id}/start
│   ├── stop.mdx                       # POST /v1/warmup-settings/{id}/stop
│   ├── bulk-action.mdx                # POST /v1/warmup-settings/bulk-action
│   └── history.mdx                    # GET /v1/warmup-status/{id}
├── deliverability.mdx
├── deliverability/
│   ├── meta.json
│   ├── setup-score.mdx                # GET /v1/setup-score/{id}
│   └── refresh-score.mdx              # POST /v1/setup-score/{id}/refresh
├── reports.mdx
└── reports/
    ├── meta.json
    ├── dashboard.mdx                  # GET /v1/dashboard
    ├── single.mdx                     # POST /v1/reports
    ├── bulk.mdx                       # POST /v1/reports/bulk
    └── export.mdx                     # POST /v1/reports/export
```

### MDX Stub Pattern

Every API endpoint MDX file follows this minimal pattern:
```mdx
---
title: <Human Title>
method: <GET|POST|PATCH>
operations:
  - path: /v1/<path>
    method: <get|post|patch>
---
```

---

## Implementation Tasks

### Task 1: Bootstrap project files
- Create `package.json` (name=`trulyinbox-api-docs`, same deps as saleshandy)
- Copy scaffold: `source.config.ts`, `next.config.mjs`, `tsconfig.json`, `postcss.config.js`, `tailwind.config.js`, `patches/`, `scripts/`, `.gitignore`
- Create `.env.local.example`
- Run `npm install`

### Task 2: App routes and API utilities
- Create directory structure (`app/api/`, `app/docs/`, `app/api-reference/`)
- Copy API routes verbatim: `search/route.ts`, `ping/route.ts`, `proxy/route.ts`
- Copy docs pages verbatim: `app/docs/layout.tsx`, `app/docs/[[...slug]]/page.tsx`
- Copy API ref layout: `app/api-reference/layout.tsx`, `styles.css`

### Task 3: TrulyInbox icon and branding
- Create `components/trulyinbox-icon.tsx` (orange gradient SVG)
- Create `components/sidebar-header.tsx` (use TrulyInboxIcon, not logo.png)
- Copy remaining components verbatim (theme-switcher, code-samples-sidebar, etc.)

### Task 4: App layout and globals.css (orange theme)
- Create `app/layout.tsx` (update metadata: title + icon)
- Create `app/layout.config.tsx` (nav title)
- Create `app/globals.css` — change active state colors to orange, update `--color-fd-primary`
- Copy `app/page.tsx` (redirect to /api-reference)
- Create `public/icon.svg` (TrulyInbox SVG icon)

### Task 5: OpenAPI loader and code samples (X-Api-Key)
- Create `lib/openapi-loader.ts` — remove SalesHandy-specific schema fix
- Copy `app/api-reference/[[...slug]]/page.tsx`
- Edit page.tsx:
  - Change all 3 auth headers: `Authorization: Bearer` → `X-Api-Key`
  - Change metadata title: "Saleshandy API Reference" → "TrulyInbox Partnership API"
  - Change spec info title: "Saleshandy API" → "TrulyInbox Partnership API"

### Task 6: Guide docs content
- Create `content/docs/meta.json`
- Create `content/docs/index.mdx` (getting started)
- Create `content/docs/authentication.mdx` (X-Api-Key, TrulyInbox URLs, TI error format)
- Copy + adapt `content/docs/rate-limits.mdx` (update domain)
- Copy + adapt `content/docs/errors.mdx` (update error format to `error_code`/`message`/`details`)

### Task 7: API reference intro and nav
- Create `content/api-reference/meta.json`
- Create `content/api-reference/introduction.mdx`

### Task 8: System endpoints MDX (2 files)
- `system.mdx`, `system/meta.json`, `system/health.mdx`, `system/rate-limit.mdx`

### Task 9: Email Accounts endpoints MDX (4 files)
- `email-accounts.mdx`, `email-accounts/meta.json`
- `email-accounts/list.mdx`, `status.mdx`, `bulk-status.mdx`, `tokens.mdx`

### Task 10: Warmup endpoints MDX (6 files)
- `warmup.mdx`, `warmup/meta.json`
- `warmup/get-settings.mdx`, `update-settings.mdx`, `start.mdx`, `stop.mdx`, `bulk-action.mdx`, `history.mdx`

### Task 11: Deliverability endpoints MDX (2 files)
- `deliverability.mdx`, `deliverability/meta.json`
- `deliverability/setup-score.mdx`, `refresh-score.mdx`

### Task 12: Reports endpoints MDX (4 files)
- `reports.mdx`, `reports/meta.json`
- `reports/dashboard.mdx`, `single.mdx`, `bulk.mdx`, `export.mdx`

### Task 13: GitHub Actions CI/CD workflows
- `staging.yaml` — SERVICE_NAME=ti-api-docs, ENVIRONMENT=pyxis
- `production.yaml` — SERVICE_NAME=ti-api-docs, ENVIRONMENT=leo

### Task 14: Verify build
- `npm run dev` — check pages load, orange branding visible
- `npm run build` — confirm no build errors
- With `SPEC_URL` set — verify API pages render from live spec with X-Api-Key code samples

---

## Side Note: trulyinbox-edge Production Config

The docs site fetches the spec from `SPEC_URL` at `https://lupus-edge.trulyinbox.com/partnership/api-doc-json`. This requires `SH_SWAGGER_DOCS=1` in the `leo` (production) Kubernetes environment for trulyinbox-edge. Currently only staging (`pyxis`) has it enabled. This is a separate infra task.
