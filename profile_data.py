import argparse
import json
from collections import Counter
from pathlib import Path

DATASET = "harness-hub/UltraTerminal"

def profile(rows):
    rows = list(rows)
    fields = sorted({k for r in rows for k in r})
    ids = [str(r["task_id"]) for r in rows if r.get("task_id") is not None]
    return {"rows": len(rows), "columns": fields,
            "missing": {k: sum(r.get(k) is None or r.get(k) == "" for r in rows) for k in fields},
            "duplicate_task_ids": len(ids)-len(set(ids)),
            "distributions": {k: dict(Counter(str(r.get(k)) for r in rows)) for k in ("pool","quality_bar","training_admissible","nine_point_qualified","source_license") if k in fields}}

def main():
    from datasets import load_dataset, get_dataset_config_names
    p = argparse.ArgumentParser()
    p.add_argument("--revision", default="main")
    p.add_argument("--output", default="reports/profile.json")
    args = p.parse_args()
    result = {"dataset": DATASET, "revision": args.revision, "configs": {}}
    for config in get_dataset_config_names(DATASET, revision=args.revision):
        ds = load_dataset(DATASET, config, revision=args.revision)
        result["configs"][config] = {split: profile(data) for split, data in ds.items()}
    path = Path(args.output)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(result, indent=2), encoding="utf-8")
    print(path)

if __name__ == "__main__":
    main()
