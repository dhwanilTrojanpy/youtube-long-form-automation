---
name: make-video
description: "Makes one complete, upload-ready faceless YouTube video for one channel - researches facts, writes the story (simple words, strong hook, series parts), narrates it (Chatterbox/Kokoro), builds documentary visuals (animated maps, cut-out portraits, newspaper clippings, real archival footage, graphics), captions, music, thumbnails, titles, descriptions, tags and hashtags, then runs the compliance gate, QA and the audience swarm. Use when the user says make video, next video, create a video, or names a topic. Usually called by /channel-autopilot."
---

# Make video (1 long video)

Shorts were taken out of the workflow on 2026-12-26 (owner). Archived rules: (archived, not in this repo) .

Run from the channel folder. Read `config/channel.json`, the channel's own file `config/channels/<channel>.json` (niche, voice, theme, playlists, style) and `config/playbook.md` first; follow them. If `data/decisions_<niche>.json` exists (written by /kpi-brain), follow its topic, title, tag, hashtag and posting decisions.
STOP if no channel is set up: run /niche-research first.

## 0. Your Channel (owner, 2026-12-23)
For `"channel": "your-channel"` this skill builds what /longform-story planned. Read `docs/rules/04_STYLE.md` and the project's `TOPIC.md`, `SCRIPT.md`, `VOICE.md`, `EDIT_PLAN.md`, `PACKAGING.md` and `FACT_CHECK.md` (must say PASS) first. Where the rules below disagree with `docs/rules/04_STYLE.md`, that file wins for this channel: length follows the story; no verbal open after the hook; real material carries the screen (45 to 55% real footage and photos, 10 to 15% real documents, 25 to 35% made graphics, no AI pictures, no model-made clips); the long trailer opening from `trailer_reference/TRAILER_BRIEF.md`; collage scene kinds from `docs/rules/04_BUILD.md`. Stop if `docs/LONGFORM_BUILD_STATUS.md` does not say READY. After the render, run /study-video on it and pass `dont_like_videos/AVOID_BRIEF.md` section E.

### How a Your Channel video is built (tools, since 2026-12-23)
`tools/make_video.py projects/<slug> --only long` sees the channel and uses the collage engine (`tools/longform.py`, Remotion composition `LongformVideo`). It never searches for or generates a picture: every file named in the script must already be in the project, with its credit.

