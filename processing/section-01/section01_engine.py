# ============================================================================
# Course: Multimedia Systems & Programming
# Session: 01 - Digital Sound - Processing Core Engine (Python only)
# Instructor: Eng. Muhammad Ali Abdul Kareem - Sinai University
# ============================================================================
# Every number shown on the Session 01 page is computed here with NumPy.
# The browser only draws what this module returns.

import io
import wave

import numpy as np

AUDIO_RATE = 44100


def analog_wave(freq, duration, num_points=500):
    """y(t) = sin(2*pi*f*t), same as np.linspace(0, duration, 500) in the script."""
    t = np.linspace(0, duration, num_points)
    return t, np.sin(2 * np.pi * freq * t)


def gain_wave(y, gain):
    """Loudness: multiply by a scalar gain."""
    loud = y * gain
    max_abs = float(np.max(np.abs(loud)))
    return loud, max_abs, bool(max_abs > 1.0001)


def sample_signal(freq, fs, duration):
    """ADC time discretization: n/Fs for n = 0 .. floor(Fs*D) - 1."""
    n = int(np.floor(fs * duration + 1e-9))
    t_s = np.arange(n) / fs
    sampled = np.sin(2 * np.pi * freq * t_s)
    nyquist_rate = 2 * freq
    if fs < nyquist_rate:
        status = "aliasing"
        alias = abs(fs - freq)
        message = ("Aliasing! (Under-sampled: Fs < 2×f). Signal folds back to "
                   f"apparent ~{alias:.1f} Hz ghost tone.")
    elif fs == nyquist_rate:
        status = "boundary"
        message = (f"Exact Nyquist Limit (Fs = 2×f = {nyquist_rate} Hz). Theoretically minimum; "
                   "vulnerable to phase cancellation if samples land on zero-crossings.")
    else:
        status = "safe"
        message = "OK (Safe, No Aliasing: Fs > 2×f). The signal is accurately captured."
    return t_s, sampled, {
        "num_samples": n,
        "nyquist_rate": nyquist_rate,
        "status": status,
        "message": message,
    }


def quantize(sampled, bits):
    """levels = 2^bits; x = (s+1)/2*(levels-1); q = round(x)/(levels-1)*2-1."""
    levels = 2 ** bits
    x = (sampled + 1) / 2 * (levels - 1)
    # JavaScript's Math.round and np.round differ on .5; use floor(x + 0.5) for the course behaviour.
    q = np.floor(x + 0.5) / (levels - 1) * 2 - 1
    err = np.abs(sampled - q)
    return q, {
        "levels": levels,
        "bits": bits,
        "step_size": 2 / (levels - 1) if levels > 1 else 2.0,
        "mae": float(err.mean()) if len(err) else 0.0,
        "max_error": float(err.max()) if len(err) else 0.0,
    }


def zero_order_hold(t_s, q, duration):
    """DAC reconstruction: hold each quantized sample until the next clock pulse."""
    n = len(t_s)
    if n == 0:
        return [], []
    t_end = np.append(t_s[1:], duration)
    t_step = np.empty(2 * n)
    y_step = np.empty(2 * n)
    t_step[0::2], t_step[1::2] = t_s, t_end
    y_step[0::2], y_step[1::2] = q, q
    return t_step, y_step


def full_signal(freq=5, duration=1.0, gain=2.0, fs=25, bits=3):
    """Everything the Session 01 page needs for one set of controls."""
    if not (1 <= freq <= 100):
        raise ValueError("frequency must be between 1 and 100 Hz")
    if not (0.5 <= duration <= 5):
        raise ValueError("duration must be between 0.5 and 5 seconds")
    if not (0 <= gain <= 10):
        raise ValueError("gain must be between 0 and 10")
    if not (2 <= fs <= 2000):
        raise ValueError("fs must be between 2 and 2000 Hz")
    if not (1 <= bits <= 16):
        raise ValueError("bits must be between 1 and 16")
    t, y = analog_wave(freq, duration)
    loud, max_abs, exceeds = gain_wave(y, gain)
    t_s, sampled, nyq = sample_signal(freq, fs, duration)
    q, qinfo = quantize(sampled, bits)
    t_step, y_step = zero_order_hold(t_s, q, duration)
    r = lambda a: np.round(np.asarray(a, dtype=float), 6).tolist()
    return {
        "params": {"freq": freq, "duration": duration, "gain": gain, "fs": fs, "bits": bits},
        "analog": {"t": r(t), "y": r(y)},
        "gain": {"y": r(loud), "max_abs": max_abs, "exceeds_range": exceeds},
        "sampled": {"t": r(t_s), "y": r(sampled), **nyq},
        "quantized": {"y": r(q), **qinfo},
        "dac": {"t": r(t_step), "y": r(y_step)},
    }


def audible_frequency(freq):
    """5 Hz is infrasonic: scale low classroom frequencies by 40 so the pitch is audible."""
    return freq if freq >= 20 else freq * 40


def make_wav(freq=5, gain=1.0, seconds=2.0):
    """A sine tone as 16-bit mono WAV bytes (whole cycles, so it loops without a click)."""
    f = audible_frequency(freq)
    cycles = max(1, int(round(f * seconds)))
    n = int(round(cycles * AUDIO_RATE / f))
    t = np.arange(n) / AUDIO_RATE
    volume = min(max(gain * 0.12, 0.02), 0.35)
    data = (np.sin(2 * np.pi * f * t) * volume * 32767).astype("<i2")
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(AUDIO_RATE)
        w.writeframes(data.tobytes())
    return buf.getvalue()


def exercises():
    """The three student tasks from session_01_digital_sound.py."""
    freq = 5
    t, wave_ = analog_wave(freq, 1.0)
    quiet = wave_ * 0.5
    ex2 = []
    for fs in (7, 10, 30):
        ex2.append({
            "fs": fs,
            "strict_ok": bool(fs > 2 * freq),
            "theory_ok": bool(fs >= 2 * freq),
            "status": "OK (Safe, No Aliasing)" if fs > 2 * freq else "Aliasing!",
        })
    ex3 = [{"bits": b, "levels": 2 ** b} for b in (1, 3, 8)]
    return {
        "task1": {"max_amplitude": round(float(quiet.max()), 2)},
        "task2": {"freq": freq, "nyquist_rate": 2 * freq, "results": ex2},
        "task3": {"results": ex3},
    }
