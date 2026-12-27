# Content playbook (what the scripts must follow)

Built from the research in `research/` (live YouTube data: lengths, title patterns, engagement medians, real hooks) plus 2026 creator guides (hooks, retention, KPIs).
The make-video skill reads this before writing every script.

## Why these rules
- YouTube's "inauthentic content" policy (renamed July 2025) demonetizes mass-produced,
  templated, slideshow-with-no-story videos. It does NOT ban AI tools. What keeps a faceless
  channel monetizable: a real story, original research and opinion, sources, varied structure.
- New channels are judged on two numbers first: click-through rate (title + thumbnail) and
  how many people are still watching at 30 seconds ("Intro" in YouTube Studio).

## Long video (8 to 12 minutes, 16:9, 1920x1080)
Structure (about 150 spoken words per minute, so 1,200 to 1,800 words):
1. **Cold open, 0:00 to 0:30 (60 to 80 words).** Start in the middle of the most dramatic moment.
   No "hello", no channel name, no "in this video". Pay off the title's promise immediately,
   then open a bigger question that the video answers at the end.
   Hook formulas that work:
   - *In medias res:* "On the night of X, Y did something nobody had ever done..."
   - *Shocking number:* "In 1720, one man made an entire country rich, then broke, in 18 months."
   - *Contradiction:* "The company that invented the digital camera was killed by it."
   - *Stakes + mystery:* "Within a year he would be the most powerful man in France. Within two, he would flee in disguise."
2. **Context, 0:30 to 2:00.** Who, where, why it matters. One vivid detail per sentence.
3. **Rising action in 3 to 5 chapters.** Each chapter = a short title (`chapter` field) + a turn.
   Re-hook every 60 to 90 seconds: "But that was not the strangest part." / "That is when it went wrong."
4. **Climax:** the collapse, betrayal or twist.
5. **Payoff + lesson (last 60 to 90 s):** answer the opening question, give the modern lesson
   (why it matters today), then one line that asks for a comment
   ("Would you have sold at the top? Tell me in the comments.").
   No long outro: end within 10 seconds of the payoff (end screens go on the last 20 s).

Writing style: short sentences, concrete numbers, names and places, present-tense moments,
one idea per sentence, conversational ("you" and "imagine"), no filler or lists of adjectives.
Cite real sources (put them in `sources`). Never invent quotes, numbers or dates.

## Titles (under 60 characters ideally, max 70)
Patterns from top titles in the research: questions ("Why Did X Fail?"), contradictions,
a number, a superlative used honestly. Make a curiosity gap that the thumbnail completes,
do not repeat the thumbnail text in the title. Write 5 options, pick the best.

## Thumbnails
2 to 4 words in huge text, one face or object, high contrast, readable at phone size.
The text adds information the title does not have.

## KPIs to watch (YouTube Studio > Analytics)
| KPI | Good for a new channel | Action if low |
|---|---|---|
| Impressions click-through rate | 4 to 10% | test a new thumbnail/title after 48 h |
| Intro (still watching at 30 s) | 65%+ | rewrite the first 3 sentences, cut set-up |
| Average percentage viewed (long) | 35%+ | add re-hooks, shorten slow chapters |
| Like rate (likes / views) | at or above the niche median in research/niche_scores.json (about 0.4 to 1% for viral videos; small channels often get 2%+) | sharper opinion / payoff |
| Comment rate | at or above the niche median (about 0.01 to 0.05%) | ask a specific, opinion question |

Why 8 to 12 minutes when top videos in the research run 20+ minutes: long videos from a new channel with an
AI voice lose viewers faster, and 8+ minutes already unlocks mid-roll ads. Grow length once average
percentage viewed is above 40%.

## Rotate formats (so the channel never looks templated)
Story documentary (default), "X things that...", countdown, myth vs fact, "what if", side-by-side comparison
(e.g. two bubbles), one person's decision explained. Do not use the same format more than 2 videos in a row.
Each video states the channel's own opinion and a modern lesson: that is the human value YouTube looks for.

