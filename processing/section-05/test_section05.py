import os, sys, unittest
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import section05_engine as e


class Section05Tests(unittest.TestCase):
    def test_levels_count(self):
        img = e.synthetic_image()
        for b in (1, 2, 3, 4, 5):
            self.assertLessEqual(len(np.unique(e.quantize(img, b))), 2 ** b)

    def test_8bit_is_identity(self):
        img = e.synthetic_image()
        self.assertTrue(np.array_equal(e.quantize(img, 8), img))

    def test_student_task_matches_lecture(self):
        r = e.student_task()
        self.assertEqual(r["1-bit"], [0, 0, 0, 0, 0, 255])
        self.assertEqual(r["2-bit"], [0, 0, 85, 85, 170, 255])

    def test_psnr_decreases_with_fewer_bits(self):
        res = e.quantize_all(e.synthetic_image())
        p = [r["psnr"] for r in res]
        self.assertEqual(p, sorted(p, reverse=True))

    def test_bad_bits(self):
        with self.assertRaises(ValueError):
            e.quantize(e.synthetic_image(), 0)


if __name__ == "__main__":
    unittest.main()
