// Your Channel long-video composition: real-material collage shots on one shared paper desk, purposeful handovers
// between layouts, captions, the marker corner mark and the marker end logo (owner's brand pick, 2026-12-23).
// Separate from LongVideo.tsx so Second Channel renders exactly as before.
import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig, interpolate, spring, Easing} from 'remotion';
import {Chunk} from './types';
import {MarkerBug, MarkerSting} from './LongformBrand';
import {uSerif} from './longformFonts';
import {CL, UTheme, lookOf, HiCtx, Look, Paper, HonestyLabel, creditIsTall, clipGeo, ClipWindow, Burst, Headline, Page, CutoutCard, QuoteCard, PostCard, WordCard} from './Collage';
import {CMap, SeatChart, BarChart, Nodes, Timeline2, DateCard, ChapterList, LateTitle, Calendar} from './CollageData';
import {AnswerBurst, CastCard, ListWord, Chorus, MastMontage, Statement, BigNumber, EvidenceBoard, FlashRun} from './CollageOpen';
import {ChapterCard, TurnCard, EndCard} from './CollageCards';
import {Assemble} from './CollageAssemble';
import {Bleed, BehindText, Reveal, MarkCard, MarkOverlay, marksOf, Backdrop, backdropOf} from './CollageStory';
import {DeskCtx, DeskFar, LightLeak} from './CollageKit';

export const COLLAGE: Record<string, React.FC<any>> = {
  clipwindow: ClipWindow, burst: Burst, headline: Headline, page: Page, cutoutcard: CutoutCard, quotecard: QuoteCard, postcard: PostCard,
  wordcard: WordCard, map: CMap, seatchart: SeatChart, barchart: BarChart, nodes: Nodes, timeline2: Timeline2, datecard: DateCard,
  chaptercard: ChapterCard, turncard: TurnCard, endcard: EndCard, flashrun: FlashRun, assemble: Assemble, chapterlist: ChapterList, latetitle: LateTitle,
  answerburst: AnswerBurst, castcard: CastCard, listword: ListWord, chorus: Chorus, mastmontage: MastMontage, statement: Statement,
  bignumber: BigNumber, evidenceboard: EvidenceBoard,
  bleed: Bleed, behindtext: BehindText, reveal: Reveal, markcard: MarkCard, calendar: Calendar,
};
/** Kinds that fill the frame with their own dark picture: the paper desk is not under them. */
export const DARK_KINDS = ['burst', 'latetitle', 'answerburst', 'castcard', 'listword', 'chorus', 'mastmontage', 'statement', 'wordcard', 'flashrun', 'chaptercard', 'turncard', 'assemble', 'bleed', 'behindtext', 'reveal'];
/** Kinds that print a credit in the source band (top right): the honesty label sits right under it. */
const CREDIT_KINDS = ['burst', 'answerburst', 'castcard', 'listword', 'mastmontage', 'statement', 'flashrun', 'chaptercard', 'turncard', 'assemble'];
// tr = how this shot arrives, chosen by the engine per pair of shots (tools/longform.py pick_transitions):
//   cut | pan (the camera travels across the desk to the next item) | panup | push (push through) | sig (the video's ONE
//   signature transition, theme.transition: longform, leak or flash) | slide (the old short slide)
export type UShot = {start: number; end: number; kind: string; data: any; at?: number[]; label?: string; cut?: boolean; section?: string; tr?: string};
export type LongformProps = {fps: number; width: number; height: number; duration: number; audio: string; title: string; theme?: Partial<UTheme>; brandTheme?: string;
  shots: UShot[]; captions: Chunk[]; bugFrom?: number; bugTo?: number; endLogoAt?: number; noCaptions?: [number, number][]; fadeOut?: number};

const TR_FRAMES: Record<string, number> = {cut: 0, pan: 14, panup: 14, push: 11, slide: 9, longform: 15, leak: 0, flash: 0};
/** The transition a shot arrives with, resolved against the video's look. */
export const trOf = (s: UShot | undefined, look: Look): string => {
  if (!s || s.cut) return 'cut';
  const t = s.tr || (look.transition === 'slide' ? 'slide' : look.transition === 'cut' ? 'cut' : 'pan');
  if (t === 'sig') return look.transition;
  return t;
};
const eio = (f: number, n: number) => interpolate(f, [0, n], [0, 1], {...CL, easing: Easing.inOut(Easing.cubic)});

