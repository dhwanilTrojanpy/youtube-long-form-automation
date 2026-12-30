"""Tests for tools/week_plan.py. Run:  .venv/bin/python tests/test_week_plan.py"""
import datetime as dt, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import week_plan as W  # noqa: E402

MON, TUE, WED, THU, FRI, SAT = (dt.date(2027, 1, d) for d in (11, 12, 13, 14, 15, 16))      # ISO week 2027-W02


def fresh():
    tmp = Path(tempfile.mkdtemp()); (tmp / "projects").mkdir(); W.ROOT = tmp; W.QUEUE = tmp / "research/topics/long_queue.json"
    return tmp


def project(tmp, name, result=None, updates=()):
    p = tmp / "projects" / name; p.mkdir()
    if result:
        (p / "FACT_CHECK.md").write_text(f"# Fact check\n\nResult: **{result}**\n")
    if updates:
        (p / "UPDATES.md").write_text("# Updates\n" + "".join(f"\n## {d.isoformat()}\n- new: x\n" for d in updates))
    return p


def test_the_stage_of_each_weekday():
    fresh()
    assert [W.stage(d) for d in (MON, TUE, WED, THU, FRI, SAT)] == ["none", "research", "update", "build", "check", "none"]
    assert W.week_id(TUE) == "2027-W02" and W.week_id(dt.date(2027, 1, 1)) == "2026-W53"       # the year turns inside ISO week 53


def test_a_queued_topic_is_handed_to_its_week_only():
    fresh()
    W.save([{"week": "2027-W02", "topic": "The owner's topic", "angle": "told as a story", "by": "owner"}])
    assert W.entry(W.week_id(TUE))["topic"] == "The owner's topic" and W.entry(W.week_id(FRI))["by"] == "owner"
    assert W.entry("2027-W03") is None                                                    # the week after chooses its own


def test_a_project_held_for_next_week_is_not_taken_by_this_week():
    tmp = fresh(); held = project(tmp, "2027-w02-held-story", "PASS")
    W.save([{"week": "2027-W02", "topic": "News story"}, {"week": "2027-W03", "topic": "Held story", "project": "2027-w02-held-story"}])
    assert W.project_for("2027-W02") is None                                              # the folder carries this week's number, but it is held
    assert W.project_for("2027-W03") == held
    mine = project(tmp, "2027-w02-news-story")
    assert W.project_for("2027-W02") == mine
    assert not W.may("post", held, TUE)[0] and "not the project of week 2027-W02" in W.may("build", held, THU)[1]


def test_no_post_before_the_fact_check_passes():
    tmp = fresh(); p = project(tmp, "2027-w02-news-story")
    ok, why = W.may("post", p, TUE); assert not ok and "none" in why
    (p / "FACT_CHECK.md").write_text("Result: **FAIL**\n"); assert not W.may("post", p, TUE)[0]
    (p / "FACT_CHECK.md").write_text("Result: **PASS**\n")
    assert W.may("post", p, TUE)[0] and W.may("post", p, WED)[0] and W.may("post", p, THU)[0]
    assert not W.may("post", p, MON)[0] and not W.may("post", p, FRI)[0]                  # not before the research day, not on the build day


def test_update_day_is_wednesday_and_needs_a_first_fact_check():
    tmp = fresh(); p = project(tmp, "2027-w02-news-story")
    assert "research step first" in W.may("update", p, WED)[1]
    (p / "FACT_CHECK.md").write_text("Result: FAIL\n")                                    # a failed check is exactly what an update may repair
    assert W.may("update", p, WED)[0]
    assert not W.may("update", p, TUE)[0] and not W.may("update", p, THU)[0] and not W.may("update", p, FRI)[0]


