# Lessons from making long videos

What the builds, fact checks, review rounds and release days have taught so far. Newest first. Each entry says what
was learned, the evidence behind it, and what it changed. Evidence is graded: **strong** (measured or seen in a log),
**medium** (seen once or twice, clearly), **weak** (one case or a reviewer's opinion). A guess is marked as a guess.

Nothing here names a video, a topic or a channel. The working notes with those details stay on the machine that makes
the videos.

## 2027-01-01

- **A job that commits "when something changed" commits nothing if no step writes the file it watches.** For four
  nights the nightly commit job ran, found no change and was right: lessons went only into private working notes,
  and this file did not exist. Evidence: strong (the job's own log). Changed: agents add real lessons here at the
  end of a run, each lesson is committed when its job ends, and the job's log carries dates.
- **A trailer that passes review can still bore the person who watches it.** Reviewers gave a trailer 7 of 10; the
  owner watched it and found it neither interesting nor thrilling. A new one, built as short scenes with a stronger
  music bed, replaced it the same day. Evidence: weak, one video. Practice: build the trailer and show it on its
  own before the full film is rendered around it, so a "no" costs an hour and not a render.
- **A numbered list of opinions late in a film is where viewers leave.** In the third review round, two of three
  imagined viewers stopped watching inside a list of five expert opinions near the three-quarter mark. Evidence: weak
  (reviewers playing viewers, not real watch data). Practice: give each opinion its own picture and reason to exist,
  or cut the list to the two that disagree.
- **Three review rounds each found new faults.** Scores rose (6.4, 7.0, 7.6 of 10) but never reached the pass mark
  of 8. The worst faults were ones a script check could have caught before any render: a bystander's face behind a
  serious claim, the accused side's answer missing, no source under a quote. Evidence: medium. Practice: those three
  are checked in the script and the edit plan before the first render. The rule stays two rounds, then the owner
  decides.
- **Read the "not yet known" lines again on release day.** One such line in a description was overtaken by events
  within hours of release. Evidence: medium. Practice: the release-day check reads the description as well as the
  spoken lines.
- **Check that people named by their office still hold it.** An official was due to change jobs on the planned
  release day. Evidence: medium. Practice: the line carries a date or the past tense.
- **A picture-only fix does not need a full render.** Re-rendering only the 39 changed seconds and cutting them in at
  keyframes, with the sound copied unchanged, took 8 minutes; a full render of the same film takes about 3 hours.
  Evidence: medium, done once.
- **A check that reads a hand-made list does not see the pictures.** The bystander check passed a street clip with a
  recognisable passer-by beside a weapons claim, because the clip was not on its list. Evidence: medium. Practice:
  every street clip is looked at by eye, and every outlet named on screen is checked against the saved page.
- **A library track that carries the opening must be credited like any other.** Changed: the description builder now
  credits it by name and licence and no longer calls the opening music the channel's own.

## 2026-12-31

- **Date a news report by the agency's own dateline, never by a reprint.** A reprint carried the next day's date; the
  wrong weekday reached the narration and cost a render. Evidence: strong.
- **When a line repeats a report about a country or a person, give that side's answer in the same scene.** A script
  named a government twice and left out its denial. Evidence: medium. Practice: part of the fact check.
- **A clip shorter than its slot stands still on its last frame.** A review found about 45 such places in one film.
  Evidence: strong. Changed: the build slows scenery clips to fill the slot (never below half speed, never a person
  speaking) and logs `CLIP RUNS OUT` for what is still too short.
- **Run nothing heavy beside a long render.** A speed test beside a render got the render killed for memory.
  Evidence: strong. Changed: the renderer's video cache has a fixed size.
- **A render that dies with a write error may have filled a small temp disk.** Evidence: strong. Changed: render
  temp files go to a folder on the project disk.
- **Do not run the voice model's token half in 8 bit to save time.** About one sentence in three came out with
  repeated or garbled words. Evidence: strong (measured on one machine).
- **A weekday with no Short must not hold up the long build.** The "Short first" rule waited for a Short on a day
  when none is made. Changed: it follows the posting days.

## 2026-12-30

- **What a fact checker blocks most:** words added inside a quote, an order of speakers or a reply nobody reported,
  and a claim without saying whose account it is. Evidence: medium, one script.
- **A description has room for 5,000 characters, and sources can fill it.** Changed: when the links do not fit,
  official records stay first and the full list is saved beside the video.
- **Free, usable film for politics and history exists:** government films on Wikimedia Commons and old newsreels on
  the Internet Archive. Check every quote against the recording and look at a frame of every cut, because newsreel
  cuts land seconds early. Evidence: medium.
- **No upload without an approval record for the exact file.** Changed: the uploader compares the file's hash with
  the owner's recorded yes and refuses otherwise.

## 2026-12-29

- **A first draft is wrong more often than it feels.** A fact check found 23 wrong lines in one first draft. The
  three commonest faults: leaving out the fact that weakens the point, joining two quotes into one, and a "he" that
  is heard as the wrong person. Evidence: medium. Practice: these three are checked before a script is sent on.
- **The obvious title is taken.** A look-alike search found six existing videos for the obvious phrase and one for a
  more exact angle. Evidence: weak, and no view numbers yet to say whether the exact angle is also clicked.
- **In an image post, a document excerpt cut through a line reads as a mistake.** Show whole lines with page margins,
  and crop photos so the face sits in the top 45 percent, above the words. Evidence: weak, one reviewer.
