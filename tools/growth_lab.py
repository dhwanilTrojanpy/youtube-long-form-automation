#!/usr/bin/env python3
"""Growth lab: the system's memory for learning and comparing. Every video tests one thing on purpose; results are
compared with our own history AND with the best channels in the niche; confirmed lessons are written into the
playbook so every next script, title and thumbnail uses them.

  .venv/bin/python tools/growth_lab.py plan <channel> "<hypothesis>" <variable> "<A>" "<B>"   open an experiment
  .venv/bin/python tools/growth_lab.py result <exp_id> <winner A|B|none> "<numbers / evidence>"  close it
  .venv/bin/python tools/growth_lab.py compare <channel>                                       us vs the best + growing channels
  .venv/bin/python tools/growth_lab.py lessons                                                 rewrite the "Learned rules" in config/playbook.md

Variables we test (one per video): topic angle, title style, thumbnail layout, hook type, length, pacing (wpm),
re-hook frequency, music mood, posting hour, Shorts-first vs long-first, series vs single. Voice is never tested
(it is locked per channel). A lesson counts as confirmed after it wins 2 experiments or one Test & Compare with a
clear "Winner" label.
"""
import datetime as dt, json, re, sqlite3, statistics as st, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DB = ROOT / "data" / "kpis.db"


def db():
    c = sqlite3.connect(DB)
    c.executescript("""create table if not exists experiments (id integer primary key autoincrement, channel text, opened text,
        hypothesis text, variable text, a text, b text, closed text, winner text, evidence text);""")
    return c


def plan(channel, hyp, var, a, b):
    c = db(); cur = c.execute("insert into experiments (channel, opened, hypothesis, variable, a, b) values (?,?,?,?,?,?)",
                              (channel, dt.date.today().isoformat(), hyp, var, a, b)); c.commit()
    print("experiment", cur.lastrowid)


def result(eid, winner, evidence):
    c = db(); c.execute("update experiments set closed=?, winner=?, evidence=? where id=?", (dt.date.today().isoformat(), winner, evidence, int(eid))); c.commit()
    lessons()


def compare(channel):
    cfg = json.loads((ROOT / f"config/channels/{channel}.json").read_text())
    niche = cfg["niche_key"]; c = db()
    own = c.execute("select views, likes, comments, duration, upload_ts from videos where kind='own' and niche=?", (niche,)).fetchall()
    intel = ROOT / f"research/channels/intel_{niche}.json"
    bench = json.loads(intel.read_text()) if intel.exists() else {"best": [], "growing": []}
    bp = ROOT / f"research/scripts/blueprint_{niche}.json"
    blue = json.loads(bp.read_text()) if bp.exists() else {}
    lines = [f"# {cfg['channel_name']} vs the best ({dt.date.today()})", ""]
    if own:
        lines.append(f"Our median views: {st.median([o[0] or 0 for o in own]):,.0f} over {len(own)} videos")
    else:
        lines.append("No published videos yet: comparing plans with benchmarks only.")
    if bench["best"]:
        lines.append(f"Best channels' median recent views: {st.median([b['recent_median'] for b in bench['best']]):,.0f}")
    if bench["growing"]:
        lines.append(f"Growing channels' median recent views: {st.median([b['recent_median'] for b in bench['growing']]):,.0f} "
                     f"(momentum {st.median([b['momentum'] for b in bench['growing']]):.2f}x)")
    if blue:
        lines.append(f"Winners' script pace: {blue['winners']['wpm']} wpm, re-hook every {round(1 / max(0.1, blue['winners']['rehooks_pm']), 1)} min, "
                     f"{blue['winners']['minutes']} min long")
    open_ = c.execute("select id, hypothesis, variable from experiments where channel=? and closed is null", (channel,)).fetchall()
    lines += ["", "Open experiments:"] + [f"- #{i} {v}: {h}" for i, h, v in open_] or ["- none"]
    out = ROOT / f"research/runs/compare_{channel}.md"; out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text("\n".join(lines)); print("\n".join(lines))


def lessons():
    c = db()
    rows = c.execute("select variable, a, b, winner, evidence, closed, channel from experiments where closed is not null and winner in ('A','B')").fetchall()
    wins = {}
    for var, a, b, w, ev, closed, ch in rows:
        key = (ch, var, a if w == "A" else b)
        wins.setdefault(key, []).append((closed, ev))
    learned = [f"- [{ch}] {var}: **{val}** won {len(v)}x (last {v[-1][0]}: {v[-1][1]})" + ("" if len(v) >= 2 or "Winner" in v[-1][1] else " (needs one more win)")
               for (ch, var, val), v in sorted(wins.items())]
    pb = ROOT / "config/playbook.md"; text = pb.read_text() if pb.exists() else "# Playbook\n"
    block = "## Learned rules (written by growth_lab.py)\n" + ("\n".join(learned) if learned else "- none yet") + "\n"
    text = re.sub(r"## Learned rules \(written by growth_lab.py\)\n(?:- .*\n)*", "", text).rstrip() + "\n\n" + block
    pb.write_text(text); print(block)


if __name__ == "__main__":
    a = sys.argv[1:]
    {"plan": lambda: plan(*a[1:6]), "result": lambda: result(*a[1:4]), "compare": lambda: compare(a[1]), "lessons": lessons}[a[0]]()