## Posting plan
- Start: 1 long video per week.
  Move to 2 long per week once the first 4 videos are out and the process is smooth.
- Upload around 10 AM Eastern (US/Canada mornings, UK afternoon).
- Monetization bar (YouTube Partner Program): 1,000 subscribers plus 4,000 public watch hours
  in 12 months, or 10 million Shorts views in 90 days. Check the current numbers on YouTube's help page.

## Learned rules (written by growth_lab.py)
- none yet

## People on screen (history, biography, news)
- When the story is about a person, show the person: real archive footage ("footage"), their real photo as a cut-out ("cutout"), or the `person` explainer (their real face on a hand-drawn doodle body, facts popping in as they are spoken).
- Faces come only from the person's own Wikipedia article lead image when it is freely licensed (tools/media.py `portrait`). If no free photo exists, the doodle shows their initial. Never guess a face from a search, and never an AI-made face of a real person.
- Ancient people with no portraits: use coins, statues or reliefs of them and say what the object is.
- Living people in news: free-licence or official press photos only; no mocking poses; in sensitive stories follow sensitive_mode.

## Topic variety
- A channel never repeats a topic unless both videos are parts of one named series (tools/uniqueness.py blocks it).
- Look for famous stories with few good videos: `tools/news_radar.py --youtube` (gap column) and `tools/news_radar.py --gap "topic"`.
- Sensitive stories (tragedies, abuse cases, court files) are allowed only with the owner's OK and the channel's sensitive_mode rules.

## Real pictures first
- If a real, free-to-use photo or film of the person, place or event exists, it goes in the video. On the scene's visual add `"wiki": "<Wikipedia article title>"`: the pipeline takes that article's own lead photo (verified subject, free licence, credited on screen).
- Each scene naming a real person shows them once; each scene about a real event shows a real photo when one exists. See `real_media_rules` in the channel config.
- Never put a person's name in a picture "search": a name search can return a different person. Use "wiki" or the person explainer for people.
- A promo beat can reuse a story picture with "scene": N instead of a new search.

## Nothing repeated (owner rule, 2026-12-22)

No video may look or read like an earlier video on either channel. Before a video is finished, compare it with every earlier project in `projects/` and change it until all of these are different:

- **Topic and angle:** never the same story twice (`tools/uniqueness.py`), unless it is a named series.
- **Script:** no reused hook, opening line, title pattern, chapter names or closing question.
- **Pictures and clips:** no picture, model clip or drawn scene that an earlier video already used. Paper cut-out and board scenes are drawn new for each story.
- **Thumbnail:** a new drawn object or picture, new words, a new layout and a new colour mix for every video. Never the same object, wording or background as an earlier thumbnail. Only the small channel badge stays the same.
- **Colours and shapes:** each video gets its own accent colours and shapes inside the channel's brand. Two videos in a row never share the same colour scheme.
- **Variants:** when two versions of one video exist (`variant_of`), only one is ever uploaded.

If a check cannot tell, look at the earlier thumbnails and frames side by side. When in doubt, change it. Write what was compared in the project's REVIEW.md.

