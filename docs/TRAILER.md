# The trailer opening, in one page

Every long video opens with a trailer of about 80 to 90 seconds that ends on the title. It decides whether a viewer stays past the first minute, so the review gate gives it the same weight as the title. The full rules, with the history of how each was learned, are in `docs/rules/02_STORYTELLING.md` ("Trailer lines open a gap", "Trailer: scenes, not a slideshow", "Trailer: the approved method", "What our own numbers say about the opening"). This page is the working summary.

**The method is fixed. The look is new for every video.**

## 1. Write the lines (before any picture)

| Rule | Check |
|---|---|
| Write the story's reversal in one line first. No reversal, no trailer: find a new angle. | by hand |
| 13 to 17 short lines. Most are 3 to 8 words, none over 12. | `tools/trailer_check.py` |
| Every line is a half-told statement about a person: scale, the lone challenger, a reversal, irony, stakes, betrayal, an unnamed person. It says that something happened, never how. | `tools/trailer_check.py` |
| No questions (one at most). No instructions ("let us see"). No promise to explain. No arithmetic, law or mechanism. Two numbers at most, as scale only. | `tools/trailer_check.py` |
| Open with a pattern and break it. The hero enters by role ("a general", "a founder") and is named about 40% of the way in, on a card. | by hand |
| Each line ends on its strongest word. Promises rise. The last hook is never explained, and the trailer never answers the title. | by hand |
| Every line comes from the fact-checked script and is fair to every person named. A real person is never given a role like "traitor" by the narrator. | `/fact-check-story` |

```bash
.venv/bin/python tools/trailer_check.py projects/<slug>/trailers/LINES.txt
```

## 2. Choose this video's world

One surface, one paper, one accent colour, one object that keeps changing through the trailer (a list, a map, a ledger, a ticket). Taken from the story, and not used by any earlier video (`research/longform_themes_used.md`). In code this is a `TrailerTheme`:

```ts
{job: 'my-story', surface: '#131c2b', surfaceImg: 'carbon.jpg', paper: '#e9e0c9', ink: '#141a24', pencil: '#a63a30', grade: 'grayscale(1) contrast(1.05)'}
```

## 3. Compose 10 to 14 scenes

| Rule | In the kit |
|---|---|
| A scene is one small world: a drifting surface, two to five real pieces on it, a travelling camera. When something changes, several pieces change together. | `Surface`, `Cam`, `Print`, `Doc`, `Label` |
| Real video plays 3 to 7 seconds inside scenes. No drawn or animated people. | `Print` with `video` |
| The proof is on screen with a mark on the exact words. | `Doc` + `Pencil`, `Ring` |
| Text lives in the picture: typed on a label, on a print's margin, across the pieces. | `Label`, `Typed` |
| Every clip, photo and page keeps its source and date. The caption on a `Print` is required. | `cap` |
| **No stop at any join.** The outgoing scene lifts off while the next is already moving, the next line starts over the move, and the music runs through. | `Scene`, `Lift` |
| One short run of fast full-screen cuts, at the biggest turn. Nowhere else. | by hand |
| Every shot is a different asset. No shot of the trailer returns in the body. | by hand |
| Nothing is torn, struck or placed so that it suggests what the record does not show. | the fairness rule |

## 3a. The first 30 seconds (from our own numbers, 28 December 2026)

On the channel's own long videos about a third of the viewers left between roughly second 10 and second 25, and about half were gone by second 40. The rest of the trailer lost few. The evidence is weak (under 100 views a video). The full numbers and the evidence for each row are in `docs/rules/02_STORYTELLING.md`, "What our own numbers say about the opening". The trailer's length and method do not change.

| Rule | Check |
|---|---|
| Seconds 0 to 10: the picture shows the person or event on the title and thumbnail. The lines may hold the name back; the picture does not hold back the face, the mark or the place. | by hand, against the thumbnail |
| A new picture and a new piece of the story by about second 10 and again before second 30. Never set-up, a restated hook, a logo or a date. The opening pattern is over by second 10. | frames at one a second |
| Between second 10 and second 30: no stretch over 4 seconds without a new line or a real voice, no held wide shot, no full page of small print, no excerpt that repeats the narrator. | transcript with times, frames |
| The first 30 seconds make sense with the sound off. | watch it muted |
| After the title, the first chapter starts with a scene, not background or a year. | by hand |
| `SCRIPT.md` names the line and the picture at "0 to 10 s", "10 to 30 s" and "first line after the title". | `first-minute-critic` |

## 4. The ending

The ending begins where the music's best passage begins. Moments from the whole trailer fly past; only in the last 3 to 4 seconds do the pieces rush in and lock into the title, on the track's final stroke. The title holds about 3 seconds, then silence for 1 to 2 seconds before the first chapter. Each video forms its title in its own way (`TitleWall` is one way and should not be repeated two videos running).

## 5. Music

- Produced orchestral sound with real hits. One steady climb: sparse, a quiet pulse by a quarter of the way, thicker in stages, the peak as the top rung.
- Mark the track's hits first. Scene changes and the pencil land on hits; narration sits in the quieter stretches.
- Offer the owner 2 to 3 licensed tracks by ear before the edit is built. Keep the music swappable: one silent picture render, sound joined afterwards.
- Licensed or original music only, with its credit line. Another channel's recording never goes into a render.

## 6. Build it standalone, then show it

```bash
# stage assets into remotion/public/jobs/<job>/, write the props file, then:
cd remotion && npx remotion render TrailerTemplate ../projects/<slug>/trailers/trailer_v1.mp4 --props=../projects/<slug>/trailers/props.json
```

`TrailerTemplate` reads a props file (theme, scenes, pieces, title), which is enough for a first cut. The strongest trailers are written by hand: copy `TrailerTemplate.tsx` to `Trailer<YourStory>.tsx`, compose each scene with the kit, and register it in `Root.tsx`. A runnable example with placeholder material is in `examples/trailer-demo/`.

The owner picks the trailer before the full video is rendered. Then it is rendered in the same pass as the body, at the same resolution.

## 7. Measure the built trailer

- Watch it at two frames a second: any stretch that reads as picture, picture, picture is rebuilt as one scene.
- `ffmpeg -vf freezedetect` finds frozen frames. There should be none.
- Speech-to-text reads every line; a line it cannot read is re-recorded.
- `TRAILER_CUE.json` (from `tools/trailer_cue.py`) must say `"pass": true` when our own cue is used.
- The review swarm's `first-minute-critic` scores it. It needs 8 or higher.
- After the video is posted and YouTube has a watch curve for it, record the share still watching at about 30 seconds and at the end of the trailer: `.venv/bin/python tools/kpi_engine.py opening <video id> --length <seconds> --trailer-end <seconds>`. One point of the curve covers a hundredth of the video, so the tool states the step in seconds.

## Mistakes already made, so you do not have to

- Slideshow cutting: one picture a second.
- Synthetic music that sounds like a machine.
- A stop after a name card: hold, black, new scene.
- Music slow all the way and then suddenly fast.
- A title wall that sat for ten seconds instead of forming at the very end.
- Trailer lines full of numbers and questions that the viewer has to wait to have answered.
