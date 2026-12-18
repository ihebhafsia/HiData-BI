# HiData BI — Power BI extension

Import the five CSV files in data/ using Power BI Desktop (Get Data → Text/CSV). Use UTF-8, comma delimiter, first row headers. Set count columns to whole numbers, percentage columns to decimal numbers, revision and labels to text. Power Query should use an English locale for decimal parsing.

## Model
These are aggregate tables at different grains, not raw task-level facts. Keep them disconnected for the single pinned revision; do not join them by split or license. Split filters apply only to Splits measures, license filters only to Licenses, and coverage filters only to Coverage. For multiple revisions, introduce a unique Revision dimension with one-to-many relationships to each table and select a single revision for snapshot comparisons.

## Report pages
1. Executive overview: Total Tasks, Eligible Tasks, Unknown Tasks, Qualified Tasks, Metadata Completeness; bar chart of Splits[tasks] by split.
2. Eligibility: stacked bar by split with Eligible Tasks, Not Eligible Tasks and Unknown Tasks; split slicer; Eligibility Rate and Known Eligibility Rate.
3. Governance: Licenses[source_license] by License Tasks, legend eligibility; Coverage[field] by coverage_pct; Quality[quality_bar] by Quality Tasks.
4. Methodology: pinned revision, source URL, limitations.

Create each measure from measures.dax individually. Format rate measures as percentages; coverage_pct is already on a 0–100 scale.

## Expected totals (all filters cleared)
4,923 tasks; 917 eligible; 1,114 not eligible; 2,892 unknown; 502 qualified; 18.63% eligible overall; 45.15% eligible among known; 82.99% metadata completeness (rounded).

Source: https://huggingface.co/datasets/harness-hub/UltraTerminal
Production web dashboard: https://hidata-bi.vercel.app

Power BI Desktop authoring and DAX execution require a Windows installation. No PBIX file or Power BI Service publication is included yet. The web dashboard is separate. Unknown eligibility is not rejection; metadata completeness is not verified correctness or legal permission.
