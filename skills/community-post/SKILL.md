---
name: community-post
description: "Writes the YouTube community posts for a long video: a teaser one or two days before it goes public, the post on the day, and an optional poll between videos, with pictures cut from the video itself and a sheet the owner posts from. Use when the owner says write a post, announce the video, community post, teaser post, tell people the video is coming, or make a poll."
---

# Community post

Run from the repo folder on `projects/<slug>/`. Rule file: `docs/rules/10_COMMENTS_AND_COMMUNITY.md` part 10.10. Read it first, with `docs/rules/00_YOUTUBE_PLATFORM_RULES.md`. A post that breaks YouTube's rules can bring a strike.

**You draft. The owner posts.** Nothing in this skill posts, schedules or signs in (rule 10.10.7).

**Trend first.** Before choosing anything here, read `docs/TREND_FIRST.md` and apply it: start from what is trending on YouTube now, name three trends with examples and why they move, then find this channel's angle on one. Borrow the mechanism, never a specific video.

## What a post is for

A post reaches people who already follow the channel, and sometimes the home feed of people who watched before. Its job is to make the coming video expected, so the first hours bring returning viewers. It is not a second trailer and it cannot rescue a weak title. Do not promise the owner reach from it.

## The three posts

| Post | When | Holds | Never holds |
|---|---|---|---|
| **Teaser** | 24 to 48 hours before the video is public | One half-told, true statement about a person in the story; the day it arrives; 1 to 3 stills from the video | The answer; the video's thumbnail; a link; a question about anyone's guilt |
| **Launch** | Within the hour the video goes public | One line that picks up the teaser; the video attached | A second explanation of the story |
| **Poll** (optional) | Between videos, never in a launch week with a teaser | 2 to 4 neutral options about what to tell next, each already through the topic tests | A vote on a person; an option that could not be made |

At most one teaser and one launch post per video, and three posts in any seven days (`tools/community_post.py week`).

## Steps

1. **Gate.** `FACT_CHECK.md` must say PASS. A post states only facts that are in it. If the video is not finished, write the teaser from `SCRIPT.md` and make the pictures later.
2. **Pick the gap.** Read the trailer lines and the central question in `SCRIPT.md`. Choose one moment that is strange, true and incomplete: a person, an act, no reason. It must not be the title's own gap, so the post and the title do two different jobs.
3. **Write the teaser** by these rules:
   - Line 1: the half-told statement, 14 words or fewer, present tense, about a named or described person. Not a question, not "Did you know".
   - Line 2: one concrete detail from the record (a date, a number, a place).
   - Line 3: when it arrives, as a day ("Friday"), not a clock time.
   - Line 4 (optional): one plain line on why to follow, for example "Subscribe and it reaches you first." Never beg, never "smash", never promise a number of videos.
   - 60 words or fewer in all. 0 to 2 hashtags, only the real subject. No link.
   - Local terms explained in three words. Nothing about how, where or when the channel is made (rule 10.10.5).
4. **Write the launch post:** one line that closes the teaser's sentence halfway ("He signs it. Here is what the paper did next."), then nothing else. The owner attaches the video.
5. **Poll, only if asked or due:** 2 to 4 options from the topic table, 65 characters or fewer each, in the same grammatical shape, none about a person's character.
6. **Pictures.** `.venv/bin/python tools/community_post.py images projects/<slug> --kind teaser --at <seconds,seconds> --label "<DAY>"`. Use stills where the real material fills the frame: a document with its mark, a photo with its credit. Not the thumbnail, not a title card, not a frame with a victim or an uninvolved face. Look at each picture before going on.
7. **Save** `projects/<slug>/post/<kind>.json` in the shape the tool's header shows.
8. **Check.** `.venv/bin/python tools/community_post.py check projects/<slug> --kind <kind>`. Fix every FAIL. It writes `post/POST_<kind>.md`: the text to paste, the pictures in order, and the steps in YouTube Studio.
9. **Fairness read.** Read the post once as a stranger who will never watch the video. If it could leave them believing something the record does not show, rewrite it.
10. **Hand over** the sheet and the pictures. Say when to post each one. After the owner says it is posted: `tools/community_post.py posted projects/<slug> --kind <kind>`.

## Afterwards
At the 48-hour reading, note beside the video's numbers whether a teaser ran. After five videos, compare first-day returning viewers with and without one. Until then, say there is no evidence either way.
