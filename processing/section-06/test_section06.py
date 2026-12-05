import os, sys, unittest
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import section06_engine as e


class Section06Tests(unittest.TestCase):
    def test_roundtrip_without_threshold(self):
        g = e.crop_to_blocks(e.synthetic_gray())
        rec = e.block_idct(e.block_dct(g))
        self.assertLessEqual(int(np.abs(rec.astype(int) - g.astype(int)).max()), 1)

    def test_threshold_zeroes_more(self):
        r = e.compress(e.synthetic_gray(), T=10)
        self.assertGreater(r["zeros_after"], r["zeros_before"])

    def test_higher_T_lower_psnr(self):
        g = e.synthetic_gray()
        self.assertGreaterEqual(e.compress(g, 2)["psnr"], e.compress(g, 60)["psnr"])

    def test_crop_multiple_of_8(self):
        g = np.zeros((83, 101), np.uint8)
        h, w = e.crop_to_blocks(g).shape
        self.assertEqual((h % 8, w % 8), (0, 0))

    def test_too_small(self):
        with self.assertRaises(ValueError):
            e.crop_to_blocks(np.zeros((4, 4), np.uint8))

    def test_flat_block_has_only_dc(self):
        c = e.block_dct(np.full((8, 8), 200, np.uint8))
        self.assertGreater(abs(c[0, 0]), 100)
        self.assertLess(float(np.abs(c[1:, :]).max()), 1e-3)


if __name__ == "__main__":
    unittest.main()
