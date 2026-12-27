#!/usr/bin/env python3
"""Finishing pass (owner request, 2026-12-22): makes a finished video look hand-made instead of computer-smooth.
  1. Stepped motion: the picture is held at 12 frames a second (the file stays 30 fps, so players and YouTube are happy).
  2. Moving paper grain over the whole picture at low strength, plus a slight soft vignette.
Sound, length and size are untouched. The original is never overwritten: the result is a new file.

Usage:
  .venv/bin/python tools/finish.py <video.mp4> [--out file.mp4] [--fps 12] [--grain 9] [--from 60 --secs 20]
  .venv/bin/python tools/finish.py compare <video.mp4> --from 60 --secs 20     # side by side: before | after
"""
import argparse, subprocess, sys
from pathlib import Path


def chain(fps=12, grain=9):
    # hold frames (stepped motion) -> back to 30 fps container rate -> moving grain -> vignette
    return f"fps={fps},fps=30,noise=alls={grain}:allf=t+u,vignette=PI/7"


def finish(src, out=None, fps=12, grain=9, start=None, secs=None):
    src = Path(src); out = Path(out) if out else src.with_name(src.stem + "_finished.mp4")
    if out.resolve() == src.resolve(): raise SystemExit("the finishing pass never overwrites its source")
    cut = (["-ss", str(start)] if start is not None else []) + (["-t", str(secs)] if secs else [])
    subprocess.run(["ffmpeg", "-v", "error", "-y", *cut, "-i", str(src), "-vf", chain(fps, grain), "-c:v", "libx264", "-preset", "medium",
                    "-crf", "17", "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", str(out)], check=True)
    return out


def compare(src, start=0, secs=20, fps=12, grain=9):
    src = Path(src); out = src.with_name(src.stem + "_before_after.mp4")
    lab = "null"  # this ffmpeg has no text filter: left is before, right is after
    fc = (f"[0:v]split[a][b];[a]{lab.format('BEFORE')}[l];[b]{chain(fps, grain)},{lab.format('AFTER')}[r];[l][r]hstack,scale=1920:-2[v]")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(start), "-t", str(secs), "-i", str(src), "-filter_complex", fc, "-map", "[v]", "-map", "0:a?",
                    "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", str(out)], check=True)
    return out


if __name__ == "__main__":
    a = sys.argv[1:]; cmp_ = bool(a) and a[0] == "compare"
    p = argparse.ArgumentParser(); p.add_argument("src"); p.add_argument("--out"); p.add_argument("--fps", type=int, default=12)
    p.add_argument("--grain", type=int, default=9); p.add_argument("--from", dest="start", type=float); p.add_argument("--secs", type=float)
    g = p.parse_args(a[1:] if cmp_ else a)
    print(compare(g.src, g.start or 0, g.secs or 20, g.fps, g.grain) if cmp_ else finish(g.src, g.out, g.fps, g.grain, g.start, g.secs))
