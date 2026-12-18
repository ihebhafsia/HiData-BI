# Analyze a file

Open the Analyze file page, choose or drop a local file, or use Try sample data. The sample uses the published license and eligibility groups. Each row represents a group, so its row count differs from the number of tasks.

## Input

- UTF-8 CSV with unique headers. Commas, tabs, semicolons and pipes are detected.
- UTF-8 JSON containing a nonempty array of flat records. Use quoted strings for large identifiers to preserve precision in JavaScript.
- Flat Parquet with supported scalar columns. Expanded metadata size is limited to 24 MiB.

Limits are 5 MiB per file, 50,000 rows, 100 columns, 500,000 cells and 20 seconds of worker runtime. Files stay on the device. The current profile is held in memory until cleared, replaced or reloaded. The profile is separate from the shared UltraTerminal report. The downloaded JSON includes column names, counts, inferred types and numeric ranges. It omits preview rows and frequency examples.

## Interpretation

Missing means null, absent or whitespace-only. Exact duplicates count rows beyond the first occurrence after missing values are normalized. Numeric-looking strings are recognized for ranges, while leading-zero identifiers stay text. Distinct counts compare original populated values. The frequency chart uses populated cells as the denominator. Completeness is the fraction of all cells with values.

## Local build

Use Node 24 and run npm ci, npm test and npm run build. Serve dist over HTTP so that the browser can load the bundled worker. On a static development server the main report will use the JSON fallback.
