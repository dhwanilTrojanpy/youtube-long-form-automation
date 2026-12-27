# Animation standard for both channels (owner approved 2026-12-21)

The owner watched the trial videos (`projects/maya-tombs-papercut`, `projects/movie-weekend-animated`) and said: "animations looks good and I want to finalize this approach in both the channels". This page is the rule from that day on. It adds to the hard rules in `/make-video` (animate every concept, nothing still over 3 seconds, one hero scene).

## What each channel uses

| Channel | Drawn style for story and concept scenes | Moving footage |
|---|---|---|
| Second Channel | **Paper cut-out** (`"what": "papercut"`, `remotion/src/PaperCut.tsx`) | Model-made clips of reconstructed places |
| Your Channel | **Real-material collage** (owner, 2026-12-23): see "Your Channel" below and `docs/rules/04_STYLE.md` | Real clips only. No model-made clips |

One style per channel. Do not mix paper cut-out into Your Channel or the collage kit into Second Channel. Everything below about paper cut-out and model-made clips applies to Second Channel only. The 3D reconstructions, maps, counters, tablets and real pictures stay as they are.

## Paper cut-out (Second Channel)

- Use it wherever the narration tells **what happened or how something worked**: a person going somewhere, something being built, buried, carried, found, a place compared with another. Aim for 5 to 7 paper scenes and about 35 to 45% of the running time.
- Scenes are story-specific. The existing presets (`descent`, `arrival`, `kitchens`, `tunnel`, `city`, `throne`) belong to the Maya tombs story. For a new story, **draw new presets** in `PaperCut.tsx` from the kit already there (`Sky`, `Hill`, `Trees`, `Jungle`, `Fig`, `Card`, `Pyramid`, `Birds`, `Frame`, `Grain`, `useAt`, `pop`) and register them in `PaperScene`. Reuse a preset only when the new story really shows the same thing. Never edit `remotion/src/Paper.tsx` (older kit, used elsewhere).
- Each step appears on a cue word (`cues`), no step longer than 7 s. Labels are short (6 words or fewer) and never sit in the bottom 200 px, where captions go.
- A paper scene is a simplified drawing: give the scene a `"tag"` such as "Simplified cross-section, not to scale".
- Before the real render, render two or three stills of every new preset with the `ExplainTest` composition and look at them (overlapping labels, figures hidden behind layers, things off-screen).

## Your Channel: real-material collage (owner, 2026-12-23; replaces the board-first rule)

- The screen is carried by real material: clips in a framed window with source and date, real headlines and pages with a highlight, cut-out portraits with name cards, photo bursts, social posts as cards. Targets: real footage and photos 45 to 55% of the time, real documents 10 to 15%, made graphics 25 to 35%, AI-made 0.
- Made graphics are for relationships and numbers only: charts, maps, node diagrams, timelines, date and chapter cards. They build one element at a time, in spoken order, with the camera still.
- Something new and real on screen every 2 to 4 s. Never 12 s without real material. No narrator over a still.
- The older hard rules "at least 40% animated scenes", "animate every concept" and "4 to 6 model-made clips" do not apply to this channel. "Nothing still over 3 seconds" stays.
- No model-made (LTX) clips and no AI pictures on this channel.
- Scene kinds, sizes and timings: `video_reference/STYLE_GUIDE.md` section 3. Components: `remotion/src/Collage.tsx` (see `docs/rules/04_BUILD.md`).
- Check every finished video against `dont_like_videos/AVOID_BRIEF.md` section E.

## Animated board (Your Channel: numbers only)

- Use it for every beat that would otherwise be a photo with words on it: numbers (`num`), comparisons (`bars`, `vs`, `range`, `stack`), shares (`ring`, `dots`), grades, dates (`cal`), processes (`step`, `flow`), peaks, icons and short text.
- Every number on a board comes from the script's sources. Real photos stay for real people and events (`real_media_rules`).

## Model-made clips (LTX-Video on this Mac)

- 4 to 6 clips per long video, 0 to 2 for a short news video. Good places: the opening shot, a chapter opening, a mood shot under a question or counter, the ending.
- **Only** from AI reconstruction pictures or from text. **Never** from a real photo of a real person, artefact or news event, and never showing a real, identifiable person. On Your Channel a clip may show only a generic setting (an empty cinema, a server room, a port at night), never the news event itself.
- Every clip carries the on-screen note "AI-generated scene, not real footage" (the `clip` visual adds it). Keep "altered or synthetic content" switched on in the upload package.
- Prompts: one calm subject, "the camera barely moves", only mist, clouds, water, fire or leaves move, "stone stays solid and sharp". Moving cameras make buildings melt. 65 frames, 768x448, 30 steps.
- Look at a frame sheet of every clip. Drop any clip where a building bends, text appears or a face shows.
- How: write `projects/<slug>/clips/jobs.json`, run `.venv-ltx/bin/python tools/ltx_clip.py projects/<slug>/clips/jobs.json`, then `.venv/bin/python tools/clip_finish.py projects/<slug>/clips`, then use `{"clip": {"file": "projects/<slug>/clips/<name>.mp4"}}` in the script.

## The Mac can do one heavy job at a time

Clip making, narration and rendering each need most of the 16 GB. Run them one after another, never together, and never while another supervisor run is live (`tools/supervisor.py live`). Budget about 7 minutes per clip plus 6 minutes once for the prompts, so about 50 minutes for six clips. Order inside MAKE: script, then clips, then narration, then render. If clips fail or time runs out, the video ships without them: a clip is never a reason to miss the cycle.

## Shorts (not in use)

Shorts were taken out of the workflow on 2026-12-26 (owner). Archived rules: (archived, not in this repo) .
