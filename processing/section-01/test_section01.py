import io
import os
import sys
import wave

import numpy as np
import pytest

sys.path.insert(0, os.path.dirname(__file__))
from section01_engine import (analog_wave, sample_signal, quantize, zero_order_hold,
                              full_signal, make_wav, exercises)


def test_analog_wave_shape():
    t, y = analog_wave(5, 1.0)
    assert len(t) == len(y) == 500
    assert abs(y).max() <= 1.0


def test_sampling_count_and_nyquist():
    _, s, info = sample_signal(5, 25, 1.0)
    assert info["num_samples"] == 25 and info["status"] == "safe"
    assert sample_signal(5, 7, 1.0)[2]["status"] == "aliasing"
    assert sample_signal(5, 10, 1.0)[2]["status"] == "boundary"


def test_quantization_levels():
    _, s, _ = sample_signal(5, 200, 1.0)
    q, info = quantize(s, 3)
    assert info["levels"] == 8
    assert len(np.unique(np.round(q, 9))) <= 8
    assert info["mae"] > 0
    q8, info8 = quantize(s, 8)
    assert info8["mae"] < info["mae"]


def test_zoh_pairs():
    t_s = np.array([0.0, 0.5])
    t, y = zero_order_hold(t_s, np.array([1.0, -1.0]), 1.0)
    assert list(t) == [0.0, 0.5, 0.5, 1.0]
    assert list(y) == [1.0, 1.0, -1.0, -1.0]


def test_full_signal_and_validation():
    d = full_signal(5, 1.0, 2.0, 25, 3)
    assert d["gain"]["exceeds_range"] is True and abs(d["gain"]["max_abs"] - 2.0) < 1e-3
    with pytest.raises(ValueError):
        full_signal(0, 1, 1, 25, 3)


def test_wav_is_valid():
    data = make_wav(5, 1.0, 1.0)
    with wave.open(io.BytesIO(data)) as w:
        assert w.getframerate() == 44100 and w.getnchannels() == 1 and w.getnframes() > 1000


def test_exercises_match_script():
    e = exercises()
    assert e["task1"]["max_amplitude"] == 0.5
    assert [r["status"] for r in e["task2"]["results"]] == ["Aliasing!", "Aliasing!", "OK (Safe, No Aliasing)"]
    assert [r["levels"] for r in e["task3"]["results"]] == [2, 8, 256]