1. **Collect the real material first.** Photos and clips into `projects/<slug>/assets/`, each with a credit file beside it (`name.jpg` + `name.json`: source, licence, page link). Clips: `footage.fetch_clip` (Internet Archive, NASA, Wikimedia Commons, or a direct link with a stated licence). Web pages: `tools/capture_page.py` (stops at robots.txt, logins, paywalls and bot checks; never work around them). PDF pages: `tools/pdf_page.py`. Every item gets a line in `projects/<slug>/sources.md`. Before the voice is made, test every unusual name inside the phrase it is spoken in, not alone, by speech-to-text: a name can pass in one phrase and fail in the next.
2. **Write `script.json`** with `"channel": "your-channel"`, a `look` (`paper`, `accent1`, `accent2`, `window`: tv | rounded | filmgate, `transition`: slide | flash | cut), `music.model` (collage | chaptered) and `long.scenes`. Each scene: `narration` (a line break is a 1.5 s pause; empty means a silent scene), `section` (`opening` or `body`), optional `chapter`, `mood`, `pace`, `exaggeration`, `cfg_weight`, `gap_before`, `gap_after`, and `visuals`: a list of `{"<kind>": {...}, "at": "cue word", "cues": [...], "gap": true, "seconds": n, "label": "Illustrative example", "hold": true}`.
   - Real: `clipwindow` (photo or clip; `own_audio: true` plays the clip's own sound in a pause), `burst` (fast photo run, optional roll-call `name`), `cutoutcard`.
   - Documents: `headline`, `page` (with highlight boxes), `quotecard`, `postcard`.
   - Made: `map`, `seatchart`, `barchart`, `nodes`, `timeline2`, `datecard`, `chaptercard`, `chapterlist`, `latetitle`, `wordcard`.
   - Look (owner, 2026-12-23: every video looks different, only the channel logo stays): run `.venv/bin/python tools/longform.py look projects/<slug>` and paste the printed `look` (`theme` + `variant`) into script.json; add `window`. Never reuse the previous video's theme. New kinds: `chaptercard` {title, image, variant photo|document|split, tease} as its own silent scene, `turncard` {text}, `flashrun` {items: [{file|clip, word, seconds}]} (5 to 7), `assemble` {pieces, title|line, form, is_title} (title moment in the opening, and the closing before the end card), `endcard` {line, highlight} as the last scene. All fields: `docs/rules/04_BUILD.md`, last section.
   - Story kinds (2026-12-24; fields in `docs/rules/04_BUILD.md`, "Story kinds" and "Reveal styles"): `bleed` (a real clip or still over the whole frame, a few words set into the picture; prefer it to a window when the clip can carry the frame), `behindtext` (a huge word or number behind the cut-out person), `"style": "inpicture"` on `bignumber` and `statement` (no patch under the number or line), and the reveal styles for the title and the closing card (`depth`, `press`, `redact`, `board`, `split`, `assemble`): never the one the video before used. Shapes to copy: `projects/_engine_test_story/build_script.py`.
   - `projects/_longform_test/script.json` uses every kind once: copy shapes from it, never its content.
3. **Check the plan before the voice is made:** `.venv/bin/python tools/source_mix.py projects/<slug> --planned`. Fix the script until it passes (real 45 to 55%, documents 10 to 15%, made 25 to 35%, AI 0, never 12 s without real material, never 4 s with nothing new).
4. **Packaging before the render:** `.venv/bin/python tools/thumb_studio.py make projects/<slug>` (print method, see /longform-story section 4). Look at all three designs at phone size, set `pick`, and use `output/title_card_art.png` as the `art` of the `latetitle` visual.
5. **Build** under the supervisor (`tools/supervisor.py start <plan.json>`). The build stops if the voice numbers, the source mix, a missing source line or the fact check fail. Read `output/LONGFORM_CHECKS.json` and `output/SOURCE_MIX.json`. Before the full render, read the build log for `CLIP RUNS OUT`: each line is a clip that would stand still. Cut a longer clip or add a picture.
6. **Look at it:** one frame every 2.5 s, then /study-video on the render and the 12 checks in `dont_like_videos/AVOID_BRIEF.md` section E. Listen to the opening, one pause and the end on a phone speaker. Then run the design check: follow `docs/rules/04_DESIGN.md` section 14.3 (contact sheets every 2 s, every 0.5 s for the first 100 s), open at full size every frame that looks crowded, empty, small, cut off or mixed, apply the frame checklist (14.1) to one frame of every kind used and the motion checklist (14.2) to the opening, every chart and number, and the last 30 s, and write `projects/<slug>/DESIGN_CHECK.md`. Any failed item is fixed and re-rendered before delivery.

## 1. Pick the topic
Use the topic the user named, else the first `"status": "todo"` entry in `research/topics.json`.
Slug: lowercase-with-dashes. Project folder: `projects/<slug>/`.

## 2. Research the facts (accuracy is what keeps the channel monetized)
Do 3 to 6 web searches; prefer encyclopedias, museums, universities, major newspapers. Collect dates, numbers, names, one or two surprising details, and 3 to 6 source URLs.
Never invent quotes, numbers or events. If sources disagree, say "about" or pick the most cited.

## 3. Write `projects/<slug>/script.json`
Schema (all fields used by `tools/make_video.py`):
```json
{
  "title": "Main long-video title (<= 70 chars)",
  "title_options": ["5 options", "..."],
  "description": "2-3 sentence hook paragraph for the description. No hashtags spam.",
  "tags": ["8-15 tags", "topic", "niche words"],
  "sources": ["https://...", "..."],
  "channel": "<key from config/channels/>",
  "series": {"name": "Series / playlist name", "episode": 4, "part": 1, "parts": 2},
  "theme": "doc | noir | space   (map and graphic colours; the channel file sets the default)",
  "hashtags": ["3 hashtags", "from decisions file", "no spaces"],
  "era": [1650, 1780],
  "long": {
    "trailer": {"subtitle": "Name of the story", "beats": [
      {"line": "One spoken teaser sentence.", "text": "2-4 WORD HEADLINE", "visual": {"search": "...", "era": null}}
    ]},
    "thumbnail": {"text": "2-4 WORDS", "visual": {"prompt": "AI image prompt for the thumbnail", "search": "archive query fallback"}},
    "pinned_comment": "A question that invites opinions",
    "scenes": [
      {"chapter": "Short chapter name (only on scenes that start a chapter; first scene must have one)",
       "onscreen": "Optional 2-5 word title card shown at scene start",
       "narration": "2-4 sentences spoken in this scene.",
       "graphic": {"type": "counter", "from": 500, "to": 10000, "suffix": " livres", "label": "What it shows", "seconds": 7},
       "visuals": [{"search": "2-3 word archive query", "prompt": "AI prompt if the archive has nothing"}]}
       // documentary blocks (long video), mix them like a real documentary editor:
       // {"footage": "stock exchange crowd", "era": [1920, 1960], "bw": true, "source": "archive|nasa|commons|pexels"}
       // {"map": {"highlight": [{"name": "France", "label": "France"}, {"name": "UK", "color": "#1b6ca8", "label": "Britain"}],
       //          "arrows": [{"from": [-0.1, 51.5], "to": [2.35, 48.86], "label": "flees to Paris"}],
       //          "pins": [{"at": [2.35, 48.86], "label": "Paris"}], "title": "1716"}}     (lon, lat)
       // {"cutout": "John Law portrait", "label": "John Law", "title": "The Gambler", "bg": "#c62828"}   (real portrait, background removed)
       // {"clipping": {"source": "The Times", "date": "1929", "headline": "Stocks Collapse", "quote": "exact sourced words"}, "search": "newspaper 1929"}
       // {"question": "So why did nobody stop him?", "search": "..."}      (big punch text, 2-3 per video)
       // {"compare": {"title": "Debt", "items": [{"label": "1715", "value": 2000, "display": "2bn"}, {"label": "1720", "value": 3500}]}}
    ]
  }
}
```
Rules:
- Language: simple, spoken English a 12-year-old follows (short sentences, everyday words, explain any term in the same sentence). The story is told like a friend, not a textbook.
- Editing mix (long video, per 10 minutes): 4-6 maps, 3-5 cut-outs, 2-4 clippings/documents, 6-12 footage clips (each <= 15 s, under 45% of visuals), 2-3 questions, 2-4 graphics/compare, the rest archive pictures. Never the same block twice in a row. Every factual clipping quote must come from a real source in `sources`; if it is a paraphrase set "credit": "Illustrative recreation".
- Series: if the story needs more than ~14 minutes, or comments asked for more, split it into parts (same series name, part 1/2...). Each part ends on a cliffhanger and says when the next part comes. The episode badge after the trailer shows "EP 04 · Part 1 of 2".
- Trailer (long video only): 4 to 6 beats, about 20 to 25 seconds in total. Each beat is one short, dramatic spoken line plus a 2 to 4 word headline. Tease the hook, the stakes and the twist without giving away the ending. It plays before the title card, then the story starts.
- Animated graphics (optional `graphic` on a scene, 3 to 6 per long video, only with numbers from your sources): `counter` {from, to, prefix, suffix, label, note}, `chart` {title, points: [numbers], labels: [...]} (draws a line chart, turns red if it crashes), `timeline` {title, events: [["1716", "Bank opens"], ...]} (up to 5 events), `quote` {text, author} (only real, sourced quotes). They overlay the pictures for `seconds`.
- Your Channel: length follows the story (about 150 words and 3 to 4 scenes per minute); the 8 to 12 minute limit below does not apply (owner, 2026-12-22).
- Long: 1,200 to 1,800 words of narration (8 to 12 min), 25 to 45 scenes, at least 3 chapters (YouTube needs 3+ chapters with the first at 0:00).
- `era` (optional): the years the story happens in. Archive pictures outside it are rejected (stops modern photos in a 1720 story). For a visual that should be modern (e.g. today's banknotes in the conclusion) add `"era": null` to that visual.
- Visuals: one entry per 4 to 7 seconds of narration in the long video (about 1 per sentence). Archive search queries must be short (2 to 3 words, concrete nouns: "John Law portrait", "Paris 1720", "old banknote"). Always also give a `prompt` (cinematic, period-accurate, no text) as fallback.
- Write like the playbook: cold open, re-hooks every 60 to 90 s, concrete details, opinionated payoff, one comment question.
- Originality (keeps the channel out of YouTube's "inauthentic / mass-produced" bucket): every video needs a clear point of view (the channel's own take and modern lesson), and rotate the format from the playbook list (story, countdown, "what if", myth vs fact, comparison) so videos do not look templated.
- Real people: never use an AI image to show a named real person's face. Use archive portraits (search) only; the AI `prompt` for those visuals must describe a scene or object, not the person.
- Your Channel only: a long project is run end to end with `.venv/bin/python tools/longform_run.py projects/<slug> --start` (voice in parts, render in segments, checks; all resume).

## 3b. Predict before producing (KPI gate)
Write `projects/<slug>/plan.json` (topic_tags, 3-5 title options, hook type, minutes, voice, visual_kinds, post_hours_utc 0..23) and run
`.venv/bin/python tools/kpi_engine.py predict projects/<slug>/plan.json`. Use the winning title and posting hour; save the predictions into `projects/<slug>/predictions.json` (the KPI brain compares them with real results later). Then run `.venv/bin/python tools/compliance.py projects/<slug>` and fix every BLOCK.

## 4. Pre-flight review
Before rendering, ask a fresh subagent (Agent tool) to read script.json and the playbook and return problems only: weak hook, slow parts, factual claims that need checking, policy risks, title/thumbnail issues. Fix what is real.

## 4b. Owner check (optional, skip if the user said to run fully automatic)
Show the user the chosen title, the hook (first 2 sentences) and the angle in 3 lines. Continue rendering while they read; apply any change they send.

## 5. Render
`.venv/bin/python tools/make_video.py projects/<slug>` (run in the background; long render takes about 8 to 20 minutes depending on image downloads).
For a quick look first: add `--preview` (first ~60 s; preview files have `_preview` in their names and never replace the real ones). If it fails, read the error, fix script.json or the tool, re-run (narration and images are cached).
make_video.py runs the compliance gate first and refuses to render if it fails. It must end with "QA: all checks passed". Fix any QA problem (e.g. too short: add narration).

## 6. Look at it
Open `output/CONTACT_SHEET_LONG_<slug>.jpg`: every picture used, labelled with its scene and search words. Any picture that does not fit its scene (wrong person, wrong century, modern photo in a historical story): change that visual's `search` (names work best, e.g. "John Law", "Louis XIV", "Mississippi Bubble") or `prompt`, delete the matching cached file in `projects/<slug>/work/<fmt>/images/` (or the whole folder) and re-render. A portrait must show the actual person named; if no real portrait is found, use a scene or object instead.
Then extract 4 frames from the video (`ffmpeg -ss <t> -i <video> -frames:v 1 /tmp/x.jpg`) and look at them plus the thumbnails. Fix anything ugly (bad image match: change that visual's search/prompt; delete the cached image in `projects/<slug>/work/<fmt>/images/` and re-render).

## 7. Audience panel
Run the /audience-swarm skill on the project (50,000 simulated viewers plus the persona debate), then /video-review. Any confirmed factual error or policy problem must be fixed and re-rendered. Apply other top fixes if they are cheap (title, thumbnail text, first sentences), re-render once at most.

## 8. Finish
- Set the topic's status to "made" in `research/topics.json`.
- Write `projects/<slug>/output/README.txt`: what each file is, the chosen title, the upload steps (or `/upload-video`).
- Tell the user: the video path, the title, the review score, and that uploading happens only when they say so.

### Extra scene kinds (by channel look)
News look (theme "news"): `{"globe": {"focus": [lon, lat], "highlight": ["Japan"], "pins": [{"at": [lon, lat]}], "arcs": [{"from": [lon,lat], "to": [lon,lat]}], "kicker": "Developing story", "title": "..."}}`,
`{"glitch": {"text": "BIG WORDS?", "sub": "small line"}}`, `{"headlines": {"items": [{"outlet": "Reuters", "headline": "...", "date": "Dec 18"}]}}`,
`{"network": {"nodes": [{"id": "a", "label": "Japan", "main": true}], "links": [{"a": "a", "b": "b", "label": "rival", "hot": true}]}}`,
`{"counter": {"value": 9.4, "prefix": "$", "suffix": "T", "label": "...", "series": [..]}}`, `{"parallax": {"kicker": "...", "title": "..."}, "query": "<picture search>"}` (background + cut-out foreground at different depths).
Ancient look (theme "sand"): `{"rebuild": {"model": "temple|pyramid|ziggurat|wall", "title": "...", "sub": "..."}}` (3D reconstruction that builds itself), `{"tablet": {"text": "...", "label": "..."}}`,
`{"timeline3": {"title": "...", "events": [{"year": "753 BC", "label": "..."}]}}`, `{"artefact": {"name": "...", "where": "...", "date": "..."}, "query": "<museum object>"}`.
Mix rule: never more than 2 scenes of the same kind in a row; at least 6 different kinds per 10 minutes.

### Quality rules added (December 2026)
- Script: read `research/scripts/blueprint_<niche>.md` first and match the winners' pace (wpm), sentence length, re-hook rhythm, questions per minute, numbers and hook density. Structure and pacing only; every sentence in our own words. `tools/uniqueness.py` (run inside compliance) blocks copied phrasing.
- Thumbnail: fill `"thumbnail": {"variants": [3 designs with different layouts right|center|versus, 2-4 words, one *highlighted* word], "subject_query", "subject2_query", "bg_query"}` then run `.venv/bin/python tools/thumb_studio.py make projects/<slug>`. The top-scored becomes thumbnail_long.png; all 3 go to Test & Compare.
- Voice: never set "voice" in script.json; the channel's locked voice is used automatically.

### Hand-animated kinds (look like real animation, not "images + text + voice")
- `paperworld` {world: egypt|greece|mesopotamia|rome, title, sub, workers}: a cut-paper diorama that builds itself sheet by sheet, light moves from morning to dusk, river flows, boat sails, cut-paper characters walk and haul a block. Second Channel's signature opener.
- `inkdraw` {shape: pyramid|temple|ship, label, note}: a monument drawn by hand in ink with line boil, then watercolour washes in, then a handwritten note with an arrow.
- `isocity` {items:[{label,value}], title, unit}: glowing isometric data city for Your Channel; towers rise to each value, traffic moves.
- `Puppet` (in Paper.tsx): cut-paper character rig with walk / pull / point / idle, usable inside any scene.
Rule: at least 40% of a video's screen time must be animated scenes (paperworld, inkdraw, isocity, rebuild, globe, orbit, network, counter), not still pictures with a slow zoom. Still pictures are evidence, not the show.
Reference animation skills studied (open source, read in research/animation_skills.md): HyperFrames (HeyGen, Apache-2.0), motion-graphics-skills (MIT), Claude Video 2.0 looks (MIT), web-animation-skills (MIT).

### Unique animation (hard rule)
Every long video has one scene marked `"hero": true`: an animation designed only for this story (its own 3D model, paper diorama, map journey, characters or diagram). Scene set-ups are never copied from an earlier video: `tools/uniqueness.py` blocks a video when more than 15% of its scenes repeat an earlier one.

## Hard rule: animate every concept, nothing still over 3 seconds
- Every time the narration explains how something works (physics, trade, a process, a scale), the visual is an `explain` animation from `remotion/src/Explain.tsx`, with `cues` tied to the narration words. Build a new explainer when none fits.
- No picture or number holds the screen for more than 3 seconds. The beat engine and static check in tools/motion.py enforce this; never turn the check off for a real render.

## Hard rule: the channel's drawn style and model-made clips (owner approved 2026-12-21)
- Read `docs/ANIMATION.md` before writing visuals. Second Channel tells story and concept scenes in paper cut-out (`"what": "papercut"`, new presets drawn per story in `remotion/src/PaperCut.tsx`). Your Channel uses the animated board (`"what": "board"`) in place of photo-with-words beats.
- 4 to 6 model-made clips per long video (`tools/ltx_clip.py`, then `tools/clip_finish.py`, then the `"clip"` visual), only from AI reconstruction pictures or text, never of a real person, artefact or news event, always labelled as AI-generated. Clips, narration and render run one after another, never together.

## Hard rule: the channel is a brand
- Use the brand block in config/channels/<channel>.json: the verbal open after the hook and the close at the end, "tag" on scenes with claims, sources in script.json. The sting, corner bug, trust card and thumbnail mark are added automatically. Channel art: channel_art/.

## People and topics (hard rules)
- Stories about a person show the person: archive footage, a real-photo cut-out, or the `person` explainer (real face on a doodle body). Verified free photos only; never an AI face of a real person. See config/playbook.md "People on screen".
- No repeated topic on a channel unless it is a named series; run tools/uniqueness.py. Prefer high coverage-gap stories (news_radar --youtube / --gap).
- Sensitive stories need the owner's OK first and follow the channel's sensitive_mode list.
- Real pictures first: when a real free photo or film of the person or event exists, use it (`"wiki": "<article title>"` on the visual, `person` explainer, cutout or footage). Follow `real_media_rules` in the channel config.
- Brand: logo and colours come from remotion/src/brandPick.ts (owner's pick). Corner logo sits bottom left. The trailer ends with the "<channel> presents" card and the animated title. Music is the channel's own style (`music_style`: pulse or caravan), or the owner's tracks in assets/music/.

## Hard rule: nothing repeated (owner, 2026-12-22)

No topic, script line, picture, clip, drawn scene, thumbnail object, thumbnail words, layout or colour scheme may repeat an earlier video on either channel. Full list in `docs/CYCLE.md`, section "Nothing repeated". Check it before the render and again before the upload package is written.

- Your Channel (owner, 2026-12-23): short TV news excerpts are allowed under the limits in the channel file's `news_rules`; everything fetched for the video is kept in `projects/<slug>/reference/` with `INDEX.md` and is never uploaded.
- Your Channel, 2026-12-24 night (`docs/RULEBOOK.md` items 18 to 26): a made-up narrator is set per video with `"voice_for_this_video": "cb:nc_*"` in script.json (`make_video.py`); trailers are built and previewed under `projects/<slug>/trailers/` before the full render; every upload sheet ends with the by-hand Studio steps; send the file when the checks pass.

- Trailer standard (owner, 2026-12-25): read `docs/rules/02_STORYTELLING.md`, "Trailer: the approved method", before writing or building any trailer. It wins over older trailer rules here. The method is fixed; music, scenes, colour and the title's forming are new for each video. Offer 2 to 3 licensed tracks by ear before the edit is built.

- Scene rule (owner, 2026-12-25): every chapter follows `docs/rules/04_DESIGN.md`, "Scene rule for every video" (twelve points; rule book item 31).

- Narrator (owner, 26 Dec 2026): the made-up soft voice `cb:nc_S1` is the default for Your Channel until he says otherwise; see `docs/RULEBOOK.md` item 32.
- Picture clarity (26 Dec 2026): before any full render, pass the limits in `docs/RULEBOOK.md` item 33 (full-size sources, nothing enlarged, no filter over faces or footage, 4K or high-bitrate master, preview copies never under 1080p).
