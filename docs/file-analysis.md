# Analyze a file

Open the Analyze file page, choose or drop a local file, or use Try sample data. The sample uses the published license and eligibility groups. Each row represents a group, so its row count differs from the number of tasks.

## Input

- UTF-8 CSV with unique headers. Commas, tabs, semicolons and pipes are detected.
- UTF-8 JSON containing a nonempty array of flat records. Use quoted strings for large identifiers to preserve precision in JavaScript.
- Flat Parquet with supported scalar columns. Expanded metadata size is limited to 24 MiB.

Limits are 20 MB (20,971,520 bytes) per file, 50,000 rows, 100 columns, 500,000 cells and 20 seconds of worker runtime. Files stay on the device. The current profile is held in memory until cleared, replaced or reloaded. The profile is separate from the shared UltraTerminal report. The downloaded JSON includes column names, counts, inferred types and numeric ranges. It omits preview rows and frequency examples.

## Interpretation

Missing means null, absent or whitespace-only. Exact duplicates count rows beyond the first occurrence after missing values are normalized. Numeric-looking strings are recognized for ranges, while leading-zero identifiers stay text. Distinct counts compare original populated values. The frequency chart uses populated cells as the denominator. Completeness is the fraction of all cells with values.

## Local build

Use Node 24 and run npm ci, npm test and npm run build. Serve dist over HTTP so that the browser can load the bundled worker. On a static development server the main report will use the JSON fallback.

## Phase 9 quality score

The score is 100 times the fraction of rows passing all three structural checks. Multiple issues on the same row reduce the score only once. Review the score alongside the individual counts.

- Missing cells include absent keys, null values and whitespace-only strings.
- Duplicate rows include later occurrences of an identical normalized row, even when the first occurrence has a separate issue.
- Type conflicts are populated cells differing from the majority inferred type in a mixed column. Without a strict majority, every populated cell in that column needs review.

Outliers do not reduce the score. For numeric columns with at least eight populated values, the analyzer interpolates quartiles at fractional zero-based ranks (n − 1) × p. A value is flagged when it falls strictly outside Q1 − 1.5 × IQR to Q3 + 1.5 × IQR, where IQR is Q3 − Q1. Columns with zero spread between quartiles are skipped. Identifiers and naturally skewed measurements may produce valid unusual values.

Each check lists up to 100 examples locally. Row numbers count parsed records starting at 1, excluding headers and skipped blank lines. The summary export includes aggregate counts and numeric bounds. It excludes example rows, top values and previews.

## Interactive charts

Charts open first. Pick a numeric field and a total or average, or switch to row count. Missing measures are skipped. Averages use all included measurements. The donut uses row counts for averages, negative values or a zero total. It combines small categories into Other when there are more than five. Select a legend entry or ranked bar to filter all charts. Filters on different fields combine. Remove a filter with its close button.

The trend and calendar use ISO dates (YYYY-MM-DD). Empty months appear as gaps, and undated records stay in the overall total. Long spans use yearly or multi-year groups. Tap the plot or use the arrow keys to inspect a point. Without a multi-month trend, a numeric field gets a histogram of row counts.

If a complete binary column named is_aggregate or ending in _is_aggregate contains both detail and aggregate flags, charts start on detail rows. Change the row selection to review aggregates or all rows. Adding detail and aggregate rows can count the same amounts twice. Chart filters only apply to Charts. Quality, Data, Ask HiData and the JSON summary use the full file.

Data includes a preview of the first eight rows. On small screens, select a record and expand a column name to inspect its statistics.
