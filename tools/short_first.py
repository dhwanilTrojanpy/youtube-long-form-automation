#!/usr/bin/env python3
"""The daily Short comes first: a long job waits for it, and gives way to it, on a machine they share.

  .venv/bin/python tools/short_first.py status              is the Short using the machine now? (exit 0 = free, 1 = busy)
  .venv/bin/python tools/short_first.py wait                return once it is free (prints why it waits, once per reason)
  .venv/bin/python tools/short_first.py run -- <command>    run the command below the Short's priority (see "While it runs")

deploy/run_job.sh uses both when a job is started with --short-first: it waits BEFORE the job's time limit starts, so
waiting costs the job nothing and is not a failure, then runs the job through `run`.

The machine is busy with the Short when:
- a Short is being made right now: the Shorts repo's logs/locks/short-make.lock is held. This is read from the
  kernel's lock table and never by taking the lock, so it cannot get in the Short's way. A lock file left behind by a job
  that crashed is held by nobody, so it blocks nothing; or
- today's Short is not settled yet, between the hour its job starts and the cut-off hour: settled means
  queue/<today>/upload.json exists (queued or posted), a Short was put in the queue today for a later day, or
  queue/SKIP_<today> exists (a day without a Short). A weekday on which no Short is made never waits: see
  SHORT_FIRST_DAYS below.
Before the start hour the machine is free (a job that begins after midnight can use the night), and after the cut-off
the wait ends by itself, unless a Short is still being made at that minute.

While it runs: the command gets low processor and disk priority (nice 10, best-effort class 7), so a Short that starts
later is served first, and it is the one the system would stop first if memory ran out. If a Short is being made
and free memory falls under SHORT_FIRST_MIN_FREE_MB, the command's whole process group is paused (SIGSTOP) and is
continued (SIGCONT) when the Short is done. Nothing is killed: files on disk stay, and a paused program goes on from
where it was. A program that was waiting on a network answer while paused may see that call fail and has to retry it.

Settings (environment): SHORTS_REPO (default: ../youtube-shorts-automation beside this repo; if that folder does not
exist nothing ever waits), SHORT_FIRST_START (the hour the Short's job starts, default 06:00), SHORT_FIRST_CUTOFF
(default: `attempts.last_start` in that repo's config/shorts.json, else 21:00), SHORT_FIRST_DAYS (the weekdays a Short is
made, 0 = Monday, for example 6,1,4; default: `making.days` in that config, else the day before each of its
`posting.days`, else every day), SHORT_FIRST_MIN_FREE_MB (default 3000), SHORT_FIRST_POLL seconds (default 30).
"""
import datetime as dt, json, os, signal, subprocess, sys, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
_sleep = time.sleep          # the tests replace these
_now = dt.datetime.now


def shorts_repo():
    return Path(os.environ.get("SHORTS_REPO") or ROOT.parent / "youtube-shorts-automation")


def cutoff():
    v = os.environ.get("SHORT_FIRST_CUTOFF")
    if not v:
        try:
            v = json.loads((shorts_repo() / "config/shorts.json").read_text())["attempts"]["last_start"]
        except Exception:  # noqa: BLE001
            v = "21:00"
    h, m = map(int, v.split(":")); return h, m


def start():
    h, m = map(int, (os.environ.get("SHORT_FIRST_START") or "06:00").split(":")); return h, m


def make_days():
    """The weekdays (0 = Monday) on which a Short is made, or None for every day."""
    v = os.environ.get("SHORT_FIRST_DAYS")
    if v:
        return {int(x) % 7 for x in v.split(",") if x.strip()}
    try:
        c = json.loads((shorts_repo() / "config/shorts.json").read_text())
    except Exception:  # noqa: BLE001
        return None
    d = (c.get("making") or {}).get("days")
    if d is not None:
        return {int(x) % 7 for x in d}
    d = (c.get("posting") or {}).get("days")
    if d is not None:                              # a Short is made the day before it is posted
        return {(int(x) - 1) % 7 for x in d}
    return None


def queued_today(q, t):
    """True if a Short was put in the queue today, for whatever posting day."""
    try:
        return any(dt.date.fromtimestamp(f.stat().st_mtime) == t.date() for f in q.glob("*/upload.json"))
    except OSError:
        return False


