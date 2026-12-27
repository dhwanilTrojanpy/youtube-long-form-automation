# Longform build brief: the code and tools the new Your Channel needs

Written 2026-12-23 for the session that builds on the Mac. The rules, skills and style guide are already updated (see `docs/LONGFORM_CHANGE_PLAN.md` for the history). This file is the remaining work: code, tools, tests.

Read first: `CLAUDE.md`, `docs/rules/04_STYLE.md`, `video_reference/STYLE_GUIDE.md` (section 3 is the spec for every scene kind, section 13 the list), `trailer_reference/TRAILER_BRIEF.md` ("To build first"), `dont_like_videos/AVOID_BRIEF.md` (section E is the acceptance test), `.claude/skills/make-video/SKILL.md`, `docs/ANIMATION.md`, the sample `scenes.json` files for exact layouts.

## Ground rules
- Owner's permission (2026-12-23): build, restructure where it fits better, install free tools. Not allowed without the owner: uploading anything, changing the live channel logo or banner, paid services, new accounts.
- Second Channel must keep working exactly as today. Do not edit `remotion/src/Paper.tsx`. New Your Channel work goes in new files where possible.
- Never reuse anything from `video_reference/`, `trailer_reference/`, `dont_like_videos/` or `video_samples/` in a video. Test renders use material we may use (Wikimedia Commons, Internet Archive public-domain collections, US government video, our own captures).
- One heavy job at a time; long jobs under `tools/supervisor.py`. `npx tsc` must pass and a test render must be looked at (frames, not just exit codes) after each component.
- Back up any existing file before changing it (`docs/rule_backups_2026-12-23/code/`).
- Free and licence-clean only. Record every installed tool in README.md with its licence and why.
- Never work around a bot check, a paywall or a rate limit. Never ask the owner for keys in chat; list what is needed in `MANUAL_STEPS.md`.

## 1. Collage components (new file `remotion/src/Collage.tsx`, plus types)
Each takes its content from `script.json`; each builds its elements on cue words from the narration (reuse the `cues` / `useAt` approach in `Explain.tsx`); each has the source caption built in.

| # | Scene kind in script.json | What it is (STYLE_GUIDE ref) |
|---|---|---|
| 1 | `clipwindow` {file or footage query, style: "tv" / "rounded" / "filmgate", source, date, label, own_audio: bool} | real clip in a framed window with source and date caption; `own_audio` plays the clip's sound and the narration waits (3.1) |
| 2 | `burst` {pictures[], seconds_each 0.4-0.9, window, label} | photo burst with slow push, grain, optional light leak (3.2; TRAILER_BRIEF build 1) |
| 3 | `headline` {image or masthead + headline text, outlet, date, highlight: [words], color} | real headline card with wiping highlight and source line; stackable (3.3) |
| 4 | `page` {image(s) of the real page, mode: "scroll" / "tilt", highlights: [{box, color, cue}], source} | real document, scroll-zoom to a highlighted line or 3D tilt with marker strokes, ovals, bars (3.4) |
| 5 | `cutoutcard` {wiki or image, name, lines[], style: "halo" / "badge"} | cut-out portrait (rembg via tools/cutout.py) with white border and halo, plus name card (3.5, 3.6) |
| 6 | `quotecard` {text, speaker, source, year, portrait, as_reported: bool} | sourced quote with red bar and highlighted words (3.7) |
| 7 | `postcard` {image of the real post or text + handle + date, source} | a real social post shown as a card (STYLE_GUIDE 12) |
| 8 | `map` (extend the existing one) | growing region, boxed labels, dotted journey with icon (3.8) |
| 9 | `seatchart` {year, parties[{name, seats, color}], majority}, `barchart` {title, year, bars[], majority} | counting numbers, one number largest (3.9) |
| 10 | `nodes` {nodes[], links[], amounts[]} with one cue per node | builds one node at a time, counting amount tags (3.10); may extend the existing `network` |
| 11 | `timeline2` {events[], duration_highlight}, `datecard` {big, small} | (3.11) |
| 12 | `chaptercard` {n, title, image, style: "photo" / "pill"}, `chapterlist` | (3.12) |
| 13 | `latetitle` {art: thumbnail file, hold 3-7 s, then: "silence" / "drop"} | title after the opening, followed by 1-2 s of true silence or a 20+ dB music drop (3.13; TRAILER_BRIEF build 4) |
| 14 | `label` on any scene: "File representation" / "Illustrative example" / "as reported" / "Correction" | standard small honesty caption (STYLE_GUIDE 11) |
| 15 | `markcard` {marks[{file, name, sub}] (1 to 4), title, source} | logos or emblems large on the video's paper, each with its name underneath, arriving 0.35 s apart; 3 s (2 to 5). A made graphic. See "Marks: logos and emblems" |
| 16 | `calendar` {title, month or months[] (2 at most), marks[{date, label, strong}], range[from, to], count, week_start, source} | a paper calendar page: days crossed off, marked days ringed with a label tab, the range swept by the highlighter; 5 s (3 to 9). A made graphic. See "Calendar" |
| 17 | `mark` and `backdrop` on any visual | a logo chip on the shot; a related real picture inside a made card. See the sections at the end |

