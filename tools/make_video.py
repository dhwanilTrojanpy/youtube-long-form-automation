#!/usr/bin/env python3
"""One command: script.json -> upload-ready long video (+ Short only when shorts_enabled is on) + thumbnails + metadata.

  .venv/bin/python tools/make_video.py projects/<slug>            # both formats
  .venv/bin/python tools/make_video.py projects/<slug> --only short
  .venv/bin/python tools/make_video.py projects/<slug> --preview  # first ~60 s only, fast check

Reads projects/<slug>/script.json (written by the make-video skill; schema in
tools/script_schema.json). Writes everything to projects/<slug>/output/.
"""
import argparse, hashlib, json, os, shutil, subprocess, sys, time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import compliance, media, music, render, tts, qa, longform  # noqa: E402
try:
    import motion  # noqa: E402
except ImportError:  # the older map-and-panel engine is not in this repo; the collage engine (tools/longform.py) does not use it
    class motion:  # noqa: N801
        EXTRA_CREDITS = []
        available = staticmethod(lambda: False)

ROOT = Path(__file__).resolve().parent.parent


def log(*a):
    print("[make]", *a, flush=True)


def fmt_ts(sec):
    sec = int(sec); h, m, s = sec // 3600, sec % 3600 // 60, sec % 60
    return f"{h}:{m:02d}:{s:02d}" if h else f"{m}:{s:02d}"


def tts_voices():
    return {"bm_george", "am_michael", "am_onyx", "bm_lewis", "af_heart", "am_adam", "bm_daniel", "bm_fable", "af_bella"}


