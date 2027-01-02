#!/usr/bin/env python3
"""Joined sentences keep their room tone: no stretch of nothing is left, the speech is untouched, the length is the
same, and a clean take gets no hiss. Made-up signals, no files.   .venv/bin/python tests/test_room_tone.py"""
import sys, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))
import numpy as np
import room_tone as R

SR = 24000


def joined(noise=0.002, seed=3):
    """Two spoken seconds with room noise, and 0.3 s of exactly nothing between them, as the joiner used to leave."""
    r = np.random.default_rng(seed); t = np.arange(SR) / SR
    line = lambda: (0.2 * np.sin(2 * np.pi * 170 * t) * (t < 0.8) + r.normal(0, noise, SR)).astype(np.float32)
    return np.concatenate([line(), np.zeros(int(0.3 * SR), np.float32), line()])


def rms(x):
    return float(np.sqrt((x ** 2).mean()))


class RoomTone(unittest.TestCase):
    def test_no_stretch_of_nothing_is_left_and_the_length_is_the_same(self):
        a = joined(); b = R.fill(a, SR)
        self.assertEqual(len(a), len(b))
        self.assertEqual([x for x in R._runs(np.abs(b) < 1e-6) if x[1] - x[0] >= 0.02 * SR], [])

    def test_the_gap_sounds_like_the_room_of_the_take(self):
        a = joined(noise=0.002); b = R.fill(a, SR)
        gap = b[int(1.05 * SR):int(1.25 * SR)]; room = a[int(0.85 * SR):int(0.98 * SR)]
        self.assertLess(abs(20 * np.log10(rms(gap) / rms(room))), 4.0)

    def test_the_speech_is_untouched(self):
        a = joined(); b = R.fill(a, SR)
        self.assertTrue(np.array_equal(a[:int(0.95 * SR)], b[:int(0.95 * SR)]))

    def test_a_clean_take_gets_a_floor_nobody_hears(self):
        a = joined(noise=0.0); a[np.abs(a) < 1e-6] = 0; b = R.fill(a, SR)
        gap = b[int(1.05 * SR):int(1.25 * SR)]
        self.assertGreater(rms(gap), 0); self.assertLess(20 * np.log10(rms(gap) / 0.14), -60)

    def test_a_take_without_dead_stretches_comes_back_as_it_was(self):
        r = np.random.default_rng(1); a = r.normal(0, 0.01, SR).astype(np.float32)
        self.assertTrue(np.array_equal(a, R.fill(a, SR)))

    def test_the_same_input_gives_the_same_output(self):
        a = joined(); self.assertTrue(np.array_equal(R.fill(a, SR), R.fill(a, SR)))


if __name__ == "__main__":
    unittest.main(verbosity=1)
