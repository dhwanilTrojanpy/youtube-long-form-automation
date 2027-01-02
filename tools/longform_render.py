#!/usr/bin/env python3
"""Remotion render in segments with resume (Your Channel long videos and Shorts).

A 20-minute 1920x1080 render in one go loses everything when it fails near the end. Here the video is rendered
as muted segments of about 3 minutes (`--frames=a-b`) into work/<...>/segments/, each checked for its exact frame
count and kept; a new run renders only the segments that are missing. The segments are joined without re-encoding
and the finished sound mix is added once at the end. The joined file is checked for the exact frame count.

  render_segments(comp, out_mp4, props_json, total_frames, fps, audio, seg_dir, seconds=180, log=print)

Progress: one line per segment in the log, and <seg_dir>/progress.json.
"""
import hashlib, json, os, subprocess, tempfile, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RM = ROOT / "remotion"


def frames_of(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-count_packets", "-show_entries", "stream=nb_read_packets",
                        "-of", "csv=p=0", str(path)], capture_output=True, text=True)
    try:
        return int(r.stdout.strip().split(",")[0])
    except Exception:
        return -1


def _key(comp, props_json):
    h = hashlib.md5(comp.encode() + Path(props_json).read_bytes())
    for f in [] if os.environ.get("LONGFORM_SEGMENT_IGNORE_SRC") == "1" else sorted((RM / "src").glob("*.ts*")):  # a changed component makes old segments stale
        h.update(f"{f.name}:{f.stat().st_mtime_ns}".encode())
    return h.hexdigest()[:10]


def render_segments(comp, out_mp4, props_json, total_frames, fps, audio, seg_dir, seconds=180, log=print):
    out_mp4, seg_dir = Path(out_mp4), Path(seg_dir)
    seg_dir.mkdir(parents=True, exist_ok=True)
    key = _key(comp, props_json)
    per = max(fps, int(round(seconds * fps)))
    n = max(1, -(-total_frames // per))
    if n > 1 and total_frames - (n - 1) * per < fps * 5:  # no tiny last segment
        n -= 1
    bounds = [(i * per, (total_frames if i == n - 1 else (i + 1) * per) - 1) for i in range(n)]
    for old in list(seg_dir.glob("seg_*.mp4")) + list(seg_dir.glob("list_*.txt")):  # segments of an earlier version of this video
        if not old.name.startswith((f"seg_{key}_", f"list_{key}")):
            old.unlink()
    files = [seg_dir / f"seg_{key}_{a:06d}_{b:06d}.mp4" for a, b in bounds]
    have = [f.exists() and frames_of(f) == b - a + 1 for f, (a, b) in zip(files, bounds)]
    log(f"render: {total_frames} frames ({total_frames / fps / 60:.1f} min) in {n} segments of about {per / fps:.0f} s; {sum(have)} already rendered")
    t0, made = time.time(), 0
    state = {"segments": n, "done": sum(have), "frames": total_frames, "status": "rendering"}

    def note(**kw):
        state.update(kw, updated=time.strftime("%Y-%m-%d %H:%M:%S")); (seg_dir / "progress.json").write_text(json.dumps(state, indent=1))
    note()
    conc = int(os.environ.get("REMOTION_CONCURRENCY", "4"))
    for i, (f, (a, b), ok) in enumerate(zip(files, bounds, have)):
        if ok:
            continue
        ts = time.time()
        for attempt in range(2):
            tmp = f.with_name(f.stem + ".part.mp4"); tmp.unlink(missing_ok=True)
            c = conc if attempt == 0 else max(1, conc // 2)
            cmd = ["npx", "remotion", "render", "src/index.ts", comp, str(tmp.resolve()), f"--props={Path(props_json).resolve()}", "--log=error", "--muted",
                   f"--frames={a}-{b}", f"--timeout={os.environ.get('RENDER_TIMEOUT', '120000')}", f"--concurrency={c}",
                   "--offthreadvideo-cache-size-in-bytes=1600000000"]  # by default half of the free memory: that ended in an out-of-memory kill on 31 December 2026
            # Remotion's bundle and half-made video go on the project disk: /tmp is a RAM disk with a per-user limit; when it is full (write error -122) FFmpeg quits (EPIPE)
            scratch = ROOT / ".cache/tmp"; scratch.mkdir(parents=True, exist_ok=True)
            with tempfile.TemporaryDirectory(prefix="r", dir=scratch, ignore_cleanup_errors=True) as td:
                rc = subprocess.run(cmd, cwd=RM, env=dict(os.environ, TMPDIR=td)).returncode
            got = frames_of(tmp) if tmp.exists() else -1
            if rc == 0 and got == b - a + 1:
                os.replace(tmp, f); break
            log(f"render: segment {i + 1}/{n} failed (exit {rc}, {got} of {b - a + 1} frames)" + ("; trying once more with half the render threads" if attempt == 0 else ""))
        else:
            note(status=f"failed at segment {i + 1}")
            raise RuntimeError(f"Remotion render failed at segment {i + 1} of {n} (frames {a}-{b}); the {sum(1 for x in files if x.exists())} finished segments are kept, run again to continue")
        made += 1
        done = sum(1 for x in files if x.exists())
        el = (time.time() - t0) / 60
        left = el / made * (n - done)
        note(done=done, minutes=round(el, 1), minutes_left=round(left, 1))
        log(f"render: segment {i + 1}/{n} done (frames {a}-{b}) in {(time.time() - ts) / 60:.1f} min; {done}/{n} ready, about {left:.0f} min left")
    # join without re-encoding, sound added once
    lst = seg_dir / f"list_{key}.txt"
    lst.write_text("".join(f"file '{str(f.resolve()).replace(chr(39), chr(39) + chr(92) + chr(39) + chr(39))}'\n" for f in files))
    tmp = out_mp4.with_name(out_mp4.stem + ".joining.mp4")
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(lst)]
    if audio and Path(audio).exists():
        cmd += ["-i", str(audio), "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-af", "apad", "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-t", f"{total_frames / fps:.6f}"]  # sound padded to the picture's exact length
    else:
        cmd += ["-map", "0:v:0", "-c:v", "copy"]
    cmd += ["-movflags", "+faststart", str(tmp)]
    subprocess.run(cmd, check=True)
    got = frames_of(tmp)
    if got != total_frames:
        tmp.unlink(missing_ok=True); note(status="join failed")
        raise RuntimeError(f"joined video has {got} frames, expected {total_frames}")
    os.replace(tmp, out_mp4)
    note(status="done", done=n)
    log(f"render: joined {n} segments into {out_mp4.name}: {got} frames, exact")
    # the segments stay until the video changes (a failed check after the join must not cost a new render);
    # LONGFORM_DROP_SEGMENTS=1 deletes them now
    if os.environ.get("LONGFORM_DROP_SEGMENTS") == "1":
        for f in files:
            f.unlink(missing_ok=True)
        lst.unlink(missing_ok=True)
    return out_mp4
