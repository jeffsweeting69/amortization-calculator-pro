# Amortization Calculator Pro

Free, professional-grade loan amortization and analysis. No registration, no paywalls, and every
calculation runs in the browser.

## Quick start

```bash
pnpm install
pnpm dev --filter @acp/web     # http://localhost:3000
pnpm check                     # lint, type check, unit tests, production build
pnpm e2e                       # Playwright against the static export (run pnpm build first)
BASE_URL=https://example.org pnpm e2e   # the same suite against a deployed site
python3 reference/reference_model.py > reference/golden.json   # regenerate golden cases
```

Set `PLAYWRIGHT_CHANNEL=chrome` to use an installed Chrome instead of downloading Chromium, and
`PROPERTY_RUNS=5000` to stress the engine's property tests.

## Deploying

The site is static: build with `NEXT_PUBLIC_SITE_URL=https://your-domain pnpm --filter @acp/web build`
and host `apps/web/out` on any static host that can send the headers in `apps/web/public/_headers`.
See the [launch checklist](docs/LAUNCH_CHECKLIST.md).

## Documentation

- [Project architecture](docs/PROJECT_ARCHITECTURE.md)
- [Financial calculation specification](docs/FINANCIAL_CALCULATION_SPEC.md)
- [Feature roadmap](docs/FEATURE_ROADMAP.md)
- [Implementation status](docs/IMPLEMENTATION_STATUS.md)
- [Competitive analysis](docs/COMPETITIVE_ANALYSIS.md)
- [Security review](docs/SECURITY_REVIEW.md)
- [Launch checklist](docs/LAUNCH_CHECKLIST.md): what must be decided before going live

Results are estimates for education and planning, not lender data or financial advice.
