# TrulyInbox API Docs — Release Plan

## Environment Variables

### Required in `.env.local` (local dev) / CI secrets (staging & production)

| Variable       | Staging                                                        | Production                                                      |
|----------------|----------------------------------------------------------------|-----------------------------------------------------------------|
| `SPEC_URL`     | `https://norma-edge.trulyinbox.com/partnership/api-doc-json`  | `https://lupus-edge.trulyinbox.com/partnership/api-doc-json`   |
| `API_BASE_URL` | `https://norma-edge.trulyinbox.com`                           | `https://lupus-edge.trulyinbox.com`                            |

> **Production prerequisite:** `SH_SWAGGER_DOCS=1` must be set in the `leo` (production) Kubernetes environment for `trulyinbox-edge`. Without it, the `/partnership/api-doc-json` endpoint won't be exposed. Staging (`pyxis`) already has this enabled.

---

## Release Steps

### Step 1 — Local setup

```bash
# 1. Install dependencies
npm install

# 2. Copy env file and fill in values
cp .env.local.example .env.local
# Edit .env.local — set SPEC_URL and API_BASE_URL for staging

# 3. Pull OpenAPI spec and generate MDX stubs
npm run sync

# 4. Start dev server (use a free port if 3000 is taken)
npm run dev -- -p 3001
```

Verify at `http://localhost:3001`:
- [ ] Orange branding visible
- [ ] API reference pages render from live spec
- [ ] Code samples show `X-Api-Key` header (not `Authorization: Bearer`)

---

### Step 2 — Staging deploy (`pyxis`)

1. Merge feature branch → `staging` branch
2. GitHub Actions runs `.github/workflows/staging.yaml`
   - `SERVICE_NAME=ti-api-docs`, `ENVIRONMENT=pyxis`
   - Uses staging `SPEC_URL` + `API_BASE_URL` from CI secrets
3. Confirm the deployed site loads and API pages render correctly

---

### Step 3 — Production prerequisite check

Before production deploy, confirm in `trulyinbox-edge` leo environment:

```
SH_SWAGGER_DOCS=1
```

Test the endpoint is reachable:
```bash
curl -s https://lupus-edge.trulyinbox.com/partnership/api-doc-json | jq '.info.title'
```

Expected: `"TrulyInbox Partnership API"` (or similar). If it returns HTML or 404, the env var is missing.

---

### Step 4 — Production deploy (`leo`)

1. Merge `staging` → `main` branch
2. GitHub Actions runs `.github/workflows/production.yaml`
   - `SERVICE_NAME=ti-api-docs`, `ENVIRONMENT=leo`
   - Uses production `SPEC_URL` + `API_BASE_URL` from CI secrets
3. Confirm the deployed site loads at production URL

---

### Step 5 — Post-deploy checks

- [ ] Home page redirects to `/api-reference`
- [ ] All sidebar sections load (System, Email Accounts, Warmup, Deliverability, Reports)
- [ ] Try It Out (Scalar playground) works with `X-Api-Key`
- [ ] `/api/ping` returns 200
- [ ] Search works across endpoints

---

## Updating the Spec (ongoing)

Whenever the Partnership API changes, re-run:

```bash
npm run sync   # = sync-spec + generate-api-docs
```

Then commit the updated `openapi.json`, `public/openapi.json`, `public/openapi-processed.json`, and any new/changed MDX files.