def contact_sheet(scenes, scene_paths, path, cols=6, tw=320, th=180):
    """One image showing every picture used, labelled with scene number and search words,
    so a person (or Claude) can spot wrong pictures in seconds."""
    from PIL import Image, ImageDraw, ImageOps
    tiles = [(si, sc["visuals"][vi], p) for si, (sc, ps) in enumerate(zip(scenes, scene_paths)) for vi, p in enumerate(ps)]
    rows = (len(tiles) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * tw, rows * (th + 30)), (20, 20, 20))
    d = ImageDraw.Draw(sheet)
    for i, (si, spec, p) in enumerate(tiles):
        x, y = (i % cols) * tw, (i // cols) * (th + 30)
        try:
            sheet.paste(ImageOps.fit(Image.open(p).convert("RGB"), (tw - 4, th - 4)), (x + 2, y + 2))
        except Exception:
            pass
        d.text((x + 4, y + th + 4), f"S{si+1}: {(spec.get('search') or spec.get('prompt') or '')[:44]}", fill=(255, 230, 120))
    sheet.save(path, quality=80)


def validate(script, fmts):
    errs = []
    if longform.is_collage(script):  # Your Channel: scenes may be silent (a clip speaks, the title holds); longform.py checks the rest
        if not (script.get("long") or {}).get("scenes"):
            raise SystemExit("script.json problems:\n  - long: no scenes")
        return
    for k in ["title"] + list(fmts):
        if k not in script:
            errs.append(f"missing '{k}'")
    for fmt in fmts:
        if not (script.get(fmt) or {}).get("scenes"):
            errs.append(f"{fmt}: no scenes")
        for i, sc in enumerate((script.get(fmt) or {}).get("scenes", [])):
            if not sc.get("narration", "").strip():
                errs.append(f"{fmt} scene {i}: empty narration")
            if not sc.get("visuals"):
                errs.append(f"{fmt} scene {i}: no visuals")
    if "short" in fmts:
        for k, ex in enumerate(script.get("extra_shorts", []), 2):
            if not ex.get("scenes") or any(not sc.get("narration") or not sc.get("visuals") for sc in ex["scenes"]):
                errs.append(f"extra short {k}: every scene needs narration and visuals")
    if errs:
        raise SystemExit("script.json problems:\n  - " + "\n  - ".join(errs))


def build(project, fmt, script, cfg, preview=False, part=None, tag=""):
    preview = preview or "--frames" in sys.argv  # partial test renders never overwrite the real files
    if fmt == "long" and longform.is_collage(script, cfg):  # Your Channel: real-material collage engine (tools/longform.py)
        return longform.build_long(project, script, cfg, preview=preview, log=log)
    part = part or script[fmt]
    kind = ('LONG' if fmt == 'long' else 'SHORT') + tag
    scenes = part["scenes"]
    if preview:  # keep scenes until ~60 s of narration (approx 150 wpm)
        keep, words = [], 0
        for sc in scenes:
            keep.append(sc); words += len(sc["narration"].split())
            if words > 150:
                break
        scenes = keep
    work = project / "work" / (fmt + tag.lower()); work.mkdir(parents=True, exist_ok=True)
    out = project / "output"; out.mkdir(exist_ok=True)
    voice = cfg["voice"] if cfg.get("channel_key") else script.get("voice", cfg["voice"])  # voice lock: the channel's voice, always
    if script.get("voice") and script["voice"] != voice:
        print(f"[voice lock] script asked for {script['voice']}, using the channel voice {voice}")
    speed = part.get("speed", script.get("speed", cfg.get("speed", 1.0)))

    # 1. narration (cached by content hash)
    h = hashlib.md5(json.dumps([[s["narration"] for s in scenes], voice, speed]).encode()).hexdigest()[:10]
    wav, tl_path = work / f"voice_{h}.wav", work / f"timeline_{h}.json"
    if tl_path.exists() and wav.exists():
        timeline = json.loads(tl_path.read_text())
    else:
        log(f"{fmt}: narrating {len(scenes)} scenes with voice {voice}")
        timeline = tts.narrate(scenes, wav, voice=voice, speed=speed)
        if voice.startswith("cb:") and tts.ENGINE.get("name") != "chatterbox" and "--frames" not in sys.argv:
            sys.exit("[voice lock] Chatterbox failed, so the voice would differ from the channel's other videos. Fix Chatterbox (./setup.sh) and run again.")
        tl_path.write_text(json.dumps(timeline))
    log(f"{fmt}: narration {timeline['duration']/60:.2f} min")

    # 1b. explainer timing, checked now: the static check after the visuals used to fail 50-60 min into a run
    if fmt == "long" and cfg.get("long_engine", "remotion") == "remotion" and motion.available():
        slow = motion.explain_precheck(scenes, timeline)
        for v in slow:
            log(f"{fmt}: explainer in scene {v['scene']} ({v['what']}): step {v['step']}"
                + (f" (cue \"{v['cue']}\")" if v["cue"] else "") + f" runs {v['seconds']}s, limit {v['limit']}s")
        if slow and os.environ.get("STATIC_STRICT", "1") == "1":
            sys.exit(f"static check failed before the visuals: {len(slow)} explainer steps run too long. "
                     "Move or add cues in script.json (narration is cached, so the next run is quick).")
        if not slow:
            log(f"{fmt}: explainer timing ok")

    # 2. visuals
    F = render.FORMATS[fmt]
    used, credits, scene_paths, ai_used = set(), [], [], [0]
    budget = [cfg.get("keyless_ai_images_per_video", 6)]
    pri = tuple(part.get("image_priority") or cfg.get("image_priority", ["archive", "ai", "procedural"]))
    from concurrent.futures import ThreadPoolExecutor
    era = part.get("era") or script.get("era")  # e.g. [1650, 1780]: archive pictures must be from this period
    DOC = ("footage", "map", "cutout", "clipping", "question", "compare", "scale", "orbit", "globe", "glitch", "headlines",
       "network", "counter", "parallax", "rebuild", "tablet", "timeline3", "artefact", "paperworld", "inkdraw", "isocity", "explain", "clip")

    def img_spec(spec):
        """Documentary blocks (footage, map, cut-out, clipping, question, compare) still get a real picture:
        used for the cut-out / clipping itself, and as the fallback on Shorts and if footage is not found."""
        if not any(k in spec for k in DOC):
            return spec
        q = spec.get("search") or (spec["cutout"] if isinstance(spec.get("cutout"), str) else None) \
            or (spec["footage"] if isinstance(spec.get("footage"), str) else None) or spec.get("fallback") \
            or (None if "explain" in spec else script["title"])  # an explainer never shows its picture: do not search (or AI-generate) one from the title
        out = {"search": q, "era": spec.get("era")}
        for k in ("file", "wiki"):  # a hand-picked file or a verified Wikipedia lead photo always wins
            if spec.get(k):
                out[k] = spec[k]
        return out
    jobs = [(si, vi, dict(img_spec(spec), era=spec.get("era", era))) for si, sc in enumerate(scenes) for vi, spec in enumerate(sc["visuals"])]
    with ThreadPoolExecutor(4) as ex:  # fetch images in parallel (archive sites are slow)
        fetched = list(ex.map(lambda j: media.get_visual(j[2], F["W"], F["H"], work / "images", used, priority=pri,
                                                         seed=j[0] * 31 + j[1], keyless_budget=budget,
                                                         style=cfg.get("ai_style", "")), jobs))
    got = {(j[0], j[1]): r for j, r in zip(jobs, fetched)}
    # where nothing was found, reuse the nearest real picture (new camera move) instead of an abstract background
    real = [(k, v) for k, v in sorted(got.items()) if v[1].get("source") != "procedural"]
    missing = [k for k, v in got.items() if v[1].get("source") == "procedural"]
    if real and missing:
        for k in missing:
            got[k] = min(real, key=lambda kv: abs(kv[0][0] - k[0]) + (0.5 if kv[0] == k else 0))[1]
        log(f"{fmt}: {len(missing)} of {len(jobs)} visuals had no match and reuse a nearby picture")
    for si, sc in enumerate(scenes):
        paths = []
        for vi, spec in enumerate(sc["visuals"]):
            p, c = got[(si, vi)]
            paths.append({"doc": spec, "img": p} if (fmt == "long" and any(k in spec for k in DOC)) else p)
            if c.get("source") not in ("procedural",) and c not in credits:
                credits.append(c)
            if c.get("license") == "AI generated":
                ai_used[0] += 1
        scene_paths.append(paths)
        log(f"{fmt}: visuals scene {si+1}/{len(scenes)} ready")

    # 3 + 4. music, mix and render
    slug = project.name
    video = out / f"{kind}_{slug}{'_preview' if preview else ''}.mp4"
    t0 = time.time()
    offset = 0.0
    use_motion = fmt == "long" and cfg.get("long_engine", "remotion") == "remotion" and motion.available()
    if use_motion:
        try:
            log(f"{fmt}: rendering {video.name} with Remotion motion graphics")
            offset = motion.render_long(project, script, scenes, timeline, scene_paths, wav, video, cfg, voice, log=log)
        except Exception as e:
            if not cfg.get("allow_simple_fallback", False):
                raise  # never ship the slideshow engine silently; the supervisor / debug agent handles the failure
            log(f"{fmt}: Remotion failed ({e}); falling back to the simple engine")
            use_motion = False
    if not use_motion:
        scene_paths = [[x["img"] if isinstance(x, dict) else x for x in ps] for ps in scene_paths]
        mpath = music.pick_music(timeline["duration"] + 2, work / "music.wav", seed=len(script["title"]), pulse=(fmt == "short"))
        mixed = work / "mix.wav"
        render.mix_audio(wav, mpath, mixed, timeline["duration"], music_db=cfg.get("music_db", -19))
        log(f"{fmt}: rendering {video.name}")
        render.render(timeline, scene_paths, scenes, fmt, mixed, video, seed=len(slug), log=log)
    log(f"{fmt}: rendered in {(time.time()-t0)/60:.1f} min")
    if use_motion:
        credits += [c for c in motion.EXTRA_CREDITS if c not in credits]
    scene_paths = [[x["img"] if isinstance(x, dict) else x for x in ps] for ps in scene_paths]
    contact_sheet(scenes, scene_paths, out / f"CONTACT_SHEET_{kind}_{slug}{'_preview' if preview else ''}.jpg")

    # 5. thumbnail
    th = part.get("thumbnail") or script.get("thumbnail") or {}
    tspec = th.get("visual") or scenes[0]["visuals"][0]
    tw, thh = (1280, 720) if fmt == "long" else (1080, 1920)
    tpath, tcred = media.get_visual(tspec, F["W"], F["H"], work / "images", set(), priority=("archive", "ai", "procedural"),
                                    seed=999, keyless_budget=[1], style=cfg.get("ai_style", ""))
    if tcred.get("source") != "procedural" and tcred not in credits:
        credits.append(tcred)
    if tcred.get("license") == "AI generated":
        ai_used[0] += 1
    sfx = "_preview" if preview else ""
    thumb = out / f"THUMB_{kind}_{slug}{sfx}.jpg"
    render.thumbnail(tpath, th.get("text") or script["title"], thumb, W=tw, H=thh)

    # 6. metadata
    title = part.get("title") or script["title"]
    desc = [part.get("description") or script.get("description", ""), ""]
    if fmt == "long":
        chap = [(timeline["scenes"][i]["start"] + offset, sc["chapter"]) for i, sc in enumerate(scenes) if sc.get("chapter")]
        if chap and chap[0][0] > 0.5:
            chap.insert(0, (0, "Trailer" if offset else "Intro"))
        if chap:
            chap[0] = (0, chap[0][1])
        merged = []  # YouTube ignores all chapters if any is shorter than 10 s
        for i, (t, c) in enumerate(chap):
            nxt = chap[i + 1][0] if i + 1 < len(chap) else timeline["duration"]
            if merged and nxt - t < 10:
                continue
            if not merged or t - merged[-1][0] >= 10:
                merged.append((t, c))
        chap = merged
        if len(chap) >= 3:
            desc += ["Chapters:"] + [f"{fmt_ts(t)} {c}" for t, c in chap] + [""]
    if script.get("sources"):
        desc += ["Sources:"] + [f"- {s}" for s in script["sources"]] + [""]
    # CC-BY images legally need credit; public-domain/CC0 ones do not, so they are summarised to keep
    # the description under YouTube's 5,000 character limit. Full list: output/CREDITS_<kind>.txt
    full = []
    for c in credits:
        if c.get("license") == "AI generated":
            continue
        lic = c.get("license") + (f" {c['license_url']}" if c.get("license_url") else "")
        full.append(f"- {(c.get('title') or 'Image').replace('File:', '')[:70]} by {(c.get('creator') or 'unknown')[:40]} ({lic}) via {c.get('source')} {c.get('url')}")
    by = [f for f, c in zip(full, [c for c in credits if c.get("license") != "AI generated"])
          if "by" in (c.get("license") or "").lower() and "cc0" not in (c.get("license") or "").lower()]
    srcs = sorted({c.get("source", "").split("/")[0] for c in credits if c.get("license") != "AI generated"})
    if full:
        desc += [f"Images: public-domain and openly licensed works from {', '.join(srcs)}." + (" Some pictures are AI-generated illustrations." if ai_used[0] else "")]
        if by:
            by = list(dict.fromkeys(by))
            if sum(len(x) + 1 for x in by) > 1500:
                # many photos: one line per photographer and licence keeps the description under YouTube's 5,000 characters.
                # The full list with titles and links is output/CREDITS_<kind>.txt (paste it as the pinned comment).
                groups = {}
                for c in credits:
                    lic = (c.get("license") or "")
                    if c.get("license") == "AI generated" or "by" not in lic.lower() or "cc0" in lic.lower():
                        continue
                    who = (c.get("creator") or "unknown").replace("Photographer: ", "").strip()[:40]
                    groups.setdefault(lic, [])
                    if who not in groups[lic]:
                        groups[lic].append(who)
                by = [f"- {lic}: " + "; ".join(names) for lic, names in groups.items()]
                by.append("Full photo credits with titles and links: see the pinned comment.")
            desc += ["Image credits (CC BY and CC BY-SA, via Wikimedia Commons; pictures are cropped and colour-graded):"] + by
        desc.append("")
    (out / f"CREDITS_{kind}_{slug}{'_preview' if preview else ''}.txt").write_text("\n".join(full) + "\n")
    timeline.setdefault("engine", "kokoro" if voice in tts_voices() else None)
    engine = {"chatterbox": "Chatterbox TTS", "kokoro": "Kokoro TTS", "edge-tts": "Microsoft Edge TTS", "macos-say": "macOS voice"}.get(timeline.get("engine"), "AI text-to-speech")
    desc += [f"Narration: {engine} (AI voice). Script researched and written for this channel. Music: original." +
             (" Some illustrations are AI-generated." if ai_used[0] else ""), ""]
    tags = part.get("tags") or script.get("tags", [])
    hts = part.get("hashtags") or script.get("hashtags") or [t.replace(" ", "") for t in tags[:3]]
    hts = ["#" + h.lstrip("#").replace(" ", "") for h in hts][:3]
    se = script.get("series") or {}
    if se.get("name") and fmt == "long":
        # after the first paragraph, so the search snippet starts with the story, not the series label
        desc.insert(1, f"{se['name']} | Episode {se.get('episode', '')}" + (f" | Part {se['part']} of {se['parts']}" if (se.get("parts") or 1) > 1 else ""))
    if fmt == "short":
        desc.append("#shorts " + " ".join(hts))
    else:
        desc.append(" ".join(hts))
    meta = {"title": title, "description": "\n".join(desc).strip(), "tags": tags,
            "category": cfg.get("category", "Education"), "made_for_kids": False,
            # YouTube asks creators to disclose realistic AI-made scenes; we say yes whenever AI images were used
            "altered_or_synthetic_content": bool(part.get("synthetic_disclosure", False) or ai_used[0] > 0),
            "ai_images_used": ai_used[0],
            "video_file": video.name, "thumbnail": thumb.name, "captions": video.with_suffix(".srt").name,
            "duration_sec": timeline["duration"] + offset, "pinned_comment": part.get("pinned_comment", ""),
            "channel": cfg.get("channel_key"), "playlist": series_playlist(script, cfg, fmt),
            "hashtags": part.get("hashtags") or script.get("hashtags", []),
            # posting time decided in the REVIEW step (tools/kpi_engine.py times); upload_youtube.py --publish-at takes it
            "publish_at": part.get("publish_at", ""), "publish_at_note": part.get("publish_at_note", "")}
    (out / f"UPLOAD_{kind}_{slug}{sfx}.json").write_text(json.dumps(meta, indent=2))
    (out / f"UPLOAD_{kind}_{slug}{sfx}.txt").write_text(
        f"TITLE:\n{title}\n\nDESCRIPTION:\n{meta['description']}\n\nTAGS:\n{', '.join(tags)}\n\n"
        f"PINNED COMMENT:\n{meta['pinned_comment']}\n\n" + (f"POSTING TIME:\n{meta['publish_at']} ({meta['publish_at_note']})\n\n" if meta["publish_at"] else "") +
        f"SETTINGS: Category {meta['category']} | Not made for kids | "
        f"Altered/synthetic content: {'Yes (AI illustrations used)' if meta['altered_or_synthetic_content'] else 'No (archive images + narration)'}\n")
    return video, meta


def load_channel(key=None):
    """config/channel.json holds shared defaults; config/channels/<key>.json overrides them per channel."""
    cfg = json.loads((ROOT / "config/channel.json").read_text())
    if key:
        p = ROOT / "config" / "channels" / f"{key}.json"
        if not p.exists():
            sys.exit(f"Unknown channel '{key}' (no {p})")
        cfg.update(json.loads(p.read_text())); cfg["channel_key"] = key
    return cfg


def series_playlist(script, cfg, fmt):
    """Every video lands in a playlist: its series ("Money Disasters"), else the channel's topic playlist."""
    se = script.get("series") or {}
    if se.get("name"):
        return se["name"] + (" (Shorts)" if fmt == "short" else "")
    pl = cfg.get("playlists", {})
    return pl.get(script.get("playlist_key", ""), None)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("project")
    ap.add_argument("--only", choices=["long", "short"])
    ap.add_argument("--preview", action="store_true")
    ap.add_argument("--frames", help="Remotion test: only render these frames, e.g. 0-900")
    ap.add_argument("--stage", choices=["voice", "render", "all"], default="all",
                    help="Your Channel only: 'voice' narrates (with resume) and stops; 'render' builds from the finished narration")
    a = ap.parse_args()
    project = Path(a.project).resolve()
    script = json.loads((project / "script.json").read_text())
    fmts = ["long", "short"] if not a.only else [a.only]
    if not a.only and not load_channel(script.get("channel")).get("shorts_enabled", True):
        fmts = ["long"]  # Shorts were taken out of the workflow (owner, 2026-12-26); switch: "shorts_enabled" in config/
    if longform.is_collage(script):  # Your Channel: the long video only
        fmts = ["long"]
        import source_mix
        pre = source_mix.report(project, planned=True)
        log(f"source mix (plan): {pre['share']}; longest without real material {pre['longest_without_real_s']} s; nothing new {pre['longest_nothing_new_s']} s")
        for f_ in pre["fails"]:
            log(f"source mix (plan) FAILED: {f_}")
        if not pre["pass"] and not a.preview and os.environ.get("LONGFORM_STRICT", "1") == "1":
            sys.exit("Source-mix check failed on the plan (output/SOURCE_MIX.json). Fix the edit plan before narrating.")
    validate(script, fmts)
    cfg = load_channel(script.get("channel"))
    if script.get("voice_for_this_video"):
        # the owner chose another narrator for this one video (2026-12-24); the channel file's locked voice is unchanged.
        # Only a made-up voice whose reference clip is in assets/voices/ is accepted; never a real person's.
        vv = script["voice_for_this_video"]
        import tts as _t
        own = _t.owner_voice()
        if own and vv == own["voice"]:
            print(f"[voice] {vv} is an AI version of the channel owner's own voice; their written permission is on file (config/owner_voice.local.json)")
        elif not (vv.startswith("cb:nc_") and (ROOT / "assets/voices" / (vv[3:] + ".wav")).exists()):
            sys.exit(f"voice_for_this_video {vv!r} is neither a made-up narrator voice in assets/voices/ (cb:nc_*) nor the owner's own voice with their permission on file")
        print(f"[voice] this video is narrated by {vv} (owner's choice for this video); channel voice stays {cfg['voice']}")
        cfg = dict(cfg, voice=vv)
    if cfg.get("paused") and not os.environ.get("ALLOW_PAUSED_CHANNEL"):
        sys.exit(f"[paused] {cfg.get('channel_name', script.get('channel'))} is paused by the owner "
                 f"({cfg.get('paused_note', 'see the channel file')}). Nothing made. "
                 "Remove \"paused\" from the channel file only when the owner says resume.")
    comp = compliance.check(project, "long" if "long" in fmts else "short")
    for i in comp["issues"]:
        log(f"compliance {i['level']}: {i['rule']}: {i['msg']}")
    if not comp["pass"] and not a.preview:
        sys.exit("Compliance gate failed (see output/COMPLIANCE_*.json). Fix the script, then run again.")
    if a.stage == "voice":
        if not longform.is_collage(script, cfg):
            sys.exit("--stage voice is for Your Channel projects only")
        _, tl_, vrep = longform.narrate_only(project, script, cfg, log=log)
        log(f"voice stage done: {tl_['duration'] / 60:.2f} min of narration; next: make_video.py {a.project} --only long --stage render")
        sys.exit(0)
    results = {}
    for fmt in fmts:
        video, meta = build(project, fmt, script, cfg, preview=a.preview)
        results[fmt] = qa.check(video, fmt, meta)
        if fmt == "short":  # optional extra Shorts: "extra_shorts": [ {same format as "short"}, ... ]
            for k, extra in enumerate(script.get("extra_shorts", []), 2):
                video, meta = build(project, fmt, script, cfg, preview=a.preview, part=extra, tag=str(k))
                results[f"short{k}"] = qa.check(video, fmt, meta)
    if longform.is_collage(script):
        post = source_mix.report(project, planned=False)
        log(f"source mix (render): {post['share']}; {'pass' if post['pass'] else 'FAILED: ' + '; '.join(post['fails'])}")
        if not post["pass"]:
            results["long"]["problems"].append("source mix: " + "; ".join(post["fails"]))
    report = project / "output" / ("QA_REPORT_preview.json" if a.preview else "QA_REPORT.json")
    report.write_text(json.dumps(results, indent=2))
    if script.get("test_only"):  # a build test may be shorter than a real video
        for r in results.values():
            r["problems"] = [p for p in r["problems"] if not p.startswith("too short")]
    bad = [f"{k}: {p}" for k, r in results.items() for p in r["problems"]]
    log("QA:", "all checks passed" if not bad else "; ".join(bad))
    log("Output folder:", project / "output")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
