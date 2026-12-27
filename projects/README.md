# projects/

One folder per video: `projects/<slug>/`. Everything inside is ignored by git, because it holds
downloaded research material, voice files and renders that are yours and are not for redistribution.

A project grows in this order (each file is written by one step of `pipeline.py`):

| File | Written by |
|---|---|
| `TOPIC.md`, `TOPIC_SWARM.md` | `topic`, `topic-swarm` |
| `reference/` + `INDEX.md`, `sources.md` | `sources` |
| `SCRIPT.md`, `script.json`, `VOICE.md`, `EDIT_PLAN.md`, `PACKAGING.md` | `story` |
| `FACT_CHECK.md` | `fact-check` |
| `work/` (voice parts, stems, render segments) | `voice`, `music`, `render` |
| `output/LONG_<slug>.mp4`, `.srt`, `CHAPTERS.txt`, thumbnails, check reports | `render`, `thumbnails`, `checks` |
| `review_pack/round<N>/`, `HUMAN_REVIEW.md`, `REVIEW_SWARM.md` | `review-pack`, `review-swarm` |
| `output/UPLOAD_LONG_<slug>.txt/.json` | `metadata` |
| `POSTED.md` | `upload` |
