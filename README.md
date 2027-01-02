# youtube-long-form-automation

A Claude Code plugin, and the toolbox it drives, for making **long YouTube videos**: sourced, story-driven explainers in a paper-and-print collage style, from topic research to a reviewed file ready to upload.

It is built around three ideas:

1. **Every step has a written procedure.** Research, storytelling, the trailer, design, voice, music, packaging, review and publishing each have a rule file with numbered rules, the reason for each rule, and a pass or fail gate. Nothing is left to "make it good".
2. **Two swarms of agents with different personalities** do the judging. One picks the topic, with one seat for each signal YouTube's recommendation system follows. The other reviews the finished video and sends it back to be fixed, in a loop, until it passes.
3. **Every step also runs alone.** `python pipeline.py run <step>` runs one step and shows what it leaves behind, so you can use only the news radar, only the trailer check, or only the review pack.

Long videos only. There is no Shorts workflow in this repo.

![A timeline scene](docs/img/scene_timeline.jpg)

---

## Contents

- [What it makes](#what-it-makes)
- [Who it is for](#who-it-is-for)
- [What to call it: plugin, skill, agent](#what-to-call-it-plugin-skill-agent)
- [How it works](#how-it-works)
- [Install](#install)
- [Make a video](#make-a-video)
- [Run one step alone](#run-one-step-alone)
- [Run it on a server](#run-it-on-a-server)
- [The topic swarm](#the-topic-swarm)
- [The review swarm and the fix loop](#the-review-swarm-and-the-fix-loop)
- [See or change a seat's personality](#see-or-change-a-seats-personality)
- [The trailer](#the-trailer)
- [The rule files](#the-rule-files)
- [Skills](#skills)
- [What each tool does](#what-each-tool-does)
- [Folder map](#folder-map)
- [Honest limits](#honest-limits)
- [Licence and material](#licence-and-material)

---

## What it makes

Explainer videos in the style popularised by channels like Vox: the real thing on screen (archive film, the actual document, the actual headline), marked up by hand, with maps, charts and timelines that build one piece at a time, over a narrator telling it as a story.

These pictures were rendered by this repo from demo data (`examples/render_examples.py`). The numbers are public figures about the Apollo programme.

| | |
|---|---|
| ![Bar chart](docs/img/scene_barchart.jpg) | ![Seat chart](docs/img/scene_seatchart.jpg) |
| ![Map with a journey](docs/img/scene_map.jpg) | ![Node diagram](docs/img/scene_nodes.jpg) |
| ![Date card](docs/img/scene_datecard.jpg) | ![Chapter list](docs/img/scene_chapterlist.jpg) |

The made graphics above are a quarter to a third of a video. The rest is real material that you collect for your story: clips in a framed window with source and date, scanned pages with a marker on the exact words, cut-out portraits with name cards. Those scene kinds are in `remotion/src/Collage*.tsx` and listed in `docs/rules/04_BUILD.md`. They are not pictured here because this repo ships no third-party footage or photos.

Every video opens with a trailer made of composed, moving scenes. These frames are from the trailer demo, which uses drawn placeholders where your footage goes:

| | |
|---|---|
| ![Trailer scene](docs/img/trailer_scene_1.jpg) | ![The join between two scenes](docs/img/trailer_join.jpg) |
| ![Trailer scene with two prints](docs/img/trailer_scene_3.jpg) | ![The title formed from the pieces](docs/img/trailer_title.jpg) |

A finished project leaves: the video (1080p, or 4K when the machine can), subtitles, chapters, three thumbnails, the description with sources and credits, tags, and a set of check reports.

**Every video looks different.** Colour theme, paper, highlight style, transitions, chapter cards, the title reveal, the music and the trailer's world are chosen new each time and written in a ledger. Only the channel's logo and watermark repeat. This is a rule, not a nicety: YouTube does not monetise channels whose videos look made from a template.

## Who it is for

**The niche it is built for:** the real story behind an event people followed. A rise or a fall, a takeover, a collapse, a decision made in a room. Four buckets: power, money, sports, fame. Recent news or a renowned older event with a rich public record.

It fits when:

- the story is about **people and what they did**, and has a reversal;
- it can be **proven from the public record** (filings, court documents, official reports, hearings, recorded speech);
- **real material exists** to fill the screen (archive film, photos, headlines, documents);
- it can be told **without accusing anyone** beyond what the record shows.

It also works, with the same rules, for history, business stories, science and technology history, and biography.

It does **not** fit: opinion or commentary channels, tutorials, gaming, vlogs, anything that needs a face on camera, breaking news as it happens (the rules wait for confirmation), and anything that relies on AI-generated pictures of real people or events (the rules forbid them).

**For developers:** you need to be comfortable with a terminal, Python and Node. Built and used on a Mac with Apple silicon. Linux should work for everything except a few Mac-only conveniences (`caffeinate`, system fonts); Windows is untested.

## What to call it: plugin, skill, agent

| Word | What it means here |
|---|---|
| **Skill** | One written procedure Claude Code follows when you type its name, such as `/topic-swarm` or `/fact-check-story`. This repo has 17 (`skills/`). |
| **Agent** (subagent) | A separate Claude with its own instructions and personality, started by a skill to do one job and report back. This repo has 19 (`agents/`). A **swarm** is several of them run together. |
| **Plugin** | A package of skills and agents that Claude Code can install. **This repo is a plugin** (`.claude-plugin/plugin.json`). |
| **Connector** | A link to an outside service. This repo has none. |

So: it is a **Claude Code plugin** that bundles skills and agents, together with the Python and Remotion programs those skills run. The programs live in this folder, which is why the recommended way to use it is to clone the repo and open Claude Code inside it (see [Install](#install)).

## How it works

```mermaid
flowchart TD
    A[News radar + renowned events] --> B[6 to 10 candidates with numbers]
    B --> C{{Topic swarm: 8 seats, 2 rounds}}
    C -->|veto or below pass mark| A
    C --> D[Sources: primary first, everything saved]
    D --> E[Story: question, ending, beats, lines, trailer lines]
    E --> F{Gate A: fact-check and fairness}
    F -->|fail| E
    F --> G[Trailer built alone, owner picks]
    G --> H[Look, voice, music, thumbnails, render]
    H --> I{Build checks}
    I -->|fail| H
    I --> J{{Review swarm: 10 fresh agents}}
    J -->|FAIL: one merged fix list| H
    J -->|PASS| K{Gate B: fact-check of the finished file}
    K --> L[Upload sheet] --> M[Upload, only on the owner's word]
    M --> N[Feedback at 48 hours and 7 days] -.-> C
```

The numbered procedure behind this picture is [`docs/RULEBOOK.md`](docs/RULEBOOK.md): 48 steps, each naming its rule, its tool or skill, its gate and the file it leaves. A step whose gate fails is fixed and run again. It is never skipped.

Four rules sit above everything:

- **Platform rules first.** [`docs/rules/00_YOUTUBE_PLATFORM_RULES.md`](docs/rules/00_YOUTUBE_PLATFORM_RULES.md) lists what YouTube removes, strikes or refuses to monetise, with the gate for each.
- **Fairness.** No topic, title, thumbnail, line, picture pairing or music choice may read as an accusation or claim more than the record shows.
- **Variety.** No two videos share a look.
- **Real material.** No AI pictures or clips. Every clip, headline, page and quote carries its source and date on screen.

## Install

```bash
git clone https://github.com/dhwanilTrojanpy/youtube-long-form-automation.git
```

```bash
cd youtube-long-form-automation && ./setup.sh
```

`setup.sh` is safe to run again. It checks ffmpeg, creates a Python 3.12 environment in `.venv`, downloads the Kokoro voice model (about 350 MB), installs the Chatterbox expressive voice in its own environment (about 2 GB), installs the Remotion packages, copies the skills into `.claude/skills/` and the swarm seats into `.claude/agents/`, and ends with a check list. You need `ffmpeg`, Node.js and [Claude Code](https://code.claude.com/docs). On a Mac the installer uses [Homebrew](https://brew.sh) for ffmpeg; on Linux it uses the system package manager (`FFMPEG_AUTO=1 ./setup.sh` installs it for you).

Then set your channel:

1. `config/channels/your-channel.json`: name, positioning, buckets, playlists, audience.
2. `remotion/src/channelBrand.ts`: the name, two or three letters for the mark, the tagline.
3. `.env` (copied from `config/env.example`): optional keys. Never commit it; `.gitignore` already excludes it.

Check the installation at any time:

```bash
python pipeline.py doctor
```

**As a plugin only.** If you want just the skills and the swarm seats in another project:

```bash
claude plugin marketplace add dhwanilTrojanpy/youtube-long-form-automation
```

```bash
claude plugin install youtube-long-form-automation@youtube-long-form-automation
```

Installed this way, skills are namespaced (`/youtube-long-form-automation:topic-swarm`). The skills call programs in `tools/` by relative path, so the steps that run a tool only work when Claude Code is opened in a clone of this repo. The plugin install is useful for reading and reusing the procedures and personas; the clone is what makes videos.

## Make a video

Open Claude Code in the folder and type:

```
/long-form-autopilot
```

It walks the whole procedure and stops at each gate. Or go phase by phase:

| You type | What happens |
|---|---|
| `/topic-swarm` | radar, candidates, eight seats score and debate, a ranked table, a pick |
| `/longform-story` | the script, trailer lines, voice sheet, edit plan and packaging for the picked topic |
| `/fact-check-story` | Gate A: a fresh agent checks every claim and every person |
| `/make-video` | look, voice, music, thumbnails, render, build checks |
| `/review-swarm` | ten fresh agents review, the fixes are applied, repeat until PASS |
| `/upload-video` | only when you say so, at the visibility you choose |
| `/community-post` | a teaser one or two days before as a set of 3 to 5 finished square images (a swipe story, not a text post), the post on the day and an optional poll; you post them |

Long jobs (voice and render) run under a supervisor that survives a closed terminal and resumes where it stopped:

```bash
python pipeline.py run build projects/<slug>
```

How much of your time it takes: picking the topic if you want to, choosing the trailer and the music by ear, listening to the voice once, and saying "post it". The gates do the rest.

## Run one step alone

```bash
python pipeline.py list
```

```bash
python pipeline.py show render
```

```bash
python pipeline.py run radar
```

```bash
python pipeline.py status projects/<slug>
```

`list` prints every step. `show` prints one step's command, rule file, gate and outputs. `run` runs it. `status` shows which steps have left their files in a project.

There are two kinds of step. A **tool** step is a Python program and runs by itself. An **agent** step needs judgement, so it is a skill; `run` prints the prompt to type in Claude Code, or starts it for you with `--agent`.

| Phase | Step | Kind | What it does | Leaves |
|---|---|---|---|---|
| 1 Research | `policy` | tool | checks YouTube's policy pages for changes | `research/policy/` |
| | `radar` | tool | stories of the last 1 to 3 days: outlet count, public interest, YouTube coverage, ad-safety colour | `research/news/radar_<date>.md` |
| | `trending` | tool | renowned and trending subjects people are looking up | `research/deep/` |
| | `topic-check` | tool | numbers per candidate: Wikipedia reads, videos this month, median and best views | a table beside the input |
| | `angle` | tool | counts look-alike videos for each angle; PASS or FAIL | `research/angles/` |
| 2 Topic | `topic-swarm` | agent | eight seats, two rounds, vetoes and weights | `TOPIC_SWARM.md`, `TOPIC.md` |
| | `uniqueness` | tool | has this story or title been made already | `output/UNIQUENESS_long.json` |
| 3 Sources | `sources` | agent | collect and grade sources, primary first | `sources.md`, `reference/INDEX.md` |
| 4 Story | `story` | agent | question, ending, beats, lines, trailer lines, voice sheet, edit plan, packaging | `SCRIPT.md`, `script.json`, `EDIT_PLAN.md` |
| | `script-check` | tool | delivery rules on the written script | `output/DELIVERY.json` |
| | `trailer-check` | tool | counts questions, instructions, explaining words and numbers in trailer lines | a printed report |
| | `bystander-check` | tool | no uninvolved person pictured beside a sensitive claim | a printed report |
| 5 Gate A | `fact-check` | agent | every claim and every person, before any voice is made | `FACT_CHECK.md` |
| 6 Design | `look` | tool | picks this video's look, never the last video's | the `look` block |
| | `source-mix` | tool | share of real footage, documents and made graphics | `output/SOURCE_MIX_plan.json` |
| 7 Build | `voice` | tool | narration sentence by sentence, each read back by speech-to-text | `work/long/` |
| | `voice-check` | tool | re-checks and re-speaks failed sentences | `work/VOICE_CHECK.json` |
| | `thumbnails` | tool | three thumbnails that differ in layout and colour | `output/thumbnail_A/B/C.png` |
| | `preview` | tool | renders only the first minute | a preview file |
| | `render` | tool | the long video, in segments that resume | `output/LONG_<slug>.mp4` |
| | `build` | tool | all of phase 7 and 8 as one supervised run | `output/RUN_SUMMARY.json` |
| 8 Checks | `checks` | tool | source mix, compliance, uniqueness, QA, upload images | `output/RUN_SUMMARY.json` |
| | `final-listen` | tool | transcribes the final mix and compares it with the script | a printed report |
| 9 Review | `review-pack` | tool | frames, transcript, measurements, the phone-size shelf | `review_pack/round<N>/` |
| | `review-swarm` | agent | the review and fix loop | `REVIEW_SWARM.md` |
| | `human-review` | agent | the single fresh-eyes reviewer (instead of the swarm) | `HUMAN_REVIEW.md` |
| 11 Upload sheet | `upload-check` | tool | description, chapters, tags, credits, thumbnail size, subtitles | a printed report |
| 12 Upload | `upload` | agent | uploads at the visibility you chose | `POSTED.md` |
| 13 Feedback | `kpis` | tool | the channel's public numbers | `research/feedback/` |

A quick one to try with nothing set up but Python:

```bash
printf "A founder ran it for nineteen years.\nHow did she lose it?\nWe will go through every step.\n" > /tmp/lines.txt && python pipeline.py run trailer-check /tmp/lines.txt
```

It fails the second line as a question and the third as an instruction, which is what the trailer rules ask for.

## Run it on a server

The folder [`deploy/`](deploy/README.md) runs the workflow on an always-on Linux server with no screen, by cron. You hear from it only by email and you decide only by replying to email.

- `deploy/run_job.sh` wraps each scheduled job: one copy at a time, a log per day in `logs/cron/`, a time limit, and an email with the last log lines when a job fails.
- `deploy/approval.py` emails you when a trailer or a finished video is ready, with a small preview attached, and reads your reply. The first word decides: APPROVE, CHANGES or REJECT. Nothing is uploaded without an approved record for that exact file.
- `deploy/run_agent.sh` starts one unattended Claude Code run with `deploy/AGENT_BRIEF.md`, which says where the run must email you and stop.
- **A week built around the news** (`docs/WEEK_PLAN.md`, `tools/week_plan.py`, `deploy/crontab.week.example`): research and script on Tuesday, the image post the same afternoon once the script passes its fact check, Wednesday for new facts, pictures and clips, the video built on Thursday after a last update of the facts, and Friday kept for a last look at the news before it goes out. By default the narrator is the channel's own made-up voice and the build waits for nobody; only when the week is set to the owner's own narration does it wait for his recording, and then it never uses a made-up voice in its place. `week_plan.py may post|update|build|publish` refuses the wrong day's work, and `week_plan.py queue add` hands a chosen topic to a week.
- **The daily Short comes first** on a machine that makes both (`tools/short_first.py`, `deploy/run_job.sh --short-first`): a heavy long-video job waits until the day's Short is queued, uses the night before the Short starts, and is paused if memory runs short while a Short is being made. On a weekday when no Short is made it does not wait (`SHORT_FIRST_DAYS`, or the Shorts repo's `making.days` or `posting.days`).
- **Posts are pictures** (`tools/post_images.py`, `config/post_theme.json`): the teaser is 3 to 5 finished square images with real, free-to-use photos and few words. There is no text-only teaser. The first image's headline is picked from at least five written ideas by a fresh reviewer who answers "would a stranger stop and swipe?"; the check fails without that.
- `deploy/install_cron.sh` installs the schedule in `deploy/crontab.example`. `deploy/health_check.sh` checks disk space and the Claude sign-in once a day.

Two things to know before you use it. The unattended run skips Claude Code's permission prompts, because nobody is there to answer them, so use a server that holds nothing but this project. And approval by email is only as safe as the mailbox: a reply counts only from an address you list, with the one-time code in the subject, and when the mail provider confirms the sender. Setup, the list of emails you get, and the limits are in [`deploy/README.md`](deploy/README.md).

## The topic swarm

**Skill:** `/topic-swarm` · **Seats:** `agents/` · **Settings:** `config/swarm.json`

Research looks for two kinds of demand every time: what is **in the news now** (a spike this week that three or more independent outlets confirm) and **renowned events** (something the world followed and still looks up, especially when an anniversary, a ruling or a release brings it back). From those it builds 6 to 10 candidates with real numbers.

Then eight agents score the candidates. YouTube describes its recommendation system as a chain: a video is *shown* to people interested in the topic, *chosen* or passed over, *watched* or left, and the viewer is *satisfied* or not (sources in [`docs/rules/03_TITLE_AND_THUMBNAIL.md`](docs/rules/03_TITLE_AND_THUMBNAIL.md), part 1). Each seat owns one link of that chain, plus four seats for what the chain does not cover. No seat can see the whole picture, on purpose.

| Seat | The signal it owns | Personality | Weight | Veto when |
|---|---|---|---|---|
| `demand-scout` | Shown: do people want this, and is YouTube already full of it | a dry numbers person who distrusts "hot" without a count | 15 | fewer than 3 outlets confirm it |
| `click-judge` | Chosen: would the package win a click on a phone | an impatient thumbnail designer who decides in one second | 20 | only clickbait would work |
| `retention-judge` | Watched: is there a reversal, a clock, stakes | a documentary editor who is bored easily on purpose | 20 | no reversal the record supports |
| `satisfaction-judge` | Satisfied: would a viewer be glad they watched | a warm viewer who is hard to fool | 15 | the ending cannot answer the title |
| `originality-judge` | is our angle new | a contrarian who reads the footnotes | 10 | no angle passes the look-alike check |
| `session-judge` | does it lead to another watch, does it fit the channel | a patient strategist who thinks in shelves | 5 | it repeats a story already made |
| `record-keeper` | can it be proven and shown fairly | a fact-checker with a lawyer's caution | 10 | it needs an accusation, or fewer than 5 primary sources (hard veto) |
| `ad-safety-officer` | would it be removed, restricted or demonetised | a former policy reviewer who quotes section names | 5 | red topic without the owner's yes (hard veto) |
| `swarm-chair` | none: runs the meeting, adds the numbers, writes the minutes | no opinions | | |

**Round 1:** every seat scores alone, in parallel, and cannot see the others. **Round 2:** wherever two seats differ by 3 points or more, each is shown the other's reasons and may change its score once. The chair then applies vetoes and weights, lets measured numbers overrule guesses, and writes the ranked table with every reason. You pick from the table, or the top candidate above the pass mark is taken. A sensitive topic always waits for your yes.

Each seat also declares its own blind spot (the click-judge "overrates famous faces and knows nothing about minute five"), so the chair can discount it.

For a second opinion on titles and thumbnails there is also `/audience-swarm`: 50,000 statistical viewer personas (`tools/swarm.py`) and a debate panel of twelve drawn from them. Its numbers only rank options. They are never forecasts.

## The review swarm and the fix loop

**Skill:** `/review-swarm` · **Rules:** [`docs/rules/12_REVIEW_GATE.md`](docs/rules/12_REVIEW_GATE.md)

After the build's own checks pass, `tools/review_pack.py` builds a pack from **finished files only**: frames, the transcript of the final audio, measurements, and a shelf showing the thumbnails at phone size beside real competitors. Ten agents then review it in parallel. Each is a new agent that has never seen the script or the earlier rounds: fresh eyes.

| Seat | Scores | Personality |
|---|---|---|
| `package-critic` | thumbnail (20), title (15) | sees only what a stranger sees for one second, and refuses to read the script |
| `first-minute-critic` | trailer opening (15), first 30 seconds (10) | a viewer with a thumb on the screen |
| `story-critic` | story (10), ending (4) | a script editor who marks every "and then" |
| `pacing-critic` | pacing (8) | an editor with a stopwatch |
| `design-critic` | design (8) | an art director who zooms to 100 percent |
| `fact-and-fairness-checker` | blockers only | trusts nothing they cannot open |
| `policy-officer` | blockers only | reads the upload sheet line by line |
| `viewer-night-scroller` | a viewer's verdict | 24 to 34, phone, half attention, leaves at the first lull |
| `viewer-documentary-fan` | a viewer's verdict | 35 to 55, television, patient, allergic to anything cheap |
| `viewer-skeptic` | a viewer's verdict | knows the subject and is looking for the mistake |

The chair merges everything into one fix list, most important first, where each fix says where, what, and to what. "Improve pacing" is not a fix. "Cut the 6 second hold on the map at 7:12 to 3 seconds" is.

**PASS** needs all of: weighted score 8.0 or higher; thumbnail, title and trailer each 8 or higher; no item under 6; zero blockers. Thumbnail, title and trailer carry more than half the weight, because a viewer who does not click sees nothing else.

On **FAIL** the builder applies the fixes, only what changed is rebuilt, changed words are fact-checked again, and a new round runs with new agents. The loop stops on PASS, at the round limit (`max_rounds` in `config/swarm.json`, default 2), or when a round scores lower than the one before. Then you decide. A fairness blocker is never accepted as is.

One honest limit, stated in every report: **no agent can hear.** Voice and music are judged from transcripts and measurements, and the report lists the time codes a person should listen to.

## See or change a seat's personality

```bash
python pipeline.py swarm list
```

```bash
python pipeline.py swarm show click-judge
```

Each seat is one Markdown file in `agents/` with the same sections: who it is, the one signal it owns, what it looks at, how it scores (with anchors for each band), its veto, its blind spot, and the JSON it must answer with. Edit the file, run `./setup.sh` again (or copy it to `.claude/agents/`), and the swarm thinks differently. Weights, vetoes, the pass mark and the round limit are in `config/swarm.json`.

When a swarm runs, every seat's answer and reasons are written to `TOPIC_SWARM.md` or `REVIEW_SWARM.md` in the project, so you can read what each personality said and how the debate changed the scores.

## The trailer

The opening 80 to 90 seconds decide whether a viewer stays, so the trailer has its own guide: [`docs/TRAILER.md`](docs/TRAILER.md).

- **Lines:** 13 to 17 half-told statements about people. No questions, no instructions, no arithmetic, and the answer is never given. `tools/trailer_check.py` enforces this before anything is built.
- **Picture:** 10 to 14 composed scenes. In each, several real pieces move together on one surface under a travelling camera: film prints that play, scanned pages with a pencil on the exact words, typed labels.
- **No stop at any join.** The outgoing scene lifts off like a sheet while the next is already moving.
- **Ending:** the pieces rush in and form the title in the last few seconds, on the music's final stroke, then silence.
- **A new world each time:** surface, paper, accent colour, the object that keeps changing, the way the title forms.

The building blocks are in [`remotion/src/TrailerKit.tsx`](remotion/src/TrailerKit.tsx): `Surface`, `Cam`, `Print`, `Doc`, `Label`, `Pencil`, `Ring`, `Typed`, `Lift`, `Scene`, `TitleWall`, `Grain`. [`TrailerTemplate.tsx`](remotion/src/TrailerTemplate.tsx) builds a first cut from a props file. Try it:

```bash
.venv/bin/python examples/trailer-demo/make_placeholders.py
```

```bash
cd remotion && npx remotion render TrailerTemplate ../trailer_demo.mp4 --props=../examples/trailer-demo/props.json
```

The best trailers are then written by hand for their story: copy the template, compose each scene with the kit, and give it its own world. The trailer is built alone and shown to you before the full video is rendered.

## The rule files

| # | Covers | File |
|---|---|---|
| | The numbered procedure for every video | [`docs/RULEBOOK.md`](docs/RULEBOOK.md) |
| | Dated lessons from builds, fact checks and review rounds: what was learned, the evidence, what it changed | [`docs/LEARNINGS.md`](docs/LEARNINGS.md) |
| 00 | What YouTube removes, strikes or will not monetise | [`docs/rules/00_YOUTUBE_PLATFORM_RULES.md`](docs/rules/00_YOUTUBE_PLATFORM_RULES.md) |
| 01 | Topic radar, the topic tests, fairness for living people, source grading, fact-check gates, corrections | [`docs/rules/01_RESEARCH.md`](docs/rules/01_RESEARCH.md) |
| 02 | Storytelling: three video kinds, say-then-show, delivery, the trailer, endings | [`docs/rules/02_STORYTELLING.md`](docs/rules/02_STORYTELLING.md) |
| 03 | Title and thumbnail, and how YouTube recommends | [`docs/rules/03_TITLE_AND_THUMBNAIL.md`](docs/rules/03_TITLE_AND_THUMBNAIL.md) |
| 04 | Design, scene kinds, house style and measured targets | [`04_DESIGN.md`](docs/rules/04_DESIGN.md), [`04_BUILD.md`](docs/rules/04_BUILD.md), [`04_STYLE.md`](docs/rules/04_STYLE.md) |
| 05 | Voice: narrator, pronunciation, the speech check | [`docs/rules/05_VOICE.md`](docs/rules/05_VOICE.md) |
| 06 | Music and sound | [`docs/rules/06_MUSIC_AND_SOUND.md`](docs/rules/06_MUSIC_AND_SOUND.md) |
| 07 | The trailer in one page | [`docs/TRAILER.md`](docs/TRAILER.md) |
| 08 | Description and metadata | [`docs/rules/08_DESCRIPTION_AND_METADATA.md`](docs/rules/08_DESCRIPTION_AND_METADATA.md) |
| 10 | Comments and community | [`docs/rules/10_COMMENTS_AND_COMMUNITY.md`](docs/rules/10_COMMENTS_AND_COMMUNITY.md) |
| 11 | Publishing and schedule | [`docs/rules/11_PUBLISHING_AND_SCHEDULE.md`](docs/rules/11_PUBLISHING_AND_SCHEDULE.md) |
| 12 | The review gate | [`docs/rules/12_REVIEW_GATE.md`](docs/rules/12_REVIEW_GATE.md) |

These files were written while making real videos, and they keep their history: many rules carry a date and the correction that produced them ("owner" in the text is whoever runs the channel). Read them as a record of what went wrong and what fixed it. Rules marked OFFICIAL link to YouTube's own pages; rules marked OURS are choices.

## Skills

**Written for this workflow** (in `skills/`):

| Skill | What it does |
|---|---|
| `/long-form-autopilot` | orders every phase and gate for one video |
| `/topic-swarm` | radar, candidates, the eight-seat topic swarm |
| `/news-desk` | the news radar and the listening step |
| `/deep-research` | trend and subject research |
| `/longform-story` | topic file, script, trailer lines, voice sheet, edit plan, packaging |
| `/fact-check-story` | Gate A and Gate B: claims, attributions, fairness |
| `/make-video` | the build: look, voice, music, thumbnails, render, checks |
| `/review-swarm` | the ten-seat review and the fix loop |
| `/human-review` | the single fresh-eyes reviewer with the exact brief |
| `/video-review` | a four-person critique panel (an older, lighter review) |
| `/audience-swarm` | 50,000 simulated viewers and a persona debate panel |
| `/upload-video` | the upload, on your word only |
| `/community-post` | community posts for a video: teaser, launch post, poll. Drafted and checked here, posted by you |
| `/study-video` | studies a reference video you choose and writes a style brief |
| `/policy-watch` | watches YouTube's policy pages |
| `/kpi-brain`, `/channel-kpis` | reads real results and turns them into rules for the next video |
| `/debug-agent` | diagnoses a failed supervised run |

**External, installed by `setup.sh`:** the official Remotion skills from [`remotion-dev/skills`](https://github.com/remotion-dev/skills) (best practices, captions, maps and others), used when writing new scene components.

**External software the tools call:** [ffmpeg](https://ffmpeg.org), [Remotion](https://www.remotion.dev) (its own licence: free for individuals and small teams), [yt-dlp](https://github.com/yt-dlp/yt-dlp), [Kokoro](https://github.com/thewh1teagle/kokoro-onnx) and [Chatterbox](https://github.com/resemble-ai/chatterbox) for the voice, [faster-whisper](https://github.com/SYSTRAN/faster-whisper) for reading speech back, [rembg](https://github.com/danielgatis/rembg) for cut-outs, Playwright for page captures, and optionally [OASIS](https://github.com/camel-ai/oasis) with a local model for the social simulation. Public data sources with no key: Google News RSS, GDELT, Hacker News, Wikipedia pageviews.

The `/study-video` skill is how the style briefs that some rules mention (`STYLE_GUIDE.md`, `TRAILER_BRIEF.md`, `AVOID_BRIEF.md`) are made. They are not in this repo because they describe other people's videos; run the skill on reference videos you choose and you get your own.

## What each tool does

| Area | Tools (`tools/`) |
|---|---|
| Research | `news_radar.py` (stories, confirmation, interest, safety), `deep_research.py` (trends), `research.py` (YouTube search), `topic_check.py` (demand numbers), `angle_finder.py` (unique angle), `uniqueness.py` (repeat guard), `policy_watch.py` |
| Sources | `polite_fetch.py` (every download goes through it: rate limits, no private words in headers), `capture_page.py` (headline and page captures), `pdf_page.py`, `footage.py` (archive and official film), `media.py` (free-licence photos), `cutout.py` |
| Script checks | `script_delivery.py` (23 delivery rules), `bystander_check.py`, `trailer_check.py` |
| Voice | `tts.py` (narration, sentence by sentence), `tts_chatterbox.py`, `voice_depth.py` (finishing chains), `owner_voice.py` (prepare your own voice sample, if you use one), `owner_voice_parts.py` (places sentences read in an AI version of your own voice; works only with your written permission in a private file that git ignores), `voice_check.py`, `voice_respeak.py`, `final_listen.py` |
| Music and sound | `music.py` (cue generator), `theme_music.py`, `trailer_cue.py` (the trailer ramp and its check), `music_audition.py`, `sfx.py` |
| Engine | `longform.py` (the collage engine: looks, scenes, mix, checks), `longform_opening.py` (opening engines), `longform_render.py` (segments with resume), `render.py`, `make_video.py` (the entry point), `finish.py`, `clip_finish.py` |
| Brand and packaging | `longform_brand.py`, `thumb_studio.py`, `thumb_compose.py`, `anim_compare.py` |
| Checks | `source_mix.py`, `compliance.py`, `qa.py`, `upload_check.py`, `upload_images.py` |
| Running | `supervisor.py` (checkpointed runs that resume), `longform_run.py` (one project end to end), `notify.py` (optional email alerts) |
| Review | `review_pack.py` |
| Study | `study_video.py`, `study_extra.py`, `study_music.py`, `script_study.py` |
| Upload and feedback | `upload_youtube.py` (refuses any file without an approval record: `APPROVED.json` in `projects/<slug>/` with the file's SHA-256 and the owner's words; no option skips it), `community_post.py`, `post_images.py`, `channel_kpis.py`, `kpi_engine.py`, `growth_lab.py` |
| Audience simulation | `swarm.py`, `oasis_sim.py` |

Each file starts with a docstring that says what it does and how to call it.

## Folder map

```
.claude-plugin/   plugin manifest and a one-plugin marketplace file
agents/           19 swarm seats, one Markdown persona each
skills/           17 skills (SKILL.md each)
docs/             RULEBOOK.md, TRAILER.md, rules/, img/
config/           channel settings, swarm settings, playbook, pronunciation list
tools/            the Python programs
remotion/         the animation engine (React components) and the trailer kit
deploy/           run on a server: cron jobs, email alerts, approval by email
examples/         trailer demo, scene-kind demo data, the script that renders the README pictures
pipeline.py       list, explain and run any single step; inspect the swarms
setup.sh          installer
projects/         your videos (ignored by git)
```

## Honest limits

- **This is a first public packaging of a working private setup.** The rules, tools and render code were used to make real videos. In this repo, what has been run is: every Python file compiles, the TypeScript type-checks, `pipeline.py` works, the trailer check runs, and the README pictures were rendered from this code. A full video has not been rebuilt end to end from a fresh clone, and `setup.sh` has not been run on a clean machine. Expect to fix paths.
- **The two new swarms are new.** `/topic-swarm` and `/review-swarm` and their personas were written for this repo. The single-reviewer gate they extend (`/human-review`) is the one with a track record. Their scores are estimates; the feedback step exists to correct their weights against real results.
- **Agents cannot hear.** A person has to listen to the voice and the music.
- **A render is slow.** About 70 minutes for a 13-minute video in 4K on an Apple silicon laptop; voice work is three to four times the narrated length.
- **It does not find footage for you by magic.** Public-domain and official material comes first, and a story without real material fails its topic test.
- **Copyright risk is yours.** The rules allow short, labelled news excerpts under strict limits and say plainly that this can draw claims. Read `docs/rules/00_YOUTUBE_PLATFORM_RULES.md` and decide for yourself.
- **Some text is Mac-specific or historical.** The rule files mention a private approval dashboard called Greenroom, a second channel, and Shorts that were later removed. None of them is needed.
- **Nothing is ever uploaded, posted or sent without your word.** That is a rule of the workflow, and the default visibility is private.

## Licence and material

Code and documents: MIT (`LICENSE`). The isometric drawing kit in `remotion/src/iso/` keeps its own licence file. Remotion has its own licence.

This repo contains no third-party footage, photos, music or voice recordings. The README pictures are rendered from demo data and drawn placeholders. What you download for your own videos stays in `projects/`, which git ignores.
