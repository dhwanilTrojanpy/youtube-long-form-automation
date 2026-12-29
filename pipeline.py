#!/usr/bin/env python3
"""Run the long-video workflow one step at a time, or see what each step does.

  python pipeline.py list                         every step: what it is, its rule, its gate
  python pipeline.py show <step>                  one step in full: command, inputs, outputs, rule file
  python pipeline.py run <step> [project] [args]  run one step alone (tool steps run here; agent steps print or start Claude Code)
  python pipeline.py status projects/<slug>       which steps have left their output in a project
  python pipeline.py swarm list                   the seats of both agent swarms
  python pipeline.py swarm show <seat>            print one seat's persona
  python pipeline.py doctor                       check that ffmpeg, Node, the Python environment and the skills are in place

Steps are of two kinds. A "tool" step is a Python program in tools/ and runs by itself. An "agent" step is a skill in
skills/ that Claude Code follows (it needs judgement: choosing a topic, writing a script, reviewing a video). For an agent
step, `run` prints the exact prompt; add --agent to start Claude Code with it (`claude -p`), if the CLI is installed.
The full procedure, with every rule and gate, is docs/RULEBOOK.md.
"""
import json, shutil, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PY = str(ROOT / ".venv/bin/python") if (ROOT / ".venv/bin/python").exists() else sys.executable

