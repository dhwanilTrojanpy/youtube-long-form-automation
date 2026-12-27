// Your Channel real-material collage kit (docs/rules/04_BUILD.md section 1, video_reference/STYLE_GUIDE.md section 3).
// Real clips in a framed window, photo bursts, real headlines and pages with a highlight, cut-out portraits with
// name cards, sourced quotes and posts. Every component takes its content from script.json, builds its elements on
// cue frames (`at`, from the narration) and carries its own source caption. Nothing sits in the bottom 200 px
// (captions and the corner bug live there). Second Channel does not use this file.
import React from 'react';
import {AbsoluteFill, Img, OffthreadVideo, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing, random, delayRender, continueRender} from 'remotion';
import {uSerif, uDisplay, uCond, uType} from './longformFonts';
import {MarkerStroke} from './PrintThumb';
import {DeskCtx, DeskKind, MARKER, usePlace, Tape, PaperClip, Stamp, markerBg, wobbly, loop, Draw, LightLeak, torn} from './CollageKit';

export const CL = {extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const};
// transition = the video's ONE signature handover (used at chapter and section turns): 'longform' (a folded sheet opens),
// 'leak' (warm light leak), 'flash', 'slide' (the old 110 px slide everywhere) or 'cut'. desk = the faint far layer.
import THEMES_JSON from './longformThemes.json';
/** The named colour themes (owner, 2026-12-23: every video takes its own; two in a row never share one). The one list
 *  is remotion/src/longformThemes.json; tools/longform.py reads the same file (pick_theme, theme_contrast). */
export const THEMES: Record<string, any> = THEMES_JSON as any;
// script.look: `theme` names one of THEMES; paper, accent1, accent2, window, transition, desk given beside it still win.
// `variant` is the rest of the video's own look, picked per video by tools/longform.py pick_look so no two videos in a row
// share a combination (owner, 2026-12-23): {paper: fibre | speckle | laid | dots, desk, highlight: marker | underline | box | tape,
// transition, chapters: [variant order], assemble: title | image | grid, captions: strip | chips | bare, endcard: row | stack | center}.
// The channel mark, the corner bug and the end logo are NOT part of the look: brand yellow and black in every video.
export type UVariant = {paper?: string; desk?: DeskKind; highlight?: string; transition?: UTheme['transition']; chapters?: string[]; assemble?: string; captions?: string; endcard?: string; reveal?: string};
export type UTheme = {theme?: string; variant?: UVariant; paper: 'cream' | 'grey' | 'black'; accent1: string; accent2: string; window: 'tv' | 'rounded' | 'filmgate';
  transition: 'slide' | 'flash' | 'cut' | 'leak' | 'longform'; desk?: DeskKind; accent1Dark?: string; accent2Dark?: string; chart?: string[]};
// With no theme and no colours the look is the marker brand: light warm-grey paper, the brand yellow as the highlight.
export const DEFAULT_THEME: UTheme = {paper: 'grey', accent1: '#c8281e', accent2: MARKER.yellow, window: 'tv', transition: 'longform', desk: 'grid'};
export type Look = UTheme & {bg: string; card: string; ink: string; soft: string; rule: string; dark: boolean; accent2Dark: string; hiText: string; on1: string;
  chart: string[]; caption: {bg: string; text: string; hi: string}; duo: [string, string]; logo: string; logoDark: string; name: string;
  v: {paper: string; highlight: string; captions: string; endcard: string; assemble: string; chapters: string[]}};
