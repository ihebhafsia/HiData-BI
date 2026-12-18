import unittest
from profile_data import profile

class ProfileTests(unittest.TestCase):
    def test_counts(self):
        r = profile([{"task_id":"a","pool":"coding"},{"task_id":"a","pool":None},{"task_id":"b"}])
        self.assertEqual(r["rows"],3)
        self.assertEqual(r["duplicate_task_ids"],1)
        self.assertEqual(r["missing"]["pool"],2)
    def test_empty(self):
        self.assertEqual(profile([])["rows"],0)
    def test_boolean(self):
        self.assertEqual(profile([{"training_admissible":False}])["missing"]["training_admissible"],0)