# name, phase, kind, what it does, command (tool) or prompt (agent), rule file, gate, outputs (relative to the project unless they start with research/)
STEPS = [
    ("policy", "1 Research", "tool", "Check YouTube's policy pages for changes since the last run.",
     "{py} tools/policy_watch.py", "docs/rules/00_YOUTUBE_PLATFORM_RULES.md", "No rule change blocks the format.", ["research/policy/"]),
    ("radar", "1 Research", "tool", "News radar: the stories of the last 1 to 3 days, with outlet count, public interest, YouTube coverage and ad-safety colour.",
     "{py} tools/news_radar.py --youtube", "docs/rules/01_RESEARCH.md 1.1", "Only stories confirmed by 3 or more outlets go forward.", ["research/news/"]),
    ("trending", "1 Research", "tool", "Renowned and trending subjects: what people are looking up.",
     "{py} tools/deep_research.py trending", "docs/rules/01_RESEARCH.md 1.1", "none", ["research/deep/"]),
    ("topic-check", "1 Research", "tool", "Numbers for each candidate: Wikipedia reads, videos this month, median and best views, small-channel wins. Pass the candidates JSON.",
     "{py} tools/topic_check.py {args}", "docs/rules/01_RESEARCH.md 1.1.4", "none (numbers for the swarm)", ["research/topics/"]),
    ("angle", "1 Research", "tool", "Is the angle new? Counts look-alike videos for each angle. Pass the story in quotes and an angles JSON.",
     "{py} tools/angle_finder.py {args}", "docs/rules/01_RESEARCH.md 1.1.4", "PASS = 2 or fewer look-alikes in YouTube's top 20.", ["research/angles/"]),
    ("topic-swarm", "2 Topic", "agent", "Eight persona agents score the candidates in two rounds; the chair applies vetoes and weights.",
     "/topic-swarm", "skills/topic-swarm/SKILL.md", "Seven topic tests; a passing angle; no veto.", ["TOPIC.md", "TOPIC_SWARM.md"]),
    ("uniqueness", "2 Topic", "tool", "Has this channel, or YouTube, already told this story under this title?",
     "{py} tools/uniqueness.py {project} long --search", "docs/rules/01_RESEARCH.md 1.2.6", "No BLOCK.", ["output/UNIQUENESS_long.json"]),
    ("sources", "3 Sources", "agent", "Collect and grade sources, primary first; save everything in reference/ with a licence line.",
     "Follow docs/rules/01_RESEARCH.md parts 1.5 and 1.6 for {project}: collect sources with tools/capture_page.py, tools/pdf_page.py, tools/footage.py and tools/media.py, and write sources.md and reference/INDEX.md.",
     "docs/rules/01_RESEARCH.md 1.5, 1.6", "5 or more primary sources; no claim rests on a grade C or D source.", ["sources.md", "reference/INDEX.md"]),
    ("story", "4 Story", "agent", "Central question and ending first, beat sheet, lines, trailer lines last, voice sheet, edit plan, packaging.",
     "/longform-story {project}", "docs/rules/02_STORYTELLING.md", "The line checklist passes.", ["SCRIPT.md", "script.json", "EDIT_PLAN.md", "VOICE.md", "PACKAGING.md"]),
    ("script-check", "4 Story", "tool", "Delivery rules on the written script: punctuation, pauses, repeated lines, words that run together.",
     "{py} tools/script_delivery.py {project}", "docs/rules/02_STORYTELLING.md (Delivery)", "No failure.", ["output/DELIVERY.json"]),
    ("trailer-check", "4 Story", "tool", "Trailer lines: counts questions, instructions, explaining words and numbers. Pass the lines file.",
     "{py} tools/trailer_check.py {args}", "docs/TRAILER.md", "Must pass before the trailer is built.", []),
    ("bystander-check", "4 Story", "tool", "No uninvolved person is pictured beside a sensitive claim.",
     "{py} tools/bystander_check.py {project}", "docs/RULEBOOK.md (the gates in one list)", "No failure.", []),
    ("fact-check", "5 Gate A", "agent", "A fresh agent checks every claim, title and thumbnail word against the sources, and every person against the fairness rule.",
     "/fact-check-story {project}", "docs/rules/01_RESEARCH.md 1.7, 1.8", "Zero WRONG, zero NOT FOUND, every fairness item passes.", ["FACT_CHECK.md"]),
    ("look", "6 Design", "tool", "Pick this video's look: colour theme, paper, highlight, transition, cards. Never the last video's.",
     "{py} tools/longform.py look {project}", "docs/rules/04_DESIGN.md", "No item shared with the last video.", []),
    ("source-mix", "6 Design", "tool", "Share of real footage, documents and made graphics in the plan.",
     "{py} tools/source_mix.py {project} --planned", "docs/rules/04_STYLE.md part C", "Real 45 to 55%, documents 10 to 15%, graphics 25 to 35%, AI 0.", ["output/SOURCE_MIX_plan.json"]),
    ("voice", "7 Build", "tool", "Narration, sentence by sentence, each one read back by speech-to-text. Resumes where it stopped.",
     "{py} tools/make_video.py {project} --only long --stage voice", "docs/rules/05_VOICE.md", "Word error 8% or less per sentence; no flag on a name, number or legal word.", ["work/long/voice_ready.json"]),
    ("voice-check", "7 Build", "tool", "Re-check every spoken sentence and re-speak the failures.",
     "{py} tools/voice_check.py {project} --fix", "docs/rules/05_VOICE.md 5.5", "Every sentence at or above the floor.", ["work/VOICE_CHECK.json"]),
    ("thumbnails", "7 Build", "tool", "Three thumbnails that differ in layout and dominant colour, scored at phone size.",
     "{py} tools/thumb_studio.py make {project}", "docs/rules/03_TITLE_AND_THUMBNAIL.md", "The packaging checklist, part 9.", ["output/thumbnail_A.png"]),
    ("preview", "7 Build", "tool", "Render only the first minute, to look before the long render.",
     "{py} tools/make_video.py {project} --only long --preview", "docs/rules/04_BUILD.md", "none", []),
    ("render", "7 Build", "tool", "Render the long video in segments that resume: trailer opening, title, body, ending, end card.",
     "{py} tools/make_video.py {project} --only long --stage render", "docs/rules/04_BUILD.md", "The build's own stops: voice numbers, source mix, missing source lines.", ["output/LONG_{slug}.mp4"]),
    ("build", "7 Build", "tool", "Plan checks, voice, thumbnails, render and summary as one supervised run that survives a closed terminal.",
     "{py} tools/longform_run.py {project} --start", "docs/RULEBOOK.md steps 16 to 30", "Each step's own gate.", ["output/RUN_SUMMARY.json"]),
    ("checks", "8 Checks", "tool", "Every build check in one list: source mix on the render, policy compliance, uniqueness, technical QA, upload images.",
     "{py} tools/longform_run.py summary {project}", "docs/rules/04_BUILD.md part 5", "ALL CHECKS PASSED.", ["output/RUN_SUMMARY.json"]),
    ("final-listen", "8 Checks", "tool", "Transcribe the final mix and compare every line with the script.",
     "{py} tools/final_listen.py {project}", "docs/rules/05_VOICE.md 5.4c", "Every line heard right in the final mix.", []),
    ("review-pack", "9 Review", "tool", "Build the reviewer's pack from finished files only: frames, transcript, measurements, the phone-size shelf.",
     "{py} tools/review_pack.py {project}", "docs/rules/12_REVIEW_GATE.md 12.3 to 12.6", "Pack complete.", ["review_pack/"]),
    ("review-swarm", "9 Review", "agent", "Ten fresh agents review; the chair merges one fix list; the builder fixes; repeat until PASS or the round limit.",
     "/review-swarm {project}", "skills/review-swarm/SKILL.md", "Weighted 8.0; thumbnail, title, trailer at 8; no item under 6; zero blockers.", ["REVIEW_SWARM.md"]),
    ("human-review", "9 Review", "agent", "The single fresh-eyes reviewer of the rulebook (use this or the swarm).",
     "/human-review {project}", "docs/rules/12_REVIEW_GATE.md", "Same pass mark.", ["HUMAN_REVIEW.md"]),
    ("upload-check", "11 Upload sheet", "tool", "Check the description, chapters, tags, hashtags, credits, thumbnail size and subtitle files.",
     "{py} tools/upload_check.py {project}", "docs/rules/08_DESCRIPTION_AND_METADATA.md", "No FAIL.", []),
    ("upload", "12 Upload", "agent", "Upload at the visibility the owner chose. Never without the owner's word for this video.",
     "/upload-video {project}", "docs/rules/11_PUBLISHING_AND_SCHEDULE.md", "Owner said post; not a duplicate; not paused.", ["POSTED.md"]),
    ("post", "12 Upload", "agent", "Community posts for this video: a teaser one or two days before, the post on the day, an optional poll. Drafted here, posted by the owner.",
     "/community-post {project}", "docs/rules/10_COMMENTS_AND_COMMUNITY.md 10.10", "FACT_CHECK passed; at most 3 posts in 7 days; the teaser is 3 to 5 finished images, never text alone.", ["post/POST_teaser.md"]),
    ("post-check", "12 Upload", "tool", "Check one drafted post against rule 10.10 and write the sheet the owner posts from. Pass: --kind teaser|launch|poll.",
     "{py} tools/community_post.py check {project} {args}", "docs/rules/10_COMMENTS_AND_COMMUNITY.md 10.10", "No FAIL.", ["post/"]),
    ("kpis", "13 Feedback", "tool", "Read the channel's public numbers.",
     "{py} tools/channel_kpis.py", "docs/rules/11_PUBLISHING_AND_SCHEDULE.md 11.4", "Nothing is changed from early numbers.", ["research/feedback/"]),
]
BY = {s[0]: s for s in STEPS}