def lock_held(path, table="/proc/locks"):
    """True if some live process holds a lock on this file. Reads the kernel's table; takes no lock itself."""
    try:
        st = os.stat(path); want = f"{os.major(st.st_dev):02x}:{os.minor(st.st_dev):02x}:{st.st_ino}"
        return any(want in line.split() for line in Path(table).read_text().splitlines())
    except OSError:
        return False


def making():
    return lock_held(shorts_repo() / "logs/locks/short-make.lock")


def busy(t=None):
    """(True or False, why)."""
    t = t or _now(); repo = shorts_repo()
    if not repo.is_dir():
        return False, "no Shorts repo on this machine"
    if making():
        return True, "a Short is being made"
    day = t.date().isoformat(); q = repo / "queue"
    if (q / day / "upload.json").exists():
        return False, "today's Short is queued or posted"
    if (q / f"SKIP_{day}").exists():
        return False, "today is marked as a day without a Short"
    days = make_days()
    if days is not None and t.weekday() not in days:
        return False, "no Short is made on this weekday"
    if queued_today(q, t):
        return False, "today's Short is queued for its posting day"
    if (t.hour, t.minute) < start():
        return False, "today's Short has not started yet"
    if (t.hour, t.minute) >= cutoff():
        return False, "today's Short is not settled, but its cut-off hour has passed"
    return True, "today's Short is not queued yet"


def wait(poll=None):
    poll = float(os.environ.get("SHORT_FIRST_POLL", 30)) if poll is None else poll
    said = None; start = time.time()
    while True:
        b, why = busy()
        if not b:
            print(f"{_now().isoformat(timespec='seconds')} short first: free ({why})" + (f" after waiting {int((time.time() - start) / 60)} min" if said else ""), flush=True)
            return
        if why != said:
            print(f"{_now().isoformat(timespec='seconds')} short first: waiting, {why}", flush=True); said = why
        _sleep(poll)


def free_mb(meminfo="/proc/meminfo"):
    try:
        for line in Path(meminfo).read_text().splitlines():
            if line.startswith("MemAvailable:"):
                return int(line.split()[1]) // 1024
    except OSError:
        pass
    return None


def _low_priority():
    os.setsid()                                   # its own process group, so that all of it can be paused together
    try:
        os.nice(10)
    except OSError:
        pass
    try:
        Path("/proc/self/oom_score_adj").write_text("500")   # if memory runs out, the system stops this job before the Short
    except OSError:
        pass


def run(cmd, poll=None, min_free=None):
    poll = float(os.environ.get("SHORT_FIRST_POLL", 30)) if poll is None else poll
    min_free = int(os.environ.get("SHORT_FIRST_MIN_FREE_MB", 3000)) if min_free is None else min_free
    if subprocess.run(["sh", "-c", "command -v ionice"], capture_output=True).returncode == 0:
        cmd = ["ionice", "-c", "2", "-n", "7"] + list(cmd)
    p = subprocess.Popen(cmd, preexec_fn=_low_priority)
    paused = False

    def group(sig):
        try:
            os.killpg(p.pid, sig)
        except (ProcessLookupError, PermissionError):
            pass

    def stop(sig, _frame):                        # the time limit or the operator ends this run: wake it, then pass it on
        group(signal.SIGCONT); group(sig); signal.alarm(45)
    signal.signal(signal.SIGTERM, stop); signal.signal(signal.SIGINT, stop)
    signal.signal(signal.SIGALRM, lambda *_: group(signal.SIGKILL))      # it ignored the request for 45 seconds

    say = lambda m: print(f"{_now().isoformat(timespec='seconds')} short first: {m}", flush=True)
    while p.poll() is None:
        short = making(); mb = free_mb()
        if not paused and short and mb is not None and mb < min_free:
            group(signal.SIGSTOP); paused = True; say(f"paused this job: a Short is being made and only {mb} MB of memory is free")
        elif paused and not short:
            group(signal.SIGCONT); paused = False; say("the Short is done: this job goes on")
        _sleep(poll)
    if paused:
        group(signal.SIGCONT)
    return p.returncode if p.returncode >= 0 else 128 - p.returncode


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[:1] == ["status"]:
        b, why = busy(); print(("busy: " if b else "free: ") + why); sys.exit(1 if b else 0)
    elif a[:1] == ["wait"]:
        wait()
    elif a[:2] == ["run", "--"] and len(a) > 2:
        sys.exit(run(a[2:]))
    else:
        sys.exit(__doc__)
