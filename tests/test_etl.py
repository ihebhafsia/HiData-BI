import unittest
from etl import transform, nullable_bool

class ETLTests(unittest.TestCase):
    def test_unknown(self):
        d=transform({"a":[{"task_id":"1","training_admissible":None},{"task_id":"2","training_admissible":False}]},"rev")
        self.assertEqual(d.eligibility_status.tolist(),["unknown","not_eligible"])
    def test_cross_split(self):
        d=transform({"a":[{"task_id":"1"}],"b":[{"task_id":"1"}]},"rev")
        self.assertEqual(len(d),2)
        self.assertEqual(d.duplicated("task_id").sum(),1)
    def test_duplicate(self):
        with self.assertRaises(ValueError): transform({"a":[{"task_id":"1"},{"task_id":"1"}]},"rev")
    def test_missing_id(self):
        with self.assertRaises(ValueError): transform({"a":[{}]},"rev")
    def test_invalid_bool(self):
        with self.assertRaises(ValueError): nullable_bool("maybe")
    def test_excludes_raw(self):
        d=transform({"a":[{"task_id":"1","instruction":"raw"}]},"rev")
        self.assertNotIn("instruction",d.columns)