Look: per-video theme object {paper: cream / grey / black, accent1, accent2, serif, condensed, window style, transition}. Captions and the corner bug must not collide with source captions (keep the bottom 200 px rule).

## 2. Pipeline
- `tools/make_video.py`, `tools/render.py`, `tools/motion.py`: accept the new kinds; for `"channel": "your-channel"` skip the old rules that no longer apply (40% animated scenes, explain-for-every-concept, model clips) but keep "nothing new for 4 s" as a check.
- Opening: extend `Trailer.tsx` or add `Opening.tsx` for the engines in TRAILER_BRIEF (A call and answer, C roll call with name stroke, D list, E chorus and montage) and the case opening; 65 to 110 s; no brand sting inside it; the "<channel> presents" card is dropped for this channel; logo at the end.
- Real clip audio: mix a clip's own sound when `own_audio` is true; duck music under it.
- Article and page capture: `tools/capture_page.py` (Playwright, Chromium) saves a full-page PNG of a public page with URL and date in a sidecar JSON, and can return the box of a text match for the highlight. No logins, no paywall bypass, obey robots where the site forbids automated access (then the owner captures by hand, or the headline is typeset with outlet and date).
- Footage: extend `tools/footage.py` sources where licence-clean (US government: DVIDS, White House, Congress committee video, C-SPAN is NOT public domain; Wikimedia Commons video; Internet Archive public-domain collections). Each clip writes source, licence, URL, date fetched into the project's `sources.md`.

## 3. Voice
- `tools/tts.py` / `tts_chatterbox.py`: read `VOICE.md` or per-scene fields in script.json: `gap_after` seconds, `pace`, `exaggeration`, `cfg_weight`. Keep the locked voice and seed. Sentence-level gaps must be real silence in the narration track so pictures and music can fill them.
- Report words a minute while talking, seconds free of voice per minute, and the longest stretch without a 1.5 s gap; fail the check when outside LONGFORM_STYLE targets.

## 4. Music and effects
- `tools/music.py`: add style "longform": (a) collage bed, low and steady; (b) chapter cues with different moods; (c) opening cue, bass-heavy with a build and a clean stop. All generated locally, or free-licence tracks placed in `assets/music/` with the licence saved beside them.
- Music envelope that follows the narration gaps: +12 to +18 dB in gaps for chaptered stories, level for collage (clip sound fills the gap), 1 s of quiet at section breaks, true silence after the title.
- Effects kit in `assets/sfx/` with licences: deep hit, whoosh, ding, paper, shutter, click, typewriter. Generated or CC0. Trigger on arriving elements, not on every cut.

## 5. Checks
- `tools/source_mix.py <project>`: from script.json and the render, share of running time per source (real footage and photos, real documents, made graphics, AI-made, other), longest stretch without real material, longest stretch with nothing new. Fails outside docs/rules/04_STYLE.md part C targets. `tools/make_video.py` runs it before the render (from the plan) and after.
- `tools/compliance.py`: for this channel, photos, pages and headlines are not "footage"; keep clip <= 15 s and footage (moving clips) <= 45%; BLOCK any AI-made visual; BLOCK a clip, headline, page, post or quote without a source line; BLOCK a Your Channel project whose `FACT_CHECK.md` is missing or not PASS.
- After a real render: `/study-video` on our own file and the 12 checks in AVOID_BRIEF section E.

## 6. Packaging and brand
- `tools/thumb_studio.py`: a "print" method for this channel: real photo to black and white, hand-cut edge, paper background, one accent, 2 to 4 words in a heavy condensed face, one small real item as proof; no glow, no gradients. The chosen thumbnail is exported as the title card art.
- Brand options: render three directions to `channel_art/options/<direction>/` (avatar 800x800, banner 2560x1440, watermark, a 3 s end logo, one sample thumbnail and one sample frame in that look): (1) folded paper: serif wordmark on cream with one red folded corner; (2) case file: a dossier tab and stamp mark; (3) marker: black wordmark with one yellow highlighter stroke. Keep the name Your Channel. Do not touch `remotion/src/brandPick.ts` or the live art; the owner picks.

## 7. Proof
1. A 90 to 120 s test piece (`projects/_longform_test/`) on a safe, well-documented public-domain subject using every new component once, with real material. Look at frames every 5 s and at the source-mix report.
2. Fix until it passes AVOID_BRIEF section E.
3. Write `docs/LONGFORM_BUILD_REPORT.md`: what was built, what was installed, what was restructured and why, test results with numbers, what could not be done, what only the owner can do.
4. Only then change `docs/LONGFORM_BUILD_STATUS.md` to READY, update README.md, and copy any changed skills to `skills/`.
5. Do not start a real video. The owner picks the first topic.

## Opening engines

Added 2026-12-23. A scene in `long.scenes` may be a compact spec with `"engine"`; `tools/longform_opening.py` expands it into ordinary scenes (`section: "opening"`, gaps for the pictures, hits only on meaningful lines, the title late, silence after it). `tools/longform.py` and `tools/source_mix.py` expand on their own; `python tools/longform_opening.py projects/<slug>` prints the expansion and the opening numbers, `--write` saves it into `script.json` (the hand-written spec is kept as `script.pre_engine.json`). Hand-written openings still work unchanged.

