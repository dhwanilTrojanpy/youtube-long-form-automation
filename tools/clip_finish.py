"""Finish a model-made clip for the video: slow it down with in-between frames, enlarge to 1920x1080, then play it forward and back
so the shot can run about 13 seconds without a visible loop.

  .venv/bin/python tools/clip_finish.py projects/<slug>/clips            # every raw_<name>.mp4 becomes <name>.mp4
"""
import subprocess
import sys
from pathlib import Path

SLOW = 2.4  # 2.7 s of model output becomes about 6.5 s


def finish(raw: Path, out: Path):
    tmp = out.with_suffix(".fwd.mp4")
    vf = (f"setpts={SLOW}*PTS,minterpolate=fps=30:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1,"
          "scale=1920:1080:force_original_aspect_ratio=increase:flags=lanczos,crop=1920:1080,unsharp=5:5:0.5:5:5:0.0")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(raw), "-vf", vf, "-r", "30", "-an", "-c:v", "libx264", "-crf", "15",
                    "-pix_fmt", "yuv420p", str(tmp)], check=True)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(tmp), "-filter_complex",
                    "[0:v]split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1[v]", "-map", "[v]", "-r", "30", "-c:v", "libx264", "-crf", "16",
                    "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(out)], check=True)
    tmp.unlink()


if __name__ == "__main__":
    d = Path(sys.argv[1])
    for raw in sorted(d.glob("raw_*.mp4")):
        out = d / raw.name[4:]
        if not out.exists() or out.stat().st_mtime < raw.stat().st_mtime:
            finish(raw, out)
            print("[clip]", out.name, flush=True)
