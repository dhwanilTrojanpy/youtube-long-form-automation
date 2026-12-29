"""Tests for tools/post_images.py and the teaser check. Run:  .venv/bin/python tests/test_post_images.py"""
import json, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import post_images as P  # noqa: E402
from PIL import Image  # noqa: E402


def project(cards=None, **over):
    tmp = Path(tempfile.mkdtemp()) / "demo"; (tmp / "post/src").mkdir(parents=True)
    Image.new("RGB", (1600, 1200), (90, 110, 130)).save(tmp / "post/src/a.jpg")
    spec = {"caption": "Friday.", "when": "FRIDAY 6 PM ET", "variation": "print on the right",
            "first_headline": {"ideas": ["A LETTER ARRIVES|FOR A FAN|*AGED FIFTEEN*", "A STUDIO WRITES|*TO A CHILD*", "THE LETTER|*SHE DID NOT EXPECT*", "FIFTEEN,|*AND A STUDIO WRITES*", "ONE LETTER|*FROM A FILM STUDIO*"],
                               "pick": "A LETTER ARRIVES|FOR A FAN|*AGED FIFTEEN*", "stranger": "A child and a film studio in one line: I want to know what the letter asked for."},
            "cards": cards or [
                {"type": "photo", "photo": "post/src/a.jpg", "tag": "DECEMBER 2000", "headline": ["A LETTER ARRIVES", "FOR A FAN", "*AGED FIFTEEN*"], "line": "It comes from a film studio.", "credit": "Photo: A. Person, CC BY 2.0"},
                {"type": "paper", "headline": ["IT WANTS", "*HER ADDRESS*"], "line": "Not her home.", "strip": "post/src/a.jpg"},
                {"type": "paper", "last": True, "headline": ["SHE SAYS NO.", "*FRIDAY 6 PM ET*"], "no_fact": True}],
            "facts": [{"card": 1, "says": "a letter came", "source": "row 1"}, {"card": 2, "says": "it asked for the address", "source": "row 4"}],
            "photos": [{"file": "post/src/a.jpg", "title": "A desk", "author": "A. Person", "licence": "CC BY 2.0", "url": "https://example.org/a"}]}
    spec.update(over); (tmp / "post/teaser_cards.json").write_text(json.dumps(spec))
    return tmp


def fake_build(tmp, n=3, side=1440):
    out = tmp / "post/teaser_images"; out.mkdir(exist_ok=True)
    for k in range(1, n + 1):
        Image.new("RGB", (side, side), (20, 20, 20)).save(out / f"{k:02d}.jpg")
    for name in ("contact_sheet.jpg", "phone_360.jpg", "phone_240.jpg"):
        Image.new("RGB", (64, 64)).save(out / name)
    (out / "caption.txt").write_text("x"); (out / "SOURCES.md").write_text("x")


def fails(tmp):
    return [r[1] for r in P.check(tmp, "teaser") if r[0] == "FAIL"]


def test_a_complete_set_passes():
    tmp = project(); fake_build(tmp)
    assert fails(tmp) == []


def test_the_first_headline_needs_five_ideas_a_pick_and_a_strangers_review():
    def run(**fh):
        tmp = project(); spec = json.loads((tmp / "post/teaser_cards.json").read_text()); spec["first_headline"].update(fh)
        (tmp / "post/teaser_cards.json").write_text(json.dumps(spec)); fake_build(tmp); return fails(tmp)
    assert any("headline ideas" in f for f in run(ideas=["A LETTER ARRIVES|FOR A FAN|*AGED FIFTEEN*", "ONE LETTER"]))
    assert any("picked idea" in f for f in run(pick="ONE LETTER|*FROM A FILM STUDIO*"))
    assert any("stranger" in f for f in run(stranger="good"))
    tmp = project(); spec = json.loads((tmp / "post/teaser_cards.json").read_text()); del spec["first_headline"]
    (tmp / "post/teaser_cards.json").write_text(json.dumps(spec)); fake_build(tmp)
    assert len([f for f in fails(tmp) if f.startswith("image 1:")]) == 3


def test_three_to_five_images():
    tmp = project(); spec = json.loads((tmp / "post/teaser_cards.json").read_text())
    spec["cards"] = spec["cards"][1:]; (tmp / "post/teaser_cards.json").write_text(json.dumps(spec)); fake_build(tmp, 2)
    assert any("3 to 5 images" in f for f in fails(tmp))


