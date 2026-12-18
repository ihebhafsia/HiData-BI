# Phase 1 findings

Source: harness-hub/UltraTerminal, revision bcf9795872190c41f407e20f54dbb053e0b2c298. Aggregate evidence: reports/profile.json.

| Split | Records | Eligible | Not eligible | Unknown |
|---|---:|---:|---:|---:|
| coding | 885 | 0 | 871 | 14 |
| cyber | 1000 | 0 | 0 | 1000 |
| knowledge_work | 712 | 0 | 0 | 712 |
| hard | 2326 | 917 | 243 | 1166 |
| Total | 4923 | 917 | 1114 | 2892 |

17 columns per split. No duplicate task IDs within individual splits; cross-split uniqueness is not verified. No missing task IDs, instructions or source licenses. 215 missing Docker images. 502 nine-point qualified tasks. Unknown training eligibility is 58.7%; do not conflate unknown with false. Missing fields may be intentional or not applicable depending on split. Qualification flags do not measure agent execution performance. Phase 2 should preserve nullable booleans, split provenance and source revision, and check cross-split uniqueness. No raw tasks are republished.