/** The one desk under every paper-coloured shot: paper, and a faint far layer that moves less than the items (parallax). */
const Desk: React.FC<{look: Look; dx?: number; dy?: number}> = ({look, dx = 0, dy = 0}) => (
  <DeskCtx.Provider value={null}><Paper look={look}><DeskFar kind={look.desk} ink={look.ink} dark={look.dark} dx={dx} dy={dy} bg={look.bg} /></Paper></DeskCtx.Provider>
);

// One shot: its component, the honesty label, how it arrives (tin) and how it leaves under the next one (tout).
export const CollageShot: React.FC<{s: UShot; len: number; theme?: Partial<UTheme>; title?: string; tin?: string; tout?: string; dir?: number; outDir?: number; desk?: {dx: number; dy: number}}> = ({s, len, theme, title, tin, tout, dir = 1, outDir = 1, desk}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const C = COLLAGE[s.kind];
  const look = lookOf(theme);
  // a clip that plays its own sound is never faded, scaled or slid, in or out (rules 7.3.2 and 10.9)
  const speaks = (s.kind === 'clipwindow' || s.kind === 'bleed') && !!(s.data && s.data.own_audio);
  const tr = speaks ? 'cut' : tin ?? (s.cut ? 'cut' : look.transition === 'slide' ? 'slide' : 'cut');
  if (speaks) tout = 'cut';
  const N = TR_FRAMES[tr] ?? 0;
  let style: React.CSSProperties = {};
  if (tr === 'slide') { const e = spring({frame: f, fps, config: {damping: 200}, durationInFrames: 9}); style = {transform: `translateX(${(1 - e) * 110}px)`, opacity: interpolate(f, [0, 5], [0, 1], CL)}; }
  else if (tr === 'pan' && f < N) style = {transform: `translateX(${(1 - eio(f, N)) * 1920 * dir}px)`};
  else if (tr === 'panup' && f < N) style = {transform: `translateY(${(1 - eio(f, N)) * 1080}px)`};
  else if (tr === 'push' && f < N) { const e = interpolate(f, [0, N], [0, 1], {...CL, easing: Easing.out(Easing.cubic)}); style = {transform: `scale(${0.8 + 0.2 * e})`, opacity: Math.min(1, e * 1.6)}; }
  // leaving: the camera moves on (pan), or pushes through this layout (push)
  const o = f - len; const M = TR_FRAMES[tout || 'cut'] ?? 0;
  if (o >= 0 && M) {
    if (tout === 'pan') style = {transform: `translateX(${-eio(o, M) * 1920 * outDir}px)`};
    else if (tout === 'panup') style = {transform: `translateY(${-eio(o, M) * 1080}px)`};
    else if (tout === 'push') { const e = interpolate(o, [0, M], [0, 1], {...CL, easing: Easing.in(Easing.quad)}); style = {transform: `scale(${1 + 0.55 * e})`, opacity: 1 - e, filter: `blur(${e * 7}px)`}; }
  }
  // the identifying mark(s) of this shot (a logo or emblem on a paper chip): data.mark, written by tools/longform.py from
  // the visual's "mark" field. No mark, nothing is drawn.
  const marks = marksOf(s.data && s.data.mark);
  const under = CREDIT_KINDS.includes(s.kind) || s.kind === 'page'; const tall = under && creditIsTall(s.data);
  const inPicture = s.kind === 'bleed' || s.kind === 'behindtext' || s.kind === 'reveal' || !!(s.data && s.data.style === 'inpicture');
  // a related picture inside a made card: data.backdrop (the calendar lays its own under its pages)
  const bd = s.kind === 'calendar' ? null : backdropOf(s.data && s.data.backdrop);
  const bdDark = look.dark || DARK_KINDS.includes(s.kind);
  const body = (
    <>
      {C ? <C d={s.data || {}} len={len} at={s.at} theme={theme} title={title} /> : <AbsoluteFill style={{background: look.bg}} />}
      <HonestyLabel text={s.label} look={DARK_KINDS.includes(s.kind) ? lookOf({...theme, paper: 'black'}) : look} under={CREDIT_KINDS.includes(s.kind) || s.kind === 'page'} tall={(CREDIT_KINDS.includes(s.kind) || s.kind === 'page') && creditIsTall(s.data)}
        at={s.kind === 'clipwindow' && s.data && s.data.video ? (() => { const g = clipGeo(s.data, s.data.style || look.window); return {right: g.crop ? 96 : 1920 - g.left - g.W, top: 54}; })() : undefined} />
      {bd ? <Backdrop bd={bd} look={look} dark={bdDark} len={len} kind={s.kind} /> : null}
      {marks.length ? <MarkOverlay marks={marks} look={look} inPicture={inPicture} band={tall ? 134 : 102} labelBottom={s.label ? (under ? (tall ? 184 : 152) : 94) : 0} /> : null}
    </>
  );
  if (tr === 'longform') {
    // the signature: a sheet folded down the middle opens flat over the last layout. Left leaf first, then the right.
    const open = f < N + 1;
    const a = interpolate(f, [0, 10], [0, 1], {...CL, easing: Easing.out(Easing.cubic)}), b = interpolate(f, [4, N], [0, 1], {...CL, easing: Easing.out(Easing.back(1.3))});
    const leaf = (e: number, left: boolean): React.CSSProperties => open ? {clipPath: left ? 'inset(0 50% 0 0)' : 'inset(0 0 0 50%)', transformOrigin: '50% 50%', transform: `rotateY(${(left ? 1 : -1) * (1 - e) * 88}deg)`, opacity: e > 0.02 ? 1 : 0} : {};
    const shade = (e: number, left: boolean) => open ? <AbsoluteFill style={{background: `linear-gradient(${left ? 270 : 90}deg, rgba(0,0,0,${0.5 * (1 - e)}), rgba(0,0,0,${0.16 * (1 - e)}))`, pointerEvents: 'none'}} /> : null;
    return (
      <AbsoluteFill style={open ? {perspective: 2600} : undefined}>
        <AbsoluteFill style={leaf(a, true)}>{desk ? <Desk look={look} dx={desk.dx} dy={desk.dy} /> : null}{body}{shade(a, true)}</AbsoluteFill>
        {open ? <AbsoluteFill style={leaf(b, false)}>{desk ? <Desk look={look} dx={desk.dx} dy={desk.dy} /> : null}{body}{shade(b, false)}</AbsoluteFill> : null}
        <div style={{position: 'absolute', left: 959, top: 0, width: 2, height: '100%', background: 'rgba(0,0,0,0.5)', opacity: interpolate(f, [N - 4, N + 14], [0.4, 0], CL)}} />
        <div style={{position: 'absolute', left: 961, top: 0, width: 2, height: '100%', background: 'rgba(255,255,255,0.7)', opacity: interpolate(f, [N - 4, N + 14], [0.4, 0], CL)}} />
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={style}>
      {body}
      {tr === 'flash' ? <AbsoluteFill style={{background: '#fff6dc', opacity: interpolate(f, [0, 8], [0.85, 0], CL)}} /> : null}
      {tr === 'leak' ? <LightLeak start={0} frames={11} side={Math.round(s.start * 7)} strength={0.95} blend={look.dark || DARK_KINDS.includes(s.kind) ? 'screen' : 'normal'} /> : null}
    </AbsoluteFill>
  );
};

// Captions, three styles (look.variant.captions): strip = serif on a dark strip, the spoken word in the highlight colour;
// chips = a paper card with ink type, the spoken word on a highlight block; bare = no box, white type with a dark edge.
const UCaptions: React.FC<{chunks: Chunk[]; look: Look; off?: [number, number][]}> = ({chunks, look, off = []}) => {
  const frame = useCurrentFrame(); const {fps} = useVideoConfig();
  const t = frame / fps; const cap = look.caption; const kind = look.v.captions || 'strip';
  if (off.some(([a, b]) => t >= a && t < b)) return null;
  let lo = 0, hi = chunks.length - 1, idx = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (chunks[m].s <= t) { idx = m; lo = m + 1; } else hi = m - 1; }
  if (idx < 0) return null;
  const c = chunks[idx];
  if (t > c.e + 0.3) return null;
  const wrap: React.CSSProperties = kind === 'chips' ? {fontFamily: uSerif, fontWeight: 700, fontSize: 38, lineHeight: 1.25, color: '#161412', background: 'rgba(250,248,243,0.96)', padding: '8px 24px 12px', boxShadow: '0 5px 14px rgba(0,0,0,0.3)', transform: 'rotate(-0.6deg)'}
    : kind === 'bare' ? {fontFamily: uSerif, fontWeight: 900, fontSize: 42, lineHeight: 1.25, color: '#ffffff', WebkitTextStroke: '7px rgba(14,12,10,0.94)', paintOrder: 'stroke fill', textShadow: '0 4px 14px rgba(0,0,0,0.6)', padding: '8px 24px 12px'} as React.CSSProperties
    : {fontFamily: uSerif, fontWeight: 600, fontSize: 38, lineHeight: 1.25, color: cap.text, background: cap.bg, padding: '8px 24px 12px'};
  return (
    <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 58}}>
      <div style={{...wrap, maxWidth: 1240, textAlign: 'center'}}>
        {c.words.map((w, i) => { const active = t >= w.s && t < w.e + 0.05;
          const st: React.CSSProperties = kind === 'chips' ? (active ? {background: look.accent2, color: look.hiText, boxShadow: `0 0 0 5px ${look.accent2}`} : {}) : {color: active ? cap.hi : kind === 'bare' ? '#ffffff' : cap.text};
          return <React.Fragment key={i}><span style={st}>{w.w}</span>{i < c.words.length - 1 ? ' ' : ''}</React.Fragment>; })}
      </div>
    </AbsoluteFill>
  );
};