def test_long_headline_and_two_highlights_fail():
    tmp = project(); spec = json.loads((tmp / "post/teaser_cards.json").read_text())
    spec["cards"][0]["headline"] = ["ONE TWO THREE FOUR FIVE", "SIX SEVEN EIGHT NINE"]; spec["cards"][1]["headline"] = ["*IT*", "*WANTS*"]
    (tmp / "post/teaser_cards.json").write_text(json.dumps(spec)); fake_build(tmp)
    f = fails(tmp); assert any("image 1: headline" in x for x in f) and any("image 2: at most one highlighter" in x for x in f)


def test_a_photo_needs_author_free_licence_and_address():
    for lic in ("All rights reserved", "CC BY-NC 2.0", "CC BY-SA 4.0", ""):
        tmp = project(photos=[{"file": "post/src/a.jpg", "author": "A", "licence": lic, "url": "https://example.org"}]); fake_build(tmp)
        assert any("free licence" in f for f in fails(tmp)), lic
    for lic in ("CC BY 4.0", "CC0 1.0", "Public domain", "Own graphic"):
        tmp = project(photos=[{"file": "post/src/a.jpg", "author": "A", "licence": lic, "url": "https://example.org"}]); fake_build(tmp)
        assert fails(tmp) == [], lic
    tmp = project(photos=[]); fake_build(tmp)
    assert any("free licence" in f for f in fails(tmp))


def test_a_photo_from_outside_the_project_fails():
    tmp = project(); spec = json.loads((tmp / "post/teaser_cards.json").read_text())
    spec["cards"][0]["photo"] = "../elsewhere.jpg"; (tmp / "post/teaser_cards.json").write_text(json.dumps(spec)); fake_build(tmp)
    assert any("inside this project" in f for f in fails(tmp))


def test_a_fact_needs_a_source():
    tmp = project(facts=[]); fake_build(tmp)
    assert any("has a source" in f for f in fails(tmp))


def test_the_teasers_last_image_says_when():
    tmp = project(when="SATURDAY 9 AM"); fake_build(tmp)
    assert any("says when the video arrives" in f for f in fails(tmp))


def test_the_caption_is_one_short_line():
    tmp = project(caption="word " * 30); fake_build(tmp)
    assert any("caption" in f for f in fails(tmp))
    tmp = project(caption=""); fake_build(tmp)
    assert fails(tmp) == []


def test_images_not_built_or_too_small_fail():
    tmp = project()
    assert any("every image was built" in f for f in fails(tmp))
    fake_build(tmp, side=800)
    assert any("square and 1080 or larger" in f for f in fails(tmp))


def test_no_text_only_teaser():
    """The post check fails a teaser that has words but no finished image set: there is no fallback to text."""
    tmp = project(); (tmp / "FACT_CHECK.md").write_text("Result: PASS")
    (tmp / "post/teaser.json").write_text(json.dumps({"text": "A long text post " * 8, "images": []}))
    r = subprocess.run([sys.executable, str(ROOT / "tools/community_post.py"), "check", str(tmp), "--kind", "teaser"], capture_output=True, text=True)
    assert r.returncode == 1 and "NOT READY" in r.stdout and "FAIL  every image was built" in r.stdout and "FAIL  the caption is one line" in r.stdout


def test_the_private_theme_overrides_the_public_one():
    t = P.theme(); assert t["colors"]["mark"].startswith("#") and len(t["wordmark"]) >= 1
    assert "post_theme.local.json" in (ROOT / ".gitignore").read_text()
    pub = json.loads((ROOT / "config/post_theme.json").read_text()); assert pub["wordmark"] == ["YOUR", "CHANNEL"]      # no channel is named in the repo


def test_build_draws_real_images_when_a_browser_is_here():
    try:
        P.chrome(); P.font_css(P.theme())
    except SystemExit as e:
        print("   (skipped: " + str(e).splitlines()[0] + ")"); return
    tmp = project()
    r = subprocess.run([sys.executable, str(ROOT / "tools/post_images.py"), "build", str(tmp), "--kind", "teaser"], capture_output=True, text=True)
    assert r.returncode == 0, r.stdout + r.stderr
    assert Image.open(tmp / "post/teaser_images/01.jpg").size == (1440, 1440) and fails(tmp) == []
    px = Image.open(tmp / "post/teaser_images/02.jpg").convert("RGB").getpixel((60, 60)); assert min(px) > 150, px     # paper, not a blank dark page


if __name__ == "__main__":
    n = 0
    for k, f in sorted(globals().items()):
        if k.startswith("test_") and callable(f):
            f(); n += 1; print("ok", k)
    print(n, "tests passed")
