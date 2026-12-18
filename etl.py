import argparse
import json
from pathlib import Path
import pandas as pd

DATASET = "harness-hub/UltraTerminal"
FIELDS = ["task_id","pool","quality_bar","source_license","training_admissible","nine_point_qualified","usage"]

def nullable_bool(v):
    if v is None or pd.isna(v): return None
    if isinstance(v, bool): return v
    if str(v).lower() in ("true","false"): return str(v).lower()=="true"
    raise ValueError(f"Invalid boolean: {v}")

def transform(splits, revision):
    records = []
    for split, rows in splits.items():
        for row in rows:
            r = {k: row.get(k) for k in FIELDS}
            for k in FIELDS:
                if k in ("training_admissible","nine_point_qualified"):
                    r[k] = nullable_bool(r[k])
                elif r[k] is not None:
                    r[k] = str(r[k]).strip() or None
            if not r["task_id"]: raise ValueError("Missing task ID")
            r.update(split=split, source_revision=revision)
            records.append(r)
    df = pd.DataFrame(records, columns=FIELDS+["split","source_revision"])
    for k in ("training_admissible","nine_point_qualified"):
        df[k] = df[k].astype("boolean")
    if df.duplicated(["split","task_id"]).any(): raise ValueError("Duplicate composite key")
    df["eligibility_status"] = df["training_admissible"].map({True:"eligible",False:"not_eligible"}).fillna("unknown")
    return df

def main():
    from datasets import load_dataset
    p = argparse.ArgumentParser()
    p.add_argument("--revision", required=True)
    p.add_argument("--output", default="analytics")
    args = p.parse_args()
    ds = load_dataset(DATASET, revision=args.revision)
    df = transform(ds, args.revision)
    expected = sum(len(v) for v in ds.values())
    if len(df) != expected: raise ValueError("Row reconciliation failed")
    out = Path(args.output)
    out.mkdir(parents=True, exist_ok=True)
    df.to_csv(out/"tasks.csv", index=False)
    df.to_parquet(out/"tasks.parquet", index=False)
    assert len(pd.read_parquet(out/"tasks.parquet")) == expected
    assert len(pd.read_csv(out/"tasks.csv")) == expected
    report = {"revision":args.revision,"input_rows":expected,"output_rows":len(df),
              "cross_split_duplicate_id_occurrences":int(df.duplicated("task_id").sum()),
              "split_counts":df["split"].value_counts().to_dict(),
              "eligibility":df["eligibility_status"].value_counts().to_dict(),
              "missing":df.isna().sum().to_dict()}
    (out/"validation.json").write_text(json.dumps(report,indent=2),encoding="utf-8")
    print(json.dumps(report,indent=2))

if __name__ == "__main__": main()