Shared step keys (a line of an engine): `say`, `image` (picture behind the words), `text`, `highlight[]`, `answers[]` (photos or `{file, start}` clips that answer the line in the gap), `gap` (seconds of narrator silence), `hit: true` (only on a line that carries the story), `stamp`, `show` (any ready visual instead of the statement), `window`, `source`, `pace`, `exaggeration`, `cfg_weight`. The title block is the same in every engine: `{"say", "title", "kicker", "hold": 4.5, "then": "silence"}`.

Checks on the opening (in `LONGFORM_CHECKS.json` and `source_mix.py --planned`, block `opening`): title time (65 to 110 s when an engine is used), cuts a minute before the title (35 target, 22 floor), first picture real, narrator-silent share (40% or more), 5 to 12 hits for engine A.

**A, call and answer** (a line, then a burst of real pictures that answers it):
```json
{"engine": "A", "source": "NASA", "lines": [
  {"say": "Around six hundred million people watched one television picture.", "image": "projects/x/assets/control.jpg",
   "highlight": ["six hundred million"], "hit": true,
   "answers": ["projects/x/assets/crowd.jpg", {"file": "projects/x/assets/clips/a.mp4", "start": 1.0}], "gap": 3.2},
  {"say": "His name was Neil Armstrong.", "show": {"castcard": {"pictures": ["..."], "name": "Neil Armstrong", "role": "Commander"}}, "gap": 1.4}],
 "title": {"say": "This is the speech Nixon never gave.", "title": "The Speech Nixon Never Gave", "hold": 4.5, "then": "silence"}}
```
**C, roll call** (a slogan, then each player: pictures, then the name lands late):
```json
{"engine": "C", "slogan": {"say": "One small step.", "image": "..."},
 "cast": [{"say": "Where one man would climb down a ladder first.", "name": "Neil Armstrong", "role": "Commander", "pictures": ["...", "..."], "hold": 1.8}],
 "punchline": {"say": "Three men. One page.", "image": "..."}, "title": {"say": "...", "title": "..."}}
```
**D, the list** (a lead line, then one word at a time, each answered by pictures):
```json
{"engine": "D", "lead": {"say": "It is a story of", "image": "..."},
 "words": [{"word": "Risk", "pictures": ["...", "..."]}, {"word": "Luck", "pictures": ["..."], "over": "picture"}],
 "title": {"say": "...", "title": "..."}}
```
**E, chorus, statement, montage** (a verdict, real dated quotes stacking, what this video is about, a dated montage):
```json
{"engine": "E", "verdict": {"say": "It was called the greatest week since the Creation.", "word": "Moon"},
 "quotes": [{"text": "...", "speaker": "Neil Armstrong", "role": "from the Moon", "source": "NASA transcript", "date": "July 20, 1969", "portrait": "...", "highlight": ["one giant leap"]}],
 "statement": {"say": "This video is about the speech written in case they never came home.", "image": "..."},
 "montage": [{"file": "...", "date": "July 16, 1969", "label": "Lift off"}], "title": {"say": "...", "title": "..."}}
```
Every quote needs speaker, source and date, or the build refuses it.

**case** (question, the answer everyone gives, the turn, the real document that contradicts it, the question again; title optional):
```json
{"engine": "case", "question": {"say": "Why write a eulogy for men who were still alive?", "image": "...", "answers": ["..."]},
 "belief": {"say": "The answer everyone gives is caution.", "answers": ["..."]},
 "turn": {"say": "That answer is not wrong. But it misses what the page admits.", "image": "..."},
 "contradiction": {"say": "The memo says there is no hope for their recovery.", "show": {"page": {"image": "...", "source": "...", "date": "..."}}},
 "again": {"say": "So why write it?", "image": "..."}}
```

### New kinds (usable anywhere, not only in openings)

- `answerburst {pictures[file | {file, start, credit, focus}], seconds_each, window: rounded|bw|full, stamp, label, bw, source}`
- `castcard {pictures[], name, role, hold, seconds_each, color, label, bw, source}`
- `listword {word, pictures[], word_seconds, seconds_each, said[], over: "picture", kicker, bw, source}`
- `chorus {quotes[{text, speaker, role, source, date|year, portrait, highlight}], verdict, as_reported}`
- `mastmontage {items[{file, date, label, credit}], seconds_each, bw, source}`
- `statement {text, image, highlight[], parts[], kicker, dim, bw, source}`
- `bignumber {number, prefix, suffix, decimals, unit, label, compare, source, date}`
- `evidenceboard {title, items[{type: photo|doc|headline|label|note, file, caption, headline, outlet, date, label, x, y, w, rot, bw}], links[{from, to, label}], source}` (counts as real when most items are photos or clips, else as documents)
- `latetitle`: when `output/THUMBS.json` exists the title assembles from the thumbnail's own layers (`"animate": false` keeps the flat card).
- Any visual: `"hit": true` (a sound hit), `"transition": "pan"|"push"|"sig"|"cut"|"slide"` to override the handover the engine picked.

