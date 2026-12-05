# ============================================================================
# Course: Multimedia Systems & Programming
# Session: 03 - Digital Sound: Synthesis, Sampling, Quantization & DAC
# Instructor: Eng. Muhammad Ali Abdul Kareem — Sinai University
# ============================================================================

import numpy as np
import matplotlib.pyplot as plt

# ============================================================================
# 1. SINE WAVE — ANALOG SIGNAL SIMULATION
# ============================================================================
freq = 5
t = np.linspace(0, 1.0, 500)
sine = np.sin(2 * np.pi * freq * t)

plt.plot(t, sine)
plt.title("Analog Sine Wave (5 Hz)")
plt.xlabel("Time (s)")
plt.ylabel("Amplitude")
plt.show()

# ============================================================================
# 2. LOUDNESS — MULTIPLY BY A GAIN
# ============================================================================
gain = 2.0
loud = sine * gain

plt.plot(t, sine, 'b-', label="Original")
plt.plot(t, loud, 'r--', label=f"Gain = {gain}")
plt.title("Loudness (Gain)")
plt.legend()
plt.show()

# ============================================================================
# 3. SAMPLING — CUT THE TIME AXIS
# ============================================================================
fs = 25
t_s = np.linspace(0, 1.0, fs, endpoint=False)
sampled = np.sin(2 * np.pi * freq * t_s)

plt.plot(t, sine, 'gray', alpha=0.5, label="Analog")
plt.stem(t_s, sampled, label=f"Fs = {fs} Hz")
plt.title("Sampling")
plt.legend()
plt.show()

# ============================================================================
# 4. QUANTIZATION — CUT THE AMPLITUDE AXIS
# ============================================================================
bits = 3
levels = 2 ** bits
x = (sampled + 1) / 2 * (levels - 1)
quantized = np.round(x) / (levels - 1) * 2 - 1

plt.stem(t_s, quantized)
plt.title(f"Quantization ({bits} bits = {levels} levels)")
plt.show()

# ============================================================================
# 5. DAC — REBUILD WITH ZERO-ORDER HOLD (STEP PLOT)
# ============================================================================
plt.step(t_s, quantized, where='post', label="DAC Reconstructed")
plt.plot(t, sine, '--', alpha=0.5, label="Original Sine")
plt.title("DAC Output (Zero-Order Hold)")
plt.legend()
plt.show()

# ============================================================================
# 6. CHECKS & STUDENT PRACTICE SOLUTIONS
# ============================================================================

# Check 1: Quieter wave
wave = np.sin(2 * np.pi * 5 * t)
quiet = wave * 0.5
print("Check 1 - quiet.max():", quiet.max())

# Student Tasks Solution: Nyquist Aliasing & Bit Depths
print("\nStudent Task - Nyquist Test:")
for fs in (7, 10, 30):
    ok = fs > 2 * freq
    print(fs, "OK" if ok else "aliasing")

print("\nStudent Task - Quantization Levels:")
for bits in (1, 8):
    print(bits, "bits =", 2 ** bits, "levels")
