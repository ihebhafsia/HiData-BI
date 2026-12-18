# Ask HiData

Open [AI analyst](https://hidata-bi.vercel.app/#analyst) from the dashboard. Choose a suggested question or type your own. Each answer shows its data source and calculation. The analyst is a small on-device intent classifier with deterministic calculations. It has no external model or chat service, and does not accept arbitrary SQL.

## UltraTerminal

Ask about counts, rates, training decisions, splits, license labels or metadata coverage. Examples include “Which split has the most unknown tasks?”, “What about Coding?”, “What is the eligibility rate among known decisions?” and “Which license has the most eligible tasks?”. A question about a split should name it directly. The question dataset covers the entire published revision, independent of the Overview filter. Some tables cannot be combined. For example, the license table has no split dimension.

## Files

Use Analyze file and then Ask HiData. The dataset selector lets you switch between the open file and the public report. Try the license example and ask these questions.

- Sum of "tasks" by "eligibility"
- Average of "tasks"
- And the median?
- Which columns have missing values?
- Show numeric outliers

Use exact column names. Double quotes help distinguish overlapping names. Supported calculations include count, distinct count, sum, average, minimum, maximum, median, frequent values, grouped aggregations and profile checks. Bare counts of a named column count populated cells. Grouped answers show at most six groups ranked by value, omitting rows with blank inputs. For negative results, bar length shows magnitude and the label preserves the sign. Numbers use JavaScript floating-point arithmetic. Financial or other precision-sensitive decisions need independent verification.

## Interpretation and privacy

A nearest-neighbor model uses weighted word and character features from labeled examples. The parser resolves named fields, scopes, calculation operators and follow-ups. The model works best with short English questions, and accepts some French phrases. Answers are in English. It can misunderstand unfamiliar wording. Verify the displayed field, scope, calculation and denominator before relying on an answer. Predictions, causal explanations and arbitrary filters are outside its scope.

The worker keeps normalized file columns in memory to answer questions over all rows. No file or question is sent to an inference service. Use New chat to clear the selected conversation, or clear the file to discard its data and associated history. Refreshing the tab discards both conversations. Downloaded conversations may contain file values, so keep them private. JSON profile exports remain separate.

Run npm ci, npm test and npm run build with Node 24. The PostgreSQL integration tests require an empty disposable TEST_DATABASE_URL. The Vercel build bundles the local file worker and includes the analyst modules in the static application.