const rgbOf = (hex: string): [number, number, number] => { let h = String(hex || '').replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16); return Number.isFinite(n) && h.length >= 6 ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : [128, 128, 128]; };
const lum = (hex: string) => { const [r, g, b] = rgbOf(hex).map((c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** Contrast ratio of two colours (WCAG). */
export const contrast = (a: string, b: string) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/** The readable text colour on a filled colour: near-black or white, whichever contrasts more. */
export const onColor = (hex: string, darkInk = '#111111') => (contrast(darkInk, hex) >= contrast('#ffffff', hex) ? darkInk : '#ffffff');
/** A colour mixed towards black (k < 0) or white (k > 0). */
export const shade = (hex: string, k: number) => { const [r, g, b] = rgbOf(hex); const t = k < 0 ? 0 : 255; const a = Math.abs(k);
  return '#' + [r, g, b].map((c) => Math.round(c + (t - c) * a).toString(16).padStart(2, '0')).join(''); };
const STD: Record<string, {bg: string; card: string; ink: string; soft: string}> = {
  cream: {bg: '#efe6d3', card: '#fbf8f0', ink: '#171412', soft: '#6d665b'}, grey: {bg: MARKER.paper, card: MARKER.sheet, ink: '#131211', soft: '#6d665b'},
  black: {bg: '#0b0b0c', card: '#f4efe4', ink: '#f3eee3', soft: '#a39d92'}};
const lookCache = new Map<string, Look>();
export const lookOf = (t?: Partial<UTheme>): Look => {
  const key = JSON.stringify(t || {}); const hit = lookCache.get(key); if (hit) return hit;
  const given: Partial<UTheme> = t || {};
  const def = given.theme && THEMES[given.theme] ? THEMES[given.theme] : null;
  const vr: UVariant = given.variant || {};
  const th = {...DEFAULT_THEME, ...(def ? {paper: def.paper, accent1: def.accent1, accent2: def.accent2} : {}), ...(vr.transition ? {transition: vr.transition} : {}), ...(vr.desk ? {desk: vr.desk} : {}), ...given} as UTheme;
  const dark = th.paper === 'black';
  const own = def && def.paper === th.paper ? def : null; // a theme's own paper tints apply on its own paper only
  const pal = {...(STD[th.paper] || STD.grey), ...(own ? {bg: own.bg, card: own.card, ink: own.ink, soft: own.soft} : {})};
  // on a dark frame the deep accent would sink into the black: the theme's brighter twin is used there
  const accent1 = dark ? (given.accent1Dark || (given.accent1 ? given.accent1 : def?.accent1Dark) || th.accent1) : th.accent1;
  const accent2Dark = given.accent2Dark || (!given.accent2 && def?.accent2Dark) || shade(th.accent2, -0.14);
  const chart: string[] = given.chart || (own && !given.accent1 ? own.chart : [accent1, dark ? '#b9b3a7' : '#3a3632', dark ? th.accent2 : shade(accent1, -0.45), dark ? '#5fb8d9' : '#7a7468']);
  const look: Look = {...th, ...pal, accent1, dark, accent2Dark, hiText: (!given.accent2 && def?.hiText) || onColor(th.accent2), on1: onColor(accent1), chart,
    caption: {...(def?.caption || {bg: 'rgba(16,14,12,0.86)', text: '#ffffff'}), hi: th.accent2},
    duo: (def && !given.accent2 ? def.duo : [shade(th.accent2, -0.9), shade(th.accent2, 0.72)]) as [string, string],
    logo: MARKER.yellow, logoDark: MARKER.yellowDark, name: given.theme || 'custom',
    v: {paper: vr.paper || 'fibre', highlight: vr.highlight || 'marker', captions: vr.captions || '', endcard: vr.endcard || 'row', assemble: vr.assemble || 'grid', chapters: vr.chapters || ['photo', 'split', 'document']},
    rule: dark ? 'rgba(255,255,255,0.22)' : 'rgba(23,20,18,0.22)'};
  lookCache.set(key, look);
  return look;
};
export type SP = {d: any; len: number; at?: number[]; theme?: Partial<UTheme>};

// ---------------------------------------------------------------- helpers
export const src = (p?: string) => (p ? (p.startsWith('http') || p.startsWith('data:') ? p : staticFile(p)) : '');
/** Start frame of each of n building elements: the cue frames from the narration, else spread over the first 70%. */
export const starts = (at: number[] | undefined, n: number, len: number, first = 6) => {
  const out: number[] = [];
  for (let k = 0; k < n; k++) out.push(at && at[k] != null ? Math.min(Math.max(0, at[k]), Math.max(0, len - 50 - (n - 1 - k) * 6)) : Math.round(first + (k * Math.max(1, len * 0.7 - first)) / Math.max(1, n)));
  return out;
};
export const usePop = (start: number, cfg: {damping?: number; stiffness?: number} = {}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  return spring({frame: f - start, fps, config: {damping: cfg.damping ?? 15, stiffness: cfg.stiffness ?? 150}});
};
export const ease = (f: number, a: number, b: number) => interpolate(f, [a, b], [0, 1], {...CL, easing: Easing.out(Easing.cubic)});
/** A number as it is printed. It used to count up from zero; a frame of "$4 trillion" on the way to 5 is a false number
 *  on screen (rule 8.3.2), so the final value is shown from its first frame and `slam` gives it its weight instead. */
export const count = (_f: number, _start: number, to: number, _frames = 28) =>
  Math.abs(to) >= 100 || Number.isInteger(to) ? Math.round(to).toLocaleString('en-US') : String(Number(to.toFixed(2)));
/** Scale of a value that is cut in: 115% to 100% in 8 frames (rule 8.3.2), 1 before and after. */
export const slam = (f: number, start: number) => (f < start ? 1 : interpolate(f, [start, start + 8], [1.15, 1], {...CL, easing: Easing.out(Easing.cubic)}));

// Paper: flat colour, printed fibre and a faint edge shade. No gradients beyond the paper shading.
export const Paper: React.FC<{look: Look; children?: React.ReactNode; grid?: boolean}> = ({look, children, grid}) => {
  const tex = look.v.paper; const id = `pf-${look.paper}-${tex}`;
  const desk = React.useContext(DeskCtx);
  // on the shared desk of LongformVideo a paper-coloured shot is transparent: its items lie on the one desk under all shots
  if (desk && desk.paper === look.paper && !look.dark) return (
    <AbsoluteFill style={{overflow: 'hidden'}}>
      {grid ? <AbsoluteFill style={{backgroundImage: `linear-gradient(${look.rule} 1px, transparent 1px), linear-gradient(90deg, ${look.rule} 1px, transparent 1px)`, backgroundSize: '48px 48px', opacity: 0.45}} /> : null}
      {children}
    </AbsoluteFill>
  );
  return (
    <AbsoluteFill style={{backgroundColor: look.bg, overflow: 'hidden'}}>
      <svg width="100%" height="100%" style={{position: 'absolute', opacity: look.dark ? 0.2 : 0.34, mixBlendMode: look.dark ? 'screen' : 'multiply'}}>
        <filter id={id}><feTurbulence type="fractalNoise" baseFrequency={tex === 'speckle' ? '1.6 1.6' : tex === 'dots' ? '0.7 0.7' : '0.9 0.35'} numOctaves={tex === 'speckle' ? 1 : 3} seed={7} /><feColorMatrix values={`0 0 0 0 0.45  0 0 0 0 0.4  0 0 0 0 0.33  0 0 0 ${tex === 'speckle' ? '1.6 -0.62' : '0.9 -0.28'}`} /></filter>
        <rect width="100%" height="100%" filter={`url(#${id})`} />
      </svg>
      {tex === 'laid' ? <AbsoluteFill style={{backgroundImage: `repeating-linear-gradient(0deg, ${look.rule} 0 1.5px, transparent 1.5px 9px), repeating-linear-gradient(90deg, ${look.rule} 0 1px, transparent 1px 120px)`, opacity: 0.3}} /> : null}
      {tex === 'dots' ? <AbsoluteFill style={{backgroundImage: `radial-gradient(${look.rule} 1.6px, transparent 2px)`, backgroundSize: '30px 30px', opacity: 0.55}} /> : null}
      {grid ? <AbsoluteFill style={{backgroundImage: `linear-gradient(${look.rule} 1px, transparent 1px), linear-gradient(90deg, ${look.rule} 1px, transparent 1px)`, backgroundSize: '48px 48px', opacity: 0.45}} /> : null}
      <AbsoluteFill style={{boxShadow: `inset 0 0 220px ${look.dark ? 'rgba(0,0,0,0.9)' : 'rgba(90,70,40,0.22)'}`}} />
      {children}
    </AbsoluteFill>
  );
};

export const Grain: React.FC<{o?: number}> = ({o = 0.16}) => {
  const f = useCurrentFrame(); const seed = Math.floor(f / 2) % 9;
  return <AbsoluteFill style={{opacity: o, mixBlendMode: 'overlay', pointerEvents: 'none'}}>
    <svg width="100%" height="100%"><filter id={`gr${seed}`}><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves={2} seed={seed} /></filter><rect width="100%" height="100%" filter={`url(#gr${seed})`} /></svg>
  </AbsoluteFill>;
};

/** Inside the 16:9 stage that a Short shows on a card the item's own source line is left out: the Short prints it,
 *  at its own size, in its source band. `k` scales the type of the graphics that know about it. */
export const StageCtx = React.createContext<{short?: boolean; k?: number}>({});
const JOINERS = ['and', 'of', 'the', 'by', 'at', 'for', 'to', 'in', 'on', 'via', 'from', '&', 'a', 'an', 'his', 'her', 'its', 'their', 'as', 'is', 'with'];
/** A credit or source string made safe for the screen: no URLs, file names, upload notes or doubled prefixes
 *  (rule 5.4.2). tools/longform.py does the same when it stages a video; this also covers plans staged before that. */
export const cleanCredit = (t?: string): string => {
  let s = String(t || '').replace(/\(?\b(?:https?:\/\/|www\.)\S+\)?/g, '').replace(/Wikimedia Commons\s*\((?:[^()]|\([^()]*\))*\)?,?\s*/g, '').replace(/\(?\bFile:[^),]*\)?/g, '')
    .replace(/\(\s*Own work\s*\)/gi, '').replace(/View\/save archived versions on.*$/i, '').replace(/^(?:Source\s*:\s*)+/i, '').replace(/^(Photos?)\s*:\s*(?:Photos?\s*:\s*)+/i, '$1: ')
    .replace(/[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef\uac00-\ud7af]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^[,;:\s\u2013\u2014-]+|[,;:\s\u2013\u2014-]+$/g, '');
  const m = s.match(/^(Photos?: .+?)\s*\(((?:CC|PD|Public domain|public domain)[^)]*)\)$/);
  if (m) s = `${m[1].replace(/[ ,]+$/, '')} / ${m[2].replace(/Public domain|\bPD\b/g, 'public domain')}`;
  return s;
};
/** The line cut to `max` characters without ever cutting a word: a photo credit loses names first, any other line its last words. */
export const fitLine = (t: string | undefined, max = 60): string => {
  let s = cleanCredit(t);
  if (s.length <= max) return s;
  const m = s.match(/^(Photos?): (.+?) \/ (.+)$/);
  if (m) {
    const names = m[2].split(/,| and others/).map((x) => x.trim()).filter(Boolean);
    for (let k = names.length; k > 0; k--) {
      const c = `${m[1]}: ${names.slice(0, k).join(', ')}${k < names.length || /and others/.test(m[2]) ? ' and others' : ''} / ${m[3]}`;
      if (c.length <= max) return c;
    }
    s = `${m[1]}: ${names[0]}${names.length > 1 || /and others/.test(m[2]) ? ' and others' : ''}`;
    if (s.length <= max) return s;
  }
  // a date at the end is kept whole: the wording before it is what gets shorter
  const dm = s.match(/^(.*?),\s*((?:[a-z]+ )?\d{1,2} [A-Z][a-z]{2,8} \d{4}|\d{4})$/);
  if (dm && dm[2].length + 22 <= max) return `${fitLine(dm[1], max - dm[2].length - 2)}, ${dm[2]}`;
  // shorten by sense first: end at a clause boundary (", " "; " " (" ": " " · ") when at least 40% of the line is kept,
  // so a line never stops in the middle of a phrase (", as" of ", as reported by ...")
  let cutAt = -1;
  for (const sep of [' (', '; ', ' \u00b7 ', ': ', ', ']) { const i = s.lastIndexOf(sep, max); if (i >= max * 0.4 && i > cutAt) cutAt = i; }
  if (cutAt > 0) { const c = s.slice(0, cutAt).replace(/[ ,;:\/(\u2013\u2014-]+$/, ''); if (!JOINERS.includes((c.split(' ').pop() || '').toLowerCase())) return c; }
  const words = s.split(' '); let cutName = false;
  const up = (w?: string) => !!w && /^[A-Z]/.test(w);
  while (words.length > 1 && (words.join(' ').length > max || cutName || JOINERS.includes(words[words.length - 1].toLowerCase().replace(/[,;:]/g, '')))) {
    const gone = words.pop(); const last = words[words.length - 1];
    cutName = up(gone) && up(last) && !/[,;:.]$/.test(last) && words.length > 2;   // never half of a name ("Ada" without "Lovelace")
  }
  // no orphan left from a cut date or page number (", 1" of ", 1 Dec 2026")
  return words.join(' ').replace(/[ ,;:\/(\u2013\u2014-]+$/, '').replace(/,\s*(?:p\.?|\d{1,2}|\d{1,2} [A-Z][a-z]{2})$/, '');
};
/** A source line that is longer than one line allows is never cut mid-phrase: it takes a second line (rule 7.2.1, "a
 *  cut-off source is not a source"). Returns the text (cut at a clause boundary only past two lines) and whether it wraps. */
export const sourceFit = (t: string | undefined, max = 60): {text: string; two: boolean} => {
  const s = cleanCredit(t);
  if (s.length <= max) return {text: s, two: false};
  if (/^Photos?: /.test(s)) { const one = fitLine(s, max); return {text: one, two: false}; }   // a photo credit loses names, not lines
  return {text: fitLine(s, max * 2 - 6), two: true};
};
/** Words that must not be parted by a line break stay together: a date ("23 Nov 2026"), "p. 12", an outlet's short name. */
const glueSource = (t: string) => t.replace(/(\d{1,2}) ([A-Z][a-z]{2,8}) (\d{4})/g, '$1\u00a0$2\u00a0$3').replace(/\bp\. ?(\d)/g, 'p.\u00a0$1');
/** Shrinks its children to fit a box, never enlarges them: a long heading or line gets smaller instead of being cut.
 *  `w` + `maxH`: a text block of fixed width that may wrap; it is scaled down (and re-wrapped at the wider measure) until
 *  it is no taller than maxH. `nowrap` + `w`: one line, scaled down until it is no wider than w. */
export const Fit: React.FC<{w: number; maxH?: number; nowrap?: boolean; min?: number; style?: React.CSSProperties; children?: React.ReactNode}> = ({w, maxH, nowrap, min = 0.5, style, children}) => {
  const ref = React.useRef<HTMLDivElement>(null);
  const [st, setSt] = React.useState({k: 1, h: 0, cw: 0});
  const [fonts, setFonts] = React.useState(0);
  const [handle] = React.useState(() => delayRender('fit text'));
  const freed = React.useRef(false);
  const free = () => { if (!freed.current) { freed.current = true; continueRender(handle); } };
  React.useEffect(() => {
    let live = true;
    const done = () => { if (live) setFonts(1); };
    const fs: any = (document as any).fonts;
    if (fs && fs.ready) fs.ready.then(done, done); else done();
    return () => { live = false; free(); };
  }, [handle]);
  // the frame is released only after the text was measured again with the real faces and laid out
  React.useEffect(() => { if (!fonts) return; const id = requestAnimationFrame(() => free()); return () => cancelAnimationFrame(id); }, [fonts]);
  React.useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const h = el.offsetHeight, cw = el.scrollWidth; let k = st.k;
    if (nowrap) { if (cw * k > w + 1) k = Math.max(min, (w / cw)); }
    else {
      const wide = cw > Math.ceil(w / k) + 1;                       // one unbreakable piece is wider than the measure
      if (maxH && h * k > maxH + 1) k = Math.max(min, k * Math.max(0.8, Math.min(0.97, Math.sqrt(maxH / (h * k)))));
      else if (wide) k = Math.max(min, k * Math.max(0.8, (w / k) / cw));
    }
    if (Math.abs(k - st.k) > 0.003 || Math.abs(h - st.h) > 0.5 || Math.abs(cw - st.cw) > 0.5) setSt({k, h, cw});
  });
  React.useLayoutEffect(() => { if (fonts) setSt({k: 1, h: 0, cw: 0}); }, [fonts]);   // measured again with the real faces
  const k = st.k;
  if (nowrap) return <div style={{width: Math.min(w, (st.cw || w) * k), height: st.h ? st.h * k : undefined, ...style}}>
    <div ref={ref} style={{display: 'inline-block', whiteSpace: 'nowrap', transform: `scale(${k})`, transformOrigin: '0 0'}}>{children}</div></div>;
  return <div style={{width: w, height: st.h ? st.h * k : undefined, ...style}}>
    <div ref={ref} style={{width: w / k, transform: `scale(${k})`, transformOrigin: '0 0'}}>{children}</div></div>;
};
/** Source line of a made graphic, a window or a card: 28 px at least, 60 characters a line, never cut inside a word or
 *  a phrase: a longer source takes a second line. `type` = the typewriter face (the default for footers); without it
 *  the italic serif used inside cards. */
export const SourceLine: React.FC<{text?: string; look: Look; style?: React.CSSProperties; start?: number; pill?: boolean; type?: boolean; max?: number}> = ({text, look, style, start = 8, pill, type, max = 60}) => {
  const f = useCurrentFrame(); const stage = React.useContext(StageCtx);
  const sf = sourceFit(text, max); const t = glueSource(sf.text);
  if (!t || stage.short) return null;
  const o = interpolate(f, [start, start + 10], [0, 1], CL);
  const size = Math.max(28, Number(style?.fontSize) || 28);
  // a long source wraps to a second, balanced line inside the width one line may take
  const wrap: React.CSSProperties = sf.two ? {whiteSpace: 'normal', maxWidth: Math.round(max * size * 0.62), textWrap: 'balance' as any, lineHeight: 1.22} : {whiteSpace: 'nowrap'};
  return pill
    ? <div style={{position: 'absolute', fontFamily: uType, color: '#f1ede4', background: 'rgba(18,16,14,0.86)', padding: '9px 16px 5px', letterSpacing: 0.5, opacity: o, lineHeight: 1.2, ...style, ...(sf.two ? {height: undefined, lineHeight: 1.22, padding: '9px 16px 5px'} : {}), ...wrap, fontSize: size}}>{t}</div>
    : <div style={{position: 'absolute', fontFamily: type ? uType : uSerif, fontStyle: type ? 'normal' : 'italic', fontWeight: 400, color: type ? look.ink : look.soft, opacity: o, ...style, ...wrap, fontSize: size}}>{t}</div>;
};
/** THE place for a photo credit or a page's source on a full-frame picture (rules 2.1.2 and 5.4.5): the source band,
 *  y 54 to 102, one line of 28 px typewriter on an 86% plate, right aligned at x 1824 (pages: left aligned at x 96). */
export const Credit: React.FC<{text?: string; side?: 'left' | 'right'; light?: boolean; start?: number; max?: number; top?: number}> = ({text, side = 'right', light, start = 0, max = 60, top = 54}) => {
  const f = useCurrentFrame(); const stage = React.useContext(StageCtx);
  const sf = sourceFit(text, max); const t = glueSource(sf.text);
  if (!t || stage.short) return null;
  // one line is the 48 px plate of the source band; a source too long for it takes a second line (never cut mid-phrase)
  const shape: React.CSSProperties = sf.two ? {lineHeight: '36px', padding: '8px 16px 4px', whiteSpace: 'normal', maxWidth: Math.round(max * 17.4) + 32, textWrap: 'balance' as any, textAlign: side} : {height: 48, lineHeight: '50px', padding: '0 16px', whiteSpace: 'nowrap'};
  return <div style={{position: 'absolute', top, [side]: 96, boxSizing: 'border-box', fontFamily: uType, fontSize: 28, letterSpacing: 0.3, zIndex: 6, ...shape,
    color: light ? '#171412' : '#f1ede4', background: light ? 'rgba(250,248,243,0.9)' : 'rgba(18,16,14,0.86)', boxShadow: light ? 'inset 0 0 0 2px rgba(23,20,18,0.8)' : undefined, opacity: interpolate(f, [start, start + 6], [0, 1], CL)}}>{t}</div>;
};
/** Whether a shot's credit takes two lines in the source band (the honesty label then sits lower). */
export const creditIsTall = (d: any): boolean => !!d && sourceFit(d.credit || d.credit_run || sourceText(d)).two;
export const sourceText = (d: any) => { const s = cleanCredit(d.source || d.outlet); const dt = String(d.date || d.year || ''); const t = [s, dt && !s.includes(dt) ? dt : ''].filter(Boolean).join(', ');
  // a TV excerpt carries ONE tag: the label, the outlet and the date together ("excerpt" is set by tools/longform.py from the clip's credit file)
  return d.excerpt && t && !/^news excerpt/i.test(t) ? `NEWS EXCERPT \u00b7 ${t}` : t; };

/** A focus point as CSS: "50% 20%" or [0.5, 0.2]; without one a portrait is held at its upper quarter (the face). */
export const focusCss = (fo: any, w?: number, h?: number): string => (typeof fo === 'string' && fo ? fo : Array.isArray(fo) && fo.length === 2 ? `${fo[0] * 100}% ${fo[1] * 100}%` : w && h && h > w * 1.1 ? '50% 22%' : '50% 30%');
/** One still in a box W x H that is never blown up (rule 5.1.5) and never cropped through a head by the box's shape
 *  (5.1.3, 5.1.4): it fills the box when that needs 130% of its own pixels at most and keeps 58% of the picture;
 *  otherwise the whole picture lies on the dark desk as a print at its real size (122% at most, so the slow push
 *  stays under 130%). Without known pixels (`w`, `h` from tools/longform.py) it fills the box as before. */
export const Photo: React.FC<{p?: string; w?: number; h?: number; W: number; H: number; focus?: any; filter?: string; z?: number; dx?: number; inset?: [number, number, number]}> = ({p, w, h, W, H, focus, filter, z = 1, dx = 0, inset = [118, 188, 96]}) => {
  if (!p) return null;
  const pos = focusCss(focus, w, h);
  const cover = w && h ? Math.max(W / w, H / h) : 1; const seen = w && h ? Math.min((W / H) / (w / h), (w / h) / (W / H)) : 1;
  if (cover <= 1.22 && seen >= 0.58) return <Img src={src(p)} style={{position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', objectPosition: pos, transform: `scale(${Math.min(z, 1.3 / cover)}) translateX(${dx}px)`, filter}} />;
  const [it, ib, is] = H < 900 ? [24, 24, 24] : inset;
  const s = Math.min(1.22, (W - 2 * is) / w!, (H - it - ib) / h!); const pw = Math.round(w! * s), ph = Math.round(h! * s);
  const rot = (random(`ph${p}`) - 0.5) * 1.6;
  return <div style={{position: 'absolute', left: (W - pw) / 2 - 10, top: it + (H - it - ib - ph) / 2 - 10, width: pw + 20, height: ph + 20, background: '#fdfcf8', boxShadow: '0 16px 40px rgba(0,0,0,0.55)', transform: `rotate(${rot}deg)`}}>
    <div style={{position: 'absolute', left: 10, top: 10, width: pw, height: ph, overflow: 'hidden', background: '#111'}}>
      <Img src={src(p)} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: pos, transform: `scale(${Math.min(z, 1.06)})`, filter}} />
    </div>
  </div>;
};

/** Honesty label (STYLE_GUIDE 11): "File representation", "Illustrative example", "as reported", "Correction".
 *  `under` = the shot has a credit in the source band, so the label sits right below it; `at` = a fixed place (a clip
 *  window keeps it in its header row, above the window's right edge). 28 px. */
export const HonestyLabel: React.FC<{text?: string; look: Look; under?: boolean; tall?: boolean; at?: {right: number; top: number}}> = ({text, look, under, tall, at}) => {
  const f = useCurrentFrame();
  if (!text) return null;
  const corr = /^correction/i.test(text);
  return <div style={{position: 'absolute', right: at ? at.right : 96, top: at ? at.top : under ? (tall ? 144 : 112) : 54, height: 40, boxSizing: 'border-box', fontFamily: uType, fontSize: 28, lineHeight: '40px', letterSpacing: 2, textTransform: 'uppercase', padding: '0 14px', whiteSpace: 'nowrap', zIndex: 6,
    color: corr ? look.on1 : look.dark ? '#f3eee3' : '#171412', background: corr ? look.accent1 : look.dark ? 'rgba(20,20,20,0.86)' : 'rgba(251,248,240,0.92)',
    boxShadow: `inset 0 0 0 2px ${corr ? look.accent1 : look.dark ? '#f3eee3' : '#171412'}`, opacity: interpolate(f, [4, 12], [0, 1], CL)}}>{text}{corr ? '*' : ''}</div>;
};

/** The video's highlight style (look.variant.highlight), set once by LongformVideo / LongformShort. */
export const HiCtx = React.createContext<string>('marker');
/** How a highlighted phrase is drawn at w percent: marker (a highlighter pass) | underline (a thick stroke under the words) |
 *  box (a solid block, the words in the readable colour) | tape (a strip of translucent tape with cut ends). */
export const hiStyle = (kind: string, color: string, w: number, seed = 'm', flatMarker = false): React.CSSProperties => {
  if (kind === 'underline') return {backgroundImage: `linear-gradient(${color}, ${color})`, backgroundRepeat: 'no-repeat', backgroundSize: `${w}% 0.2em`, backgroundPosition: '0 96%'};
  if (kind === 'box') return {backgroundImage: `linear-gradient(${color}, ${color})`, backgroundRepeat: 'no-repeat', backgroundSize: `${w}% 96%`, backgroundPosition: '0 50%', color: w > 50 ? onColor(color) : undefined};
  if (kind === 'tape') { const [r, g, b] = rgbOf(color);
    return {backgroundImage: `linear-gradient(100deg, transparent 0.5%, rgba(${r},${g},${b},0.72) 1.2%, rgba(${r},${g},${b},0.6) 50%, rgba(${r},${g},${b},0.74) 98.8%, transparent 99.5%)`, backgroundRepeat: 'no-repeat', backgroundSize: `${w}% 74%`, backgroundPosition: '0 56%',
      color: w > 50 && onColor(color) === '#ffffff' ? '#ffffff' : undefined}; }
  return {backgroundImage: flatMarker ? `linear-gradient(${color}, ${color})` : markerBg(color, seed), backgroundRepeat: 'no-repeat', backgroundSize: `${w}% ${flatMarker ? 78 : 92}%`, backgroundPosition: `0 ${flatMarker ? 58 : 62}%`, color: w > 50 ? onColor(color) : undefined};
};
/** One highlighted phrase at w percent. The phrase is printed once in the line's own colour; the highlight and the
 *  phrase in its readable colour are a second copy exactly on top, revealed left to right. So a letter is never under
 *  the wipe's edge in the wrong colour and the stroke never covers a neighbour (audit item 13, rule 6.1.7). */
/** How many characters a highlighted phrase may have and still be kept on one line (a column of 674 px takes fewer
 *  than a full-width card). A longer phrase wraps with the text and its highlight wraps with it. */
export const HiMaxCtx = React.createContext<number>(34);
export const HiSpan: React.FC<{text: string; w: number; st: React.CSSProperties; ink?: string}> = ({text, w, st, ink}) => {
  const maxOne = React.useContext(HiMaxCtx);
  if (text.length > maxOne) return <span style={{...st, backgroundSize: String(st.backgroundSize || '100% 100%').replace(/^[\d.]+%/, `${w}%`), color: w >= 60 ? ink ?? st.color : undefined, boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone'} as React.CSSProperties}>{text}</span>;
  return <span style={{position: 'relative', display: 'inline-block', whiteSpace: 'nowrap'}}>{text}
    <span aria-hidden style={{...st, backgroundSize: String(st.backgroundSize || '100% 100%').replace(/^[\d.]+%/, '100%'), color: ink ?? st.color ?? 'inherit', position: 'absolute', left: -4, right: -4, top: 0, bottom: 0, padding: '0 4px', whiteSpace: 'nowrap', clipPath: `inset(-12% ${100 - w}% -12% 0)`}}>{text}</span>
  </span>;
};
const STOP = /^(the|a|an|of|to|and|in|on|at|is|it)$/i;
/** Typewriter quote marks become printer's quote marks, so an opening and a closing mark can be told apart and each
 *  stays with its word. */
export const curly = (t: string): string => String(t ?? '')
  .replace(/(^|[\s(\[\u2014\u2013-])"/g, '$1\u201c').replace(/"/g, '\u201d')
  .replace(/(^|[\s(\[\u201c\u2014\u2013-])'/g, '$1\u2018').replace(/'/g, '\u2019');
/** The last two words of a text stay on one line (no single short word alone on the last line). */
export const noWidow = (t: string): string => { const m = t.match(/^(.*\S) (\S{1,12})(\s*)$/s); return m && m[1].split(' ').length >= 3 ? `${m[1]}\u00a0${m[2]}${m[3]}` : t; };
/** Text with phrases that get the video's highlight wiping left to right, one per cue frame.
 *  Line breaks (audit: lone full stops, a line starting with a comma, a quote mark parted from its word): whatever
 *  touches a highlighted phrase without a space (the full stop or comma after it, the quote mark before it) is kept on
 *  the phrase's line; `open` / `close` are quote marks set around the whole text and glued to its first and last word. */
export const Marked: React.FC<{text: string; marks?: string[]; at: number[]; color: string; ink?: string; block?: boolean; open?: string; close?: string}> = ({text: raw, marks: given0 = [], at, color, ink, block, open = '', close = ''}) => {
  const f = useCurrentFrame(); const kind = React.useContext(HiCtx); const maxOne = React.useContext(HiMaxCtx);
  const text = open + curly(raw) + close; const given = given0.map((m) => curly(m || ''));
  const marks = given.filter((m) => m && !STOP.test(m.trim())); // a highlight on "the" alone marks nothing
  if (!marks.length) return <>{noWidow(text)}</>;
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const idx = (p: string) => given.findIndex((m) => m.toLowerCase() === p.toLowerCase());
  const parts = text.split(new RegExp(`(${marks.map(esc).join('|')})`, 'i')).filter((x) => x !== '').map((t) => { const k = idx(t); return {t, k: k < 0 || STOP.test(t.trim()) ? -1 : k, pre: '', post: ''}; });
  parts.forEach((p, i) => {
    if (p.k < 0) return;
    const prev = parts[i - 1], next = parts[i + 1];
    if (prev && prev.k < 0) { const m = prev.t.match(/\S+$/); if (m && m[0].length <= 3) { p.pre = m[0]; prev.t = prev.t.slice(0, -m[0].length); } }
    if (next && next.k < 0) { const m = next.t.match(/^\S+/); if (m && (m[0].length <= 3 || /^[^\w\s]+$/.test(m[0]))) { p.post = m[0]; next.t = next.t.slice(m[0].length); } }
  });
  const lastPlain = parts.map((p) => p.k < 0 && p.t.trim() !== '').lastIndexOf(true);
  return <>{parts.map((p, i) => {
    if (p.k < 0) return p.t ? <span key={i}>{i === lastPlain && i === parts.length - 1 ? noWidow(p.t) : p.t}</span> : null;
    const k = p.k;
    const w = interpolate(f, [at[k] ?? 0, (at[k] ?? 0) + 12], [0, 100], {...CL, easing: Easing.out(Easing.quad)});
    const full: React.CSSProperties = block ? {backgroundImage: `linear-gradient(${color}, ${color})`, backgroundRepeat: 'no-repeat', backgroundSize: '100% 100%', backgroundPosition: '0 50%', color: ink || onColor(color)} : hiStyle(kind, color, 100, p.t);
    const hi = <HiSpan text={p.t} w={w} st={full} ink={block ? ink || onColor(color) : full.color as string | undefined} />;
    if (!p.pre && !p.post) return <React.Fragment key={i}>{hi}</React.Fragment>;
    // a short phrase is one unbreakable piece with its punctuation; a long one wraps, and text set against an inline
    // span without a space offers no line break there either
    return p.t.length > maxOne ? <React.Fragment key={i}>{p.pre}{hi}{p.post}</React.Fragment> : <span key={i} style={{whiteSpace: 'nowrap'}}>{p.pre}{hi}{p.post}</span>;
  })}</>;
};

/** The beat of silence after the title (rule 6.5.9) is never a black screen: the theme's paper lies under it and the
 *  title is held on it, small and still, with the highlight stroke under it. `from` = the frame the hold starts. */
export const TitleHold: React.FC<{from: number; text?: string; kicker?: string; look: Look}> = ({from, text, kicker, look}) => {
  const f = useCurrentFrame(); const {width, height} = useVideoConfig();
  if (f < from) return null;
  const tall = height > width; const t = String(text || '');
  const size = Math.round((tall ? 110 : 150) * (t.length > 26 ? 0.8 : 1));
  const w = interpolate(f, [from + 2, from + 12], [0, 100], {...CL, easing: Easing.out(Easing.quad)});
  return <AbsoluteFill style={{zIndex: 95, opacity: interpolate(f, [from, from + 4], [0, 1], CL)}}>
    <DeskCtx.Provider value={null}><Paper look={look}>
      <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', padding: tall ? '0 120px 200px 80px' : '0 200px 60px'}}>
        {kicker ? <div style={{fontFamily: uType, fontSize: 32, letterSpacing: 5, textTransform: 'uppercase', color: look.soft, marginBottom: 14}}>{kicker}</div> : null}
        <div style={{fontFamily: uCond, fontSize: size, lineHeight: 1.08, letterSpacing: 2, textTransform: 'uppercase', color: look.ink, textAlign: 'center', textWrap: 'balance' as any, transform: `scale(${1 + (f - from) * 0.0004})`}}>{noWidow(t)}</div>
        <div style={{width: Math.min(tall ? 620 : 760, 60 + t.length * size * 0.3) * w / 100, height: 14, background: look.accent2, marginTop: 18, alignSelf: 'center', transform: 'rotate(-0.6deg)'}} />
      </AbsoluteFill>
    </Paper></DeskCtx.Provider>
  </AbsoluteFill>;
};

/** Typed label boxes: one word per small box in a typewriter face, typed on over about a second. */
export const TypedBoxes: React.FC<{text: string; start: number; color: string; style?: React.CSSProperties; size?: number}> = ({text, start, color, style, size = 34}) => {
  const f = useCurrentFrame();
  const words = text.split(/\s+/); let seen = 0;
  const total = text.replace(/\s+/g, '').length;
  const shown = interpolate(f, [start, start + Math.min(30, 6 + total * 1.6)], [0, total], CL);
  return <div style={{position: 'absolute', display: 'flex', flexWrap: 'wrap', gap: 8, ...style}}>{words.map((w, i) => {
    const from = seen; seen += w.length;
    const n = Math.max(0, Math.min(w.length, Math.floor(shown - from)));
    return n > 0 ? <span key={i} style={{fontFamily: uType, fontSize: size, color: onColor(color), background: color, padding: '8px 12px 2px', letterSpacing: 1, textTransform: 'uppercase'}}>{w.slice(0, n)}</span> : null;
  })}</div>;
};

// ---------------------------------------------------------------- 1. clip window
// Rules 7.1 to 7.3. One geometry for every window style:
//   header row  y 54 to 94    the descriptive label (36 px strip) above the window's top left; the honesty label above its top right
//   window      from y 100    1536 x 864 for a clip that plays its own sound (no caption competes with it);
//                             1344 x 756 for a muted clip under narration, so the caption band below stays free
//   footer      6 px under    the source alone on one line, 28 px typewriter, 60 characters, never cut
// A clip with its own sound is never faded, scaled or tinted. `crop` [x, y, w, h] (fractions of the file) shows only that
// part: a phone-shaped video that sits in a blurred copy of itself is shown as tall as the window, with the speaker's
// label, the line said (`quote`) and the source beside it (rule 7.1.2). `no_sound: true` adds "no sound" to the source.
export const clipGeo = (d: any, style?: string) => {
  const own = !!d.own_audio; const H = own ? 864 : 756; const top = 100;
  const crop: number[] | null = Array.isArray(d.crop) && d.crop.length === 4 && d.video ? d.crop : null;
  const W = crop ? Math.round((H * (crop[2] * (d.va || 16 / 9))) / crop[3]) : style === 'filmgate' ? Math.round((H * 4) / 3) : Math.round((H * 16) / 9);
  const left = crop ? 242 : (1920 - W) / 2;
  return {own, H, W, top, left, crop};
};
const Media: React.FC<{d: any; len: number; bw?: boolean; push?: number; crop?: number[] | null; W?: number; H?: number}> = ({d, len, bw, push = 0.045, crop, W = 0, H = 0}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  // a clip keeps its own colour (rule 4.4.3); only the old film gate turns it black and white
  if (d.video) {
    const vf = bw ? 'grayscale(1) contrast(1.18)' : undefined;
    if (crop) return <OffthreadVideo src={src(d.video)} muted startFrom={Math.round((d.start || 0) * fps)} style={{position: 'absolute', width: W / crop[2], height: H / crop[3], left: (-crop[0] * W) / crop[2], top: (-crop[1] * H) / crop[3], objectFit: 'fill', maxWidth: 'none', filter: vf}} />;
    return <OffthreadVideo src={src(d.video)} muted startFrom={Math.round((d.start || 0) * fps)} style={{width: '100%', height: '100%', objectFit: 'cover', filter: vf}} />;
  }
  const filter = `${bw || d.bw ? 'grayscale(1) contrast(1.18)' : 'contrast(1.04) saturate(0.92)'}`;
  const z = 1.02 + (f / Math.max(1, len)) * push * (len / fps) / 3; // a still inside a window: the window stays, the picture moves
  return <Img src={src(d.img)} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: focusCss(d.focus, d.w, d.h), transform: `scale(${Math.min(z, 1.14)})`, filter}} />;
};
/** The label strip of a window: one line, condensed capitals on the deep accent. */
export const LabelStrip: React.FC<{text?: string; look: Look; style?: React.CSSProperties; start?: number; max?: number; size?: number}> = ({text, look, style, start = 0, max = 34, size = 36}) => {
  const f = useCurrentFrame();
  const t = fitLine(text, max);
  if (!t) return null;
  return <div style={{position: 'absolute', height: 40, boxSizing: 'border-box', fontFamily: uCond, fontSize: size, lineHeight: '43px', letterSpacing: 1.5, textTransform: 'uppercase', whiteSpace: 'nowrap', padding: '0 14px', color: look.on1, background: look.accent1,
    opacity: start ? interpolate(f, [start, start + 5], [0, 1], CL) : 1, ...style}}>{t}</div>;
};
const Speaker: React.FC<{color: string}> = ({color}) => (
  <svg width={30} height={26} viewBox="0 0 30 26" style={{marginRight: 10, flexShrink: 0}}><path d="M2 9 H8 L15 3 V23 L8 17 H2 Z" fill={color} /><path d="M19 8 Q23 13 19 18 M22.5 4.5 Q29 13 22.5 21.5" fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" /></svg>
);
/** The footer of a window: the source alone, left aligned with the window (rule 7.2.1). */
const ClipFooter: React.FC<{d: any; look: Look; left: number; top: number; width: number}> = ({d, look, left, top, width}) => {
  const stage = React.useContext(StageCtx);
  const max = Math.max(24, Math.min(60, Math.floor((width - (d.own_audio ? 44 : 0)) / 17.2)));
  const sf = sourceFit(sourceText(d) + (d.no_sound ? ', no sound' : ''), max); const t = glueSource(sf.text);
  if (!t || stage.short) return null;
  // one line; a source too long for the window's width takes a second line (never cut mid-phrase, rule 7.2.1)
  if (sf.two) return <div style={{position: 'absolute', left, top, width, display: 'flex', alignItems: 'flex-start', fontFamily: uType, fontSize: 28, lineHeight: '32px', letterSpacing: 0.3, color: look.ink}}>{d.own_audio ? <Speaker color={look.ink} /> : null}<span style={{paddingTop: 4, textWrap: 'balance' as any}}>{t}</span></div>;
  return <div style={{position: 'absolute', left, top, height: 38, display: 'flex', alignItems: 'center', fontFamily: uType, fontSize: 28, lineHeight: '38px', letterSpacing: 0.3, color: look.ink, whiteSpace: 'nowrap'}}>{d.own_audio ? <Speaker color={look.ink} /> : null}
    <Fit w={width - (d.own_audio ? 44 : 0)} nowrap min={0.85}><span style={{paddingTop: 4, display: 'inline-block'}}>{t}</span></Fit></div>;
};

/** A real photo on the paper desk: a print with a white border, dropped by hand, taped at two corners. The print stays; the picture inside moves. */
const PrintWindow: React.FC<{d: any; len: number; look: Look; cap: string}> = ({d, len, look, cap}) => {
  const W = d.wide ? 1300 : 1200, H = Math.round(W * 9 / 16), top = 116, B = 16;
  const rot = (random(`pr${d.img}`) - 0.5) * 2.0;
  const pl = usePlace(0, rot, {from: rot > 0 ? 4.5 : -4.5});
  return (
    <Paper look={look}>
      <div style={{position: 'absolute', left: (1920 - W) / 2 - B, top: top - B, width: W + 2 * B, height: H + 2 * B, transform: pl.transform, opacity: pl.opacity}}>
        <div style={{position: 'absolute', inset: 0, background: '#fdfcf8', boxShadow: pl.shadow}} />
        <div style={{position: 'absolute', left: B, top: B, width: W, height: H, overflow: 'hidden', background: '#000'}}>
          <Media d={d} len={len} />
          <AbsoluteFill style={{boxShadow: 'inset 0 0 70px rgba(0,0,0,0.35)'}} />
        </div>
        <Tape x={70} y={4} rot={-38} start={7} seed={`a${d.img}`} w={170} />
        <Tape x={W + 2 * B - 70} y={4} rot={36} start={9} seed={`b${d.img}`} w={170} />
      </div>
      <SourceLine text={cap} look={look} type style={{left: (1920 - W) / 2, top: top + H + B + 14}} />
      <LabelStrip text={d.label} look={look} start={10} style={{left: (1920 - W) / 2, top: 54}} />
    </Paper>
  );
};

export const ClipWindow: React.FC<SP> = ({d, len, theme}) => {
  const f = useCurrentFrame();
  const look = lookOf(theme); const style = d.style || look.window;
  const inS = usePop(0, {damping: 200});
  if (style === 'tv' && !d.video) return <PrintWindow d={d} len={len} look={look} cap={sourceText(d)} />;
  const {own, H, W, top, left, crop} = clipGeo(d, style);
  const tv = style === 'tv', gate = style === 'filmgate';
  const lk = tv ? look : lookOf({...theme, paper: 'black'});
  // the window: fully there on frame 0 when the clip speaks; a short settle otherwise
  const arrive: React.CSSProperties = own ? {} : {transform: `scale(${interpolate(inS, [0, 1], [0.97, 1])})`, opacity: interpolate(f, [0, 5], [0, 1], CL)};
  const frame: React.CSSProperties = tv ? {borderRadius: 26, background: '#1a1917', boxShadow: '0 8px 24px rgba(30,22,8,0.25), 0 0 0 8px #1a1917, 0 0 0 10px #3a3834'} : {borderRadius: gate ? 12 : 26, boxShadow: '0 0 0 1px rgba(255,255,255,0.1)'};
  const win = (
    <div style={{position: 'absolute', left, top, width: W, height: H, overflow: 'hidden', background: '#000', ...frame, ...arrive}}>
      <Media d={d} len={len} bw={gate} crop={crop} W={W} H={H} />
      {gate ? <Grain o={0.34} /> : null}
      {gate ? Array.from({length: 5}, (_, k) => { const fr = Math.floor(f / 3); return <div key={k} style={{position: 'absolute', left: `${random(`dx${k}${fr}`) * 100}%`, top: `${random(`dy${k}${fr}`) * 100}%`, width: 2 + random(`dw${k}${fr}`) * 3, height: 2 + random(`dh${k}${fr}`) * 26, background: 'rgba(255,255,255,0.5)', borderRadius: 2}} />; }) : null}
    </div>
  );
  if (crop) {
    // a phone-shaped clip: as tall as the window, in columns 2 to 5; who speaks, what is said and the source beside it
    const cx = left + W + 84; const cw = 1824 - cx;
    const q: string = d.quote || '';
    return (
      <Paper look={lk}>
        {win}
        <div style={{position: 'absolute', left: cx, top, width: cw, height: H, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'flex-start', gap: 24}}>
          {d.label ? <div style={{fontFamily: uCond, fontSize: (d.label as string).length > 22 ? 64 : 84, lineHeight: 1.12, letterSpacing: 2, textTransform: 'uppercase', color: lk.hiText, backgroundImage: markerBg(lk.accent2, String(d.label)), backgroundSize: '100% 100%', backgroundRepeat: 'no-repeat', padding: '8px 26px 2px', marginLeft: -10, maxWidth: cw}}>{d.label}</div> : null}
          {q ? <div style={{fontFamily: uSerif, fontWeight: 700, fontSize: q.length > 90 ? 48 : 64, lineHeight: 1.25, color: lk.ink, maxWidth: cw}}>&ldquo;{q}&rdquo;</div> : null}
          <div style={{position: 'relative', height: 38, width: cw}}><ClipFooter d={d} look={lk} left={0} top={0} width={cw} /></div>
        </div>
      </Paper>
    );
  }
  return (
    <Paper look={lk}>
      {win}
      <LabelStrip text={d.label} look={look} start={own ? 0 : 8} max={Math.floor((W - 420) / 16)} style={{left, top: 54}} />
      <ClipFooter d={d} look={lk} left={left} top={top + H + (tv ? 12 : 6)} width={W} />
      {d.quote ? <div style={{position: 'absolute', left: left + 60, width: W - 120, top: top + H - 150, textAlign: 'center', fontFamily: uSerif, fontWeight: 700, fontSize: 40, lineHeight: 1.25, color: '#fff', textShadow: '0 2px 10px rgba(0,0,0,0.95), 0 0 3px #000'}}>&ldquo;{d.quote}&rdquo;</div> : null}
    </Paper>
  );
};

// ---------------------------------------------------------------- 2. photo burst (and the roll-call name stroke)
export const Burst: React.FC<SP> = ({d, len, theme}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const look = lookOf({...theme, paper: 'black'});
  const pics: string[] = d.pictures || [];
  const times: number[] = d.times && d.times.length === pics.length ? d.times : pics.map((_, k) => Math.round((k * len) / Math.max(1, pics.length)));
  let i = 0; for (let k = 0; k < pics.length; k++) if (f >= times[k]) i = k;
  const local = f - times[i]; const dur = (i + 1 < pics.length ? times[i + 1] : len) - times[i];
  const win = d.window || 'full';
  const z = 1.03 + (local / fps) * 0.028; // 2 to 3% a second
  const leak = d.leak !== false && i > 0 ? interpolate(local, [0, 4], [0.55, 0], CL) : 0;
  const size: number[] | null = (d.sizes && d.sizes[i]) || null;
  const BW = win === 'full' ? 1920 : 1320, BH = win === 'full' ? 1080 : 742;
  const pic = (
    <AbsoluteFill style={{overflow: 'hidden', background: '#0b0b0c'}}>
      <Photo p={pics[i]} w={size?.[0]} h={size?.[1]} W={BW} H={BH} focus={(d.focuses && d.focuses[i]) ?? d.focus} z={z} dx={(i % 2 ? -1 : 1) * local * 0.25}
        filter={d.bw === false ? 'contrast(1.06) saturate(0.9)' : 'grayscale(1) contrast(1.22) brightness(0.96)'} />
      <Grain o={0.26} />
      <AbsoluteFill style={{background: `radial-gradient(circle at ${30 + (i * 37) % 50}% 30%, #ffb04a, rgba(255,150,60,0) 60%)`, mixBlendMode: 'screen', opacity: leak}} />
      <AbsoluteFill style={{boxShadow: 'inset 0 0 160px rgba(0,0,0,0.7)'}} />
    </AbsoluteFill>
  );
  // roll call: on the last picture a torn brush stroke wipes in with the name
  const nameAt = d.name ? (d.name_at ?? times[pics.length - 1] + 4) : 0;
  const wipe = d.name ? interpolate(f, [nameAt, nameAt + 10], [0, 100], {...CL, easing: Easing.out(Easing.cubic)}) : 0;
  const stroke = d.name ? (
    <div style={{position: 'absolute', left: 150, bottom: 250, clipPath: `inset(0 ${100 - wipe}% 0 0)`}}>
      <svg width={Math.max(560, d.name.length * 46 + 160)} height={170} style={{position: 'absolute', left: -50, top: -14}}>
        <filter id="torn"><feTurbulence type="fractalNoise" baseFrequency="0.035 0.4" numOctaves={3} seed={4} /><feDisplacementMap in="SourceGraphic" scale={26} /></filter>
        <rect x={20} y={26} width="92%" height={112} fill={look.accent1} filter="url(#torn)" />
      </svg>
      <div style={{position: 'relative', fontFamily: uSerif, fontStyle: 'italic', fontWeight: 700, fontSize: 78, color: look.on1, lineHeight: 1, padding: '18px 0 0'}}>{d.name}</div>
      {d.role ? <div style={{position: 'relative', fontFamily: uSerif, fontWeight: 600, fontSize: 36, color: look.on1, marginTop: 6}}>{d.role}</div> : null}
    </div>
  ) : null;
  const lab = d.label ? <LabelStrip text={d.label} look={look} start={3} style={{left: 96, top: 58}} /> : null;
  // ONE credit for the whole run, in the source band (rule 5.4.5); an old plan without it falls back to the picture's own
  const cap = <Credit text={(d.credit_mode === 'each' ? (d.credits && d.credits[i]) || d.credit_run : d.credit_run || (d.credits && d.credits[i])) || sourceText(d)} />;
  if (win === 'full') return <AbsoluteFill style={{background: '#000'}}>{pic}{stroke}{lab}{cap}</AbsoluteFill>;
  const W = 1320, H = 742;
  return (
    <Paper look={lookOf({...theme, paper: 'black'})}>
      <div style={{position: 'absolute', left: (1920 - W) / 2, top: 116, width: W, height: H, borderRadius: 34, overflow: 'hidden'}}>{pic}</div>
      {stroke}{lab}{cap}
    </Paper>
  );
};

// ---------------------------------------------------------------- 3. headline with highlight (stackable)
const HeadCard: React.FC<{h: any; look: Look; start: number; at: number[]; k: number; n: number; len: number}> = ({h, look, start, at, k, n, len}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const rot = n > 1 ? [-1.6, 1.4, -0.7, 1][k % 4] : -0.5;
  const pl = usePlace(start, rot, {from: k % 2 ? -5 : 5});
  if (f < start) return null;
  const W = h.image ? Math.min(1500, Math.max(1100, h.w || 1300)) : 1240;   // rule 6.2.1: a capture is 1100 to 1500 px wide
  const push = 1 + ((f - start) / fps) * 0.012;
  const off = n > 1 ? {x: (k - (n - 1) / 2) * 90, y: k * 54} : {x: 0, y: 0};
  const col = h.color === 'red' ? look.accent1 : h.color && h.color !== 'yellow' ? h.color : look.accent2;
  const size = h.headline && h.headline.length > 90 ? 54 : h.headline && h.headline.length > 60 ? 64 : 76;
  return (
    <div style={{position: 'absolute', left: (1920 - W) / 2 + off.x, top: (n > 1 ? 70 : h.image ? 110 : 200) + off.y, width: W, transformOrigin: '50% 0%',
      transform: `${pl.transform} scale(${push * (n > 1 || h.image ? 1 : 1.2)})`, opacity: pl.opacity}}>
      <div style={{position: 'absolute', left: 0, right: 0, top: 0, zIndex: 2}}><Tape x="7%" y={3} rot={-6} start={start + 7} seed={`h${k}a`} />
        {n > 1 ? null : <Tape x="93%" y={3} rot={5} start={start + 9} seed={`h${k}b`} />}</div>
      <div style={{background: look.card, boxShadow: `${pl.shadow}, 0 0 0 1px rgba(0,0,0,0.08)`, padding: h.image ? 0 : '30px 56px 40px', position: 'relative', overflow: 'hidden'}}>
        {h.image ? (
          <div style={{position: 'relative'}}>
            <Img src={src(h.image)} style={{width: '100%', display: 'block', maxHeight: 660, objectFit: 'cover', objectPosition: '50% 0%'}} />
            {(h.boxes || []).map((b: any, j: number) => {
              const w = interpolate(f, [at[j] ?? start + 12, (at[j] ?? start + 12) + 12], [0, 1], CL);
              return <div key={j} style={{position: 'absolute', left: `${b.box[0] * 100}%`, top: `${b.box[1] * 100}%`, width: `${b.box[2] * 100 * w}%`, height: `${b.box[3] * 100}%`, background: b.color === 'red' ? look.accent1 : look.accent2, mixBlendMode: 'multiply', opacity: 0.85}} />;
            })}
          </div>
        ) : (
          <>
            <div style={{display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', borderBottom: '4px double #171412', paddingBottom: 12, marginBottom: 26}}>
              <div style={{fontFamily: uDisplay, fontSize: 50, color: '#171412', letterSpacing: 0.5}}>{h.masthead || h.outlet}</div>
              <div style={{fontFamily: uSerif, fontWeight: 600, fontSize: 28, color: '#5d564b', letterSpacing: 2, textTransform: 'uppercase'}}>{h.date}</div>
            </div>
            {h.kicker ? <div style={{fontFamily: uSerif, fontWeight: 700, fontSize: 28, letterSpacing: 4, textTransform: 'uppercase', color: look.accent1, marginBottom: 12}}>{h.kicker}</div> : null}
            <div style={{fontFamily: uSerif, fontWeight: 900, fontSize: size, lineHeight: 1.12, color: '#171412', letterSpacing: -0.5}}>
              <Marked text={h.headline || ''} marks={h.highlight} at={at} color={col} block={h.color === 'red'} />
            </div>
            {h.deck ? <div style={{fontFamily: uSerif, fontWeight: 400, fontSize: 36, lineHeight: 1.3, color: '#4a443b', marginTop: 20}}>{h.deck}</div> : null}
          </>
        )}
      </div>
      {/* the outlet and date in a tag attached to the item's bottom left (rule 6.2.2) */}
      <div style={{display: 'inline-block', fontFamily: uType, fontSize: 28, lineHeight: '40px', height: 40, padding: '0 14px', color: '#f3eee3', background: '#171412', marginTop: -6, marginLeft: 22, position: 'relative', zIndex: 3, opacity: interpolate(f, [start + 8, start + 14], [0, 1], CL), whiteSpace: 'nowrap'}}>
        {fitLine([h.outlet || h.masthead, h.date].filter(Boolean).join(', ') + (h.image || h.typeset_note === false ? '' : ' · headline as published'), 60)}
      </div>
    </div>
  );
};
export const Headline: React.FC<SP> = ({d, len, at, theme}) => {
  const look = lookOf(theme);
  const items: any[] = d.items || [d];
  // cue frames: one per card for a stack; for a single card the cues drive its highlights
  const cardAt = items.length > 1 ? starts(at, items.length, len, 0) : [0];
  return (
    <Paper look={look}>
      {items.map((h, k) => {
        const nm = (h.highlight || h.boxes || []).length;
        const hat = items.length > 1 ? Array.from({length: nm}, (_, j) => cardAt[k] + 14 + j * 14) : starts(at, nm, len, 16);
        return <HeadCard key={k} h={h} look={look} start={cardAt[k]} at={hat} k={k} n={items.length} len={len} />;
      })}
    </Paper>
  );
};

// ---------------------------------------------------------------- 4. real page: establish, read, lift, or a headline capture
// Rules 6.1 and 6.2. A page is never a small tilted sheet in a black frame any more. On the theme desk it is one of:
//   establish  the whole page, as large as the frame allows (760 px high at most), straight, with a paper tag naming it.
//              Used when nothing is marked, or with "mode": "establish".
//   read       a flat crop of the page in which the marked line is at least 36 px type: the full width of the page when
//              that fits the frame, else a strip around the marked words (torn where it is cut). The crop moves from mark to mark.
//   lift       the page stays at establish size as the proof, and the marked sentence is typeset large (48 to 64 px) on a
//              strip joined to its place by a drawn line. Used when the page's own line cannot be made readable (most
//              filings) and the words are known: "lift": "exact words" (or a list, one per highlight), or `lifts` filled
//              by tools/longform.py from the capture's notes.
//   headline   a web capture ("as": "headline", set by tools/longform.py for files under headlines/): 1100 to 1500 px wide,
//              on the desk, the outlet and date in a tag attached to its bottom left.
// "mode": "tilt" | "scroll" of older scripts are accepted and mean "let the engine choose"; text is never shown in perspective.
const pageMark = (h: any, k: number, L: number, T: number, Wd: number, Hd: number, s: number, p: number, look: Look, PW: number, PH: number): React.ReactNode => {
  const col = h.color === 'red' ? look.accent1 : h.color === 'green' ? '#58b368' : h.color === 'blue' ? '#5aa2e0' : h.color === 'orange' ? '#f08a3c' : h.color && h.color !== 'yellow' ? h.color : look.accent2;
  // hand-made marks: a loop, a bar or an underline drawn with a slightly unsteady hand, or a real highlighter pass
  const svg = (el: React.ReactNode) => <svg key={k} width={PW} height={PH} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>{el}</svg>;
  const sw = Math.max(4, Math.min(9, Hd * 0.16));
  if (h.kind === 'oval') return svg(<Draw d={loop(L + Wd / 2, T + Hd / 2, Wd / 2 + Hd * 0.5, Hd / 2 + Hd * 0.4, `o${k}`)} start={s} frames={14} color={look.accent1} width={sw} />);
  if (h.kind === 'bar') return svg(<Draw d={wobbly(L - 20, T - 2, L - 20, T + Hd + 2, `b${k}`, 2)} start={s} frames={12} color={look.accent1} width={sw + 3} />);
  if (h.kind === 'underline') return svg(<Draw d={wobbly(L - 2, T + Hd + 5, L + Wd + 4, T + Hd + 3, `u${k}`, 2.2)} start={s} frames={13} color={look.accent1} width={sw} />);
  return <MarkerStroke key={k} w={Wd + 10} h={Hd * 1.34} color={col} seed={`pg${k}`} reveal={p} style={{left: L - 5, top: T - Hd * 0.17, opacity: 0.9}} />;
};
/** A paper tag attached to an item: what it is and its date, 28 px typewriter. */
const PaperTag: React.FC<{text: string; left: number; top: number; start?: number; max?: number}> = ({text, left, top, start = 8, max = 60}) => {
  const f = useCurrentFrame(); const stage = React.useContext(StageCtx);
  const t = fitLine(text, max);
  if (!t || stage.short) return null;
  return <div style={{position: 'absolute', left, top, height: 42, boxSizing: 'border-box', fontFamily: uType, fontSize: 28, lineHeight: '44px', padding: '0 14px', color: '#f3eee3', background: '#171412', whiteSpace: 'nowrap', zIndex: 4,
    transform: `rotate(-0.6deg) scale(${interpolate(f, [start, start + 5], [1.2, 1], CL)})`, transformOrigin: '0 50%', opacity: interpolate(f, [start, start + 4], [0, 1], CL), boxShadow: '0 6px 14px rgba(30,22,8,0.3)'}}>{t}</div>;
};
export const pageLifts = (d: any): {text: string; hl: number[]}[] => {
  const n = (d.highlights || []).length;
  if (Array.isArray(d.lifts) && d.lifts.length) return d.lifts.filter((l: any) => l && l.text).map((l: any) => ({text: String(l.text), hl: Array.isArray(l.hl) && l.hl.length ? l.hl : [0]}));
  if (Array.isArray(d.lift)) return d.lift.filter(Boolean).map((t: string, k: number) => ({text: String(t), hl: [Math.min(k, Math.max(0, n - 1))]}));
  if (d.lift) return [{text: String(d.lift), hl: n ? Array.from({length: n}, (_, k) => k) : [0]}];
  return [];
};
/** Which of the four ways a page is shown, and the width at which its marked line would be readable. */
export const pageMode = (d: any, maxW = 1640) => {
  const hs: any[] = (d.highlights || []).filter((h: any) => h && h.box);
  const ratio = (d.h || 1400) / (d.w || 1000);
  const minH = hs.length ? Math.min(...hs.map((h) => h.box[3])) : 0;
  const need = minH ? 46 / (minH * ratio) : 0;   // the page width at which the marked line box is 46 px (36 px type)
  const lifts = pageLifts(d);
  const mode = d.as === 'headline' ? 'headline' : !hs.length || d.mode === 'establish' ? 'establish' : lifts.length && (d.lift || d.mode === 'lift' || need > maxW) ? 'lift' : 'read';
  return {mode, need, ratio, hs, lifts};
};
export const Page: React.FC<SP> = ({d, len, at, theme}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const look = lookOf(theme);
  const {mode, need, ratio, hs, lifts} = pageMode(d);
  const hat = starts(at, Math.max(1, hs.length), len, 16);
  const image = src(d.image || (d.images && d.images[0]));
  const tag = sourceText(d);
  const drift = 1 + (f / fps) * 0.004;
  const AREA = {top: 124, h: 760};   // the page lives between the source band and the caption band
  const marks = (PW: number, PH: number) => hs.map((h, k) => {
    const [x, y, w, hh] = h.box; const s = hat[k] + (mode === 'read' ? 8 : 2);
    return pageMark(h, k, x * PW, y * PH, w * PW, hh * PH, s, interpolate(f, [s, s + 12], [0, 1], {...CL, easing: Easing.out(Easing.quad)}), look, PW, PH);
  });

  if (d.mode === 'screen') {
    // the real page as it looks on a monitor (nothing on the page is changed): a close, slightly turned view
    const W = 1700; const H = W * ratio; const top = (1080 - H) / 2 + 10; const left = (1920 - W) / 2 - 20;
    const push = 1.06 + (f / fps) * 0.05; const pan = -f * 0.4;
    const layer = (dx: number, tint: string, blend: any, o: number) => <div style={{position: 'absolute', left: left + dx, top, width: W, height: H, mixBlendMode: blend, opacity: o}}>
      <Img src={image} style={{width: W, height: H, display: 'block'}} /><div style={{position: 'absolute', inset: 0, background: tint, mixBlendMode: 'multiply'}} /></div>;
    const cx = interpolate(f, [0, Math.max(12, len * 0.6)], [1500, 1180], {...CL, easing: Easing.out(Easing.cubic)}), cy = interpolate(f, [0, Math.max(12, len * 0.6)], [900, 650], {...CL, easing: Easing.out(Easing.cubic)});
    return (
      <AbsoluteFill style={{background: '#05070a', overflow: 'hidden'}}>
        <AbsoluteFill style={{transform: `perspective(1600px) rotateY(-7deg) rotateX(2deg) scale(${push}) translateX(${pan}px)`, transformOrigin: '40% 50%'}}>
          <div style={{position: 'absolute', left: left - 400, top: top - 300, width: W + 800, height: H + 600, background: '#f4f6f8'}} />
          {layer(0, 'transparent', 'normal', 1)}
          {layer(-3, '#ff3b3b', 'multiply', 0.3)}
          {layer(3, '#33d6ff', 'multiply', 0.3)}
          <svg width={44} height={60} viewBox="0 0 22 30" style={{position: 'absolute', left: cx, top: cy, filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.5))'}}><path d="M1 1 L1 23 L7 18 L11 28 L15 26 L11 17 L19 17 Z" fill="#111" stroke="#fff" strokeWidth={1.6} /></svg>
        </AbsoluteFill>
        <AbsoluteFill style={{backgroundImage: 'repeating-linear-gradient(90deg, rgba(255,0,0,0.10) 0 1px, rgba(0,255,0,0.08) 1px 2px, rgba(0,0,255,0.10) 2px 3px), repeating-linear-gradient(0deg, rgba(0,0,0,0.22) 0 1px, rgba(0,0,0,0) 1px 3px)', mixBlendMode: 'multiply'}} />
        <AbsoluteFill style={{background: `linear-gradient(to bottom, rgba(255,255,255,0) ${(f * 2.2) % 120 - 12}%, rgba(255,255,255,0.07) ${(f * 2.2) % 120 - 6}%, rgba(255,255,255,0) ${(f * 2.2) % 120}%)`}} />
        <AbsoluteFill style={{background: 'radial-gradient(ellipse 75% 70% at 50% 50%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.78) 100%)'}} />
        <Credit text={tag} side="left" light={false} />
      </AbsoluteFill>
    );
  }

  if (mode === 'headline') {
    const W = Math.min(1500, Math.max(1100, d.w || 1300)); const full = W * ratio; const H = Math.min(full, 700);
    const top = 150 + (700 - H) / 2; const left = (1920 - W) / 2;
    const offY = hs.length ? Math.max(0, Math.min(full - H, (hs[0].box[1] + hs[0].box[3] / 2) * full - H * 0.5)) : 0;
    const pl = usePlace(0, -0.7, {from: 4});
    return (
      <Paper look={look}>
        <div style={{position: 'absolute', left, top, width: W, height: H + 30, transform: `${pl.transform} scale(${drift})`, transformOrigin: '50% 50%', opacity: pl.opacity}}>
          <div style={{position: 'absolute', left: 0, top: 0, width: W, height: H, overflow: 'hidden', background: '#fff', boxShadow: '0 8px 24px rgba(30,22,8,0.25), 0 0 0 1px rgba(0,0,0,0.08)'}}>
            <div style={{position: 'absolute', left: 0, top: -offY, width: W, height: full}}>
              <Img src={image} style={{width: W, height: full, display: 'block'}} />
              {marks(W, full)}
            </div>
          </div>
          <Tape x={90} y={2} rot={-5} start={7} seed="hdl" />
          <PaperTag text={[cleanCredit(d.outlet || d.source), d.date].filter(Boolean).join(', ')} left={26} top={H - 14} start={9} />
        </div>
      </Paper>
    );
  }

  if (mode === 'read') {
    // the page at the width where the marked line is readable; a strip of it when the page is too wide or too tall
    const base = Math.min(1640, AREA.h / ratio);
    const PW = Math.min(3600, Math.max(need, Math.min(base, 1100)));
    const PH = PW * ratio;
    const VW = Math.min(PW, 1640), VH = Math.min(PH, 640);
    const view = (k: number) => { const b = hs[k].box; return {x: Math.max(0, Math.min(PW - VW, (b[0] + b[2] / 2) * PW - VW / 2)), y: Math.max(0, Math.min(PH - VH, (b[1] + b[3] / 2) * PH - VH * 0.45))}; };
    let i = 0; for (let k = 0; k < hs.length; k++) if (f >= hat[k] - 10) i = k;
    const a = view(Math.max(0, i - 1)), b = view(i);
    const t = i > 0 ? interpolate(f, [hat[i] - 10, hat[i] + 6], [0, 1], {...CL, easing: Easing.inOut(Easing.cubic)}) : 1;
    const vx = a.x + (b.x - a.x) * t, vy = a.y + (b.y - a.y) * t;
    const cutSides = `${vy > 2 ? 't' : ''}${vy < PH - VH - 2 ? 'b' : ''}${vx > 2 ? 'l' : ''}${vx < PW - VW - 2 ? 'r' : ''}`;
    const left = (1920 - VW) / 2, top = AREA.top + (AREA.h - VH) / 2;
    const pl = usePlace(0, 0, {from: 2.5, lift: 40});
    return (
      <Paper look={look}>
        <div style={{position: 'absolute', left, top, width: VW, height: VH, transform: `${pl.transform} scale(${drift})`, opacity: pl.opacity, filter: 'drop-shadow(0 8px 12px rgba(30,22,8,0.25))'}}>
          <div style={{position: 'absolute', inset: 0, overflow: 'hidden', background: '#fff', clipPath: cutSides ? torn(`rd${d.image}`, cutSides, 1.1, 40) : undefined}}>
            <div style={{position: 'absolute', left: -vx, top: -vy, width: PW, height: PH}}>
              <Img src={image} style={{width: PW, height: PH, display: 'block'}} />
              {marks(PW, PH)}
            </div>
          </div>
        </div>
        <Credit text={tag} side="left" light={!look.dark} />
      </Paper>
    );
  }

  // establish and lift: the whole page (or its band) as large as the area allows
  const PW = Math.min(1500, AREA.h / ratio), PH = PW * ratio;
  const side = mode === 'lift' && PW <= 800;                    // a narrow page stands left, its lifted lines beside it
  const left = side ? 150 : (1920 - PW) / 2, top = AREA.top + (AREA.h - PH) / 2;
  const rot = mode === 'lift' ? 0 : -0.9;
  const pl = usePlace(0, rot, {from: 3, lift: 46});
  const firstLift = lifts.length ? hat[lifts[0].hl[0]] ?? 16 : 0;
  // the strips: each lifted line on its cue, stacked; beside a narrow page, else over the page away from the marked line
  const colL = side ? left + PW + 90 : 340, colW = side ? 1824 - colL : 1240;
  const sizeOf = (t: string) => (t.length > 130 ? 48 : t.length > 70 ? 56 : 64);
  const hOf = (t: string) => { const sz = sizeOf(t); const per = Math.max(8, Math.floor((colW - 160) / (sz * 0.6))); return Math.ceil((t.length + 2) / per) * sz * 1.25 + 48; };
  const hsum = lifts.reduce((n, l) => n + hOf(l.text) + 22, -22);
  const markY = lifts.length ? top + (hs[lifts[0].hl[0]]?.box[1] ?? 0.5) * PH : 0;
  const stackTop = side ? Math.max(AREA.top, AREA.top + (AREA.h - hsum) / 2) : markY < AREA.top + AREA.h * 0.45 ? Math.min(AREA.top + AREA.h - hsum, markY + 110) : Math.max(AREA.top, markY - 70 - hsum);
  let yy = stackTop;
  return (
    <Paper look={look}>
      <div style={{position: 'absolute', left, top, width: PW, height: PH, transform: `${pl.transform} scale(${mode === 'lift' ? 1 : drift})`, opacity: pl.opacity, boxShadow: '0 8px 24px rgba(30,22,8,0.25)', background: '#fff'}}>
        <Img src={image} style={{width: PW, height: PH, display: 'block'}} />
        {marks(PW, PH)}
        {mode === 'lift' ? <AbsoluteFill style={{background: look.bg, opacity: interpolate(f, [firstLift + 6, firstLift + 16], [0, side ? 0.12 : 0.42], CL)}} /> : null}
      </div>
      {mode === 'lift' ? lifts.map((l, j) => {
        const k0 = l.hl[0]; const b = hs[k0]?.box || [0.3, 0.5, 0.2, 0.02]; const s0 = (hat[k0] ?? 16) + 10;
        const sz = sizeOf(l.text); const h = hOf(l.text); const y = yy; yy += h + 22;
        const e = spring({frame: f - s0, fps, config: {damping: 16, stiffness: 150}});
        const mx = left + (b[0] + b[2] / 2) * PW, my = top + (b[1] + b[3]) * PH;
        const ex = side ? colL - 6 : Math.max(colL + 60, Math.min(colL + colW - 60, mx)), ey = side ? y + h / 2 : y > my ? y - 4 : y + h + 4;
        const w = interpolate(f, [s0 + 8, s0 + 22], [0, 100], {...CL, easing: Easing.out(Easing.quad)});
        return <React.Fragment key={j}>
          <svg width={1920} height={1080} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', zIndex: 3}}>
            <Draw d={wobbly(mx, my + 4, ex, ey, `lf${j}`, 2, 10)} start={s0 - 4} frames={10} color={look.accent1} width={4} />
            {f >= s0 - 4 ? <circle cx={mx} cy={my + 4} r={7} fill={look.accent1} /> : null}
          </svg>
          {f >= s0 ? <div style={{position: 'absolute', left: colL, top: y, width: colW, zIndex: 4, display: 'flex', justifyContent: side ? 'flex-start' : 'center', opacity: Math.min(1, e * 2), transform: `translateY(${(1 - e) * 26}px)`}}>
            <div style={{background: '#fbf8f0', boxShadow: '0 16px 40px rgba(30,22,8,0.3), 0 0 0 1px rgba(0,0,0,0.08)', padding: '20px 38px 24px', fontFamily: uSerif, fontWeight: 700, fontSize: sz, lineHeight: 1.25, color: '#171412', maxWidth: colW - 76, textWrap: 'balance' as any}}>
              <span style={{backgroundImage: `linear-gradient(${look.accent2}, ${look.accent2})`, backgroundRepeat: 'no-repeat', backgroundSize: `${w}% 0.34em`, backgroundPosition: '0 92%', boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone'} as React.CSSProperties}>{noWidow(`\u201c${curly(l.text).replace(/^[\u201c\u201d]+|[\u201c\u201d]+$/g, '')}\u201d`)}</span>
            </div>
          </div> : null}
        </React.Fragment>;
      }) : null}
      {mode === 'establish' && tag ? <PaperTag text={tag} left={left + 24} top={top + PH - 22} start={9} /> : <Credit text={tag} side="left" light={!look.dark} />}
    </Paper>
  );
};

// ---------------------------------------------------------------- 5 + 6. cut-out portrait with halo or badge, and name card
const cutFilter = (bw: boolean, b = 5) => `${bw ? 'grayscale(1) contrast(1.2) ' : ''}drop-shadow(${b}px 0 0 #fff) drop-shadow(-${b}px 0 0 #fff) drop-shadow(0 ${b}px 0 #fff) drop-shadow(0 -${b}px 0 #fff) drop-shadow(0 14px 18px rgba(40,30,10,0.35))`;
export const NameCard: React.FC<{name: string; lines?: string[]; start: number; lineAt?: number[]; look: Look; align?: 'left' | 'right'}> = ({name, lines = [], start, lineAt = [], look, align = 'left'}) => {
  const f = useCurrentFrame();
  const w = interpolate(f, [start, start + 9], [0, 100], {...CL, easing: Easing.out(Easing.cubic)});
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: align === 'left' ? 'flex-start' : 'flex-end', gap: 14}}>
      <div style={{clipPath: `inset(-20% ${align === 'left' ? 100 - w : -4}% -20% ${align === 'left' ? -4 : 100 - w}%)`, backgroundImage: markerBg(look.accent2, name), backgroundSize: '100% 100%', backgroundRepeat: 'no-repeat', padding: '14px 34px 10px', fontFamily: uCond, fontSize: name.length > 18 ? 80 : 104, lineHeight: 1.08,
        color: look.hiText, textTransform: 'uppercase', letterSpacing: 2, maxWidth: 860, transform: 'rotate(-1.2deg)', transformOrigin: align === 'left' ? '0 50%' : '100% 50%'}}>{name}</div>
      {lines.map((l, k) => {
        const s = lineAt[k] ?? start + 12 + k * 14;
        return <div key={k} style={{fontFamily: uSerif, fontWeight: 600, fontSize: 38, lineHeight: 1.2, color: look.ink, maxWidth: 760, textAlign: align, opacity: interpolate(f, [s, s + 8], [0, 1], CL), transform: `translateY(${interpolate(f, [s, s + 8], [14, 0], CL)}px)`}}>{l}</div>;
      })}
    </div>
  );
};
export const CutoutCard: React.FC<SP> = ({d, len, at, theme}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const look = lookOf(theme);
  const right = d.side === 'right';
  const lines: string[] = d.lines || [];
  const lat = starts(at, lines.length + 1, len, 0); // cue 0 = the name, then one per line
  const nameAt = Math.max(10, lat[0] || 0);
  if (d.style === 'badge') {
    const g = spring({frame: f - 2, fps, config: {damping: 13, stiffness: 120}, durationInFrames: 22}); // ring to ball to picture in about 0.7 s
    const R = 190;
    return (
      <Paper look={look}>
        <div style={{position: 'absolute', left: right ? 1180 : 360, top: 190, width: R * 2, height: R * 2, borderRadius: R, border: `12px solid ${d.color || look.accent1}`, transform: `scale(${g})`, overflow: 'hidden', background: look.accent2, boxShadow: '0 20px 40px rgba(40,30,10,0.3)'}}>
          {d.img ? <Img src={src(d.img)} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 18%', filter: 'grayscale(1) contrast(1.15)', opacity: interpolate(g, [0.6, 1], [0, 1], CL)}} /> : null}
        </div>
        <div style={{position: 'absolute', left: right ? 1180 - 60 : 360 - 60, top: 190 + R * 2 + 26, width: R * 2 + 120, textAlign: 'center', opacity: interpolate(f, [nameAt, nameAt + 8], [0, 1], CL)}}>
          <span style={{display: 'inline-block', background: '#171412', color: '#fff', fontFamily: uSerif, fontWeight: 700, fontSize: 38, letterSpacing: 2, textTransform: 'uppercase', padding: '8px 22px'}}>{d.name}</span>
        </div>
        <div style={{position: 'absolute', left: right ? 200 : 900, top: 250, width: 800}}>
          {lines.map((l, k) => { const s = lat[k + 1] ?? nameAt + 14 + k * 14; return <div key={k} style={{fontFamily: uSerif, fontWeight: 600, fontSize: 44, lineHeight: 1.25, color: look.ink, marginBottom: 20, opacity: interpolate(f, [s, s + 8], [0, 1], CL), transform: `translateX(${interpolate(f, [s, s + 8], [right ? -24 : 24, 0], CL)}px)`}}>{l}</div>; })}
        </div>
        <SourceLine text={d.credit || sourceText(d)} look={look} type max={44} style={{left: right ? 1180 - 220 : 360 - 220, width: R * 2 + 440, textAlign: 'center', top: 190 + R * 2 + 100}} />
      </Paper>
    );
  }
  const slide = spring({frame: f, fps, config: {damping: 13, stiffness: 120, mass: 0.8}});
  const landed = Math.min(1, Math.max(0, slide));
  const H = 650; const px = right ? 1110 : 130; const BASE = 852;   // the credit sits under the cut-out, above the caption band
  const halo = spring({frame: f - 6, fps, config: {damping: 14}});
  return (
    <Paper look={look}>
      {/* the brand's highlighter block behind the head, drawn live (the same shape as the channel mark) */}
      <MarkerStroke w={600} h={470} color={look.accent2} seed={`halo${d.name}`} reveal={Math.min(1, halo)} style={{left: px + 40, top: 210, transform: 'rotate(-4deg)', mixBlendMode: look.dark ? 'normal' : 'multiply'}} />
      <div style={{position: 'absolute', left: px, top: BASE - H, width: 680, height: H, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', transform: `translateX(${(1 - slide) * (right ? 700 : -700)}px) rotate(${(1 - slide) * (right ? 5 : -5)}deg) scale(${1 + (f / fps) * 0.006})`, transformOrigin: '50% 100%'}}>
        {d.img ? <Img src={src(d.img)} style={{maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', filter: `${cutFilter(d.bw !== false)} drop-shadow(${(1 - landed) * (right ? -30 : 30) + 6}px ${8 + (1 - landed) * 22}px ${4 + (1 - landed) * 18}px rgba(30,22,8,0.28))`}} /> : null}
      </div>
      <div style={{position: 'absolute', left: 96, right: 96, top: BASE, height: 4, background: look.rule}} />
      <div style={{position: 'absolute', left: right ? 150 : 900, top: 260, width: 870}}><NameCard name={d.name} lines={lines} start={nameAt} lineAt={lat.slice(1)} look={look} align={right ? 'right' : 'left'} /></div>
      <SourceLine text={d.credit || sourceText(d)} look={look} type max={40} style={{left: px, top: BASE + 10, textAlign: 'center', width: 680}} />
    </Paper>
  );
};

// ---------------------------------------------------------------- 7. sourced quote
export const QuoteCard: React.FC<SP> = ({d, len, at, theme}) => {
  const f = useCurrentFrame();
  const look = lookOf(theme);
  const marks: string[] = d.highlight || [];
  const mat = starts(at, Math.max(1, marks.length), len, 22);
  const bar = interpolate(f, [2, 14], [0, 1], {...CL, easing: Easing.out(Easing.cubic)});
  const text: string = String(d.text || '').replace(/^[\u201c"]+|[\u201d"]+$/g, '');
  const nw = text.split(/\s+/).filter(Boolean).length;
  const size = nw <= 12 ? 84 : nw <= 22 ? 64 : nw <= 34 ? 56 : 48;   // rule 6.3.2: a short quote fills the card
  const hasP = !!d.portrait;
  // the date is printed once: a year is added only when the source line carries no date of its own (rule 6.3.4)
  const srcT = cleanCredit(d.source); const yr = String(d.year || d.date || '');
  const source = [srcT, yr && !srcT.includes(yr) && !/\b(19|20)\d\d\b/.test(srcT) ? yr : ''].filter(Boolean).join(', ');
  return (
    <Paper look={look}>
      <div style={{position: 'absolute', left: 96, top: 130, width: hasP ? 1200 : 1640, height: 740, display: 'flex', alignItems: 'center'}}>
        <div style={{position: 'relative', paddingLeft: 54}}>
          <div style={{position: 'absolute', left: 0, top: 0, width: 14, height: `${bar * 100}%`, background: look.accent1}} />
          {/* the quote marks are part of the text, glued to its first and last word; a long quote shrinks to the card, never past it */}
          <Fit w={(hasP ? 1200 : 1640) - 54} maxH={hasP ? 560 : 580} min={0.6}>
            <div style={{fontFamily: uSerif, fontWeight: 700, fontSize: size, lineHeight: 1.25, color: look.ink, opacity: interpolate(f, [6, 14], [0, 1], CL), textWrap: 'balance' as any}}>
              <Marked text={text} marks={marks} at={mat} color={look.accent2} open={'\u201c'} close={'\u201d'} />
            </div>
          </Fit>
          <div style={{marginTop: 24, opacity: interpolate(f, [16, 24], [0, 1], CL)}}>
            <div style={{fontFamily: uSerif, fontWeight: 900, fontSize: 36, color: look.ink, textTransform: 'uppercase', letterSpacing: 2.5}}>{d.speaker}{d.role ? <span style={{fontWeight: 400, textTransform: 'none', letterSpacing: 0, fontSize: 36, color: look.soft}}>, {d.role}</span> : null}</div>
            {source ? <div style={{fontFamily: uSerif, fontStyle: 'italic', fontSize: 28, lineHeight: 1.25, color: look.soft, marginTop: 8, maxWidth: 1000, textWrap: 'balance' as any}}>Source: {glueSource(sourceFit(source, 60).text)}</div> : null}
          </div>
        </div>
      </div>
      {hasP ? (
        <div style={{position: 'absolute', right: 110, top: 260, width: 430, height: 480, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', opacity: interpolate(f, [4, 14], [0, 1], CL), transform: `translateX(${interpolate(f, [4, 16], [60, 0], CL)}px)`}}>
          <Img src={src(d.portrait)} style={{maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', filter: `grayscale(1) contrast(1.2) drop-shadow(9px 7px 0 ${look.accent2}) drop-shadow(0 12px 16px rgba(40,30,10,0.3))`}} />
        </div>
      ) : null}
      {d.as_reported ? <Stamp text="As reported" start={24} color={look.accent1} size={36} rot={-4} onDark={look.dark} style={{right: 110, top: 70}} /> : null}
    </Paper>
  );
};

// ---------------------------------------------------------------- 8. real social post shown as a card
export const PostCard: React.FC<SP> = ({d, len, at, theme}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const look = lookOf(theme);
  const pl = usePlace(0, -0.8, {from: -5});
  const marks: string[] = d.highlight || [];
  const mat = starts(at, Math.max(1, marks.length), len, 24);
  const W = 1040;
  return (
    <Paper look={look}>
      <div style={{position: 'absolute', left: (1920 - W) / 2, top: d.image ? 110 : 170, width: W, transformOrigin: '50% 0%', transform: `${pl.transform} scale(${(d.image ? 1 : 1.32) * (1 + (f / fps) * 0.008)})`, opacity: pl.opacity}}>
        <div style={{position: 'absolute', left: 0, right: 0, top: 0, zIndex: 2}}><Tape x="50%" y={2} rot={-3} start={8} seed="post" w={190} /></div>
        <div style={{background: '#fff', borderRadius: 26, boxShadow: `${pl.shadow}, 0 0 0 1px rgba(0,0,0,0.08)`, padding: d.image ? 0 : '38px 46px 34px', overflow: 'hidden'}}>
          {d.image ? <Img src={src(d.image)} style={{width: '100%', display: 'block', maxHeight: 640, objectFit: 'contain', background: '#fff'}} /> : (
            <>
              <div style={{display: 'flex', alignItems: 'center', gap: 20, marginBottom: 24}}>
                <div style={{width: 84, height: 84, borderRadius: 42, background: '#171412', color: '#fff', fontFamily: uSerif, fontWeight: 900, fontSize: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden'}}>
                  {d.avatar ? <Img src={src(d.avatar)} style={{width: '100%', height: '100%', objectFit: 'cover'}} /> : (d.name || d.handle || '?').replace('@', '').slice(0, 1).toUpperCase()}</div>
                <div><div style={{fontFamily: uSerif, fontWeight: 900, fontSize: 36, color: '#171412'}}>{d.name || d.handle}</div>
                  <div style={{fontFamily: uSerif, fontSize: 28, color: '#6d665b'}}>{d.handle}{d.platform ? ` · ${d.platform}` : ''}</div></div>
              </div>
              <div style={{fontFamily: uSerif, fontWeight: 400, fontSize: d.text.length > 200 ? 38 : 46, lineHeight: 1.32, color: '#171412'}}><Marked text={d.text} marks={marks} at={mat} color={look.accent2} /></div>
              <div style={{fontFamily: uSerif, fontSize: 26, color: '#6d665b', marginTop: 24, borderTop: '1px solid #ddd6c8', paddingTop: 16}}>{d.date}</div>
            </>
          )}
        </div>
        <div style={{fontFamily: uSerif, fontStyle: 'italic', fontSize: 26, color: look.soft, marginTop: 14, textAlign: 'center'}}>{d.source || `Public post by ${d.handle}${d.platform ? ` on ${d.platform}` : ''}, ${d.date}`}{d.image ? '' : ' · text as posted'}</div>
      </div>
    </Paper>
  );
};

// ---------------------------------------------------------------- word card (list engine, statement lines) on a dark textured card
export const WordCard: React.FC<SP> = ({d, len, theme}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const look = lookOf({...theme, paper: 'black'});
  const s = spring({frame: f, fps, config: {damping: 11, stiffness: 210}});
  const text: string = d.text || '';
  const size = text.length > 26 ? 130 : text.length > 12 ? 190 : 270;
  return (
    <Paper look={look}>
      <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', paddingBottom: 150}}>
        {d.kicker ? <div style={{fontFamily: uSerif, fontStyle: 'italic', fontSize: 40, color: look.soft, marginBottom: 14}}>{d.kicker}</div> : null}
        <div style={{fontFamily: uCond, fontSize: size, lineHeight: 1, color: d.accent === false ? look.ink : look.accent2, textTransform: 'uppercase', letterSpacing: 4, textAlign: 'center', maxWidth: 1640, transform: `scale(${interpolate(s, [0, 1], [1.35, 1])})`, opacity: Math.min(1, s * 2)}}>{text}</div>
        <div style={{width: interpolate(f, [4, 16], [0, 360], CL), height: 8, background: look.accent1, marginTop: 26}} />
      </AbsoluteFill>
      <AbsoluteFill style={{background: '#fff', opacity: interpolate(f, [0, 4], [0.5, 0], CL)}} />
    </Paper>
  );
};
