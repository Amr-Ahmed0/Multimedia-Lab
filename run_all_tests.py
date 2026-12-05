"""Run every automated test in the project:  python run_all_tests.py"""
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
env = dict(os.environ, MPLBACKEND="Agg")
failed = False
for section in ("section-01", "section-02", "section-03", "section-04", "section-05", "section-06", "section-07"):
    folder = os.path.join(ROOT, "processing", section)
    print(f"\n=== {section} ===", flush=True)
    r = subprocess.run([sys.executable, "-m", "pytest", "-q", folder], env=env)
    failed |= r.returncode != 0
print("\n=== backend API ===", flush=True)
r = subprocess.run([sys.executable, "-m", "pytest", "-q", os.path.join(ROOT, "processing", "backend")], env=env)
failed |= r.returncode != 0
sys.exit(1 if failed else 0)
