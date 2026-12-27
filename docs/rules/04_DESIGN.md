# Your Channel design and motion rulebook

Written 2026-12-23. This is the standing rulebook for how every frame looks and how every element moves. It sits under `docs/rules/04_STYLE.md` (what we show) and beside `docs/rules/02_STORYTELLING.md` (what we say). Where they disagree about layout, size, colour or timing, this file wins.

How to read it:
- Sizes are pixels on the render canvas. "Long" is 1920x1080. Time is frames at 30 fps (1 frame = 33 ms).
- Every rule has a why and a source. Sources are saved in `research/design/sources/` (list in `INDEX.md` there, all fetched 2026-12-23). "Ours" means a house decision made from the audit in `docs/LONGFORM_DESIGN_AUDIT.md`, not an outside standard.
- A number marked (measured) was read from the pixels of a published file, not from a text spec.
- The checklists in section 14 are the gate. A video does not ship with a failed item.

---

## 1. Frame and grid

### 1.1 Canvas and margins (Long)
| # | Rule | Why | Source |
|---|---|---|---|
| 1.1.1 | Outer margin: 96 px left and right, 54 px top and bottom. All text, labels, numbers, logos and chart marks stay inside x 96 to 1824, y 54 to 1026. | This is the 5% graphics-safe area. TVs and some players crop or cover the edge. | [EBU R95][ebu] |
| 1.1.2 | Faces, hands and key objects in a photo stay inside x 67 to 1853, y 38 to 1042 (3.5% action-safe). Backgrounds may bleed to the edge. | Action that matters must survive an edge crop. | [EBU R95][ebu] |
| 1.1.3 | Grid: 12 columns across the 1728 px content width, 24 px gutters, column 122 px. Every block starts and ends on a column line. | A shared grid makes separate shots feel like one film. | [NN/g visual principles][nng-principles] |
| 1.1.4 | Vertical unit 8 px. Gaps between blocks are 8, 16, 24, 48 or 96 px only. | A fixed spacing set makes grouping readable at a glance. | [NN/g proximity][nng-prox] |
| 1.1.5 | Three standard anchors for a text block: left (columns 1 to 7), centre (columns 3 to 10), right (columns 7 to 12). No other positions. | Fewer positions means cuts do not make the eye hunt. | [Murch, eye trace][murch] |

### 1.2 Fill and balance
| # | Rule | Why | Source |
|---|---|---|---|
| 1.2.1 | The main subject of a made graphic (chart, map, node diagram, list, big number, board) covers 55% to 80% of the content area once built. Never under 45%. | Small graphics in a big empty frame read as unfinished and are unreadable on a phone. | Ours (audit items 4, 5, 9) |
| 1.2.2 | The visual centre of the built graphic sits within 60 px of frame centre (960, 520), or on a third line if a second block balances it. | Balance: weight on one side needs a counterweight. | [NN/g visual principles][nng-principles] |
| 1.2.3 | No frame is held for more than 30 frames (1 s) with only a heading and empty paper. | An empty frame under narration is a dead second. | Ours (audit item 8) |
| 1.2.4 | One focal point per frame. Squint test: at 10% size, the first thing seen must be the thing the narrator is saying. | Hierarchy fails when two things fight for first place. | [NN/g hierarchy][nng-hier] |
| 1.2.5 | At most 3 text sizes and 3 levels of emphasis in one frame. | More than three levels stops reading as hierarchy. | [NN/g hierarchy][nng-hier] |

### 1.3 Grouping (Gestalt)
| # | Rule | Why | Source |
|---|---|---|---|
| 1.3.1 | A label sits 8 to 16 px from the thing it names and at least 48 px from anything else. | Proximity decides what belongs together. | [NN/g proximity][nng-prox] |
| 1.3.2 | Things of the same kind look the same everywhere in a video: all source lines one style, all name cards one style, all highlights one colour. | Similarity tells the viewer the role before they read. | [NN/g similarity][nng-sim] |
| 1.3.3 | A caption for a photo or clip lives inside or attached to that item's frame, never floating on the desk. | Common region groups more strongly than distance. | [NN/g common region][nng-region] |
| 1.3.4 | Edges align. Left edges of heading, body and source line share one x. Centre-aligned blocks share one axis. | Continuity: the eye follows lines. | [IxDF Gestalt][ixdf] |

### 1.4 Layers and shadows
| # | Rule | Why | Source |
|---|---|---|---|
| 1.4.1 | Layer order, back to front: desk or paper, background photo, documents, windows and photos on the desk, cards and charts, highlights and marker strokes, labels and source lines, captions, channel bug. | A fixed order stops captions and labels hiding under pictures. | Ours |
| 1.4.2 | One light for the whole channel: shadow falls down and right. Card on desk: offset 0/8 px, blur 24 px, black 25%. Lifted item: 0/16, blur 40, 30%. No other shadow values. | Mixed shadows break the "real desk" look. Figure and ground need to be clear. | [IxDF Gestalt][ixdf] |
| 1.4.3 | At most 3 depth levels in one frame (desk, item, item on top). | More levels turn into clutter. | [Tufte data-ink][tufte] |
| 1.4.4 | Tilt of paper items: 0 to 3 degrees. Only one item per frame may tilt more (to 6 degrees). Text meant to be read tilts 2 degrees at most. | Tilt adds life but costs legibility. | Ours |

### 1.5 What may overlap what
| Thing | May overlap | Must never overlap |
|---|---|---|
| Caption | background photo, desk | any other text, a source line, a document line being read, a face's eyes or mouth, a chart mark, the bug |
| Source line or credit | background photo edge, desk | a face, a headline, document text, a caption, another label |
| Heading or title strip | background photo away from faces | a face, an item on a board, another heading |
| Highlight or marker stroke | the exact words it marks | neighbouring words, a face |
| Photo on a board | the desk, 10% of a neighbour's corner | a neighbour's face or caption, the frame edge (keep all four corners on screen) |
| channel bug | desk, background | any text, a face, a chart mark |

---

## 2. Safe zones

