import os
import unittest
import pandas as pd
import psycopg
from warehouse.load import load

@unittest.skipUnless(os.getenv("DATABASE_URL"),"PostgreSQL integration requires DATABASE_URL")
class WarehouseTests(unittest.TestCase):
    def test_load_reload_and_rollback(self):
        df=pd.DataFrame([dict(source_revision="test",task_id="a",split="coding",pool="p",source_license="l",quality_bar="q",training_admissible=None,nine_point_qualified=True,usage=None)])
        expected=dict(revision="test",output_rows=1,split_counts={"coding":1},eligibility={"unknown":1},missing={"usage":1,"training_admissible":1})
        with psycopg.connect(os.environ["DATABASE_URL"],autocommit=True) as conn:
            first=load(conn,df,expected)
            self.assertEqual(first,load(conn,df,expected))
            with self.assertRaises(ValueError):
                load(conn,df,{**expected,"eligibility":{"eligible":1}})
            with conn.cursor() as cur:
                cur.execute("SELECT eligibility FROM bi.v_tasks WHERE revision='test'")
                self.assertEqual(cur.fetchall(),[("unknown",)])
                cur.execute("DELETE FROM bi.fact_task WHERE revision='test'")