## Channel direction
- **What the channel is:** the real story behind an event the world was gripped by. Who played what game, how a person rose or fell, what happened behind the scenes. Any region, recent or older. Buckets: power, money, sports, fame. Never "how a thing is built".
- **Length:** follows the story. No 8 to 12 minute limit. About 150 spoken words per minute; cut anything that does not move the story. Split into a named series when one video cannot hold it.
- **Tone:** cinematic and gripping: trailer-style opening on a real moment, tension, music hits. No longer "calm, never sensational". Drama comes from the true story and its timing, never from invented claims, and never over victims or graphic moments.
- **Real articles:** cropped captures of real headlines are allowed, with outlet name, date and the key line highlighted, credited, a few seconds each under our narration. Still no TV-network or news-agency video or photos.
- **TV news clips (Your Channel):** TV news clips are allowed (owner, 2026-12-23, 9:40 AM ET: "you can use the tv news videos to make it more interesting"). How: short excerpts only, 10 s or less each (15 s hard limit), taken from the broadcaster's own official channel or site, source and date on screen, our narration before and after it, never cut or dubbed so a person seems to say something they did not. Broadcaster excerpts stay under about 20% of the running time and are never the backbone: official, public-domain and free-licence material still comes first. Each excerpt is listed in sources.md as 'news excerpt, not licensed, used for commentary'. The broadcaster's own banner stays in the picture, never cropped out. No full segments, no music performances, no sports match footage. All moving footage together stays at 45% of the running time or less. Each excerpt is logged in sources.md with outlet, programme, date, address and time code. If a clip cannot be fetched cleanly (bot check, sign-in wall, rate limit), use the headline or an official source instead and note it. This carries copyright-claim risk the owner accepted; news-agency still photos are still not used.
- **Reference folder:** Keep everything (owner, 2026-12-23): every page, document, picture and video used in research or in the video is downloaded and saved in the video's own folder `projects/<slug>/reference/` (pages/, documents/, video/, photos/) with a line in `reference/INDEX.md` (what it is, address, date fetched, licence or 'news excerpt'), so it can be used again later. Full source videos are kept there; the cut excerpts live in assets/. The reference folder is never uploaded.
- **Proof:** every big claim shows its source on screen. "Behind the scenes" means the public record few people read, not guessing.
- **Style:** learned from the owner's reference channels by /longform-story (docs/rules/04_STYLE.md). Topic, script, voice sheet and edit plan come from that skill; /make-video builds.
- Unchanged: nothing repeated, sources for every fact, no AI faces of real people, sensitive stories only with the owner's OK, the locked voice, the brand.

## Style in short
Full rules: `docs/rules/04_STYLE.md`. In short:
- **One rule:** every claim is shown with real material. The narrator is never the only thing happening.
- **Story rules (owner, 2026-12-23): `docs/rules/02_STORYTELLING.md`.** Read before every script. It wins on story.
- **Three kinds, rotated:** "The Full Story" (15 to 35 min, trailer opening, named chapter cards, never plain "Part 1"), "The Case" (9 to 15 min, one question, continuous, no chapter cards, evidence turns) or "The Profile" (12 to 25 min, one person's turning points, heavy on their own recorded words, year stamps only). Two videos in a row are not the same kind unless the story demands it.
- **Storytelling:** a promise kept in the first 30 s; a question before background; one person who wants one thing; beats joined by "but" or "so", never "and then"; loops opened and closed; a re-hook every 2 to 3 minutes; exact details; lines written for the ear; the ending written first.
- **Say it, then show it:** the narrator sets it up, then the real clip of the person saying it plays at once with its own sound (3 to 10 s, source and date on screen, meaning never changed). Per 10 minutes: Full Story 6 to 9, Case 4 to 6, Profile 9 to 12. No recording: the document or a quote card, labelled.
- **Ending:** payoff, a closing line, then one like / share / subscribe sentence in the narrator's voice, specific to the story, over a designed end card.
- **Script:** 170 to 190 words a minute while talking, a question about once a minute, 2.5 to 4 s free of voice every minute, real voices left to speak. Use the device map in docs/rules/04_STYLE.md part A; new words every video.
- **Pictures:** real footage and photos 45 to 55%, real documents 10 to 15%, made graphics 25 to 35%, AI-made 0. Source and date on every clip.
- **Opening:** first words at 0.0 s over a real picture; no greeting; a trailer of 45 to 100 s to the spec in `02_STORYTELLING.md` part 6 (most lines 3 to 8 words, music and real voices carry more than half, a "coming up" run of 5 to 7 flashes of real later moments, one question, title late); silence after the title.
- **Fact check:** `/fact-check-story` must PASS before narration and before upload; its sources block goes in the description.
