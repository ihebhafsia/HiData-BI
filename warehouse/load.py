import argparse
import json
import os
from pathlib import Path
import pandas as pd
import psycopg
from psycopg import sql

ROOT = Path(__file__).resolve().parent
DIMS = {"split":"split","pool":"pool","source_license":"license","quality_bar":"quality"}

def load(conn, df, expected):
    revision = expected["revision"]
    if len(df) != expected["output_rows"] or set(df.source_revision) != {revision}:
        raise ValueError("Source reconciliation failed")
    if df.duplicated(["split","task_id"]).any():
        raise ValueError("Duplicate task key")
    with conn.transaction():
        with conn.cursor() as cur:
            cur.execute((ROOT/"schema.sql").read_text())
            cur.execute((ROOT/"analytics.sql").read_text())
            cur.execute("SELECT pg_advisory_xact_lock(314159)")
            cur.execute("DELETE FROM bi.fact_task WHERE revision=%s",(revision,))
            maps = {}
            for field, dim in DIMS.items():
                if df[field].isna().any():
                    raise ValueError("Missing required dimension: "+field)
                table = sql.Identifier("bi","dim_"+dim)
                cur.executemany(sql.SQL("INSERT INTO {} (name) VALUES (%s) ON CONFLICT (name) DO NOTHING").format(table), [(str(v),) for v in df[field].unique()])
                cur.execute(sql.SQL("SELECT name,id FROM {}").format(table))
                maps[field] = dict(cur.fetchall())
            def nullable(v):
                return None if pd.isna(v) else v
            rows = []
            for r in df.to_dict("records"):
                rows.append((revision,r["task_id"],*[maps[k][str(r[k])] for k in DIMS],nullable(r["training_admissible"]),nullable(r["nine_point_qualified"]),nullable(r["usage"])))
            cur.executemany("INSERT INTO bi.fact_task (revision,task_id,split_id,pool_id,license_id,quality_id,training_admissible,nine_point_qualified,usage) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s)",rows)
            cur.execute("SELECT count(*),count(*) FILTER (WHERE usage IS NULL),count(*) FILTER (WHERE training_admissible IS NULL) FROM bi.v_tasks WHERE revision=%s",(revision,))
            total, missing_usage, missing_admissible = cur.fetchone()
            cur.execute("SELECT split,count(*) FROM bi.v_tasks WHERE revision=%s GROUP BY split",(revision,))
            splits = dict(cur.fetchall())
            cur.execute("SELECT eligibility,count(*) FROM bi.v_tasks WHERE revision=%s GROUP BY eligibility",(revision,))
            eligibility = dict(cur.fetchall())
            report = dict(revision=revision,warehouse_rows=total,split_counts=splits,eligibility=eligibility,missing_usage=missing_usage,missing_training_admissible=missing_admissible)
            if total != expected["output_rows"] or splits != expected["split_counts"] or eligibility != expected["eligibility"] or missing_usage != expected["missing"]["usage"] or missing_admissible != expected["missing"]["training_admissible"]:
                raise ValueError("Warehouse reconciliation failed: "+str(report))
    return report

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--input",default="analytics")
    p.add_argument("--report",default="analytics/warehouse-validation.json")
    a=p.parse_args()
    source=Path(a.input)
    df=pd.read_parquet(source/"tasks.parquet")
    expected=json.loads((source/"validation.json").read_text())
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        report=load(conn,df,expected)
        if load(conn,df,expected)!=report:
            raise ValueError("Reload reconciliation failed")
    report["idempotent_reload"]=True
    Path(a.report).write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps(report,indent=2))

if __name__=="__main__":
    main()
