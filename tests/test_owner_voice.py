#!/usr/bin/env python3
"""The owner's own voice copy is used only with the private permission file, and the plain engine never speaks in its
place. Also the description's source links and the subtitle tidy-up. No engine, no network.
    .venv/bin/python tests/test_owner_voice.py"""
import json, sys, tempfile, unittest
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent; sys.path.insert(0, str(ROOT / "tools"))
import tts, longform


class OwnerVoice(unittest.TestCase):
    def setUp(self):
        self.td = tempfile.TemporaryDirectory(); self.root = Path(self.td.name); (self.root / "config").mkdir()
        self._root = tts.ROOT; tts.ROOT = self.root

    def tearDown(self):
        tts.ROOT = self._root; self.td.cleanup()

    def cfg(self, **kw):
        (self.root / "config/owner_voice.local.json").write_text(json.dumps(kw))

    def test_no_private_file_means_no_owner_voice(self):
        self.assertIsNone(tts.owner_voice())

    def test_a_file_without_written_permission_does_not_count(self):
        self.cfg(voice="cb:owner_x", permission="  ")
        self.assertIsNone(tts.owner_voice())

    def test_only_an_owner_voice_id_counts(self):
        self.cfg(voice="cb:somebody_else", permission="yes")
        self.assertIsNone(tts.owner_voice())

    def test_with_permission_the_file_is_returned(self):
        self.cfg(voice="cb:owner_x", permission="the owner's written words", pace=0.97)
        self.assertEqual(tts.owner_voice()["pace"], 0.97)

    def test_the_plain_engine_never_speaks_the_owner_voice(self):
        with self.assertRaises(RuntimeError) as e:
            tts.sheet_parts([{"narration": "A line.", "pace": 1.0}], [(0, "A line.")], "cb:owner_x", self.root / "parts", align=False, log=lambda *a: None)
        self.assertIn("owner voice", str(e.exception))


class Sheets(unittest.TestCase):
    def test_all_sources_stay_when_they_fit(self):
        src = ["https://example.org/a", "https://example.org/b"]
        lines, cut = longform.fit_sources(["About.", "Sources:"] + src + ["#tag"], src)
        self.assertEqual(cut, 0); self.assertIn("- https://example.org/b", lines); self.assertEqual(lines[-1], "#tag")

    def test_official_records_stay_first_when_the_description_is_full(self):
        src = [f"https://example.org/{i:03d}-" + "x" * 60 for i in range(100)] + ["https://www.archives.gov/record"]
        lines, cut = longform.fit_sources(["About.", "Sources:"] + src + ["#tag"], src)
        text = "\n".join(lines)
        self.assertGreater(cut, 0); self.assertLessEqual(len(text), 4900)
        self.assertIn("Main sources:", lines); self.assertIn("- https://www.archives.gov/record", lines)

    def test_spelled_letters_stand_together_in_the_subtitles(self):
        with tempfile.TemporaryDirectory() as td:
            p = Path(td) / "a.srt"
            p.write_text("1\n00:00:00,000 --> 00:00:01,000\nIt was a U\n\n2\n00:00:01,000 --> 00:00:02,000\nN paper.\n")
            longform.tidy_srt(p)
            out = p.read_text()
        self.assertIn("UN paper.", out); self.assertNotIn("a U\n", out)


if __name__ == "__main__":
    unittest.main(verbosity=1)