export const LongformVideo: React.FC<LongformProps> = (p) => {
  const {fps, durationInFrames} = useVideoConfig();
  const frame = useCurrentFrame();
  const fr = (s: number) => Math.round(s * fps);
  const look = lookOf(p.theme);
  const trs = p.shots.map((s, i) => (i === 0 ? 'cut' : trOf(s, look)));
  const dirs = p.shots.map((_, i) => 1);
  // the desk's far layer travels with every pan, at about a third of the distance (parallax)
  let dx = 0; const dy = 0;
  p.shots.forEach((s, i) => { if (trs[i] === 'pan') dx -= 640 * dirs[i] * eio(frame - fr(s.start), TR_FRAMES.pan); });
  return (
    <HiCtx.Provider value={look.v.highlight}>
    <AbsoluteFill style={{backgroundColor: look.bg}}>
      {look.dark ? null : <Desk look={look} dx={dx} dy={dy} />}
      <DeskCtx.Provider value={look.dark ? null : {paper: look.paper}}>
        {p.shots.map((s, i) => {
          const from = fr(s.start); const len = Math.max(1, fr(s.end) - from);
          const next = p.shots[i + 1]; const tout = next ? trs[i + 1] : 'cut';
          const tail = next ? (tout === 'slide' ? 10 : TR_FRAMES[tout] || 0) : 0; // stay on screen while the next layout arrives
          return <Sequence key={i} from={from} durationInFrames={len + tail} premountFor={fps}>
            <CollageShot s={s} len={len} theme={p.theme} title={p.title} tin={trs[i]} tout={tout} dir={dirs[i]} outDir={next ? dirs[i + 1] : 1} desk={look.dark ? undefined : {dx, dy}} /></Sequence>;
        })}
      </DeskCtx.Provider>
      {p.bugFrom != null ? <Sequence from={fr(p.bugFrom)} durationInFrames={Math.max(1, (p.bugTo != null ? fr(p.bugTo) : p.endLogoAt != null ? fr(p.endLogoAt) : durationInFrames) - fr(p.bugFrom))}><MarkerBug /></Sequence> : null}
      <UCaptions chunks={p.captions} look={look} off={p.noCaptions} />
      {p.endLogoAt != null ? <Sequence from={fr(p.endLogoAt)}><MarkerSting /></Sequence> : null}
      {/* the last frames fade with the sound (rule 12.5.3: the final 45 frames); YouTube's end-screen elements lie over it */}
      {p.fadeOut ? <AbsoluteFill style={{background: '#000', pointerEvents: 'none', opacity: interpolate(frame, [durationInFrames - Math.round(p.fadeOut * fps), durationInFrames - 1], [0, 1], CL)}} /> : null}
      {p.audio ? <Audio src={staticFile(p.audio)} /> : null}
    </AbsoluteFill>
    </HiCtx.Provider>
  );
};

// Still and short tests of one component: npx remotion still src/index.ts CollageTest out.png --frame=60 --props='{"kind":"headline","data":{...}}'
// (many at once from one bundle: node stills.mjs jobs.json; see tools/anim_compare.py). "tr" tests an arrival, e.g. "longform".
export const CollageTest: React.FC<{kind: string; data: any; at?: number[]; len?: number; theme?: Partial<UTheme>; label?: string; tr?: string; captions?: Chunk[]; bug?: boolean}> = (p) => (
  <HiCtx.Provider value={lookOf(p.theme).v.highlight}>
    <AbsoluteFill style={{backgroundColor: lookOf(p.theme).bg}}>
      <CollageShot s={{start: 0, end: 6, kind: p.kind, data: p.data, at: p.at, label: p.label, cut: !p.tr}} len={p.len || 180} theme={p.theme} title="Test Title" tin={p.tr || 'cut'} />
      {p.bug ? <MarkerBug /> : null}
      {p.captions ? <UCaptions chunks={p.captions} look={lookOf(p.theme)} /> : null}
    </AbsoluteFill>
  </HiCtx.Provider>
);
