import argparse
import json
import os
from pathlib import Path
from decimal import Decimal
import psycopg
from psycopg.rows import dict_row

ROOT=Path(__file__).resolve().parent
QUERIES={
 "overview":"SELECT * FROM bi.v_business_kpi WHERE revision=%s",
 "splits":"SELECT * FROM bi.v_split_comparison WHERE revision=%s ORDER BY eligibility_rank,split",
 "licenses":"SELECT * FROM bi.v_license_kpi WHERE revision=%s ORDER BY source_license,eligibility",
 "quality":"SELECT * FROM bi.v_quality_kpi WHERE revision=%s ORDER BY quality_bar",
 "coverage":"SELECT * FROM bi.v_metadata_coverage WHERE revision=%s ORDER BY coverage_pct,field"
}

def build(conn,revision):
    with conn.cursor(row_factory=dict_row) as cur:
        cur.execute((ROOT/"metrics.sql").read_text())
        result={}
        for key,query in QUERIES.items():
            cur.execute(query,(revision,))
            result[key]=cur.fetchall()
    if len(result["overview"])!=1:
        raise ValueError("Unknown revision")
    result["overview"]=result["overview"][0]
    o=result["overview"]
    n=o["tasks"]
    if o["eligible"]+o["not_eligible"]+o["unknown"]!=n:
        raise ValueError("Eligibility reconciliation failed")
    for key in ("splits","licenses","quality"):
        if sum(r["tasks"] for r in result[key])!=n:
            raise ValueError("Group reconciliation failed: "+key)
    if len(result["coverage"])!=8 or any(r["tasks"]!=n for r in result["coverage"]):
        raise ValueError("Coverage reconciliation failed")
    return result

def encode(v):
    if isinstance(v,Decimal): return float(v)
    raise TypeError(type(v).__name__)

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--input",default="analytics/warehouse-validation.json")
    p.add_argument("--output",default="analytics/bi-report.json")
    a=p.parse_args()
    expected=json.loads(Path(a.input).read_text())
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        r=build(conn,expected["revision"])
    o=r["overview"]
    if o["tasks"]!=expected["warehouse_rows"] or any(o[k]!=v for k,v in expected["eligibility"].items()) or o["usage_known"]!=o["tasks"]-expected["missing_usage"] or {x["split"]:x["tasks"] for x in r["splits"]}!=expected["split_counts"]:
        raise ValueError("Warehouse report mismatch")
    Path(a.output).write_text(json.dumps(r,default=encode,indent=2)+"\n")
    print(json.dumps(r,default=encode,indent=2))

if __name__=="__main__": main()
