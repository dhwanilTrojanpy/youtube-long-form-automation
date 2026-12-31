"""Tests for tools/short_first.py (Linux only: it reads /proc). Run:  .venv/bin/python tests/test_short_first.py"""
import datetime as dt, os, signal, subprocess, sys, tempfile, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import short_first as F  # noqa: E402

HOLD = "import fcntl,sys,time; f=open(sys.argv[1],'a'); fcntl.flock(f,fcntl.LOCK_EX); print('held',flush=True); time.sleep(600)"


def repo():
    tmp = Path(tempfile.mkdtemp()) / "shorts"; (tmp / "logs/locks").mkdir(parents=True); (tmp / "queue").mkdir()
    (tmp / "logs/locks/short-make.lock").touch()            # left behind by an earlier run, held by nobody
    os.environ["SHORTS_REPO"] = str(tmp); os.environ["SHORT_FIRST_CUTOFF"] = "21:00"
    return tmp


def at(h, m=0):
    return dt.datetime(2026, 12, 29, h, m)


def hold(tmp):
    p = subprocess.Popen([sys.executable, "-c", HOLD, str(tmp / "logs/locks/short-make.lock")], stdout=subprocess.PIPE, text=True)
    assert p.stdout.readline().strip() == "held"
    return p


def state(pid):
    return Path(f"/proc/{pid}/stat").read_text().rsplit(")", 1)[1].split()[0]


def test_waits_while_todays_short_is_not_queued_and_stops_waiting_when_it_is():
    tmp = repo()
    assert F.busy(at(11)) == (True, "today's Short is not queued yet")
    (tmp / "queue/2026-12-29").mkdir(); (tmp / "queue/2026-12-29/upload.json").write_text("{}")
    assert F.busy(at(11)) == (False, "today's Short is queued or posted")


def test_a_skipped_day_and_the_cut_off_end_the_wait():
    tmp = repo()
    assert F.busy(at(20, 59))[0] and not F.busy(at(21))[0]
    (tmp / "queue/SKIP_2026-12-29").touch()
    assert F.busy(at(11)) == (False, "today is marked as a day without a Short")


def test_a_weekday_without_a_short_never_waits():
    tmp = repo(); (tmp / "config").mkdir()                  # 2026-12-29 is a Tuesday (1), 2026-12-31 a Thursday (3)
    (tmp / "config/shorts.json").write_text('{"posting": {"days": [0, 2, 5]}}')
    assert F.busy(at(11)) == (True, "today's Short is not queued yet")           # made the day before a posting day
    assert F.busy(dt.datetime(2026, 12, 31, 11)) == (False, "no Short is made on this weekday")
    (tmp / "config/shorts.json").write_text('{"posting": {"days": [0, 2, 5]}, "making": {"days": [3]}}')
    assert F.busy(dt.datetime(2026, 12, 31, 11))[0] and not F.busy(at(11))[0]
    os.environ["SHORT_FIRST_DAYS"] = "1"
    try:
        assert F.busy(at(11))[0] and not F.busy(dt.datetime(2026, 12, 31, 11))[0]
    finally:
        del os.environ["SHORT_FIRST_DAYS"]


def test_a_short_queued_today_for_a_later_day_ends_the_wait():
    tmp = repo(); now = dt.datetime.now().replace(hour=11, minute=0)
    assert F.busy(now)[0]
    (tmp / "queue/2099-01-01").mkdir(); (tmp / "queue/2099-01-01/upload.json").write_text("{}")
    assert F.busy(now) == (False, "today's Short is queued for its posting day")


def test_the_night_before_the_shorts_start_hour_is_free():
    tmp = repo()
    assert F.busy(at(0, 15)) == (False, "today's Short has not started yet") and not F.busy(at(5, 59))[0]
    assert F.busy(at(6))[0]                                 # from its start hour the unsettled Short holds heavy work back
    p = hold(tmp)
    try:
        assert F.busy(at(0, 15)) == (True, "a Short is being made")      # a late Short still running after midnight comes first
    finally:
        p.kill(); p.wait()


def test_a_short_being_made_keeps_it_waiting_even_when_queued_or_late():
    tmp = repo(); (tmp / "queue/SKIP_2026-12-29").touch()
    p = hold(tmp)
    try:
        assert F.busy(at(11)) == (True, "a Short is being made") and F.busy(at(23))[0]
    finally:
        p.kill(); p.wait()


def test_a_stale_lock_blocks_nothing():
    tmp = repo(); (tmp / "queue/SKIP_2026-12-29").touch()
    p = hold(tmp); assert F.making()
    p.send_signal(signal.SIGKILL); p.wait()                # the job crashed without cleaning up; the lock file is still there
    assert (tmp / "logs/locks/short-make.lock").exists() and not F.making() and not F.busy(at(11))[0]


def test_reading_the_lock_never_takes_it():
    tmp = repo(); F.making(); F.busy(at(11))
    import fcntl
    with open(tmp / "logs/locks/short-make.lock", "a") as f:
        fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)       # the Short's own job can still take it at once


def test_no_shorts_repo_means_no_waiting():
    os.environ["SHORTS_REPO"] = "/nonexistent/shorts"
    assert F.busy(at(11)) == (False, "no Shorts repo on this machine")


def test_wait_returns_when_the_short_is_queued():
    tmp = repo(); n = []
    def nap(_s):
        n.append(1)
        if len(n) == 3:
            (tmp / "queue" / dt.date.today().isoformat()).mkdir(); (tmp / "queue" / dt.date.today().isoformat() / "upload.json").write_text("{}")
    old, F._sleep = F._sleep, nap; os.environ["SHORT_FIRST_CUTOFF"] = "23:59"
    try:
        if not F.busy()[0]:
            return                                          # run before the start hour or in the day's last minute: nothing to wait for
        F.wait(poll=0)
    finally:
        F._sleep = old
    assert len(n) == 3


def test_a_running_job_is_paused_under_memory_pressure_and_resumes_after_the_short():
    tmp = repo(); (tmp / "queue/SKIP_2026-12-29").touch()
    seen = []; holder = hold(tmp); pidfile = tmp / "pid"
    old_free, old_sleep = F.free_mb, F._sleep
    F.free_mb = lambda: 500                                 # pretend memory is nearly gone
    def nap(_s):
        time.sleep(0.2)
        if pidfile.exists() and pidfile.read_text().strip():
            pid = int(pidfile.read_text()); seen.append(state(pid))
            if seen[-1] == "T" and holder.poll() is None:
                holder.kill(); holder.wait()                # the Short finishes
    F._sleep = nap
    try:
        code = F.run(["sh", "-c", f"echo $$ > {pidfile}; sleep 2; exit 7"], poll=0, min_free=3000)
    finally:
        F.free_mb, F._sleep = old_free, old_sleep
        if holder.poll() is None:
            holder.kill()
    assert "T" in seen, seen                               # it was stopped ...
    assert code == 7                                       # ... and it finished by itself with its own exit code: not killed


def test_a_job_is_left_alone_when_memory_is_fine_or_no_short_is_being_made():
    tmp = repo(); (tmp / "queue/SKIP_2026-12-29").touch()
    old = F.free_mb; F.free_mb = lambda: 500
    try:
        assert F.run(["sh", "-c", "exit 0"], poll=0.05) == 0       # low memory but no Short: no pause
    finally:
        F.free_mb = old
    assert F.run(["sh", "-c", "exit 3"], poll=0.05) == 3


if __name__ == "__main__":
    n = 0
    for k, f in sorted(globals().items()):
        if k.startswith("test_") and callable(f):
            f(); n += 1; print("ok", k)
    print(n, "tests passed")
