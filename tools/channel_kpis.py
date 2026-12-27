#!/usr/bin/env python3
"""Track our own channels' public KPIs over time (no key needed).

  .venv/bin/python tools/channel_kpis.py                 every channel in config/channels/ that has a channel_url
  .venv/bin/python tools/channel_kpis.py --channel second-channel
  .venv/bin/python tools/channel_kpis.py https://www.youtube.com/@Handle   one URL (old way)
  add --comments 30 to also save the newest comments of each video

Appends one row per video to research/my_kpis.csv (with a `channel` column) and
prints a table: views, views gained since the last run (and per hour when the last
run has a time), views/day, like %, comment %. Each row has the date (`snapshot`)
and the time (`snapshot_at`), so several runs a day can be told apart. New comment text goes to
research/my_comments.jsonl (each comment once). A channel with no channel_url is
skipped with a message. (CTR and retention are private: YouTube Studio > Analytics.)
"""
import argparse, csv, datetime as dt, json, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

ROOT = Path(__file__).resolve().parent.parent
CSV = ROOT / "research/my_kpis.csv"
COMMENTS = ROOT / "research/my_comments.jsonl"
FIELDS = ["snapshot", "channel", "format", "id", "title", "subs", "views", "likes", "comments", "duration",
          "age_days", "views_per_day", "outlier", "like_rate", "comment_rate", "url", "snapshot_at"]


def targets(args):
    """[(channel key, url, niche_key)] to collect, plus the keys skipped for lack of a URL."""
    if args.url:
        return [(args.channel or "manual", args.url.rstrip("/"), None)], []
    out, skipped = [], []
    for p in sorted((ROOT / "config/channels").glob("*.json")):
        if args.channel and p.stem != args.channel:
            continue
        cfg = json.loads(p.read_text())
        url = (cfg.get("channel_url") or "").strip().rstrip("/")
        (out if url else skipped).append((p.stem, url, cfg.get("niche_key")))
    return out, [k for k, _, _ in skipped]


def last_seen(path=None):
    """{video id: (views, snapshot_at or None)} from the newest saved row of each video."""
    path = path or CSV
    out = {}
    if path.exists():
        with open(path, newline="") as f:
            for r in csv.DictReader(f):
                try:
                    out[r["id"]] = (int(float(r["views"])), r.get("snapshot_at") or None)
                except (KeyError, TypeError, ValueError):
                    continue
    return out


def gain(r, prev, now):
    """Text for the 'since last run' column: '+144' or '+144 (24.0/h)'."""
    if r["id"] not in prev:
        return "new"
    views, at = prev[r["id"]]
    d = r["views"] - views
    txt = f"{d:+,}"
    if at:
        try:
            hours = (now - dt.datetime.fromisoformat(at)).total_seconds() / 3600
        except ValueError:
            hours = 0
        if hours >= 0.25:
            txt += f" ({d / hours:.1f}/h)"
    return txt


def collect(key, url, today, now=None):
    from research import details, kpis, ydl
    stamp = (now or dt.datetime.now()).isoformat(timespec="minutes")
    rows = []
    for tab in ("/videos", "/shorts"):
        with ydl({"extract_flat": True, "playlistend": 50}) as y:
            info = y.extract_info(url + tab, download=False) or {}
        for e in info.get("entries") or []:
            d = details(e["id"]) if e and e.get("id") else None
            if d:
                r = kpis(d, today)
                r.update(format="short" if tab == "/shorts" else "long", snapshot=str(today), snapshot_at=stamp, channel=key)
                rows.append(r)
    return rows


def save_rows(rows, path=None):
    path = path or CSV
    old = []
    if path.exists():
        with open(path, newline="") as f:
            rd = csv.DictReader(f); old = list(rd)
            if rd.fieldnames == FIELDS:
                old = None  # same layout: just append
    with open(path, "a" if old is None else "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS, extrasaction="ignore", restval="")
        if old is not None:
            w.writeheader(); w.writerows(old)  # old layout (no channel column) rewritten once
        w.writerows(rows)


def new_comments(key, rows, n, path=None):
    """Fetch the newest n comments per video; return only those not saved before."""
    from research import ydl
    path = path or COMMENTS
    seen = set()
    if path.exists():
        seen = {json.loads(l)["comment_id"] for l in path.read_text().splitlines() if l.strip()}
    fresh = []
    for r in rows:
        if not r["comments"]:
            continue
        opts = {"getcomments": True, "extractor_args": {"youtube": {"max_comments": [str(n)], "comment_sort": ["new"]}}}
        with ydl(opts) as y:
            d = y.extract_info(r["url"], download=False) or {}
        for c in d.get("comments") or []:
            if c.get("id") and c["id"] not in seen:
                seen.add(c["id"])
                fresh.append({"comment_id": c["id"], "channel": key, "video_id": r["id"], "video": r["title"],
                              "likes": c.get("like_count") or 0, "seen": r["snapshot"], "text": c.get("text") or ""})
    if fresh:
        with open(path, "a") as f:
            for c in fresh:
                f.write(json.dumps(c, ensure_ascii=False) + "\n")
    return fresh


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("url", nargs="?", help="one channel URL (default: every channel in config/channels/)")
    ap.add_argument("--channel", help="only this channel key, e.g. second-channel")
    ap.add_argument("--comments", type=int, default=0, metavar="N", help="also save the newest N comments per video")
    args = ap.parse_args()
    todo, skipped = targets(args)
    for k in skipped:
        print(f"[{k}] no channel_url in config/channels/{k}.json: skipped (add it after the first upload)")
    if not todo:
        print("No channel to collect."); return 0
    from research import keep_awake
    keep_awake()  # the Mac must not sleep in the middle of the requests
    now = dt.datetime.now(); today = now.date(); total = 0
    prev = last_seen()
    for key, url, niche in todo:
        rows = collect(key, url, today, now)
        if not rows:
            print(f"[{key}] no videos found (new channel or wrong URL): {url}"); continue
        save_rows(rows); total += len(rows)
        print(f"\n[{key}] {len(rows)} videos" + (f" · niche {niche}" if niche else ""))
        print(f"{'format':6} {'views':>9} {'since last run':>18} {'v/day':>8} {'like%':>6} {'cmt%':>6}  title")
        for r in sorted(rows, key=lambda r: -r["views_per_day"]):
            print(f"{r['format']:6} {r['views']:>9,} {gain(r, prev, now):>18} {r['views_per_day']:>8,} {r['like_rate']:>6} {r['comment_rate']:>6}  {(r['title'] or '')[:60]}")
        if args.comments:
            fresh = new_comments(key, rows, args.comments)
            print(f"[{key}] {len(fresh)} new comments saved to research/my_comments.jsonl")
            for c in fresh[:20]:
                print(f"  ({c['likes']} likes) {c['text'][:160]!r}")
    print(f"\n{total} rows added to research/my_kpis.csv")
    return 0


if __name__ == "__main__":
    sys.exit(main())