### 2.1 Long video
| # | Rule | Why | Source |
|---|---|---|---|
| 2.1.1 | Caption band: y 906 to 1026, x 336 to 1584. Nothing else enters it. | Captions are the one overlay on every shot. They need a reserved lane. | [BBC subtitles][bbc-sub] |
| 2.1.2 | Source band: y 54 to 102 (top), x 96 to 1824. One line. This is the only place a source line or photo credit goes on full-frame pictures. On windows and cards the source sits in the item's own footer (rule 7.2.1). | One fixed place lets the viewer find the source without it fighting the picture. | Ours, from [BBC editorial 3.4.14][bbc-ed] |
| 2.1.3 | Bug box: x 96 to 192, y 954 to 1014 (bottom left). Nothing else enters it. The bug is not shown on the opening before the title, on the title card or on the end card. | The bug is constant, so it needs a fixed clear box inside the safe area. | [EBU R95][ebu] |
| 2.1.4 | Keep the bottom right corner (x over 1660, y over 880) free of text and logos. | YouTube shows the channel watermark there on desktop and TV. Its position is not stated on the help page, so this is from observation. | [YouTube watermark][yt-wm] |
| 2.1.5 | In the first 5 s keep the top left block (x under 496, y under 183) and the top right block (x over 1443, y under 133) free of text. | The player draws the video title and buttons there on hover and at start (measured from Google's overlay; it is an ads spec, used here as a guide). | [Google overlay 16:9][yt-h] |
| 2.1.6 | The line that carries a shot (number, name, title) sits above y 692 when the layout allows. Captions and sources may sit lower. | The lowest 36% is where the player draws controls, the progress bar and auto captions when paused or hovered (measured). | [Google overlay 16:9][yt-h] |
| 2.1.7 | End card: the last 20 s of the file (600 frames) use the end-card layout in 12.5. | End screens can only sit in the last 5 to 20 s and the video must be 25 s or longer. | [YouTube end screens][yt-end] |
| 2.1.8 | Chapter cards land on the times written in the description. Each chapter is 10 s or longer, the first starts at 0:00 and there are 3 or more. | These are YouTube's rules for chapters to appear. | [YouTube chapters][yt-ch] |

### 2.2 (Not in use)
Shorts were taken out of the workflow on 2026-12-26 (owner). Archived rules: (archived, not in this repo) .

---

## 3. Typography

### 3.1 Faces
| # | Rule | Why | Source |
|---|---|---|---|
| 3.1.1 | Two families carry the film: the bold serif (statements, quotes, body, captions) and the heavy condensed face (titles, chapter names, big numbers, name strips). | One or two families is the ideal. Three is the limit. | [Butterick][butterick], [Adobe font rules][adobe-fonts] |
| 3.1.2 | The typewriter face is the third and last. It is used only for source lines, dates and paper captions on a board. Never for list items, headings or anything the narrator reads out. | A third face is allowed only when it has one clear job. | [NN/g similarity][nng-sim] |
| 3.1.3 | Italic is for source lines inside cards only. No light or thin weights anywhere. | Thin strokes vanish after video compression and on phones. | [DCMP captioning text][dcmp-text] |
| 3.1.4 | All capitals only in the condensed face and only for one line or less (two lines for a title). Add 5% to 12% letter spacing to small capitals under 40 px. | Capitals in bulk are slow to read. | [Butterick][butterick] |

### 3.2 Sizes (Long). Scale ratio 1.333 from a 36 px base.
| Role | Size | Line height | Max per line | Max lines | Max words |
|---|---|---|---|---|---|
| Title, chapter name (condensed) | 120 to 200 px | 0.95 | 16 characters | 2 | 6 |
| Big number (condensed) | 200 to 320 px | 0.9 | 8 characters | 1 | 1 number and unit |
| Statement (serif bold) | 64 to 84 px | 1.2 | 32 characters | 4 | 16 |
| Quote (serif bold) | 56 to 72 px | 1.25 | 38 characters | 5 | 30 |
| Heading on a graphic (condensed) | 64 px | 1.0 | 36 characters | 1 | 7 |
| Body, list item, chart label, name card role (serif) | 36 to 48 px | 1.3 | 45 characters | 2 per item | 12 per item |
| Caption (serif bold) | 54 px | 76 px | 37 characters | 2 | 7 per chunk |
| Source line, credit, date tag (typewriter or italic) | 28 px | 1.2 | 60 characters | 1 | 10 |

| # | Rule | Why | Source |
|---|---|---|---|
| 3.2.1 | No text under 28 px on the Long canvas (2.6% of height). Nothing the viewer is meant to read under 36 px (3.3%). | Apple's floor for TV is 23 pt on a 1080 pt screen (2.1%); a phone held upright shows the 1080 frame at one fifth size, so we stay above that floor. | [Apple HIG typography][apple-type] |
| 3.2.2 | Caption line height is 76 to 86 px (7% to 8% of frame height). | This is the BBC standard for 16:9. Our old 40 px captions were under it. | [BBC subtitles][bbc-sub] |
| 3.2.3 | Reading lines are 45 characters or fewer on screen (books allow 45 to 75; video is read once, at a glance, so we use the low end). | Long lines lose the eye on the return sweep. | [Line length][linelen], [Baymard][baymard] |
| 3.2.4 | Sizes step by 1.333 (28, 36, 48, 64, 84, 112, 150, 200). No in-between sizes. | A modular scale gives a clear hierarchy with few sizes. | [Modular scale][modscale] |
| 3.2.5 | Text stays on screen for 10 frames per word plus 15 frames, and never under 45 frames. | The BBC reading rate is 0.33 to 0.375 s per word. | [BBC subtitles][bbc-sub] |
| 3.2.6 | Line breaks follow sense: break after punctuation, before "and", "of", "to". Never leave one word alone on the last line. | Broken phrases slow reading. | [Netflix English style][netflix-en] |

### 3.3 (Not in use)
Shorts were taken out of the workflow on 2026-12-26 (owner). Archived rules: (archived, not in this repo) .

### 3.4 Contrast
| # | Rule | Why | Source |
|---|---|---|---|
| 3.4.1 | Text under 48 px: contrast 4.5 to 1 or more against what is directly behind it. Text 48 px and over: 3 to 1 or more. Check with the WCAG formula on the real pixels, darkest text pixel against the mean of its background. | These are the WCAG AA limits. | [WCAG contrast][wcag-contrast] |
| 3.4.2 | Text over a photo always has one of: a solid plate (86% or more opaque), a photo dimmed to 35% brightness or less behind the text block, or a 2 px outline plus shadow. Never plain text on a busy photo. | Photos change brightness under the letters, so no single colour passes everywhere. | [DCMP captioning text][dcmp-text] |
| 3.4.3 | Chart marks, lines, pins and icons: 3 to 1 or more against their background. | WCAG non-text contrast. 2.999 to 1 fails. | [WCAG non-text][wcag-nontext] |
| 3.4.4 | Meaning is never carried by colour alone. A highlighted bar also has the larger label. A "claim" and a "finding" differ by word or shape, not only by colour. | About 8% of men cannot tell red from green. | [WCAG use of colour][wcag-color], [Colour blindness][cvd] |

---

## 4. Colour and themes

### 4.1 What never changes
| # | Rule | Why | Source |
|---|---|---|---|
| 4.1.1 | The channel logo, the corner bug, the end logo and the YouTube watermark are always the marker brand: black wordmark, one yellow stroke (#ffd400). Same file, same size, same place in every video, whatever the theme. | Owner, 2026-12-23: "keep the logo and watermark theme the same". A constant mark is what makes varied videos one channel. | Owner; [NN/g similarity][nng-sim] |
| 4.1.2 | Bug size: 96x60 px, no tilt over 3 degrees. | It has to be legible but must never compete with content. | Ours |
| 4.1.3 | The measurements also never change: grid, safe zones, type sizes, contrast limits, timing ranges, source-line positions, the checklists. What varies per video is chosen inside them (4.2). | Variety in look reads as fresh. Variety in legibility reads as mistakes. | [NN/g visual principles][nng-principles] |

### 4.2 What changes for every video
| # | Rule | Why | Source |
|---|---|---|---|
| 4.2.1 | Every video picks one theme from `remotion/src/longformThemes.json` (or adds one). No two videos in a row share a theme, and the last 5 videos all differ. The theme is written at the top of `EDIT_PLAN.md` and in the ledger `research/longform_themes_used.md`. | Owner, 2026-12-23: "has to be different for each and every video, colour theme and all". | Owner |
| 4.2.2 | A theme sets: paper colour, card colour, ink, soft ink, accent 1 (data and emphasis), accent 2 (highlight strokes and caption highlight), the dark-background versions of both accents, the chart palette, the duotone pair and the desk texture. | One object keeps a video consistent from first frame to last. | Ours |
| 4.2.3 | In a themed video the highlight on words is the theme's accent 2. Brand yellow appears only in the logo and bug, unless the theme is the yellow one. | The brand stays special when its colour is not everywhere. | Ours |
| 4.2.5 | Also chosen new for every video, and logged with the theme in `research/longform_themes_used.md`: desk or paper texture, highlight shape (marker stroke, box, underline, tape), signature transition, chapter card variant, title and ending assembly variant (which pieces, which two directions), window style. Each variant obeys the sizes, zones and timings in this file. No variant repeats in the next video. | Owner, 2026-12-23: every video differs; only the logo and watermark stay. | Owner |

### 4.3 Building and checking a theme
| # | Rule | Why | Source |
|---|---|---|---|
| 4.3.1 | 60/30/10 by screen area, averaged over the video: about 60% the dominant ground (paper or black), about 30% the secondary (ink, greys, black-and-white photos), 10% or less the accents. | The dominant colour sets the mood, the accent directs the eye. An accent used everywhere stops being one. | [NN/g colour][nng-color] |
| 4.3.2 | Palette limit: 2 neutrals for ground, 2 inks, 2 accents. Charts may add 2 more from the theme's chart list. Nothing else. | Two primary and two secondary colours is the usable limit. | [NN/g hierarchy][nng-hier] |
| 4.3.3 | One accent per frame does the pointing. If accent 1 marks a bar, accent 2 is not also used in that frame except in the caption. | Two accents at once split attention. | [NN/g hierarchy][nng-hier] |
| 4.3.4 | Contrast gates for a new theme: ink on paper 12 to 1 or more; soft ink on paper 4.5 to 1 or more; accent 1 on paper 4.5 to 1 or more (it is used for text); highlight text on accent 2: 7 to 1 or more; caption text on caption plate 12 to 1 or more; accent dark versions on black 4.5 to 1 or more. | WCAG limits, with headroom for video compression. | [WCAG contrast][wcag-contrast] |
| 4.3.5 | Chart palette: colours must differ in lightness by 20 points or more (check in greyscale). Never a red and green pair as the only difference. Blue with orange is the safe default pair. Okabe-Ito hues are the reference set: #E69F00, #56B4E9, #009E73, #F0E442, #0072B2, #D55E00, #CC79A7. | "Get it right in black and white." Colour-blind viewers read lightness, not hue. | [Datawrapper colour-blind][dw-cvd], [Okabe-Ito][okabe], [Okabe and Ito CUD][cud] |
| 4.3.6 | No red text on a dark ground. | It is the hardest pair for colour-blind viewers. | [Okabe and Ito CUD][cud] |
| 4.3.7 | No gradients, glows or neon. Flat colour, paper texture and real shadow only. | House style (`04_STYLE.md` part D) and the avoid list. | Ours |

### 4.4 Photo grade inside a theme
| # | Rule | Why | Source |
|---|---|---|---|
| 4.4.1 | One grade for all still photos in a video: black and white, or the theme's duotone. Not a mix, and no orange light leak on some photos only. | Photos from 30 sources only look like one film when they share a grade. | [NN/g similarity][nng-sim] |
| 4.4.2 | Duotone: shadows map to the theme's dark, highlights to its light. Skin must keep 5 or more visible tone steps. No pure accent colour faces. | A duotone that crushes a face stops looking like a real photo. | Ours |
| 4.4.3 | Video clips and real document or web captures keep their own colour. They are evidence. | Recolouring a clip or a page changes the record. | [BBC editorial][bbc-ed] |

---

## 5. Photos and cut-outs

### 5.1 Framing
| # | Rule | Why | Source |
|---|---|---|---|
| 5.1.1 | Eyes sit on the upper third line: y 300 to 420 on Long for a head-and-shoulders shot. | Standard headroom. Too much space above reads as dead space. | [Headroom][headroom], [Rule of thirds][thirds] |
| 5.1.2 | Leave more space in front of the face than behind it: 55% or more of the free width on the side the person looks toward. Flip the layout, never the photo. | Lead room. A face looking into the frame edge feels trapped. Mirroring a photo falsifies it. | [Lead room][leadroom] |
| 5.1.3 | Never crop through eyes, chin, or a joint (wrist, elbow, knee, ankle, fingers). Allowed crop lines: mid forehead (close-up only), mid chest, mid upper arm, mid thigh. | Cuts at joints look like amputations. | [DPS portrait crops][dps], [SLR Lounge][slr] |
| 5.1.4 | A face never fills more than 70% of frame height. The whole head from brow to chin is always visible. | Extreme crops of low-resolution news photos pixelate and look hostile. | Ours (audit item 11) |
| 5.1.5 | Source pixels: a photo is never scaled above 130% of its real size after cropping. Full-frame use needs 1480 px width or more after the crop. Below that it goes in a window or on a card at its real size. | Upscaled pictures look soft and blocky. | Ours (audit item 11) |
| 5.1.6 | Every photo has a `focus` point (the eyes, or the object). Crops and pushes keep the focus inside the centre 60% of the visible area. | Automated crops otherwise cut heads. | Ours |
| 5.1.7 | The subject of a group photo is marked (soft spotlight: others dimmed 40%, or a 4 px accent ring) within 15 frames of the name being said. | In a crowd the viewer does not know who to look at. | [IxDF figure and ground][ixdf] |

### 5.2 Text and faces
| # | Rule | Why | Source |
|---|---|---|---|
| 5.2.1 | No text, label, highlight or caption over any face's eyes, nose or mouth. A face box (brow to chin, ear to ear) plus 24 px is a no-text zone. | Covering a face hides the evidence and looks like a mistake. BBC: subtitles never cover mouths. | [BBC subtitles][bbc-sub] |
| 5.2.2 | Statement over a portrait: the face sits in the right 45% of the frame, the text block in columns 1 to 6, and the photo behind the text is dimmed to 35% or less. If the photo cannot be framed that way, use a neutral photo or the paper ground. | Keeps both the face and the words readable. | Ours (audit item 6) |

### 5.3 Cut-outs
| # | Rule | Why | Source |
|---|---|---|---|
| 5.3.1 | A cut-out is head and shoulders at least, cut at mid chest, with a 6 px card-coloured edge and the standard shadow. Height 520 to 700 px on Long. | Same crop rules as 5.1.3. One edge style makes all cut-outs a set. | [DPS portrait crops][dps] |
| 5.3.2 | The name card sits beside the face on the side the person looks toward, top aligned with the eyes, 48 px gap. Name 64 to 84 px condensed, role 36 to 48 px serif, 2 lines at most. | Proximity ties the name to the face. Lead room gives it space. | [NN/g proximity][nng-prox], [Lead room][leadroom] |
| 5.3.3 | A person without a usable photo gets a typeset name tile, never a coloured circle with one letter. | A letter in a circle carries no information and two people can share a letter. | Ours (audit item 9) |

### 5.4 Credits and labels on photos
| # | Rule | Why | Source |
|---|---|---|---|
| 5.4.1 | On-screen credit format: `Photo: <creator> / <licence>` and nothing else. Example: `Photo: Peter Dasilva / CC BY 4.0`. Maximum 60 characters. Public domain: `Photo: The White House / public domain`. | The minimum acceptable credit line is author and licence. Attribution may be reasonable to the medium. | [Commons credit line][commons-credit], [CC attribution][cc-attr] |
| 5.4.2 | Never on screen: URLs, file names, "Wikimedia Commons (Own work)", upload tool notes, text cut mid-word, text in a script the channel does not write in unless it is the creator's name. | Raw metadata is unreadable and looks broken. | Ours (audit item 1) |
| 5.4.3 | The full credit (title, author, source link, licence) for every picture goes in the video description and `sources.md`. | TASL in full, placed where a link can work. That a description is "reasonable to the medium" is our reading of the licence text, not a quoted ruling. | [CC attribution][cc-attr], [Commons reuse][commons-reuse] |
| 5.4.4 | Credit the creator, not the uploader. If the creator is unknown, credit the institution. If neither is known, do not use the picture. | Commons guidance. | [Commons credit line][commons-credit] |
| 5.4.5 | A credit is 28 px typewriter on an 86% plate in the source band (2.1.2), right aligned at x 1824. In a burst of pictures faster than 45 frames each, one combined credit for the run is shown for the whole run. | A credit that flashes for 0.5 s cannot be read, so it does not credit anyone. | Ours, from [BBC subtitles][bbc-sub] reading rate |
| 5.4.6 | A photo from another time or place than the event being described carries a date tag: `File photo, 2018`. | Archive must not mislead about when it was taken. | [BBC editorial 3.4.32][bbc-ed] |
| 5.4.7 | Marks baked into a source picture (another channel's logo, a player button) are cropped out or the picture is not used. | A stray logo reads as our mistake and may misstate the source. | Ours (audit item 1) |

---

## 6. Documents, headlines and quotes

### 6.1 Documents
| # | Rule | Why | Source |
|---|---|---|---|
| 6.1.1 | Two modes only. "Establish": the whole page, 2 to 3 s, to show it exists; nobody is asked to read it. "Read": a crop the viewer can actually read. Never a mid-size page that does neither. | A page that is too small to read and too big to be a picture is the worst of both. | Ours (audit item 3) |
| 6.1.2 | Establish mode: page height 70% to 80% of frame height, straight or tilted 3 degrees at most, one line of title text 36 px or more readable (the form name), and a paper tag naming it ("Form 8-K, 12 Nov 2026"). | The viewer must know what the page is even if they cannot read it. | [BBC editorial 3.4.14][bbc-ed] |
| 6.1.3 | Read mode: the visible crop is 80 characters wide or fewer and 8 lines tall or fewer. The highlighted line renders at 36 px or more (capital height 24 px or more). The crop is flat: 0 degrees tilt, no perspective. | This is our minimum reading size (3.2.1) applied to the page's own text. Perspective shrinks the far end below the limit. | [Apple HIG typography][apple-type], [Line length][linelen] |
| 6.1.4 | If the page's lines are longer than 80 characters (most filings), do not shrink. Use a "lift": the page stays behind at establish size, and the quoted sentence lifts out as a typeset strip in our serif at 48 to 64 px, joined to its place on the page by a thin line. The words are exact. | Keeps the real page as proof and makes the words readable. | Ours; [BBC editorial][bbc-ed] accuracy |
| 6.1.5 | The highlighted line sits between y 300 and y 700 at the moment the narrator reads it. The caption band never covers page text that is highlighted or within 2 lines of it. | The eye should not have to choose between the caption and the proof. | [BBC subtitles][bbc-sub] (do not cover graphics) |
| 6.1.6 | A page never leaves the frame on more than one side in read mode, and its top edge is never cut. | A page running off three sides reads as a zoom error. | Ours |
| 6.1.7 | Highlights: one colour (accent 2), 35% to 45% opaque over black text so the words stay 7 to 1 or more, drawn left to right in 10 to 14 frames. At most 2 highlights visible at once and 3 per shot. | A page covered in marker has no emphasis left. | [NN/g hierarchy][nng-hier] |
| 6.1.8 | Source line for a page: `<Document>, <publisher>, <date>`, in the source band, left aligned at x 96, never on top of page text. The page drops to start at y 120 to make room. | Third-party material is labelled with who supplied it. | [BBC editorial 3.4.14][bbc-ed] |
| 6.1.9 | Background behind a page: the theme desk, not flat black. | A white page floating in black has no ground and maximum glare. | [IxDF figure and ground][ixdf] |

### 6.2 Headlines
| # | Rule | Why | Source |
|---|---|---|---|
| 6.2.1 | A headline capture is 1100 to 1500 px wide, its text 48 px or more, with the outlet's masthead or name visible in the capture, on the desk with the standard shadow. | A headline strip alone in a black void has no source and no scale. | Ours (audit item 12) |
| 6.2.2 | Outlet and date sit in a tag attached to the capture's bottom left: `AP via WBTV, 14 Nov 2026`, 28 px. | Common region ties the source to the item. | [NN/g common region][nng-region] |
| 6.2.3 | Headline stacks: 3 at most on screen, each offset 48 px, newest on top, earlier ones dimmed 40%. | Depth limit (1.4.3). | Ours |

### 6.3 Quotes
| # | Rule | Why | Source |
|---|---|---|---|
| 6.3.1 | Quote card layout: quote block in columns 1 to 8, portrait in columns 9 to 12, both vertically centred as one group. The attribution starts 24 px under the last quote line, not at a fixed place near the bottom. | A short quote with its name 400 px below it is two unrelated things. | [NN/g proximity][nng-prox] |
| 6.3.2 | Short quotes scale up: 12 words or fewer use 84 px; 13 to 22 words use 64 px; more use 56 px. A quote over 30 words is split across two cards. | The card should be filled by the words, not by empty paper. | Ours (rule 1.2.1) |
| 6.3.3 | Opening and closing marks match, and both are present. | A closing mark with a decorative opening glyph reads as a typo. | [Butterick][butterick] |
| 6.3.4 | Attribution: NAME in small capitals 36 px, then role and occasion in 36 px serif, then the source line 28 px: `Source: House transcript, 1 Dec 2026, p. 122`. The date appears once. | Who, in what setting, from what record. | [BBC editorial][bbc-ed] |
| 6.3.5 | The portrait is 360 to 480 px tall and its eyes look toward the quote. If the only photo looks away, it goes on the other side. | Lead room and gaze direct the eye to the words. | [Lead room][leadroom] |
| 6.3.6 | "As reported" and similar stamps sit in the top right of the card, inside the margin, 36 px, rotated 4 degrees at most. | Honesty marks must be readable, not decoration. | [BBC editorial][bbc-ed], [SPJ code][spj] |

---

## 7. Video clips in windows

### 7.1 Window
| # | Rule | Why | Source |
|---|---|---|---|
| 7.1.1 | A 16:9 clip window is 1536x864 (80% of width) centred at (960, 498). Not smaller. | The old 1240 px window wasted a third of the screen on black. | Ours (audit item 7) |
| 7.1.2 | A vertical (9:16) clip is never shown small inside a blurred copy of itself. Use a split: the clip at 486x864 in columns 2 to 5, and in columns 6 to 12 the speaker's name, the line being said as a pull quote, and the source. | The blurred-fill look is a phone-video cliche and shows the real picture at 25% of the screen. | Ours (owner note) |
| 7.1.3 | A 4:3 or other clip is fitted by height to 864 px and centred, on the desk. No blur fill. | Same reason. | Ours |
| 7.1.4 | The broadcaster's own banner and logo stay visible and uncropped. | Channel rule for news excerpts; it is also the on-picture source. | `config/channels/your-channel.json` news_rules |
| 7.1.5 | The speaker's face follows 5.1.1 where our crop decides it: eyes in the upper third of the window. | Headroom. | [Headroom][headroom] |
| 7.1.6 | Ground behind the window: the theme desk or theme black, the same choice for every clip in the video. | Similarity. | [NN/g similarity][nng-sim] |

### 7.2 Labels
| # | Rule | Why | Source |
|---|---|---|---|
| 7.2.1 | One footer line under the window, left aligned with the window edge, at y 878 to 914: `<Outlet or body>, <programme or event>, <date>`. 28 px typewriter, 60 characters at most, never truncated. If it is too long, shorten the wording, not the string. | Source and date on every clip is a house honesty rule. A cut-off source is not a source. | `04_STYLE.md` honesty marks; [BBC editorial 3.4.14][bbc-ed] |
| 7.2.2 | The descriptive label ("THE FOUNDER AT THE SENATE") is a single strip above the window's top left corner at y 30 to 62, 36 px condensed, 28 characters at most. It is never on the same line as the source. | The old layout drew both on one line and they collided on every clip. | Ours (audit item 2) |
| 7.2.3 | "NEWS EXCERPT" tag: top right above the window, same height as 7.2.2. | Tells the viewer this is third-party footage. | [BBC editorial 3.4.14][bbc-ed] |
| 7.2.4 | A clip with its own sound shows a small speaker mark beside the source line and no caption from our narrator. If the speech is hard to hear, add a transcript caption in the caption band in the same style, with the speaker's name first. | The viewer must know whose voice it is. | [BBC subtitles][bbc-sub] |
| 7.2.5 | A muted clip under narration is marked `no sound` after the date only if a person is visibly speaking in it. | Lips moving to another voice can mislead. | [BBC editorial][bbc-ed] |

### 7.3 Own sound
| # | Rule | Why | Source |
|---|---|---|---|
| 7.3.1 | The window is fully in and still for 6 frames before the first word of the clip, and stays 10 frames after the last word. | A word under a transition is lost. | Ours |
| 7.3.2 | A clip is never faded, tinted or dimmed while its sound plays. | A fading picture says "this is ending" while the person is still talking. | Ours (audit item 15) |
| 7.3.3 | Words are never cut so the meaning changes; the first and last frames of a clip are on a pause in speech. | Channel rule; journalism ethics. | [SPJ code][spj] |

---

## 8. Charts, numbers, timelines, maps

### 8.1 All data graphics
| # | Rule | Why | Source |
|---|---|---|---|
| 8.1.1 | Every data graphic has: a heading that says the point (64 px), direct labels on the marks, the unit, and a source line with date at the bottom left of the graphic (28 px, x 96, y 870 to 898). | The biggest text should be the message. Direct labels beat a colour key. | [Datawrapper text][dw-text] |
| 8.1.2 | The graphic's marks fill 55% to 80% of the content area (1.2.1) and are centred. Bars are 72 to 120 px thick. | Thin marks in the top third of an empty page were the commonest chart fault. | Ours (audit item 5) |
| 8.1.3 | At most 5 marks (bars, nodes, events, pins) per graphic. More becomes two graphics. | We found no standard number. This is a house limit for a 3 to 8 s shot. | Ours; [Tufte data-ink][tufte] |
| 8.1.4 | Remove everything that is not data or label: no axis lines unless needed, no gridlines except the paper, no legends, no decoration. | Data-ink: ink that carries no data is noise. | [Tufte data-ink][tufte] |
| 8.1.5 | One mark is the point. It takes accent 1 and the largest label. The others are ink grey. | Hierarchy inside the chart. | [NN/g hierarchy][nng-hier] |
| 8.1.6 | Numbers use short forms: 20k, 20m, 20bn, with the unit repeated on each label or stated once in the heading, not both ways mixed. | Consistent, short number text reads fastest. | [Datawrapper text][dw-text] |

### 8.2 Bar charts
| # | Rule | Why | Source |
|---|---|---|---|
| 8.2.1 | Bars start at zero. Always. | Bar length is the value. A cut axis lies. | [Datawrapper zero baseline][dw-zero], [EU data viz guide][eu-zero] |
| 8.2.2 | If the smallest value would draw under 8 px (two values more than 100 times apart), do not use a bar chart. Use a proportion picture (one small square inside a large one, to scale) or two big numbers with the ratio in words. | A bar nobody can see shows nothing. | [Misleading graph][misleading] |
| 8.2.3 | Row labels are right aligned to the bar start with a 16 px gap, 36 to 48 px. Value labels sit at the bar end, 64 px for the others and 112 px for the point. | Proximity and direct labelling. | [Datawrapper text][dw-text] |
| 8.2.4 | Bars are sorted by value unless time order is the story. | Sorting is the cheapest way to make a bar chart readable. | [FT visual vocabulary][ft] |

### 8.3 Big numbers
| # | Rule | Why | Source |
|---|---|---|---|
| 8.3.1 | Layout: label strip, then the number (200 to 320 px), then one comparison line (48 px), then the source. The group is centred vertically (group centre at y 480 to 540) and left aligned at x 96, or centred. | The old layout pinned the group to the top left and left 55% of the frame empty. | Ours (audit item 5) |
| 8.3.2 | A count-up never shows a value that could be read as a fact. It runs 12 to 18 frames, eased out, and the digits are motion-blurred or masked until the last 4 frames. For money and percentages under 10, do not count: slam the final value in (scale 115% to 100% in 8 frames). | A freeze-frame or a thumbnail scrub of "$4 trillion" on the way to "$5 trillion" is a false number on screen. | Ours (audit item 10); [BBC editorial][bbc-ed] accuracy |
| 8.3.3 | The final number is on screen and still for 45 frames or more, and for at least 60% of the shot. | Reading time (3.2.5). | [BBC subtitles][bbc-sub] |
| 8.3.4 | The comparison line fits the content width. If it is over 45 characters it wraps to 2 lines inside the grid or is cut down. It never runs off the frame and never sits on the source line. | Overflow is a build error. | Ours (audit item 13) |

### 8.4 Timelines
| # | Rule | Why | Source |
|---|---|---|---|
| 8.4.1 | The line runs x 192 to 1728 at y 540. Events are placed to scale in time. If scale would put two labels closer than 200 px, use an even spacing and mark the line as broken. | A timeline is a chart: position means time. | [Misleading graph][misleading] |
| 8.4.2 | Dates 64 px condensed above the line, event text 36 to 40 px serif below it, all on the same side pattern. Each event text is 3 lines and 22 characters a line at most. | Alternating up and down with different sizes makes the eye zigzag. | [IxDF continuity][ixdf] |
| 8.4.3 | The current event is accent 1 and full ink. Past events stay at 60%. Future ticks are not drawn until reached. | Shows where we are. | [NN/g hierarchy][nng-hier] |
| 8.4.4 | 5 events at most on one timeline. | Rule 8.1.3. | Ours |

### 8.5 Maps
| # | Rule | Why | Source |
|---|---|---|---|
| 8.5.1 | Crop the map to the region the story needs, with the named places inside the centre 70%. No Antarctica, no empty ocean filling a third of the frame. The map fills 70% or more of the content area. | A whole-world map to show three cities wastes the frame. | Ours (audit item 4) |
| 8.5.2 | Countries in the story are filled with accent 1 at 70% the moment they are named; the rest stay land-neutral, 3 to 1 against the sea or paper. | The map must show the relationship, not just be a map. | [WCAG non-text][wcag-nontext] |
| 8.5.3 | Each pin has a boxed label 40 px or more. A route or flow (what goes where) is drawn as a line that grows in 18 to 24 frames, with an arrowhead. | The story is usually the connection, so draw it. | [IxDF continuity][ixdf] |
| 8.5.4 | The heading states the point of the map. Source line: `Map: Natural Earth`. | Rule 8.1.1. | [Datawrapper text][dw-text] |
| 8.5.5 | A map shot longer than 6 s has a slow move toward the place being named (1% to 2% a second) or a new element every 3 s. | A still, pale map for 10 s is a slide. | `04_STYLE.md` part C rhythm |

### 8.6 Lists, node diagrams, evidence boards
| # | Rule | Why | Source |
|---|---|---|---|
| 8.6.1 | A list uses the serif at 48 px, numbers in accent 1, rows 96 px apart, block centred vertically. The first item arrives within 20 frames of the heading. | The old list was a typewriter face in the top left corner under 5 s of bare heading. | Ours (audit item 8) |
| 8.6.2 | Node diagram: nodes are 200 px or more across and hold a real photo or a typeset name tile. Names 40 px or more. The diagram is centred and fills the content area. Links are 4 px, labelled where they carry an amount. | A diagram of small circles with initials explains nothing. | Ours (audit item 9) |
| 8.6.3 | Evidence board: 6 items at most. Every item is fully inside x 96 to 1824, y 120 to 900. Items do not cover each other's faces or captions. The heading has its own band at y 54 to 110 and nothing sits under it. | The old board ran off the top and left edges and the heading sat on a face. | Ours (audit item 9) |
| 8.6.4 | Board items sit on a loose 3x2 grid (cells 560x380), each rotated 3 degrees at most, each caption 32 px or more. | A grid under the mess keeps it readable. | [NN/g visual principles][nng-principles] |
| 8.6.5 | Strings between items: 6 at most, each drawn only when the narrator makes that link, none crossing a face. | Lines that cross everything stop meaning anything. | [Tufte data-ink][tufte] |

---

## 9. Motion

### 9.1 Principles
| # | Rule | Why | Source |
|---|---|---|---|
| 9.1.1 | Every movement has a job: bring in the thing being said, point at it, or take it away. No movement for decoration. | Motion should be purposeful and brief. | [Apple HIG motion][apple-motion] |
| 9.1.2 | One focal movement at a time. While one element enters, everything else is still or drifting under 1% a second. | Two things moving split attention; staging puts one idea on screen. | [12 principles: staging][disney] |
| 9.1.3 | Nothing moves at constant speed except the slow push on a photo. Everything else eases. | Slow in and slow out is what makes movement feel physical. | [12 principles][disney] |
| 9.1.4 | Paper behaves like paper: it slides, drops, flips and settles. It does not bounce like rubber, spin, or stretch. | Appeal comes from being true to the material. | [12 principles: solid drawing, appeal][disney] |
| 9.1.5 | Elements arrive in the order the narrator says them, each within 3 frames before its word. | The picture must not run ahead of or behind the voice. | `04_STYLE.md` part C |
| 9.1.6 | Items that belong together move together (same direction, same timing). | Common fate: things that move as one are read as one. | [Gestalt: common fate][gestalt] |

### 9.2 Easing curves (cubic bezier)
| Use | Curve | Source |
|---|---|---|
| Enter (arrive and settle) | (0.05, 0.7, 0.1, 1) | [Material motion][material] emphasized decelerate |
| Move on screen (A to B) | (0.2, 0, 0, 1) | [Material motion][material] standard |
| Exit | (0.3, 0, 0.8, 0.15) | [Material motion][material] emphasized accelerate |
| Small UI-like change (highlight wipe, tag) | (0.2, 0, 0.38, 0.9) | [IBM Carbon][carbon] productive standard |
| Slow push on photos | linear | Ours |

Why: things entering should slow into place, things leaving should speed away, and exits are quicker than entrances. Source: [NN/g animation duration][nng-anim], [Material motion][material].

### 9.3 Timing table (frames at 30 fps)
| Movement | Frames | Seconds | Notes |
|---|---|---|---|
| Tag, stamp, pin, small label in | 5 to 6 | 0.17 to 0.20 | scale 120% to 100% |
| Word or line of text in | 6 to 8 | 0.20 to 0.27 | rise 16 px and fade |
| Highlight or marker wipe | 10 to 14 | 0.33 to 0.47 | left to right, finishes on the word |
| Card, photo, window in | 9 to 12 | 0.30 to 0.40 | slide 48 to 96 px, or drop with 2 degree settle |
| Bar grow, line draw | 12 to 18 | 0.40 to 0.60 | from the baseline |
| Count-up (where allowed) | 12 to 18 | 0.40 to 0.60 | see 8.3.2 |
| Page fly-in, title assembly, signature transition | 15 to 24 | 0.50 to 0.80 | the only "hero" moves |
| Any exit | 5 to 8 | 0.17 to 0.27 | always shorter than its entrance |
| Crossfade between two shots | 0 or 4 to 6 | 0 to 0.20 | see 10.1 |
| Stagger between list items | 2 to 3 | 0.07 to 0.10 | 5 items at most, whole stagger 15 frames at most |
| Camera push on a photo | whole shot | | 1% to 3% a second, 8% total at most |

| # | Rule | Why | Source |
|---|---|---|---|
| 9.3.1 | No entrance is longer than 24 frames and no ordinary entrance longer than 12. | Most interface animation should be 100 to 500 ms; at 500 ms it starts to drag. Large moves may take longer. | [NN/g animation duration][nng-anim], [Material motion][material] |
| 9.3.2 | Exit time is 60% to 80% of entrance time. | Entrance about 300 ms against exit 200 to 250 ms. | [NN/g animation duration][nng-anim] |
| 9.3.3 | Entrances are finished in the first 30% of a shot or the first 24 frames, whichever is shorter. Shots under 60 frames have no build: everything is in by frame 6. | A 2.4 s shot that spends 1 s arriving leaves no time to read. | Ours (audit item 10) |

### 9.4 Holds
| # | Rule | Why | Source |
|---|---|---|---|
| 9.4.1 | After its entrance, every readable element is still for 10 frames per word plus 15, and 45 frames at least. | Reading rate. | [BBC subtitles][bbc-sub] |
| 9.4.2 | A shot ends 12 frames or more after its last element has settled. | Cutting on the frame something lands feels like a mistake. | Ours (charts cut before settling) |
| 9.4.3 | A hold is never fully frozen for more than 90 frames: keep a 1% a second drift or a paper flutter. | Total stillness reads as a stalled player. | `04_STYLE.md` part C |

### 9.5 Anticipation, overshoot, follow-through
| # | Rule | Why | Source |
|---|---|---|---|
| 9.5.1 | Overshoot only on stamps, tags and slammed numbers: 4% to 8% past the mark, one settle, done in 8 frames. Never on text blocks, documents or charts. | A little follow-through gives weight. On data it looks like wobble. | [12 principles: follow through][disney] |
| 9.5.2 | Anticipation only on hero moves: 2 to 3 frames of 2% pull-back before a page flies in or a title lands. | Prepares the eye for the big move. | [12 principles: anticipation][disney] |
| 9.5.3 | Cards that drop onto the desk settle with a 2 degree rotation over 6 frames and their shadow tightens as they land. | Secondary action sells the paper. | [12 principles: secondary action][disney] |
| 9.5.4 | Moves follow slight arcs, not ruler lines, when an item travels more than 300 px. | Arcs read as natural. | [12 principles: arc][disney] |

### 9.6 Direction
| # | Rule | Why | Source |
|---|---|---|---|
| 9.6.1 | Time moves left to right. Things from the past enter from the left, what comes next from the right. A timeline never grows right to left. | One screen direction for time keeps the viewer oriented. | [180 degree rule][rule180] |
| 9.6.2 | In one sequence all items enter from the same side. Direction changes only at a chapter card. | Continuity of direction across cuts. | [180 degree rule][rule180] |
| 9.6.3 | An item exits the way the story is going (toward the next item), never back the way it came, unless it is being taken back. | The exit points at what is next. | [Murch, eye trace][murch] |

---

## 10. Transitions and cuts

| # | Rule | Why | Source |
|---|---|---|---|
| 10.1 | The default is a hard cut. A cut shows frame A fully, then frame B fully. No frame may show two layouts mixed, except inside a named transition of 4 to 6 frames (crossfade) or the signature transition. | Half-faded text over another shot's text is the commonest ugly frame. | Ours (audit item 15) |
| 10.2 | The signature transition (one per video, set by the theme) is used only into chapter cards, date cards and the title. 15 to 24 frames. | Used rarely, it marks structure. Used everywhere, it is noise. | [NN/g hierarchy][nng-hier] |
| 10.3 | Cut on the voice: on the first frame of a new sentence or 2 to 4 frames before a stressed word. Never in the middle of a word. | Rhythm is the third thing a cut must respect, after emotion and story. | [Murch rule of six][murch] |
| 10.4 | Eye trace: the focal point of shot B starts within 300 px of where the eye was at the end of shot A, or shot B begins with 6 frames of nothing important. | The eye needs time to travel. | [Murch rule of six][murch] |
| 10.5 | Two shots of the same subject in a row differ clearly in size (30% or more) or content. No near-identical frames cut together. | Too small a change reads as a jump cut. | [30 degree rule][rule30] |
| 10.6 | Match cuts are welcome: same shape, same position, new content (a page becomes a page, a face stays where the last face was). Plan one or two per chapter. | A match cut links two ideas without a word. | [Match cut][matchcut] |
| 10.7 | The same photo is not used twice within 60 s, and not more than 3 times in a video, unless it is the story's key image. | Repeats read as running out of material. | Ours |
| 10.8 | Light leaks, flashes and whip pans: 3 a minute at most in the opening, none in the body except as the signature transition. | Effects on every cut are the look the owner dislikes. | `dont_like_videos/AVOID_BRIEF.md` |
| 10.9 | Before a clip with its own sound: cut, do not dissolve. After it: cut on the breath. | Rule 7.3. | Ours |

---

## 11. Captions

### 11.1 Long video
| # | Rule | Why | Source |
|---|---|---|---|
| 11.1.1 | Style: serif bold 54 px, white on the theme's caption plate (86% or more opaque) on every shot, light or dark. One style for the whole video. | A solid background per line is the BBC standard, and one style is rule 1.3.2. The old captions had a plate on light shots and none on dark ones. | [BBC subtitles][bbc-sub] |
| 11.1.2 | Position: centred, inside the caption band (2.1.1), baseline of the last line at y 1000. | Bottom centre is where viewers look for captions. | [BBC subtitles][bbc-sub], [Netflix general][netflix-gen] |
| 11.1.3 | 2 lines at most, 37 characters a line at most, 7 words a chunk at most. Lower line longer than the upper where there are two. | BBC: 2 lines and 37 characters for 16:9. Netflix: bottom-heavy pyramid. | [BBC subtitles][bbc-sub], [Netflix English style][netflix-en] |
| 11.1.4 | A chunk is a phrase. Break after punctuation and before conjunctions and prepositions. | Sense breaks read faster. | [Netflix English style][netflix-en] |
| 11.1.5 | A chunk stays 20 frames at least and 7 s at most. It appears with the first word and leaves with the last, with no gap flicker inside a sentence. | Netflix minimum is 5/6 s. | [Netflix general][netflix-gen] |
| 11.1.6 | The spoken word is marked with the theme's caption highlight colour. One word at a time. No bounce, no scale. | Shows pace without pulling the eye from the picture. | Ours |
| 11.1.7 | Captions are off when the same words are on screen as the main text (statement, quote card, list item being read) or when a clip plays its own sound without a transcript. | The same sentence twice in two sizes is clutter, and it breaks rule 1.2.4. Real YouTube captions are still uploaded as a file for accessibility. | Ours (audit item 6) |
| 11.1.8 | Captions never cover: a face's mouth or eyes, a source line, highlighted page text, a chart mark or label. If the band is needed by the picture, the picture is reframed, not the caption moved. | BBC: never cover mouths or graphics. | [BBC subtitles][bbc-sub] |
| 11.1.9 | Narration pace under captions stays 160 to 180 words a minute on average. | BBC target for readable subtitles; it matches our voice target. | [BBC subtitles][bbc-sub] |
| 11.1.10 | A complete caption file (.srt) is uploaded with every video. | Up to 35% of online viewers use subtitles for some content, and most mobile viewing starts with sound off. | [BBC subtitles][bbc-sub], [Verizon Media survey][verizon] |

### 11.2 (Not in use)
Shorts were taken out of the workflow on 2026-12-26 (owner). Archived rules: (archived, not in this repo) .

---

## 12. Chapter cards, title, assembly, end card

### 12.1 Chapter cards
| # | Rule | Why | Source |
|---|---|---|---|
| 12.1.1 | Layout: chapter tag ("CHAPTER 3", 36 px) 16 px above the name strip; name 150 to 200 px condensed on an accent 2 strip; left anchor, strip centre at y 500 to 560. Background: one real photo, dimmed to 45%, with no face under the strip. | One layout for all chapters inside a video is how the viewer learns the structure. The variant (strip, tab, stamp, torn band) changes from video to video (4.2.5) but keeps these sizes and positions. | [NN/g similarity][nng-sim] |
| 12.1.2 | Hold 60 to 90 frames after the strip lands. Music lifts, no narration over the first 30 frames. | Reading time plus a breath. | `04_STYLE.md` music |
| 12.1.3 | Date cards: date 200 to 280 px, weekday or year tag 40 px or more above it, centred. Hold 45 frames or more. | Tag text under 36 px was unreadable. | Rule 3.2.1 |

### 12.2 Title card
| # | Rule | Why | Source |
|---|---|---|---|
| 12.2.1 | The title card is the thumbnail artwork. Title words inside x 96 to 1824, y 54 to 880. No caption is drawn over the title card. | The caption sat on top of the artwork's document scrap in the audit. | Ours (audit) |
| 12.2.2 | Hold 90 frames or more after the last piece lands, then the silence. | The title is the one frame people screenshot. | `04_STYLE.md` opening |

### 12.3 "Pieces come together" (title and ending)
| # | Rule | Why | Source |
|---|---|---|---|
| 12.3.1 | Order of assembly: ground, then the cut-out, then the accent block, then the proof scrap, then the words, last the date tag. 5 to 6 pieces. | Background to foreground, picture before words, so the title is read last and remembered. | [12 principles: staging][disney] |
| 12.3.2 | Each piece: 8 to 10 frames in, staggered 4 to 5 frames, whole assembly 36 to 48 frames. Pieces come from 2 directions at most. Each lands with the paper settle (9.5.3) and its own paper sound. | Long enough to see it built, short enough not to drag. | [NN/g animation duration][nng-anim] |
| 12.3.3 | The ending mirrors the title: the same pieces, the same positions, with the last line of the script in place of the title, then the pieces lift away in reverse order (5 frames each) to leave the end card. | A match with the title closes the story. | [Match cut][matchcut] |

### 12.4 Like, share, subscribe
| # | Rule | Why | Source |
|---|---|---|---|
| 12.4.1 | The ask is one sentence said once, over the end card, after the closing line. On screen: three paper tags (LIKE, SHARE, SUBSCRIBE), 48 px condensed, in the theme's colours, each arriving on its word. No red buttons, no bells, no pointing arrows. | Channel rule (`02_STORYTELLING.md` endings) and the paper look. | Ours |
| 12.4.2 | No ask in the first 60 s and none mid-video. | It breaks the story. | Ours |

### 12.5 End card (last 600 frames)
| # | Rule | Why | Source |
|---|---|---|---|
| 12.5.1 | Layout on the theme paper: left, a 16:9 slot for the next video at x 96 to 864, y 250 to 682 (768x432), drawn as an empty paper frame with "WATCH NEXT" above it; right, a round slot for subscribe, 300 px across, centred at (1380, 420); the channel wordmark and tagline under it at y 640 to 760; the three tags along y 820 to 880. | End screen elements can only be placed in the last 5 to 20 s; up to 4 elements at 16:9. The slots are ours; set the elements in YouTube Studio to sit on them. | [YouTube end screens][yt-end] |
| 12.5.2 | Nothing we draw sits inside the two slots. No captions on the end card after the ask. | YouTube's elements cover whatever is there. | [YouTube end screens][yt-end] |
| 12.5.3 | The slots are fully drawn and still by frame 30 of the end card. Music continues to the last frame and fades over the final 45. | Viewers need time to choose. | Ours |
| 12.5.4 | The end logo animation (3 s) plays inside the wordmark area as the last thing. | The channel watermark and cards are hidden by YouTube during the end screen, so our own mark closes it. | [YouTube end screens][yt-end] |

---

## 13. (Not in use)

Shorts were taken out of the workflow on 2026-12-26 (owner). Archived rules: (archived, not in this repo) .

---

## 14. Checklists

### 14.1 Frame checklist (any still frame; every answer must be yes)
1. Is every word, number and logo inside the safe area (x 96 to 1824, y 54 to 1026)?
2. Is there exactly one thing the eye goes to first, and is it what the narrator is saying?
3. Does the main subject fill 55% to 80% of the content area, centred or balanced?
4. Is every piece of text 28 px or more, and everything meant to be read 36 px or more?
5. Are there 3 text sizes or fewer and 2 type families (plus typewriter for sources only)?
6. Is every line 45 characters or fewer (captions 37)?
7. Does all text pass contrast (4.5 to 1 under 48 px, 3 to 1 at 48 px and over) against what is really behind it?
8. Is every face free of text, labels and highlights, with eyes, chin and joints uncropped?
9. Are the eyes on or near the upper third, with lead room on the side the person faces?
10. Is the photo sharp (not scaled above 130%) and in the video's one grade?
11. Is there one source line, in the right place for its kind, in the short format, complete and not cut off?
12. Does nothing overlap anything it must not (section 1.5), and is the caption band free of everything but the caption?
13. Is the caption in the one house style, 2 lines or fewer, and not repeating text already on screen?
14. If there is a document, is it clearly either "establish" or "read", and in read mode is the marked line 36 px or more and flat?
15. If there is a chart: zero baseline, direct labels, unit, heading that states the point, source and date, 5 marks or fewer?
16. If there is a number, is it the true final value (no count-up value on screen)?
17. Are all colours from the video's theme, with accents on 10% of the frame or less and one accent doing the pointing?
18. Is the channel bug the unchanged brand mark, in its box, with nothing touching it?
19. Do edges line up on the grid, with gaps from the spacing set, and labels next to what they name?
20. Is the frame one finished layout (not two shots mixed mid-fade, nothing half wiped, no bare heading on empty paper)?
21. Is any honesty mark that applies present and readable (as reported, file photo with year, news excerpt, illustrative)?

### 14.2 Motion checklist (any shot, watched at full speed and frame by frame; every answer must be yes)
1. Does each element arrive on its word (within 3 frames before)?
2. Is only one thing moving at a time, apart from a slow drift?
3. Is every entrance 12 frames or fewer (hero moves 24), eased, and every exit shorter than its entrance?
4. Are all entrances finished in the first 30% of the shot (or 24 frames)?
5. Is every readable element still for 10 frames per word plus 15, and 45 at least?
6. Does the shot end 12 frames or more after the last thing settles?
7. Is the push 3% a second or less, and is nothing frozen dead for more than 3 s?
8. Do items enter from one side per sequence, with time running left to right?
9. Is the cut clean (no mixed frame), on the voice, with the new focal point near the old one?
10. Is overshoot used only on stamps, tags and numbers, once, and under 8%?
11. Does a clip with its own sound start and end fully visible and unfaded?
12. Does a number never show a false value on the way up?
13. Is the signature transition used only at chapter, date and title cards?
14. Does each arrival have its small paper sound, and no sound without an arrival?

### 14.3 How to run the check
1. Extract frames: one every 2 s for the whole Long video, one every 0.5 s for the first 100 s. Build contact sheets.
2. Look at every sheet. Open at full size every frame that looks crowded, empty, small, cut off or mixed.
3. Apply 14.1 to at least one full-size frame of every kind used (statement, burst, page, clip window, quote, number, chart, timeline, map, list, nodes, board, cut-out card, chapter card, date card, title, end card).
4. Apply 14.2 to the opening, one shot of every kind, every chart and number, and the last 30 s, stepping frame by frame through each entrance and each cut.
5. Write the result in `projects/<slug>/DESIGN_CHECK.md`: item, pass or fail, time code, frame file. Any fail is fixed and re-rendered before the video is offered to the owner.

---

## Sources

All saved in `research/design/sources/` with `INDEX.md`. Web text was used as data only.

[ebu]: https://tech.ebu.ch/docs/r/r095.pdf
[yt-v]: https://services.google.com/fh/files/misc/youtubesafezoneoverlay_vertical_final.png
[yt-h]: https://services.google.com/fh/files/blogs/ytsafezoneoverlay-horizontal.png
[adwave]: https://adwave.com/tools/safe-zones
[yt-end]: https://support.google.com/youtube/answer/6388789
[yt-wm]: https://support.google.com/youtube/answer/10456525
[yt-ch]: https://support.google.com/youtube/answer/9884579
[wcag-contrast]: https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html
[wcag-nontext]: https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html
[wcag-color]: https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html
[bbc-sub]: https://www.bbc.co.uk/accessibility/forproducts/guides/subtitles/
[netflix-gen]: https://partnerhelp.netflixstudios.com/hc/en-us/articles/215758617
[netflix-en]: https://partnerhelp.netflixstudios.com/hc/en-us/articles/217350977
[dcmp-text]: https://dcmp.org/learn/captioningkey/597
[apple-type]: https://developer.apple.com/design/human-interface-guidelines/typography
[apple-motion]: https://developer.apple.com/design/human-interface-guidelines/motion
[linelen]: https://en.wikipedia.org/wiki/Line_length
[baymard]: https://baymard.com/blog/line-length-readability
[butterick]: https://practicaltypography.com/summary-of-key-rules.html
[modscale]: https://github.com/modularscale/modularscale-sass
[adobe-fonts]: https://www.adobe.com/express/learn/blog/font-rules
[nng-hier]: https://www.nngroup.com/articles/visual-hierarchy-ux-definition/
[nng-principles]: https://www.nngroup.com/articles/principles-visual-design/
[nng-color]: https://www.nngroup.com/articles/color-enhance-design/
[nng-prox]: https://www.nngroup.com/articles/gestalt-proximity/
[nng-sim]: https://www.nngroup.com/articles/gestalt-similarity/
[nng-region]: https://www.nngroup.com/articles/common-region/
[nng-anim]: https://www.nngroup.com/articles/animation-duration/
[ixdf]: https://www.interaction-design.org/literature/topics/gestalt-principles
[gestalt]: https://en.wikipedia.org/wiki/Gestalt_psychology
[cvd]: https://en.wikipedia.org/wiki/Color_blindness
[okabe]: https://siegal.bio.nyu.edu/color-palette/
[cud]: https://jfly.uni-koeln.de/color/
[dw-cvd]: https://www.datawrapper.de/blog/colorblindness-part2
[dw-text]: https://www.datawrapper.de/blog/text-in-data-visualizations
[dw-zero]: https://www.datawrapper.de/academy/why-our-column-and-bar-charts-start-at-zero
[eu-zero]: https://data.europa.eu/apps/data-visualisation-guide/bar-charts-should-start-at-zero
[misleading]: https://en.wikipedia.org/wiki/Misleading_graph
[ft]: https://github.com/Financial-Times/chart-doctor/tree/main/visual-vocabulary
[tufte]: https://en.wikipedia.org/wiki/Edward_Tufte
[thirds]: https://en.wikipedia.org/wiki/Rule_of_thirds
[headroom]: https://en.wikipedia.org/wiki/Headroom_(photographic_framing)
[leadroom]: https://en.wikipedia.org/wiki/Lead_room
[dps]: https://digital-photography-school.com/good-crop-bad-crop-how-to-crop-portraits/
[slr]: https://www.slrlounge.com/
[disney]: https://en.wikipedia.org/wiki/Twelve_basic_principles_of_animation
[material]: https://github.com/material-components/material-components-android/blob/master/docs/theming/Motion.md
[carbon]: https://carbondesignsystem.com/elements/motion/overview/
[rule180]: https://en.wikipedia.org/wiki/180-degree_rule
[rule30]: https://en.wikipedia.org/wiki/30-degree_rule
[matchcut]: https://en.wikipedia.org/wiki/Match_cut
[murch]: https://en.wikipedia.org/wiki/In_the_Blink_of_an_Eye_(Murch_book)
[verizon]: https://www.nexttv.com/news/mobile-videos-often-watched-without-audio-study-finds
[commons-credit]: https://commons.wikimedia.org/wiki/Commons:Credit_line
[commons-reuse]: https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia
[cc-attr]: https://wiki.creativecommons.org/wiki/Recommended_practices_for_attribution
[bbc-ed]: https://www.bbc.co.uk/editorialguidelines/guidelines/accuracy/guidelines
[spj]: https://www.spj.org/ethicscode.asp

Notes on the sources:
- The exact address of each saved page is in `research/design/sources/INDEX.md`. Where a link above is a site's general address (Apple HIG pages, Material motion, Datawrapper colour-blind article, FT vocabulary, SLR Lounge, Murch), use the INDEX line for the exact page that was read.
- Murch's percentages (emotion 51, story 23, rhythm 10, eye trace 7, 2D plane 5, 3D space 4) come from a university course page (`utexas_murch_rule_of_six.html`), a secondary source.
- The Shorts and player safe zones were measured from Google's overlay images. They are published for ads. YouTube publishes no organic-Shorts pixel spec, so these are the best official numbers there are.
- Not verified from a primary page and so not used as a rule: SMPTE ST 2046-1 numbers, Material's "20 ms stagger", the position of the YouTube watermark and card icon, any watch-time lift from word-by-word captions.

## 12.5.1a No empty slots on the end card (owner, 2026-12-23)

Rule 12.5.1's watch-next frame and round subscribe slot are drawn **only when a real video of ours exists to fill them**: set `"watch_next": true` on the end card and name the video in the upload sheet. Otherwise the end card has no slots: the closing line, the channel mark and the three ask tags fill the frame (this is the default in `EndCard`). No frame of any video may show an empty placeholder box.

## Documentary effects toolkit (owner, 25 Dec 2026)

A toolkit, not a fixed look. Pick five or six per video, each for a reason, and a different mix next time. All drawn with our own textures and type; only real headlines, pages and photos, never altered.

| Effect | How to get it | Status |
|---|---|---|
| Archive film: black and white, grain, dark edges, slow push; a photo sits over its own blurred, darkened copy | `"grade": "archive"` on a `bleed` visual | built |
| Word behind a cut-out figure | `behindtext` | built (long names are partly hidden by the head: keep to 6 letters or put the figure to one side) |
| Real headline or page, tilted on paper, with source and date | `page` with `"mode": "tilt"`; marker with `highlights` | built |
| Marker sweep, pen circle, arrow on a real document | `highlights` on `page` | marker built; pen circle and arrow not yet |
| Parallax (front and back layers at different speeds) | not built | to do |
| Screen effect (headline on a monitor: pixels, colour fringe, cursor) | not built | to do |
| Map with drawn arrow | existing map components | only when a line needs it |

Trailer settings in `script.json`: `"screen_captions": false` (no caption strip; the .srt is still written), and in `music`: `"opening_shaped": true` (keep the cue's own rise and peak) with `"opening_tail"` seconds of ring under the title.

## Scene rule for every video (owner, 25 Dec 2026, 8:54 PM ET: "embedded vox effect and editing in our rule")

The whole video, not only the trailer, is edited the way documentary desks edit: real photos, real video and real documents that move like paper on a desk. This section adds to the toolkit above and to sections 5 to 10; where a point repeats an older rule, the older rule's number is given and still holds.

1. **Scenes, not slides.** Each scene combines three or more real pieces that move together. No single picture sits still for more than four seconds unless the stillness is the point (see 9 here, and 9.4 Holds).
2. **Video plays.** Aim for four of every ten seconds to be real moving footage, often inside torn paper, a poster frame, a phone or a screen. News excerpts keep their limits (3 to 10 s each, banner left in, source and date; section 7), so the rest of the moving time comes from official and free-licence video.
3. **Show the proof.** When the narrator states a fact, the real headline, order or result appears with its outlet and date, and a marker or pen finds the exact words (6.1, 6.2). The words are never retyped inside quotation marks unless they are on the page.
4. **Text lives in the picture.** Printed on paper, painted on a wall, or behind the person; never on a plain patch or an empty background (rule book item 21).
5. **One idea keeps changing.** Prefer one scene that transforms (a count that fills, a wall that gains layers) over five quick cuts.
6. **Maps and calendars move with a purpose.** Dive to the place that matters; turn to the date that matters (8.4, 8.5).
7. **An effect at most twice in one video.** The second time it must mean something new.
8. **Every move has a sound.** Paper, pen, shutter or stamp, placed on the music (docs/rules/06_MUSIC_AND_SOUND.md). Sounds come from the licensed library; none during grief.
9. **Go still for grief.** No effects, no music, no faces of victims when people have died.
10. **Each video has its own world.** New material, colour, music and ending each time (4.2; rule book items 16 and 30). The method carries over; the look does not.
11. **Keep it real.** No AI pictures, no cartoon people. A photo is never altered so that it shows something that did not happen. A painted-poster filter is allowed only on photos whose licence allows changes; news video, headlines and no-derivatives photos are never repainted.
12. **Copy the craft, never the work.** No layouts, graphics, footage or music taken from Vox, Netflix or any reference video.

Order of work: collect and clear footage with source and date; record the narrator and play it back against the script; build the hardest chapters first; then the rest, the music, the paper and pen sounds; then check facts, sound and every picture, and review the whole video.
