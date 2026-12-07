# ============================================================================
# Course: Multimedia Systems & Programming
# Session: 01 - Digital Sound: Synthesis, Sampling, Quantization & DAC
# Instructor: Eng. Muhammad Ali Abdul Kareem - Sinai University
# ============================================================================
# This file is the lecture code (session03_digital_sound.py) itself: the same
# formulas, the same variable names, the same NumPy lines, step by step.
# Each step is wrapped in one small function so the web page can call it and
# draw the result in the browser. plt.show() cannot run on a server, so every
# step returns its arrays instead of opening a window.
# ============================================================================

import io
import wave

import numpy as np

AUDIO_RATE = 44100


# ============================================================================
# 1. SINE WAVE - ANALOG SIGNAL SIMULATION
# ============================================================================
def analog_wave(freq=5, duration=1.0, num_points=500):
    t = np.linspace(0, duration, num_points)      # lecture: np.linspace(0, 1.0, 500)
    sine = np.sin(2 * np.pi * freq * t)
    return t, sine


# ============================================================================
# 2. LOUDNESS - MULTIPLY BY A GAIN
# ============================================================================
def gain_wave(sine, gain=2.0):
    loud = sine * gain
    max_abs = float(np.max(np.abs(loud)))
    return loud, max_abs, bool(max_abs > 1.0)     # > 1.0 means clipping


# ============================================================================
# 3. SAMPLING - CUT THE TIME AXIS
# ============================================================================
def sample_signal(freq=5, fs=25, duration=1.0):
    # lecture: t_s = np.linspace(0, 1.0, fs, endpoint=False)
    t_s = np.linspace(0, duration, int(fs * duration), endpoint=False)
    sampled = np.sin(2 * np.pi * freq * t_s)

    # Nyquist check: the sampling rate must be more than twice the frequency
    nyquist_rate = 2 * freq
    if fs < nyquist_rate:
        status = "aliasing"
        message = ("Aliasing! (Under-sampled: Fs < 2×f). Signal folds back to "
                   f"apparent ~{abs(fs - freq):.1f} Hz ghost tone.")
    elif fs == nyquist_rate:
        status = "boundary"
        message = (f"Exact Nyquist Limit (Fs = 2×f = {nyquist_rate} Hz). Theoretically minimum; "
                   "vulnerable to phase cancellation if samples land on zero-crossings.")
    else:
        status = "safe"
        message = "OK (Safe, No Aliasing: Fs > 2×f). The signal is accurately captured."

    info = {"num_samples": len(t_s), "nyquist_rate": nyquist_rate,
            "status": status, "message": message}
    return t_s, sampled, info


# ============================================================================
# 4. QUANTIZATION - CUT THE AMPLITUDE AXIS
# ============================================================================
def quantize(sampled, bits=3):
    levels = 2 ** bits
    x = (sampled + 1) / 2 * (levels - 1)
    quantized = np.round(x) / (levels - 1) * 2 - 1
    err = np.abs(sampled - quantized)
    info = {"levels": levels, "bits": bits, "step_size": 2 / (levels - 1),
            "mae": float(err.mean()) if len(err) else 0.0,
            "max_error": float(err.max()) if len(err) else 0.0}
    return quantized, info


# ============================================================================
# 5. DAC - REBUILD WITH ZERO-ORDER HOLD (STEP PLOT)
#    lecture: plt.step(t_s, quantized, where='post')
#    here the same steps are returned as (x, y) pairs for the browser to draw
# ============================================================================
def zero_order_hold(t_s, quantized, duration):
    n = len(t_s)
    if n == 0:
        return [], []
    t_end = np.append(t_s[1:], duration)          # each sample is held until the next one
    t_step = np.empty(2 * n)
    y_step = np.empty(2 * n)
    t_step[0::2], t_step[1::2] = t_s, t_end
    y_step[0::2], y_step[1::2] = quantized, quantized
    return t_step, y_step


# ============================================================================
# 6. ONE RUN OF THE WHOLE LECTURE FOR THE PAGE CONTROLS
# ============================================================================
def full_signal(freq=5, duration=1.0, gain=2.0, fs=25, bits=3):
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

    t, sine = analog_wave(freq, duration)                       # 1
    loud, max_abs, exceeds = gain_wave(sine, gain)              # 2
    t_s, sampled, nyquist = sample_signal(freq, fs, duration)    # 3
    quantized, qinfo = quantize(sampled, bits)                  # 4
    t_step, y_step = zero_order_hold(t_s, quantized, duration)   # 5

    r = lambda a: np.round(np.asarray(a, dtype=float), 6).tolist()
    return {
        "params": {"freq": freq, "duration": duration, "gain": gain, "fs": fs, "bits": bits},
        "analog": {"t": r(t), "y": r(sine)},
        "gain": {"y": r(loud), "max_abs": max_abs, "exceeds_range": exceeds},
        "sampled": {"t": r(t_s), "y": r(sampled), **nyquist},
        "quantized": {"y": r(quantized), **qinfo},
        "dac": {"t": r(t_step), "y": r(y_step)},
    }


# ============================================================================
# 7. THE LISTEN BUTTON - NOT FROM THE LECTURE
#    The lecture has no audio file; the page needs a real WAV, so the sampled
#    tone is written as 16-bit mono. 5 Hz is infrasonic, so low classroom
#    frequencies are scaled by 40 to make the pitch audible.
# ============================================================================
def make_wav(freq=5, gain=1.0, seconds=2.0):
    f = freq if freq >= 20 else freq * 40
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


# ============================================================================
# 8. CHECKS & STUDENT PRACTICE SOLUTIONS
# ============================================================================
def exercises():
    freq = 5
    t, wave = analog_wave(freq, 1.0)

    # Check 1: Quieter wave
    quiet = wave * 0.5

    # Student Task: Nyquist Aliasing
    nyquist = []
    for fs in (7, 10, 30):
        ok = fs > 2 * freq
        nyquist.append({"fs": fs, "strict_ok": bool(ok), "theory_ok": bool(fs >= 2 * freq),
                        "status": "OK (Safe, No Aliasing)" if ok else "Aliasing!"})

    # Student Task: Quantization Levels
    levels = [{"bits": bits, "levels": 2 ** bits} for bits in (1, 3, 8)]

    return {"task1": {"max_amplitude": round(float(quiet.max()), 2)},
            "task2": {"freq": freq, "nyquist_rate": 2 * freq, "results": nyquist},
            "task3": {"results": levels}}
