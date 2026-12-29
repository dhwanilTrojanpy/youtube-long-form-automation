"""Tests for the opening rules added from the channel's own numbers (28 December 2026).
Run:  .venv/bin/python tests/test_opening_rules.py"""
import json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))

SECTION = "What our own numbers say about the opening"
MOMENTS = ("0 to 10 s", "10 to 30 s", "first line after the title")


def text(rel):
    return (ROOT / rel).read_text()


def section():
    return text("docs/rules/02_STORYTELLING.md").split("## " + SECTION, 1)[1]


def test_the_section_exists_and_every_rule_names_its_evidence():
    rows = [l for l in section().splitlines() if l.startswith("| O")]
    assert [r.split("|")[1].strip() for r in rows] == ["O1", "O2", "O3", "O4", "O5", "O6", "O7"]
    for r in rows[:5]:
        evidence = r.rstrip("|").split("|")[-1].strip()
        assert evidence.startswith(("Measured.", "Weak.", "Judgement.")), r[:40]


def test_weak_evidence_is_called_weak_and_the_curve_step_is_stated():
    s = section()
    assert "**weak** evidence" in s and "14, 23 and 40 counted views" in s
    assert "one point covers 8 to 12 seconds" in s
    assert "100 or more engaged views" in s


def test_the_approved_trailer_method_is_kept():
    s = text("docs/rules/02_STORYTELLING.md")
    assert 'Nothing here changes "Trailer: the approved method"' in s
    assert "About 13 to 17 short lines for 80 to 90 seconds." in s
    assert "trailer of about 80 to 90 seconds" in text("docs/TRAILER.md")
    assert "the length is his decision" in section()


def test_the_three_moments_are_named_where_the_work_is_done():
    for f in ("docs/rules/02_STORYTELLING.md", "docs/TRAILER.md", "agents/first-minute-critic.md", "skills/longform-story/SKILL.md"):
        for m in MOMENTS:
            assert m in text(f), (f, m)
        assert SECTION in text(f), f


def test_the_critic_weighs_them_in_its_two_scores_without_a_cap():
    a = text("agents/first-minute-critic.md")
    assert "Three moments, by name" in a
    assert "inside `first 30 seconds`" in a and "inside `trailer opening`" in a
    assert "not new scores and not a limit on them" in a
    for f in ("agents/first-minute-critic.md", "docs/TRAILER.md"):
        assert "no higher than" not in text(f), f
    assert "no higher than" not in section()


def test_no_weight_or_pass_mark_moved():
    r = json.loads(text("config/swarm.json"))["review_swarm"]
    assert r["rubric_weights"] == {"thumbnail": 20, "title": 15, "trailer opening": 15, "first 30 seconds": 10, "story": 10,
                                   "pacing": 8, "design": 8, "ending": 4}
    assert r["pass"] == {"weighted": 8.0, "thumbnail": 8, "title": 8, "trailer opening": 8, "no_item_under": 6, "blockers": 0}
    assert r["max_rounds"] == 2


def test_the_numbers_after_posting_have_a_step_and_a_tool():
    assert "kpi_engine.py opening" in text("skills/channel-kpis/SKILL.md")
    assert "kpi_engine.py opening" in text("docs/TRAILER.md")
    import kpi_engine as K
    # a 1000 s video: one point is 10 s. 3 in 10 leave between the first and second point, then one in 100 a point.
    curve = [[(i + 1) / 100, 1.0 if i == 0 else 0.7 - 0.01 * (i - 1)] for i in range(100)]
    share, at, step = K.share_at(curve, 1000, 30)
    assert (round(share, 2), at, step) == (0.69, 30, 10.0)
    share, at, _ = K.share_at(curve, 1000, 85)          # between two points: the first point at or after it
    assert (round(share, 2), at) == (0.63, 90)
    assert K.share_at(curve, 1000, 5)[1] == 10           # nothing finer than one step
    assert K.share_at(curve, 1000, 5000)[1] == 1000      # past the end: the last point
    assert K.share_at(curve, 1234, 99)[1] == 99          # a point a fraction of a second short still counts
    drop, a, b = K.steepest_drop(curve, 1000, until=120)
    assert (round(drop, 2), a, b) == (0.3, 10, 20)


def test_nothing_private_is_in_the_new_text():
    new = section() + text("agents/first-minute-critic.md") + text("docs/TRAILER.md")
    for word in ("youtu.be", "youtube.com/watch", "@gmail", "/home/", "/Users/"):
        assert word not in new, word


if __name__ == "__main__":
    for name, fn in sorted(globals().items()):
        if name.startswith("test_") and callable(fn):
            fn(); print("ok", name)
    print("all passed")
