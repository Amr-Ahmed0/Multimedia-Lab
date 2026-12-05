import os
import sys
import unittest

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from section04_engine import (synthetic_image, bgr_to_cmy, bgr_to_cmyk,
                              cmyk_to_rgb, rgb_to_cmyk, decode_image, run_benchmarks)


class TestSection04(unittest.TestCase):
    def setUp(self):
        self.img = synthetic_image()

    def test_01_shape(self):
        self.assertEqual(self.img.shape, (300, 300, 3))
        self.assertEqual(bgr_to_cmy(self.img).shape, (300, 300, 3))

    def test_02_cmy_is_negative_of_rgb(self):
        cmy = bgr_to_cmy(self.img)
        # pure red pixel (top-left) -> C=0, M=255, Y=255
        self.assertEqual(list(cmy[10, 10]), [0, 255, 255])
        # white centre -> all zero ink
        self.assertEqual(list(cmy[150, 150]), [0, 0, 0])

    def test_03_black_has_no_nan(self):
        black = np.zeros((4, 4, 3), np.uint8)
        c, m, y, k = bgr_to_cmyk(black)
        for ch in (c, m, y, k):
            self.assertFalse(np.isnan(ch).any())
        self.assertTrue(np.allclose(k, 1.0))

    def test_04_cmyk_roundtrip(self):
        c, m, y, k = bgr_to_cmyk(self.img)
        rgb = cmyk_to_rgb(c, m, y, k)
        expected = self.img[..., ::-1]
        self.assertTrue(np.abs(rgb.astype(int) - expected.astype(int)).max() <= 1)

    def test_05_single_pixel_converter(self):
        self.assertEqual([round(v, 2) for v in rgb_to_cmyk(255, 0, 0)], [0, 1, 1, 0])
        self.assertEqual([round(v, 2) for v in rgb_to_cmyk(0, 0, 0)], [0, 0, 0, 1])
        self.assertEqual([round(v, 2) for v in rgb_to_cmyk(255, 255, 255)], [0, 0, 0, 0])
        self.assertEqual([round(v, 2) for v in rgb_to_cmyk(255, 255, 0)], [0, 0, 1, 0])

    def test_06_decode_and_benchmarks(self):
        import cv2
        ok, buf = cv2.imencode(".png", self.img)
        self.assertTrue(ok)
        self.assertEqual(decode_image(buf.tobytes()).shape, (300, 300, 3))
        with self.assertRaises(ValueError):
            decode_image(b"not an image")
        self.assertEqual(len(run_benchmarks()), 6)


if __name__ == "__main__":
    unittest.main(verbosity=2)