Look keys (`script.look`): `paper` cream|grey|black (grey = the banner's warm grey, default), `accent1` (per video), `accent2` (marker yellow `#ffd400`, default), `window` tv|rounded|filmgate, `transition` longform|leak|flash|slide|cut (the one signature handover, used on date and chapter cards), `desk` plain|grid|blotter|newsprint.

Test piece: `projects/_longform_open_test` (test only, never narrated or uploaded; engines A and D in the script, C, E and case as specs in `engines_C_E_case.json`). Stills of each kind: `python tools/anim_compare.py kinds projects/_longform_open_test docs/style_test/open_kinds`.

## Themes, variant bundle, chapter cards, endings, flash run, assemble (added 2026-12-23)

Owner's rule: every video looks different (colour theme and the rest of the look); only the channel logo and watermark stay the same.

### The look: `script.look = {"theme": "<name>", "variant": {...}, "window": "tv|rounded|filmgate"}`

Pick it with `.venv/bin/python tools/longform.py look projects/<slug>` (prints the block to paste). It never returns one of the last two themes and no variant option the video before used. Each long render writes its look to `research/longform_themes_used.md`; `check_plan` warns when a video repeats the previous theme or bundle. `tools/longform.py themes` lists the themes and checks their contrast; `tools/longform.py used` prints the log.

Themes live in `remotion/src/longformThemes.json` (one file for Remotion and Python). Each has paper, ink, `accent1` (deep colour, white type sits on it), `accent2` (light highlight, dark type sits on it), the readable text colour on the highlight, caption colours, four chart colours and a two-tone grade for photos. All pass 4.5 to 1 for text and 3 to 1 for chart colours.

| theme | paper | accent1 | highlight (accent2) |
|---|---|---|---|
| marker-yellow | warm grey `#e8e5de` | green `#1b7034` | yellow `#ffd400` |
| signal-red | grey `#ebe8e3` | red `#c8281e` | salmon `#ff9580` |
| cobalt | cool grey `#e4e7eb` | blue `#1f47c4` | sky `#6fd3ff` |
| emerald | grey-green `#e5e8e1` | deep green `#0b6e4f` | mint `#7ee8a2` |
| amber-on-ink | black `#0e0d0c` | orange `#ee5a30` | amber `#ffb300` |
| violet | lilac grey `#e9e6ec` | violet `#5a2fc2` | lavender `#d3b0ff` |
| teal-rust | cream `#efe6d3` | rust `#ae4117` | teal `#62d9cc` |
| tabloid-pink | grey `#ebe8e6` | navy `#14213d` | pink `#ff8fc0` |

Explicit `paper`, `accent1`, `accent2`, `desk`, `transition` in `look` still win over the theme and the bundle.

`look.variant` (one option per key):

| key | options | what changes |
|---|---|---|
| `paper` | fibre, speckle, laid, dots | the paper's texture |
| `desk` | grid, blotter, newsprint, plain | the faint far layer |
| `highlight` | marker, underline, box, tape | how a highlighted phrase is drawn |
| `transition` | longform, leak, flash | the signature handover |
| `chapters` | a list such as `["split", "document", "photo"]` | the order the chapter-card variants rotate in |
| `assemble` | title, image, grid | how the pieces come together |
| `captions` | strip, chips, bare | caption style |
| `endcard` | row, stack, center | end-card layout |

**Not part of the look:** the channel's corner mark and the end logo. They are brand yellow `#ffd400` with black letters, same shape and place, in every video.

### `chaptercard` (3 s, 2.5 to 3.5)

`{"chaptercard": {"title": "Eleven days", "image": "assets/x.jpg", "variant": "photo"|"document"|"split", "tease": "one line", "focus": "50% 20%", "credit": "..."}}`

- `image` (photo, document picture or clip) is graded in the theme's two tones with a slow push-in. Without it the engine borrows the next shot's picture.
- The engine fills `n`, `m` (chapter n of m, drawn as tally ticks), `chapters` (all names, for the progress rail with the current one lit) and, when `variant` is missing, the next variant in `look.variant.chapters`. `style: "pill"` (old scripts) maps to `document`.
- photo: full frame, torn band in the highlight colour wipes across, title word by word. document: the page lies tilted on the paper, marker stroke under the title. split: a block of the deep colour beside the picture behind a torn edge.
- Best as its own scene with empty narration (it then takes 3 s; `"seconds"` overrides). Sound: riser into the card, impact, marker stroke.

### `turncard` (1.2 s) for videos without chapters

`{"turncard": {"text": "Then the phone rang.", "image": "assets/x.jpg"}}`: one phrase with a drawn marker underline over the (borrowed or given) running picture. No number.

### `endcard` (6.5 s, 5 to 8), the last shot of the long video

`{"endcard": {"line": "closing line", "highlight": ["phrase"], "layout": "row"|"stack"|"center", "next": "Next story soon" | false, "words": ["Like", "Share", "Subscribe"], "tagline": "...", "ask": "..."}}`

channel mark, the closing line, then a hand-drawn thumb, arrow and bell arriving one after another with their words, a marker loop round Subscribe, and the "next story soon" strip. No emoji, stock icons or platform logo. `layout` defaults to `look.variant.endcard`. When the video ends on it there is no separate end logo and the corner mark leaves as it starts. It counts as a made graphic and is exempt from the "nothing new for 4 s" count while it animates. Sound: paper, a pop per icon, marker loop.

### `flashrun`: the trailer's "coming up" run

`{"flashrun": {"items": [{"file": "assets/a.jpg", "word": "Landing", "seconds": 1.0}, {"clip": "assets/clips/b.mp4", "start": 12, "word": "Alarm"}], "transition": "flash"|"cut", "window": "full"|"rounded", "label": "Coming up"}}`

5 to 7 flashes, 0.9 to 1.6 s each (1.2 by default; the times are scaled to the narration), one big word on a highlight stroke and one hit per flash. Counts as real material.

### `assemble`: the signature "pieces come together"

`{"assemble": {"pieces": [{"file": "assets/a.jpg", "label": "Crew"}, "assets/b.jpg"], "title": "Eleven Days", "kicker": "How it really happened", "form": "title"|"image"|"grid", "image": "assets/key.jpg", "tiles": [4, 3], "is_title": true, "hold": 5, "then": "silence"|"drop", "line": "closing line instead of a title", "source": "..."}}`

- 6 to 12 real pieces start scattered, turned and soft, drift, then lock one by one with overshoot (a tick each), a flash and an impact when the last one lands (after 3.4 s at most), then the result holds.
- `form` (default `look.variant.assemble`): title = a gapless wall behind big type; image = the key picture built from jigsaw tiles (`image`, default the first piece; `tiles` columns and rows); grid = an evidence wall with the title on a torn strip.
- Without `pieces` the engine takes up to 9 pictures the video has already shown.
- **As the title:** `"is_title": true`. It is then the title moment everywhere `latetitle` was: opening end, title time in the opening report, the opening cue builds to the moment the pieces land, the deep hit, true silence after `hold` (seconds from the start of the shot, 5 by default). In an opening engine spec write `"title": {"title": "...", "assemble": {"pieces": [...], "form": "grid"}}`. Kinds that count as the title: `latetitle`, and `assemble` with `is_title`.
- **As the closing:** an `assemble` with `line` right before the `endcard` (silent scene, 5 s, 4 to 6).

### Shorts (not in use)

Shorts were taken out of the workflow on 2026-12-26 (owner). Archived rules: (archived, not in this repo) .

### Effects

- New effects in `tools/sfx.py`: riser, impact, lock, pop, marker.

## Design fixes from the audit (added 2026-12-23, code5)

Stills of every fixed kind: `docs/style_test/v4_design_fixes/` and the sheet `docs/style_test/v4_design_fixes.jpg`. Old script fields still render.

- **Credits and sources.** `tools/longform.py` writes every on-screen credit as `Photo: creator / licence`, 60 characters at most, no URL, never cut inside a word or a name (`short_credit`, `clean_source`, `run_credit`). A run of pictures gets ONE line, `credit_run`. A credit file may carry `"credit_line"` (exact creator text) and `"focus"`. All credits sit in the source band (y 54 to 102, right); made graphics put their source bottom left (y 866); no text is under 28 px.
- **Count-ups are gone.** `bignumber`, `barchart`, `nodes` amounts cut the true value in with a slam; no in-between value is ever on screen.
- **`page`.** No tilt (`"mode": "tilt"` is accepted and ignored). The engine picks: `establish` (whole page with a tag), `read` (flat crop where the marked line is 36 px type or more), `lift` (the page as proof plus the sentence typeset large: `"lift": "exact words"` or a list, one per highlight; filled as `lifts` from a capture's notes when they exist) or headline capture (`"as": "headline"`, `"outlet"`; set by the tool for files under `headlines/`: 1100 to 1500 px wide with an outlet and date tag).
- **`clipwindow`.** Label above, source below. `own_audio` clips are 1536x864, never faded or scaled, and always cut in and out; muted clips are 1344x756. A phone-shaped video in a blurred frame is found by the tool (`"crop": [x, y, w, h]`; `"crop": false` turns it off) and shown tall with its label, optional `"quote"` and source beside it. `"no_sound": true` adds "no sound".
- **`statement`.** The picture is a torn panel on the right, the words on the left (`"side": "left"` flips, `"layout": "over"` is the old look). `noCaptions` (written by the tool) hides the caption while the same words are on screen.
- **`map`.** Cut to the places named, their countries filled (`"fill": false` turns it off), a flow line from the first label to the others (`"flow": [[0, 1]]` or `false`), 40 px labels. Give it a `title` that states the point.
- **Lists, nodes, board, timeline.** First item within 20 frames; nodes are photo prints or name tiles around a hub; the board is a grid inside the safe area with whole captions; timeline dates above the line, text below.
- **Photos** are never scaled above 130% of their own pixels: a small picture lies on the desk as a print. `focus` works on every photo kind.

**Engine additions (2026-12-24, second Your Channel video).** End card: in the `row` layout with `"watch_next": true`, give `"next_image"` (the earlier video's real thumbnail) and `"next_title"` and the watch-next frame shows them. Clip with its own sound: give `clipwindow` a `"quote"` (the exact checked words) and a full-frame clip shows it as a caption over the picture. Thumbnails: `tools/thumb_compose.py` has a fourth layout, `count`. Labels: keep them to about 30 characters in the long video, or they are cut.

## Story kinds (added 2026-12-24, after the owner's notes on the second video)

The notes: numbers and text in the trailer were "too big and with a patch"; a good video "puts it behind the image and integrates it"; "put as much video as you can"; and the ending repeated the first video's puzzle. These kinds answer them. Code: `remotion/src/CollageStory.tsx`, `tools/longform.py` (search `bleed`), `tools/cutout.py layer()`. Test piece: `projects/_engine_test_story` (`build_script.py`, `run_test.py`; frames in `frames/`, sheet `SHEET.jpg`). Old scripts build exactly as before.

Shared look of the in-picture text: white, or the look's highlight colour; a soft shadow; a gentle dark gradient only in the corner where the words stand; no box, no strip, no tape. It fades and tracks in (the letter-spacing settles and it rises 12 px). The source is one small line (22 px) at the bottom left, right of the corner mark and under the caption line, as "Source, date".

### `bleed`: a real clip or still over the whole frame

`{"bleed": {"file": "assets/clips/a.mp4", "start": 0.5, "text": "The handshake", "sub": "Seven seconds for the cameras", "label": "Mar-a-Lago", "place": "lower-left", "source": "The White House", "date": "22 Dec 2026"}}`

- `file`: a video or a picture, found the same way as `clipwindow`. A clip keeps its own colour and is cover-fitted with no window and no frame; a still gets a slow push (a picture too small for the frame lies on the dark desk as a print, rule 5.1.5).
- `own_audio: true`: the clip's sound plays and the narration waits (as `clipwindow`); give `quote` (the exact checked words, shown as a soft caption; `"quote_place": "upper"` moves it to the top when the clip has its own lower third) and `label` (the speaker or the place, small capitals).
- `text` (a few words, 9 at most; 54 to 84 px by length, or `size`), `sub` (30 px), `highlight` (phrases of `text` in the highlight colour), `color: "highlight"`, `place`: `lower-left` (default), `lower-right`, `center`, `upper-left`. The text arrives on the visual's first cue word (`"cues": ["word"]`).
- Counts as real material. Needs a source: `source` (and `date` for a clip), or a credit file beside the file. Two bleeds in a row, or a bleed after a clip window or a burst, change on a hard cut. The compliance limits for clips (15 s each, 45% of the running time, the news-excerpt rules) count a bleed clip like a clip window.

### `behindtext`: a word or number behind the person

`{"behindtext": {"image": "assets/photos/portrait.jpg", "text": "58", "side": "left", "sub": "Three seats short of a majority", "highlight": ["Three seats"], "color": "highlight"}}`

- Layers, back to front: the photo (slow push-in), the huge word (300 to 520 px by length, the condensed display face, white or the highlight colour at 90%, half a pixel of blur and a faint pass of the photo over it so it takes the picture's light), then the subject cut out of the same photo. The word moves less than the picture grows.
- `cut`: a cut-out PNG made by `tools/cutout.py`. Without it the engine makes the layer (`cutout.layer()`, the photo's own shape, not cropped) and caches it beside the photo as `<name>_layer.png`.
- `side`: `left`, `right` (about a quarter of the word is tucked behind that edge of the subject) or `center`; `text_y` (0 to 1) moves the word up or down; `sub` is a small line in front at the bottom; `source` or the photo's credit file gives the source line.
- Plan check: a note when less than 45% of the word's box shows beside the subject, or when more than 36% of its width is hidden in one stretch (the middle letters behind a face), with the advice to move `side` or shorten the text; and a note when no cut-out could be made. The check cannot judge the cut-out itself: a busy background can be taken for the subject, so look at a frame.

### `"style": "inpicture"` on `bignumber` and `statement`

`{"bignumber": {"style": "inpicture", "image": "assets/photos/plenum.jpg", "number": 61, "unit": "seats", "label": "What a government needs", "compare": "Half of 120, plus one.", "source": "Parliament", "date": "2026"}}`
`{"statement": {"style": "inpicture", "image": "assets/photos/night.jpg", "text": "Nobody had the numbers.", "highlight": ["the numbers"], "kicker": "Election night", "source": "Photo: ..."}}`

- The number or the line sits over a dimmed full-frame photo with a shadow: no marker label, no highlight block, no paper. The label is small above the number; key words of a line take the highlight colour only. `dim` (0.5), `bw`, `place: "center"`, `color: "highlight"`.
- The in-picture number counts up over about 0.6 s and lands. This is the one place a count-up is back (the owner asked for it on 2026-12-24); `"count": false` cuts the true value in instead, as rule 8.3.2 asks everywhere else.
- Without `style` both kinds look as they always did. `bignumber` still counts as a made graphic; a statement over a picture counts as real, as before.

## Reveal styles (added 2026-12-24)

Owner's rule: the title reveal and the ending are different in every video. Six styles; the ledger (`research/longform_themes_used.md`, column `reveal`) records the one a video used and the plan check notes a repeat of any earlier video (owner, 2026-12-24: never the same twice; build a new style when the list runs out). The trailer style goes in `look.variant.trailer` and is checked the same way against the ledger's "Trailer styles used" line. `tools/longform.py look` puts one in `look.variant.reveal` that the last two videos did not use.

| style | what happens | needs |
|---|---|---|
| `depth` | the title (or `number`) stands behind the subject of a photo while the camera pushes in; then the subject dims and the title comes forward | `image` (one clear person) |
| `press` | 3 to 5 front pages or headline crops land on the desk one on another; the last sheet is the title set as a newspaper headline | `images` |
| `redact` | the title lies under black bars on a sheet; the bars lift off one by one | nothing |
| `board` | a vote board: seat dots light up, the counter runs with them and lands on `number`, the title types under it | `number`, `total` (120), optional `majority`, `unit` |
| `split` | two pictures share the frame, then slide apart; the title stands between them | `images` (two) |
| `assemble` | the pieces come together (the existing one; forms title, image, grid) | `pieces` |

Fields of every style: `text` (the title or closing line), `sub` (one small line), `image` / `images`, `number`, `source`. Each runs 3 to 5 s, the title lands after 1.7 to 2.3 s and the last frame is a clean hold.

- **As the title** (end of the opening): `{"latetitle": {"style": "depth", "image": "...", "text": "48 Seats", "sub": "...", "hold": 4.5, "then": "silence"}}`. Everything a late title does still happens: the hit (now on the frame the title lands), the silence after `hold`, the title time in the opening report. `"style": "assemble"` on a late title is the same as an `assemble` with `is_title` (`images` become its pieces). In an opening engine spec the title block takes the same keys. A `reveal` may also carry `"is_title": true`.
- **As the closing card** (the silent shot before the `endcard`, 4 s, 3 to 5): `{"reveal": {"style": "board", "number": 61, "total": 120, "text": "One Seat Over", "sub": "..."}}`. The older way of writing the closing still works and takes the new styles: `{"assemble": {"ending": "press", "line": "...", "pieces": [...]}}` becomes that reveal (`line` is its text, `pieces` its images); without `ending` it is the pieces-come-together card as before.
- Without `style`, a `latetitle` or `reveal` takes `look.variant.reveal` (a late title that has thumbnail art keeps its thumbnail card unless `style` is written).
- Sound: small sounds while the reveal builds (paper for press, marker for redact, clicks for board, a whoosh for depth and split), a riser, and the hit as the title lands.

## Marks: logos and emblems (added 2026-12-24)

Owner's rule: "whenever you show some specific brand, company or institution try to put its logo or symbol", for example a party's logo at the moment the party is named. Code: `MarkChip`, `MarkOverlay`, `MarkCard` in `remotion/src/CollageStory.tsx`; drawn once for every kind by `CollageShot` in `Longform.tsx`; `tools/longform.py` (search `mark_list`). Test: `.venv/bin/python projects/_engine_test_story/marks_test.py` (stills in `frames_marks/`, sheet `SHEET_marks.jpg`).

**On any shot**, beside the kind (next to `at`, `cues`, `hit`, `hold`):

`{"bleed": {...}, "mark": {"file": "projects/<slug>/assets/logos/x.png", "name": "Yashar", "place": "upper-right", "at": 0.3, "source": "Wikimedia Commons, public domain"}}`

- `mark` is one object, a list of up to 3 (a row at the place of the first one), or a bare file path. More than 3 fails the plan check; a mark without `name` is a warning.
- `file`: PNG or JPG (convert an SVG to PNG; never redraw a logo). `name`: printed under the logo inside the chip, small capitals, 28 px. `place`: `upper-right` (default), `upper-left`, `lower-right`, `lower-left`, `center`. `at`: seconds into the shot (0.3). `chip`: `"dark"` or `"light"` to overrule the engine's choice.
- **No alteration.** The logo is shown as the file is: never recoloured, cropped or stretched (`object-fit: contain`, 14 px padding), turned 0.6 degrees at rest (2 at most while it settles).
- **The chip.** A paper card in the look's card colour with a soft shadow; light on a dark desk too. The logo sits on a white plate, 134 px high (the chip is 150 px, about 196 px with a name). When the artwork is mostly light (mean luminance of its opaque pixels above 0.72, measured at plan time by `mark_chip`), the plate is ink-coloured so a white logo stays readable. It scales from 0.86 to 1 over 8 frames and stays to the end of the shot; a small paper tick sounds when the mix has room for it.
- **Where it sits.** 96 px from the sides. Upper right: under the source band and under an honesty label when there is one (70 px from the top on full-frame pictures). Lower places stand 200 px above the bottom edge (236 on paper cards), clear of the corner mark, the source line and the captions. On charts check a frame: `seatchart` prints its big number at the upper right, so use `upper-left` or `lower-right` there.

**`markcard`** (its own shot): `{"markcard": {"title": "Three lists, one bloc", "marks": [{"file": "...", "name": "Norda", "sub": "12 seats"}, ...], "source": "Logos: Wikimedia Commons"}}`. 1 to 4 logos (anything else fails), plate 264 px high (chip 280), name in the serif under each chip (44 px; 38 with four), `sub` 28 px, arriving 0.35 s apart. 3 s by default when silent (2 to 5). Counts as a made graphic and needs `source` (or a credit file beside every logo).

**Files.** `projects/<slug>/assets/logos/<name>.png` with a credit file `<name>.json` beside each (title, creator, license, source), like photos. A missing file is a build problem. Many logos are trademarks even when the file is public domain: use them only to identify who is being talked about.

## `backdrop`: a related picture inside a made card (added 2026-12-24)

Owner, on a plain-paper `quotecard` and `timeline2`: "in this kind of frames, I want you to put related images at the back". Code: `Backdrop` in `CollageStory.tsx`, laid over the card by `CollageShot` with a blend (so every kind takes it), `tools/longform.py` (search `backdrop_of`).

`{"quotecard": {...}, "backdrop": {"file": "projects/<slug>/assets/photos/x.jpg", "side": "right", "dim": 0.55, "blur": 6, "tint": false, "start": 0, "source": "Photo: Name / CC BY 2.0"}}` (a bare string is the file).

- Made for: `quotecard`, `timeline2`, `chapterlist`, `barchart`, `seatchart`, `wordcard`, `datecard`, `statement` (without its own image), `bignumber` (plain style), `markcard`, `calendar`. On another kind the plan check adds a note.
- `file`: a still or a clip (`.mp4`, muted, from `start` seconds). `side`: `right`, `left` or `full`; default `full` for `wordcard`, `datecard`, `timeline2`, `seatchart`, `markcard`, `calendar`, else `right`. Put the picture on the side the card's text is not on. `dim` 0.45 to 0.85 (0.55), `blur` in px (6), `tint: true` colours it with the look's accent.
- How it is graded: on a light card the photo is desaturated, lifted, washed toward the paper and multiplied onto it; on a dark card it is darkened toward the desk and screened onto it. With a side it feathers into the plain paper toward the text; `full` adds a paper-coloured glow under the middle. A push-in from 1.00 to 1.06 over the shot, grain on top.
- Contrast measured in the test stills (type against the strongest backdrop pixel): light cards 7.7:1 to 8.8:1, dark cards 8.3:1 to 12.2:1. A `dim` under 0.55 on a light card can fall below 7:1: look at a frame.
- Credit: `source` inside `backdrop`, else the credit file beside the picture; shown in the source band at the top (the same plate `statement` uses), beside the card's own source line. No credit at all fails `missing_sources`.
- Source mix: a made card with a backdrop counts HALF as real material and half as a made graphic, and it counts as real material for the "12 s without real material" check (`check_plan`). `tools/source_mix.py` has its own counting and was not changed.

## `calendar`: dates and date ranges (added 2026-12-24)

`{"calendar": {"title": "One week left", "months": ["2026-11", "2026-12"], "marks": [{"date": "2026-11-08", "label": "Mandate"}, {"date": "2026-11-29", "label": "Unity meeting: no deal"}, {"date": "2026-12-06", "label": "Deadline", "strong": true}], "range": ["2026-11-29", "2026-12-06"], "count": "7 days left", "week_start": "sun", "source": "..."}, "cues": ["mandate", "meeting", "deadline"]}`

- `month` (one, "YYYY-MM") or `months` (two at most, side by side). `week_start`: `sun` (default) or `mon`. English month names and weekday letters. Code: `Calendar` in `CollageData.tsx`.
- Motion: the days before the first mark are crossed off one after another (days passing); each mark gets a hand-drawn ring in date order, a label tab on the right (date 28 px, label 34 px) and a thin leader that runs between the week rows; `range` is swept by the highlighter week by week; a `strong` mark is a filled accent ring that pulses; `count` lands large under the tabs.
- Timing: one cue word per mark in `cues`, in date order; without cues the first ring comes after 1 s and the rest 0.5 s apart. 5 s by default when silent (3 to 9). A marker sound on each ring.
- Sizes: one month 760 px wide (days 40 px), two months 596 px each (days 34 px); pages tilt 1.1 to 1.3 degrees with a soft shadow and stay light paper on a dark desk. With `backdrop` the pages lie over the picture.
- The month grid comes from Python (`month_grid`); the plan check (`calendar_problems`) compares it with the `calendar` module, asserts 2026-11-01 is a Sunday and 2026-12-01 a Tuesday, and fails on a date that does not exist or lies outside the months shown. A made graphic; needs `source`.
- Use it when the story turns on a deadline or a count of days; `timeline2` stays the choice for events months or years apart.

## End card: the watch-next link frame (added 2026-12-24)

Owner: "instead of the image, make a hyperlink, something like that, so that someone can click and redirect". A video file cannot hold a link; on YouTube the clickable thing is the end-screen element placed over the last 5 to 20 s at upload. So `"next_link": true` turns the watch-next slot into a clean target for it:

`{"endcard": {"line": "We read the record.", "watch_next": true, "next_link": true, "next_title": "Acme Without Its Founder Lasted 11 Days"}}`

- The slot (96,250, 768x432: 16:9, 40% of the frame width) stays plain inside so YouTube's video element covers it exactly; "Watch next" above, `next_title` under it set like a link (accent colour, underlined, a small arrow), a marker arrow pointing at the frame, and a pulse on the frame every 2 s. `next_image` is not drawn. `next_link` sets the `row` layout (the only one with the slot).
- The positions are written as fractions of the frame into the shot's data (`end_screen`) and into `output/UPLOAD_LONG_<slug>.json` as `"end_screen": {"video_element": {"x": 0.05, "y": 0.2315, "w": 0.4, "h": 0.4}, "subscribe_element": {"x": 0.6406, "y": 0.25, "w": 0.1562, "h": 0.2778}, "from_s", "to_s", "next_title"}`. The uploader places the two elements there in YouTube Studio; nothing is clickable until that is done.
- Without `next_link` the end card is as before (the thumbnail picture in the slot).

