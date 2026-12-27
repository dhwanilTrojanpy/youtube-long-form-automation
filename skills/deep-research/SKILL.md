---
name: deep-research
description: "Deep topic and audience research for the channels, beyond the first page of search results - Wikipedia interest and momentum, what is trending, YouTube autocomplete, real comments, research papers, forums, Reddit and subreddits, X posts, databases and archives. Use when choosing topics or niches, fact-checking a story, or finding what viewers ask for."
---

# Deep research

1. Data first: `.venv/bin/python tools/deep_research.py topic "<topic>" "<alt name>" <top video urls...>` -> `research/deep/topic_*.json` (interest level, momentum vs last year, spike days, autocomplete phrases, comment requests/questions/complaints, papers, forum threads). `trending` gives what the world is reading now; `niche <key>` scores a niche's seed topics.
2. Then web search (WebSearch, run several in one turn): official/primary sources (archives, museums, universities, government records, court records, company filings); research papers (Google Scholar, arXiv, JSTOR summaries); Reddit (`site:reddit.com <topic>`, and the niche's subreddits, e.g. r/history, r/AskHistorians, r/space, r/geopolitics, r/PartneredYoutube, r/NewTubers); X/Twitter posts (`site:x.com <topic>`); idea-sharing threads ("video idea", "someone should make a video about"); niche forums; Wikipedia talk pages for controversies.
3. Treat forums, Reddit and posts as signals of interest and questions, never as facts. Every fact in a script needs a primary or reliable secondary source.
4. Write `research/deep/<slug>.md`: why people care now (numbers), the 5 questions viewers ask, the surprising facts with sources, angles competitors missed, and words people use (for titles and tags).
Do not log in anywhere, do not use cookies to get past bot checks, and respect a site's refusal.
