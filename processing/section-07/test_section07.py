import os, sys, unittest
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import section07_engine as e


class Section07Tests(unittest.TestCase):
    def test_single_level_perfect_reconstruction(self):
        g = e.synthetic_gray()
        _, rec = e.dwt_single(g, "db5")
        self.assertLess(float(np.abs(rec - g).max()), 1e-6)

    def test_multilevel_no_threshold_is_lossless(self):
        g = e.synthetic_gray()
        r = e.decompose(g, "db5", 3, 0)
        self.assertLessEqual(int(np.abs(r["reconstructed"].astype(int) - g.astype(int)).max()), 1)

    def test_threshold_zeroes_and_loses_quality(self):
        g = e.synthetic_gray()
        a, b = e.decompose(g, "haar", 3, 0), e.decompose(g, "haar", 3, 40)
        self.assertGreater(b["zero_percent"], a["zero_percent"])
        self.assertLessEqual(b["psnr"], a["psnr"])

    def test_haar_student_blocks(self):
        r = e.student_blocks()["[[1,2],[3,4]]"]
        self.assertAlmostEqual(r["cA"][0][0], 5.0)
        self.assertAlmostEqual(r["cD"][0][0], 0.0)
        edge = e.student_blocks()["[[9,9],[0,0]]"]
        self.assertAlmostEqual(edge["cH"][0][0], 9.0)

    def test_bad_wavelet_and_level(self):
        g = e.synthetic_gray()
        with self.assertRaises(ValueError):
            e.dwt_single(g, "nope")
        with self.assertRaises(ValueError):
            e.decompose(g, "haar", 99)


if __name__ == "__main__":
    unittest.main()
