import os
import unittest
import pandas as pd
import psycopg
from warehouse.load import load
from bi.report import build

@unittest.skipUnless(os.getenv("DATABASE_URL"),"PostgreSQL required")
class BITests(unittest.TestCase):
    def test_metrics_and_unknown(self):
        rows=[dict(source_revision="bi-test",task_id=str(i),split="coding" if i<2 else "hard",pool="p",source_license="l",quality_bar="q",training_admissible=v,nine_point_qualified=True,usage=None) for i,v in enumerate([True,False,None])]
        expected=dict(revision="bi-test",output_rows=3,split_counts={"coding":2,"hard":1},eligibility={"eligible":1,"not_eligible":1,"unknown":1},missing={"usage":3,"training_admissible":1})
        with psycopg.connect(os.environ["DATABASE_URL"],autocommit=True) as conn:
            load(conn,pd.DataFrame(rows),expected)
            try:
                r=build(conn,"bi-test")
                self.assertEqual(r["overview"]["eligible"],1)
                self.assertEqual(float(r["overview"]["eligible_among_known_pct"]),50)
                self.assertEqual(float(r["overview"]["metadata_completeness_pct"]),83.33)
                self.assertEqual(r["splits"][0]["split"],"coding")
                self.assertEqual(r["coverage"][0]["field"],"usage")
                with self.assertRaises(ValueError): build(conn,"missing-revision")
            finally:
                conn.execute("DELETE FROM bi.fact_task WHERE revision='bi-test'")
