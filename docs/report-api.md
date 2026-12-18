# Published reports

The dashboard reads GET /api/report. The response contains a source and a report. The source is postgresql for the newest published database report, snapshot when no database is configured, or fallback when a database read or validation fails. HEAD returns the same source in X-HiData-Source. The endpoint accepts no writes. The bundled report remains available for offline development and outages.

## Initial setup and refresh

Use Node 24, npm ci, and a dedicated PostgreSQL database. Set DATABASE_URL through the environment of a trusted publisher. Run npm run publish:report to create public.hidata_reports and load analytics/bi-report.json. To publish a new snapshot from the warehouse, run python -m bi.report against the warehouse, then run the publisher against the reporting database. Use npm run publish:report -- path/to/report.json for a different validated report. An identical publish keeps the previous timestamp.

On Vercel, set DATABASE_URL for production to a connection with SELECT on public.hidata_reports. Use a TLS-enabled pooled connection and redeploy. Keep credentials outside the repository and client. Publishing a different revision adds a row and updates the API without rebuilding the website. Publish only public UltraTerminal aggregates. No raw tasks or visitor files belong in this table.

## Verification

Run npm test. To include the database test, supply TEST_DATABASE_URL for an empty disposable database. GitHub Actions runs the same test against PostgreSQL 16. Use npm run build for the static assets and Vercel Functions for the API.