def test_the_build_gate():
    tmp = fresh(); p = project(tmp, "2027-w02-news-story", "PASS", updates=(WED,))
    for d in (TUE, WED, SAT):
        assert not W.may("build", p, d)[0], d                                             # no video before the build day
    ok, why = W.may("build", p, THU); assert not ok and "UPDATES.md has no entry dated 2027-01-14" in why      # the last update comes first
    (p / "UPDATES.md").write_text((p / "UPDATES.md").read_text() + "\n## 2027-01-14\n- nothing new\n")
    assert W.may("build", p, THU)[0]
    (p / "FACT_CHECK.md").write_text("Result: **FAIL**\n"); assert "must say PASS" in W.may("build", p, THU)[1]
    assert not W.may("build", p, FRI)[0]                                                  # a late build on the check day needs that day's update too


def test_by_default_the_build_never_waits_for_a_recording():
    tmp = fresh(); p = project(tmp, "2027-w02-news-story", "PASS", updates=(THU,))
    ok, why = W.may("build", p, THU); assert ok and "recording" not in why                # the channel's made-up narrator: nobody is waited for
    (tmp / "config").mkdir(); (tmp / "config/week_plan.local.json").write_text('{"voice": {"own_recording": false}}')
    assert W.may("build", p, THU)[0]


def test_the_build_waits_for_the_owners_own_recording():
    tmp = fresh(); p = project(tmp, "2027-w02-news-story", "PASS", updates=(THU,))
    (tmp / "config").mkdir(); (tmp / "config/week_plan.local.json").write_text('{"voice": {"own_recording": true}}')
    ok, why = W.may("build", p, THU); assert not ok and "waiting for the owner's recording" in why and "never use a made-up voice" in why
    (p / "recording").mkdir(); (p / "recording/notes.txt").write_text("not audio"); (p / "recording/empty.m4a").write_bytes(b"")
    assert not W.may("build", p, THU)[0]                                                  # a text file or an empty file is not a recording
    (p / "recording/part1.m4a").write_bytes(b"audio")
    assert W.may("build", p, THU)[0]
    (p / "BUILT.json").write_text("{}")
    assert "no second build" in W.may("build", p, THU)[1]                                 # a later scheduled start does nothing


def test_a_day_can_be_both_an_update_day_and_the_build_day():
    tmp = fresh(); p = project(tmp, "2027-w02-news-story", "PASS", updates=(THU,))
    (tmp / "config").mkdir(); (tmp / "config/week_plan.local.json").write_text('{"days": {"research": 1, "update": [2, 3], "build": [3], "check": [4]}}')
    assert W.stage(THU) == "update+build" and W.may("update", p, THU)[0] and W.may("build", p, THU)[0]


def test_it_goes_out_only_on_the_check_day_after_that_days_news_check():
    tmp = fresh(); p = project(tmp, "2027-w02-news-story", "PASS", updates=(THU,))
    assert not W.may("publish", p, THU)[0]
    ok, why = W.may("publish", p, FRI); assert not ok and "2027-01-15" in why
    (p / "UPDATES.md").write_text((p / "UPDATES.md").read_text() + "\n## 2027-01-15\n- checked again, unchanged\n")
    ok, why = W.may("publish", p, FRI); assert ok and "once the owner has approved" in why


def test_the_fact_check_result_is_read_from_its_result_line():
    tmp = fresh(); p = project(tmp, "2027-w02-x")
    (p / "FACT_CHECK.md").write_text("Earlier rows said PASS.\nResult: **FAIL**\n"); assert W.fact_check(p) == "FAIL"
    (p / "FACT_CHECK.md").write_text("no result line, though the word PASS appears\n"); assert W.fact_check(p) == "FAIL"
    (p / "FACT_CHECK.md").write_text("Result: **PASS**\n"); assert W.fact_check(p) == "PASS"


if __name__ == "__main__":
    n = 0
    for k, f in sorted(globals().items()):
        if k.startswith("test_") and callable(f):
            f(); n += 1; print("ok", k)
    print(n, "tests passed")