def fill(text, project, args):
    slug = Path(project).name if project else "<slug>"
    return (text.replace("{py}", PY).replace("{project}", f'"{project}"' if project else "projects/<slug>")
            .replace("{slug}", slug).replace("{args}", " ".join(f'"{a}"' for a in args)))


def cmd_list():
    phase = None
    for name, ph, kind, what, *_ in STEPS:
        if ph != phase:
            phase = ph; print(f"\n{ph}")
        print(f"  {name:<16} {kind:<6} {what}")
    print("\nRun one:  python pipeline.py run <step> projects/<slug>      Details:  python pipeline.py show <step>")


def cmd_show(name):
    if name not in BY:
        sys.exit(f"no step called {name!r}. See: python pipeline.py list")
    n, ph, kind, what, cmd, rule, gate, outs = BY[name]
    print(f"{n}  ({ph}, {kind} step)\n\n{what}\n")
    print(("Command:  " if kind == "tool" else "Prompt for Claude Code:  ") + fill(cmd, None, ["<arguments>"] if "{args}" in cmd else []))
    print(f"Rule:     {rule}\nGate:     {gate}\nLeaves:   {', '.join(outs) or 'a printed report'}")


def cmd_run(name, rest):
    if name not in BY:
        sys.exit(f"no step called {name!r}. See: python pipeline.py list")
    n, ph, kind, what, cmd, rule, gate, outs = BY[name]
    use_agent = "--agent" in rest
    rest = [a for a in rest if a != "--agent"]
    project = None
    if "{project}" in cmd:
        if not rest:
            sys.exit(f"{n} needs a project folder: python pipeline.py run {n} projects/<slug>")
        project, rest = str(Path(rest[0]).resolve()), rest[1:]
        if not Path(project).is_dir():
            sys.exit(f"project folder not found: {project}")
    if "{args}" in cmd and not rest:
        sys.exit(f"{n} needs arguments. See: python pipeline.py show {n}")
    line = fill(cmd, project, rest) + ("" if "{args}" in cmd or not rest else " " + " ".join(rest))
    print(f"[{n}] {what}\n[{n}] gate: {gate}")
    if kind == "tool":
        print(f"[{n}] $ {line}\n")
        code = subprocess.run(line, shell=True, cwd=ROOT).returncode
        print(f"\n[{n}] {'done' if code == 0 else 'FAILED (exit ' + str(code) + ')'}. Leaves: {', '.join(outs) or 'the report above'}")
        sys.exit(code)
    if use_agent:
        if not shutil.which("claude"):
            sys.exit("the `claude` command is not installed. Open Claude Code in this folder and type the prompt below.\n\n  " + line)
        sys.exit(subprocess.run(["claude", "-p", line], cwd=ROOT).returncode)
    print(f"\nThis is an agent step. Open Claude Code in this folder and type:\n\n  {line}\n\nOr let this script start it:  python pipeline.py run {n} {'projects/<slug> ' if project else ''}--agent")


