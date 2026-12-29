---
name: community-post
description: "Makes the YouTube community posts for a long video. The teaser, one or two days before the video, is an image post: 3 to 5 finished square pictures that read as a swipe story, with real photos, few words and the channel's look. Also the post on the day and an optional poll. Use when the owner says write a post, make a post, announce the video, community post, teaser post, image post, tell people the video is coming, or make a poll."
---

# Community post

Run from the repo folder on `projects/<slug>/`. Rule file: `docs/rules/10_COMMENTS_AND_COMMUNITY.md` part 10.10. Read it first, with `docs/rules/00_YOUTUBE_PLATFORM_RULES.md`. A post that breaks YouTube's rules can bring a strike.

**You make it. The owner posts it.** Nothing in this skill posts, schedules or signs in (rule 10.10.7). Attaching pictures to a post needs a person.

**A teaser is pictures, not text.** People scroll past a block of text and stop for a picture they want to read. So the teaser is a set of finished images that tell a small story across a swipe. The caption is one short line or nothing. If the images cannot be made, stop and report the failure. Never hand over a text post in their place.

**Trend first.** Before choosing anything here, read `docs/TREND_FIRST.md` and apply it: start from what is trending on YouTube now, name three trends with examples and why they move, then find this channel's angle on one. Borrow the mechanism, never a specific video.

## What a post is for

A post reaches people who already follow the channel, sometimes the home feed of people who watched before, and image posts can appear in the Shorts feed. Its job is to make the coming video expected, so the first hours bring returning viewers. It tells a story and gives a reason to swipe and to comment. It is not "who we are", not a second trailer, and it cannot rescue a weak title. Do not promise the owner reach from it.

What is known about formats: YouTube allows up to 10 images a post (JPG, PNG, GIF or WEBP, up to 16 MB each) and suggests 1:1 because the feed shows a square. Marketing tools rank polls first, then images, then text, but they give no sample sizes: treat that as a hint, not a measurement.

## The three posts

| Post | When | Holds | Never holds |
|---|---|---|---|
| **Teaser** (image post) | 24 to 48 hours before the video is public | 3 to 5 square images as a swipe story; the day and time it arrives on the last one | The answer; the video's thumbnail; a link; a question about anyone's guilt; a paragraph of text |
| **Launch** | Within the hour the video goes public | One line that picks up the teaser; the video attached | A second explanation of the story |
| **Poll** (optional) | Between videos, never in a launch week with a teaser | 2 to 4 neutral options about what to tell next, each already through the topic tests | A vote on a person; an option that could not be made |

At most one teaser and one launch post per video, and three posts in any seven days (`tools/community_post.py week`).

## The image set

1. **Image 1 stops the scroll.** One striking real photo and a hook of about 3 to 8 words: a person, an act, no reason yet.
2. **Each middle image adds one surprising true detail.** One idea per image.
3. **The last image** gives the day and time the video arrives, or asks one question that is easy to answer. A teaser always carries the day and time.
4. **Never give away the video's answer**, and do not use the title's own gap: the post and the title do two different jobs.

**The photo is the hero.** Real, sharp and about the story. Look at several candidates and choose; do not take the first result. Order of preference: a real photo of the place, object or moment; a real document or page from the project's sources, cropped to the lines in use; an object or place that stands for the story honestly; drawn channel graphics. Never a film still, a logo used as decoration, a child's photo, or an AI-made picture shown as real.

**Image 1 carries the post: its headline must make a stranger stop.** Most people see only the first picture. Before building:
- Write **at least five different headline ideas** for image 1 (8 words or fewer each) in `"first_headline": {"ideas": [...]}`. Aim for a clear human surprise that needs no background: a person, what they did, and the twist ("She said no to a film studio"), not a label ("A letter from 2000").
- Every idea must be true to the fact-checked script: nothing stronger than the record, no verdict on a person, and no answer that the last image is saving.
- The line under it says **who and where** in one sentence, so the headline can stay short.
- A **fresh subagent that knows nothing about the story** sees the ideas on the built image at phone size and answers one question: "would I stop and swipe, and why?". Put the winner in `"pick"` and the reviewer's reason in `"stranger"`. The check fails without five ideas, a pick that is image 1's headline, and that reason.

**Few words.** A headline of 8 words or fewer in capitals, the key phrase on the highlighter (one per image), one sentence under it at most. Words sit on the picture's dark fade, never on a flat patch and never over a face. Everything must read on a phone.

**Same look, different layout.** Colours, fonts and the mark come from `config/post_theme.json` (your channel's name from `config/post_theme.local.json`) and do not change. Each post changes the crop, where the second photo sits and which image is on paper. Read the last post's `post/teaser_cards.json` "variation" line and do something else.

## Steps

1. **Gate.** `FACT_CHECK.md` must say PASS. A post states only facts that are in it. If the video is not finished, work from `SCRIPT.md` and the project's sources.
2. **Pick the gap.** Read the trailer lines and the central question in `SCRIPT.md`. Choose one moment that is strange, true and incomplete.
3. **Collect the pictures** into `projects/<slug>/post/src/`: the project's own stills (`tools/community_post.py images`), pages or documents from its `reference/` folder, or free photos (public domain, CC0 or CC BY only) found with the repo's own search tools. For each one write down the title, author, licence and address. Look at each file before using it.
4. **Write `projects/<slug>/post/teaser_cards.json`** in the shape shown at the top of `tools/post_images.py`: the cards, the `when` words, the caption (one line or empty), every fact with its source row, every photo with its licence, and the `variation` line.
5. **Build:** `.venv/bin/python tools/post_images.py build projects/<slug> --kind teaser`. It writes `post/teaser_images/`: `01.jpg` and so on, `caption.txt`, `SOURCES.md`, `contact_sheet.jpg`, `phone_360.jpg` and `phone_240.jpg`.
6. **Look at `phone_360.jpg` and `phone_240.jpg`** with your own eyes. Fix anything that does not read at that size: a long headline, words over a busy part of the photo, a weak crop, a credit that collides with the text. Rebuild.
7. **Fresh-eyes review.** Give the contact sheet and the phone sheets to a new agent that has not seen the story, and ask only: would a stranger stop on image 1, understand each image in 2 seconds, and swipe to the next? Which image is the weakest and why? Redo weak images. At most 3 rounds, then report what is still weak.
8. **Save `projects/<slug>/post/teaser.json`:** `{"text": "<the caption or empty>", "images": ["post/teaser_images/01.jpg", ...], "post_when": "..."}`.
9. **Check:** `.venv/bin/python tools/community_post.py check projects/<slug> --kind teaser`. Fix every FAIL. It writes `post/POST_teaser.md`: the pictures in order, the caption and the steps in YouTube Studio.
10. **Fairness read.** Read the images once as a stranger who will never watch the video. If they could leave that person believing something the record does not show, rewrite. A tragedy gets a sober tone, and no uninvolved person appears beside a sensitive claim.
11. **Hand over** the folder, the contact sheet and the sheet. Say that it is an image post, how many images, the caption, where the files are, and when to post. After the owner says it is posted: `tools/community_post.py posted projects/<slug> --kind teaser`.

**Launch post:** one line that closes the teaser's sentence halfway ("He signs it. Here is what the paper did next."), then nothing else. The owner attaches the video. Save `post/launch.json` and run the check.

**Poll, only if asked or due:** 2 to 4 options from the topic table, 65 characters or fewer each, in the same grammatical shape, none about a person's character.

## Afterwards
At the 48-hour reading, note beside the video's numbers whether a teaser ran and that it was an image post. After five videos, compare first-day returning viewers with and without one. Until then, say there is no evidence either way.
