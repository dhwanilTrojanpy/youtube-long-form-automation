# 01 Research rules (Your Channel)

Written 2026-12-23. Standing rules. Part of `docs/RULEBOOK.md` (section 01).

What this file covers: finding a topic, choosing it, collecting sources, grading them, the two fact-check gates, the phrase "the record shows", and corrections. The checking method itself is in `/fact-check-story`. This file says when it runs and what must be true before and after.

Sources for these rules are saved in `research/ops/` (index: `research/ops/INDEX.md`). "OURS" means a rule from our own study or the owner's word.

---

## 1.1 Topic radar

| # | Rule | Why | Source |
|---|---|---|---|
| 1.1.1 | Run the radar fresh for every video: `tools/news_radar.py --youtube`, `tools/deep_research.py trending`, the owner's seeds in `research/topics/longform_seeds.json`. Never pick from memory. | Interest moves. A topic that worked last month may be fading. | [YouTube: topic interest and seasonality affect impressions](https://support.google.com/youtube/answer/16559651) |
| 1.1.2 | Build 6 to 10 candidates across the four buckets (power, money, sports, fame). AI stories always get at least 2 rows. | A table makes the choice visible and checkable. | OURS (owner, 2026-12-20: every topic comes from a data table) |
| 1.1.3 | For each candidate record: public interest (search and view numbers), how many good English videos already exist, our angle in one line, the proof we can show, the real material we can use, ad-safety colour (green, amber, red), rights risk. | These seven columns are what decides whether the video can be made well and safely. | OURS; [advertiser-friendly guidelines](https://support.google.com/youtube/answer/6162278) |
| 1.1.4 | Run `tools/topic_check.py` and `tools/angle_finder.py "<story>" angles.json`. Only an angle marked PASS (2 or fewer look-alikes in YouTube's top 20) goes forward. | A new angle on a known story beats a copy of a popular video. | OURS; [reused content policy](https://support.google.com/youtube/answer/1311392) |
| 1.1.5 | Save the table as `research/topics/longform_<date>.md`. | The choice can be audited later against results. | OURS |

## 1.2 The tests a topic must pass

A topic goes forward only when every test is a yes. Write the answers in `TOPIC.md`.

| # | Test | Pass mark | Why | Source |
|---|---|---|---|---|
| 1.2.1 | **Gripped.** Did the world follow it? | Confirmed by 3 or more independent outlets, and clear interest numbers in the table. | No interest, no audience. | OURS (`news_rules`) |
| 1.2.2 | **Hidden.** Is there a backstory most viewers do not know? | One sentence that starts "Most people do not know that...", backed by a document. | The channel's promise is the story behind the story. | OURS |
| 1.2.3 | **Provable.** Is the backstory on paper or on tape? | At least 5 primary sources (see 1.5) that we can open and show. | We only tell what the record shows. | [SPJ Code: use original sources whenever possible](https://www.spj.org/spj-code-of-ethics/) |
| 1.2.4 | **Material.** Can real material fill the screen? | A list of real clips, photos, headlines and documents that reaches 55% of the planned running time with no AI pictures. | The owner's look depends on real material. | OURS (`docs/rules/04_STYLE.md` part C) |
| 1.2.5 | **Fair.** Can the story be told without accusing anyone? | The angle works using only convictions, official findings, attributed claims and the person's own reply. | See 1.4. | [YouTube harassment policy](https://support.google.com/youtube/answer/2802268); [SPJ Code: minimise harm](https://www.spj.org/spj-code-of-ethics/) |
| 1.2.6 | **New.** Is it different from every earlier video? | `tools/uniqueness.py <project> long --search` passes. Not the same bucket more than twice in a row. Not the same video kind as the last video unless the reason is written down. | Channels whose videos feel interchangeable lose monetisation. | [Inauthentic content policy](https://support.google.com/youtube/answer/1311392) |
| 1.2.8 | **Safe.** Ad-safety colour. | Green or amber. Red (tragedy, violence, abuse) needs the owner's yes and `sensitive_mode`. | Red stories carry harm and limited ads. | [Advertiser-friendly guidelines](https://support.google.com/youtube/answer/6162278) |

## 1.3 Who picks

1. The owner picks the topic when he is available. The table recommends one and says why.
2. When the cycle runs without him, the top-scoring candidate that passes every test in 1.2 is picked automatically. A red story is never picked automatically.
3. The pick, the runner-up and the reason are written to `research/cycle/log.md`.

## 1.4 Fairness and legal care for living people

This is the absolute rule of the channel. It applies to the topic, the script, every picture, the title, the thumbnail, the description and every comment we write.

| # | Rule | Why | Source |
|---|---|---|---|
| 1.4.1 | Wrongdoing is stated only as a conviction, an official finding, or with "alleged", "accused" or "charged" plus who says so. A charge is never told as guilt. | A false statement of fact that harms a reputation is defamation. YouTube sends such disputes back to the uploader. | [YouTube Help: defamation](https://support.google.com/youtube/answer/6154230) |
| 1.4.2 | Give the outcome when there is one: acquittal, dropped case, appeal, settlement. Search for it before every video, even for old stories. | An old charge told without its ending misleads. | [SPJ Code: provide context, update and correct](https://www.spj.org/spj-code-of-ethics/) |
| 1.4.3 | Motives and private thoughts are never stated as fact. Use what the person said or did, or name who offers the reading. | Nobody can source a thought. | OURS (`/fact-check-story` part 3) |
| 1.4.4 | The person's own reply or denial is in the video, in their words. If none exists, say "has not responded publicly". Search for one within 24 hours before narration. | Fairness, and a defence if challenged. | [SPJ Code: seek subjects of coverage so they can respond](https://www.spj.org/spj-code-of-ethics/) |
| 1.4.5 | A private person is never named, shown or hinted at, unless they chose to be public or an official record makes them central. No home, family or workplace details. | Private people have a stronger claim to privacy than public figures. YouTube removes content that makes a private person identifiable. | [YouTube privacy guidelines](https://support.google.com/youtube/answer/7671399) |
| 1.4.6 | A question, a thumbnail or a picture pairing may not do what a statement may not. No "Did X steal...?". No face beside a crime word. | Implication is read as a claim. | `docs/rules/03_TITLE_AND_THUMBNAIL.md` part 7 |
| 1.4.7 | No real person is made to say or do anything they did not. No synthetic voice of a real person, no altered clip, no clip from another day shown as this day. | It is deception, and YouTube requires a label for realistic altered content. We avoid the case entirely. | [YouTube: disclosing altered content](https://support.google.com/youtube/answer/14328491) |
| 1.4.8 | Elections, wars, living politicians: facts and each side in its own words. No side taken, no prediction. No health, legal or money advice. | Trust across audiences, and YouTube's misinformation rules. | [YouTube misinformation policies](https://support.google.com/youtube/answer/10834785) |
| 1.4.9 | When in doubt, cut the line. A story whose main claim cannot be supported is stopped, not softened into a hint. | A hint is an accusation without a source. | OURS |

We are not lawyers. These rules lower risk. They do not remove it. A legal letter or takedown notice always goes to the owner the same day (rule file 11, part 11.9).

## 1.5 Source grading

Every source gets a grade in `sources.md`.

| Grade | What it is | How it may be used |
|---|---|---|
| **A, primary** | Court filings and judgments. Company filings (SEC and others). Laws. Official reports. Hearing video and transcripts. The person's own posts, speeches and statements. Raw data from the body that collects it. | Alone, it can make a claim CONFIRMED. Shown on screen as the real page or clip. |
| **B, reliable reporting** | Established news outlets with named reporters and a corrections policy. Books from known publishers. Peer-reviewed papers. | Two independent B sources make a claim CONFIRMED. One alone makes it ATTRIBUTED ("as reported by..."). |
| **C, lead only** | Wikipedia. Other YouTube videos. Social posts by people not in the story. Blogs. Anonymous accounts. Press releases about a third party. | Used to find A and B sources. Never the support for a claim. |
| **D, not a source** | AI answers. Search summaries. A headline without the article. Memory. | Never used. |

Rules:

1. Primary first. Look for the A source before reading any reporting about it.
2. Two outlets that repeat one wire story are one source.
3. Read the source itself, the part that matters, in full. Save it (1.6).
4. Check the date and whether a later correction, appeal or update exists.
5. Numbers: the figure, the unit, the date, and what it measures are all copied exactly.
6. Quotes: exact words, speaker, date, and the sentence before and after are read so the meaning is not changed by the cut.

Why: [SPJ Code: verify information before releasing it](https://www.spj.org/spj-code-of-ethics/); `/fact-check-story` part 2.

## 1.6 The reference folder (owner, 2026-12-23)

1. Everything fetched for a video is saved in `projects/<slug>/reference/`: `pages/`, `documents/`, `video/`, `photos/`.
2. Each item gets one line in `reference/INDEX.md`: file, what it is, address, date fetched, licence or status ("public domain", "CC BY 4.0, author...", "news excerpt, not licensed"), and the scene that uses it.
3. Full source videos stay in `reference/video/`. Only the cut excerpt goes to `assets/`.
4. The reference folder is never uploaded and never shared.
5. Fetching obeys the site: no logins, no paywall bypass, no bot-check bypass. On a 429, wait. If a page cannot be fetched cleanly, the owner captures it by hand or another source is used.
6. A source that is not in the reference folder does not count at the fact-check gate.

Why: the owner's rule, and so a challenged claim can be answered in minutes with the saved page.

## 1.7 Fact-check gates

Two gates. Both are run by `/fact-check-story` as a separate pass from the writer (a fresh agent). Both write `projects/<slug>/FACT_CHECK.md`.

| Gate | When | What is checked | Pass mark |
|---|---|---|---|
| **Gate A: before narration** | After the script is written. Before any voice is made. | Every checkable statement in the script. The title candidates. The thumbnail words. The fairness list in 1.4. | Zero rows WRONG. Zero rows NOT FOUND. Every ATTRIBUTED or DISPUTED line names who says it. Every fairness item passes. |
| **Gate B: before upload text** | On the finished render. | Narration as spoken (from the transcript of the final audio). Every word on screen. Every source caption. Each picture and clip shows the person, place and date its caption names. The final title, thumbnail, description, pinned comment. | Same as Gate A. It also writes `output/SOURCES_BLOCK.txt`. |

Rules:

1. A BLOCK stops the video. Nothing is narrated or uploaded until it is PASS.
2. A fix changes the script, the edit plan and the on-screen text together. Only changed rows are checked again.
3. The gate is never weakened to meet the schedule. A late video is better than a wrong one.
4. No row is marked CONFIRMED from memory.
5. `tools/compliance.py` refuses a Your Channel build whose `FACT_CHECK.md` is missing or not PASS.

## 1.8 What "the record shows" means

The phrase is a promise. It may be used, in narration or on screen, only when all of these are true:

1. The statement rests on a grade A source.
2. That source is saved in the reference folder and shown on screen, or linked in the description.
3. The wording does not go further than the document. "The filing says he resigned" is the record. "He was pushed out" is not, unless a document says so.
4. If the record is one side's document (a prosecutor's filing, a company's press release), the line says whose record it is.

For everything else use the right label:

| Situation | Words to use | On screen |
|---|---|---|
| One reliable outlet reports it | "as reported by [outlet]" | "as reported" |
| One party claims it | "[who] says", "according to [who]" | source line |
| Sources disagree | both sides, "disputed" | DISPUTED |
| Nobody knows yet | "not yet known", "the record stops here" | NOT YET KNOWN |
| Our reading | "I think", "one reading is" | none |

## 1.9 Corrections policy

| # | Rule | Why | Source |
|---|---|---|---|
| 1.9.1 | Any report of an error (comment, email, our own re-check) is logged the same day in `projects/<slug>/CORRECTIONS.md`: date, who raised it, the claim, the source checked, the result. | A written trail. | OURS |
| 1.9.2 | Check the claim against the saved source within 24 hours. | The channel's public promise. | OURS (`news_rules`) |
| 1.9.3 | If we were wrong: the pinned comment gets a "Correction" line at the top, with the time code, what was said and what is right. Within 24 hours of the report. | Corrections should be prompt and easy to see. | [SPJ Code: acknowledge mistakes and correct them promptly and prominently](https://www.spj.org/spj-code-of-ethics/) |
| 1.9.4 | The description gets a block that starts with the line `Correction:` and then `m:ss what is right`, placed after the chapters. | YouTube then shows a "View corrections" card on the video at that moment. | [YouTube Help: edit video settings](https://support.google.com/youtube/answer/57404) |
| 1.9.5 | If the error is in the title or thumbnail, change it the same day. | The package is seen by far more people than the video. | OURS |
| 1.9.6 | If the error harms a person, or is the main claim of the video, set the video to private at once and tell the owner. He decides whether it is fixed and re-uploaded or removed. | Harm continues for every hour it stays up. | OURS |
| 1.9.7 | If we were right, reply once with the source (rule file 10) and log it. | Shows the claim was checked. | OURS |
| 1.9.8 | Never delete a comment that points out a real error. Never edit silently. | Hiding an error costs more trust than the error. | [SPJ Code: be accountable and transparent](https://www.spj.org/spj-code-of-ethics/) |
| 1.9.9 | The lesson goes into `research/feedback/improvements.md` so the same kind of error is caught at Gate A next time. | The system should learn. | OURS |

Posting or editing a public correction needs the owner's standing approval (rule file 10, part 10.9).

---

## Pass or fail checklist

Before the script is written:

- [ ] Fresh radar run and a table of 6 to 10 candidates saved in `research/topics/`.
- [ ] The chosen topic passes all seven tests in 1.2, with the answers in `TOPIC.md`.
- [ ] `angle_finder` says PASS. `uniqueness` says pass.
- [ ] At least 5 primary sources are saved in `reference/` and listed in `INDEX.md`.
- [ ] Every source in `sources.md` has a grade. No claim rests on grade C or D.
- [ ] Each named living person has: their status from the record, the outcome if any, their reply or "has not responded".
- [ ] No private person is named or shown.

Before narration:

- [ ] Gate A says PASS in `FACT_CHECK.md` for the script.
- [ ] "The record shows" is used only where 1.8 allows it.

Before upload:

- [ ] Gate B says PASS on the finished files, including title, thumbnail, description and pinned comment.
- [ ] `output/SOURCES_BLOCK.txt` exists.
- [ ] `reference/INDEX.md` has a line for every item used, with licence and scene.

After posting:

- [ ] Every error report is logged within the day and answered within 24 hours.

Any unticked box is a fail. Fix it or stop.


## Added 2026-12-24: life reel
For each main figure, research the whole public life, not only the topic: speeches and best-known lines (exact, dated, sourced), historic moments, army or early years, supporters, critics and protests on both sides. Write `reference/LIFE_REEL_<name>.md`. Full rule: `docs/rules/02_STORYTELLING.md`, "Life reel, famous moments, reactions, and no repeats".

## Added 2026-12-24: downloads go through tools/polite_fetch.py

Every collection job (and every agent brief for one) downloads through `tools/polite_fetch.py` and never with its own request loop. Reason: on 24 Dec three collection runs kept sending a few requests after a site had answered "too many requests", and one request carried the channel name in its client label. The helper stops a host at the first refusal for the wait the site states (10 minutes if none, 15 at most), closes the host for the job on a second refusal, caps requests per host, and refuses any header carrying the channel's or owner's name or an e-mail address. Gate: `.venv/bin/python tools/polite_fetch.py --selftest` passes, and the job's own script imports `Fetcher`. A refused source is listed for a later pass or told from the record; it is never fetched another way (no playback capture, no other client label, no cookies, no proxy).