def cmd_status(project):
    p = Path(project).resolve()
    if not p.is_dir():
        sys.exit(f"project folder not found: {p}")
    slug = p.name
    print(f"{slug}\n")
    for name, ph, kind, what, cmd, rule, gate, outs in STEPS:
        mine = [o.replace("{slug}", slug) for o in outs if not o.startswith("research/")]
        if not mine:
            continue
        have = [o for o in mine if (p / o).exists()]
        mark = "done   " if len(have) == len(mine) else ("partly " if have else "-      ")
        print(f"  {mark} {name:<16} {', '.join(mine)}")
    rs = p / "output/RUN_SUMMARY.json"
    if rs.exists():
        j = json.loads(rs.read_text())
        print(f"\n  build checks: {'ALL PASSED' if j.get('pass') else 'SOME FAILED'}")


def seats():
    return {f.stem: f for f in sorted((ROOT / "agents").glob("*.md"))}


def groups():
    cfg = json.loads((ROOT / "config/swarm.json").read_text())
    r = cfg["review_swarm"]
    return {"topic-swarm": cfg["topic_swarm"]["seats"], "review-swarm": r["critics"] + r["checkers"] + r["viewers"], "both": ["swarm-chair"]}


def cmd_swarm(rest):
    s = seats()
    if not rest or rest[0] == "list":
        for group, names in groups().items():
            print(f"\n{group}" + ("" if group == "both" else f"  (skill: /{group})"))
            for name in names:
                if name in s:
                    f = s[name]
                    desc = next((l[13:].strip('"') for l in f.read_text().split("\n") if l.startswith("description: ")), "")
                    print(f"  {name:<28} {desc.split('. ', 2)[1] if desc.count('. ') > 1 else desc}")
        print("\nRead one:  python pipeline.py swarm show <seat>     Settings: config/swarm.json")
        return
    if rest[0] == "show" and len(rest) > 1:
        if rest[1] not in s:
            sys.exit(f"no seat called {rest[1]!r}. See: python pipeline.py swarm list")
        print(s[rest[1]].read_text())
        return
    sys.exit("usage: python pipeline.py swarm list | swarm show <seat>")


def cmd_doctor():
    rows = [("ffmpeg", bool(shutil.which("ffmpeg")), "brew install ffmpeg"),
            ("node and npm", bool(shutil.which("node") and shutil.which("npm")), "brew install node"),
            ("Python environment (.venv)", (ROOT / ".venv/bin/python").exists(), "./setup.sh"),
            ("Remotion packages", (ROOT / "remotion/node_modules").exists(), "cd remotion && npm install"),
            ("voice model (Kokoro)", (ROOT / "models/kokoro-v1.0.onnx").exists(), "./setup.sh"),
            ("private settings file (.env)", (ROOT / ".env").exists(), "cp config/env.example .env"),
            ("skills installed in .claude/skills", (ROOT / ".claude/skills/topic-swarm").exists(), "./setup.sh"),
            ("swarm seats installed in .claude/agents", (ROOT / ".claude/agents/click-judge.md").exists(), "./setup.sh"),
            ("Claude Code CLI (for agent steps)", bool(shutil.which("claude")), "https://code.claude.com/docs")]
    for name, ok, fix in rows:
        print(f"  {'ok     ' if ok else 'MISSING'} {name}" + ("" if ok else f"   ->  {fix}"))
    sys.exit(0 if all(r[1] for r in rows[:3]) else 1)


if __name__ == "__main__":
    a = sys.argv[1:]
    if not a or a[0] in ("-h", "--help", "help"):
        print(__doc__)
    elif a[0] == "list":
        cmd_list()
    elif a[0] == "show" and len(a) > 1:
        cmd_show(a[1])
    elif a[0] == "run" and len(a) > 1:
        cmd_run(a[1], a[2:])
    elif a[0] == "status" and len(a) > 1:
        cmd_status(a[1])
    elif a[0] == "swarm":
        cmd_swarm(a[1:])
    elif a[0] == "doctor":
        cmd_doctor()
    else:
        sys.exit(__doc__)
