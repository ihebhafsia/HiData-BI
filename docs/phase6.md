# Production operations

Live dashboard: https://hidata-bi.vercel.app

## Architecture
Hugging Face UltraTerminal (pinned revision bcf9795872190c41f407e20f54dbb053e0b2c298) → Python ETL → PostgreSQL warehouse in GitHub Actions → SQL aggregates → analytics/bi-report.json → static dashboard (index.html) → Vercel Hobby.

## Local preview
Run `python -m http.server 8000` from the repository root and open http://localhost:8000. The dashboard reads the checked-in report; no database or credentials are required for preview.

## Snapshot validation
- eligibility: PASS
- splits: PASS
- licenses: PASS
- quality: PASS
- coverage: PASS

Records: 4923. Unknown eligibility is not equivalent to rejection. Metadata completeness is not correctness; reported qualification is not independent validation.

## Release procedure
Run Python tests, regenerate the warehouse and BI report using the pinned revision, review the aggregate report, commit it, then deploy only index.html and analytics/bi-report.json to Vercel. Do not publish raw records or credentials. Current deployment is a manual static snapshot; automatic Git integration is pending. Phase 4 publication CI remains unresolved. Browser interaction testing is pending.

## Browser acceptance checklist
- Page loads without error and displays 4,923 records for this revision.
- Split filter changes eligibility counts; license filter changes distribution.
- CSV and JSON downloads contain real report data.
- Mobile layout remains readable.
