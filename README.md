# Amortization Calculator Pro

Free, professional-grade loan amortization and analysis. No registration, no paywalls, and every
calculation runs in the browser.

## Quick start

```bash
pnpm install
pnpm dev --filter @acp/web     # http://localhost:3000
pnpm check                     # lint, type check, unit tests, production build
pnpm e2e                       # Playwright against the static export (run pnpm build first)
python3 reference/reference_model.py > reference/golden.json   # regenerate golden cases
```

Set `PLAYWRIGHT_CHANNEL=chrome` to use an installed Chrome instead of downloading Chromium, and
`PROPERTY_RUNS=5000` to stress the engine's property tests.

## Documentation

- [Project architecture](docs/PROJECT_ARCHITECTURE.md)
- [Financial calculation specification](docs/FINANCIAL_CALCULATION_SPEC.md)
- [Feature roadmap](docs/FEATURE_ROADMAP.md)
- [Implementation status](docs/IMPLEMENTATION_STATUS.md)
- [Competitive analysis](docs/COMPETITIVE_ANALYSIS.md)

Results are estimates for education and planning, not lender data or financial advice.
