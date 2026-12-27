// Your Channel story kinds (owner's notes on the second video, 2026-12-24: text "too big and with a patch", "put it
// behind the image and integrate it", "as much video as you can", "a different reveal in every video").
//   bleed        a real clip or still over the whole frame, no window, a few words set INTO the picture (no box, no strip)
//   behindtext   a still with depth: the photo, a huge word or number, then the cut-out subject, so the word passes behind
//   InNumber / InStatement   `"style": "inpicture"` of bignumber and statement: the value or line over a dimmed full-frame photo
//   reveal       the title / closing reveal in one of five styles (depth, press, redact, board, split); latetitle takes
//                the same `style`. The sixth, "assemble", is CollageAssemble.tsx.
// Text here is white or the look's highlight colour with a soft shadow and, only where it stands, a gentle dark gradient.
// The source sits small (22 px) at the bottom left, right of the corner mark and under the caption line.
// tools/longform.py stages the files and gives `box` (where the huge word sits; its legibility check uses the same box)
// and `title_frame` (the frame a reveal lands on). Second Channel does not use this file.
import React from 'react';
import {AbsoluteFill, Img, OffthreadVideo, interpolate, interpolateColors, spring, useCurrentFrame, useVideoConfig, Easing, random} from 'remotion';
import {uSerif, uCond, uType, uDisplay} from './longformFonts';
import {CL, SP, Paper, Grain, Photo, lookOf, src, sourceText, fitLine, focusCss, curly, noWidow, Look, StageCtx, SourceLine, Credit} from './Collage';
import {fit, Words} from './CollageCards';
import {Draw, wobbly, usePlace, thud} from './CollageKit';

export const REVEAL_STYLES = ['depth', 'press', 'redact', 'board', 'split'];
/** The frame the title lands on in each style (tools/longform.py REVEAL_LAND holds the same numbers). */
export const REVEAL_LAND: Record<string, number> = {depth: 62, press: 58, redact: 64, board: 70, split: 50};

const eo = (f: number, a: number, b: number) => interpolate(f, [a, b], [0, 1], {...CL, easing: Easing.out(Easing.cubic)});
const eio = (f: number, a: number, b: number) => interpolate(f, [a, b], [0, 1], {...CL, easing: Easing.inOut(Easing.cubic)});
const SOFT = '0 2px 16px rgba(0,0,0,0.72), 0 1px 3px rgba(0,0,0,0.55)';
const DEEP = '0 6px 44px rgba(0,0,0,0.6), 0 2px 6px rgba(0,0,0,0.45)';
const black = (theme: any) => lookOf({...theme, paper: 'black'});

/** The source of a full-frame picture, set into it: one small line at the bottom left (or right), no plate. */
export const InSource: React.FC<{text?: string; start?: number; right?: boolean}> = ({text, start = 6, right}) => {
  const f = useCurrentFrame(); const stage = React.useContext(StageCtx);
  const t = fitLine(text, 92);
  if (!t || stage.short) return null;
  return <div style={{position: 'absolute', left: right ? undefined : 148, right: right ? 96 : undefined, bottom: 28, fontFamily: uType, fontSize: 22, lineHeight: '26px', letterSpacing: 0.4, color: '#ffffff',
    textShadow: '0 1px 8px rgba(0,0,0,0.9), 0 0 2px rgba(0,0,0,0.8)', whiteSpace: 'nowrap', opacity: 0.88 * eo(f, start, start + 10), zIndex: 6}}>{t}</div>;
};
/** "Source, date" as one line. */
const srcDate = (d: any) => d.credit && !d.source ? d.credit : sourceText(d);

/** Text that fades and tracks in: a 12 px rise and the letter-spacing settling. */
const TrackIn: React.FC<{start: number; track?: number; style?: React.CSSProperties; children?: React.ReactNode}> = ({start, track = 0, style, children}) => {
  const f = useCurrentFrame();
  const e = eo(f, start, start + 16);
  return <div style={{...style, opacity: interpolate(f, [start, start + 10], [0, 1], CL), transform: `translateY(${(1 - e) * 12}px)`, letterSpacing: `${(track + (1 - e) * 0.05).toFixed(4)}em`}}>{children}</div>;
};
/** A line with some phrases in the highlight colour (the colour only: no block, no stroke). `at` = the frame each turns. */
const Tinted: React.FC<{text: string; marks?: string[]; color: string; base?: string; at?: number[]}> = ({text, marks = [], color, base = '#ffffff', at = []}) => {
  const f = useCurrentFrame();
  const t = curly(text); const ms = marks.map((m) => curly(m || '')).filter(Boolean);
  if (!ms.length) return <>{noWidow(t)}</>;
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = t.split(new RegExp(`(${ms.map(esc).join('|')})`, 'i')).filter((x) => x !== '');
  return <>{parts.map((p, i) => { const k = ms.findIndex((m) => m.toLowerCase() === p.toLowerCase());
    if (k < 0) return <span key={i}>{p}</span>;
    const a = at[k] ?? 0;
    return <span key={i} style={{color: interpolateColors(Math.max(a, Math.min(a + 8, f)), [a, a + 8], [base, color])}}>{p}</span>; })}</>;
};

// ---------------------------------------------------------------- bleed: the picture is the frame
const PLACES: Record<string, {box: React.CSSProperties; grad: string; align: 'left' | 'right' | 'center'}> = {
  'lower-left': {box: {left: 96, bottom: 214, alignItems: 'flex-start'}, align: 'left', grad: 'radial-gradient(ellipse 66% 62% at 6% 84%, rgba(0,0,0,0.62), rgba(0,0,0,0.26) 46%, rgba(0,0,0,0) 74%)'},
  'lower-right': {box: {right: 96, bottom: 214, alignItems: 'flex-end'}, align: 'right', grad: 'radial-gradient(ellipse 66% 62% at 94% 84%, rgba(0,0,0,0.62), rgba(0,0,0,0.26) 46%, rgba(0,0,0,0) 74%)'},
  'upper-left': {box: {left: 96, top: 118, alignItems: 'flex-start'}, align: 'left', grad: 'radial-gradient(ellipse 66% 58% at 6% 12%, rgba(0,0,0,0.6), rgba(0,0,0,0.24) 46%, rgba(0,0,0,0) 74%)'},
  center: {box: {left: 160, right: 160, top: 0, bottom: 120, justifyContent: 'center', alignItems: 'center'}, align: 'center', grad: 'radial-gradient(ellipse 54% 40% at 50% 46%, rgba(0,0,0,0.5), rgba(0,0,0,0.2) 50%, rgba(0,0,0,0) 78%)'},
};
export const Bleed: React.FC<SP> = ({d, len, at, theme}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const look = black(theme);
  const P = PLACES[d.place] || PLACES['lower-left'];
  const text: string = d.text || '', sub: string = d.sub || '', label: string = d.label || '', quote: string = d.quote || '';
  const t0 = Math.max(0, Math.min(at && at[0] != null ? at[0] : 8, len - 36));
  const size = d.size ? Math.max(54, Math.min(84, Number(d.size))) : text.length <= 14 ? 84 : text.length <= 26 ? 72 : text.length <= 40 ? 62 : 54;
  const color = d.color === 'highlight' || d.color === 'accent' ? look.accent2 : '#ffffff';
  const words = !!(text || sub || label);
  const go = interpolate(f, [t0 - 4, t0 + 10], [0, 1], CL);
  return (
    <AbsoluteFill style={{background: '#0b0b0c', overflow: 'hidden'}}>
      {d.video
        ? <OffthreadVideo src={src(d.video)} muted startFrom={Math.round((d.start || 0) * fps)} style={{position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', filter: d.grade === 'archive' ? 'grayscale(1) contrast(1.18) brightness(0.96)' : undefined, transform: d.grade === 'archive' ? `scale(${1.02 + (f / fps) * 0.03})` : undefined}} />
        : d.grade === 'archive'
          ? <>
              {/* archive photo: the picture whole, pushed in slowly, over its own blurred and darkened copy (no frame, nothing frozen) */}
              <Img src={src(d.img)} style={{position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', filter: 'grayscale(1) blur(28px) brightness(0.42)', transform: 'scale(1.15)'}} />
              <Img src={src(d.img)} style={{position: 'absolute', width: '100%', height: '100%', objectFit: (d.w && d.h && d.w / d.h >= 1.45) ? 'cover' : 'contain', objectPosition: (d.w && d.h && d.w / d.h >= 1.45) ? focusCss(d.focus, d.w, d.h) : 'center',
                filter: 'grayscale(1) contrast(1.15)', transform: `scale(${1.03 + (f / fps) * 0.06}) translateX(${(random(`ax${d.img}`) - 0.5) * f * 0.5}px)`}} />
            </>
          : <Photo p={d.img} w={d.w} h={d.h} W={1920} H={1080} focus={d.focus} filter={d.bw ? 'grayscale(1) contrast(1.15)' : 'contrast(1.04) saturate(0.94)'} z={1.03 + (f / fps) * 0.014} dx={f * 0.12} />}
      {/* the archive grade (owner, 25 Dec 2026: one look inside a trailer): film grain and a soft dark edge over picture and clip alike */}
      {d.grade === 'archive' ? <AbsoluteFill style={{background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 52%, rgba(0,0,0,0.5) 100%)'}} /> : null}
      {d.grade === 'archive' ? <AbsoluteFill style={{opacity: 0.16, mixBlendMode: 'overlay'}}><svg width="100%" height="100%"><filter id={`gr${f % 4}`}><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={f % 4} /><feColorMatrix type="saturate" values="0" /></filter><rect width="100%" height="100%" filter={`url(#gr${f % 4})`} /></svg></AbsoluteFill> : null}
      {/* contrast only where the words stand: a soft pool of shade in their corner, nothing over the rest of the picture */}
      {words ? <AbsoluteFill style={{background: P.grad, opacity: go}} /> : null}
      {quote ? <AbsoluteFill style={{background: `linear-gradient(${d.quote_place === 'upper' ? 'to bottom' : 'to top'}, rgba(0,0,0,0.62), rgba(0,0,0,0.3) 16%, rgba(0,0,0,0) 34%)`}} /> : null}
      {quote && d.quote_place === 'upper' && srcDate(d) ? <AbsoluteFill style={{background: 'linear-gradient(to top, rgba(0,0,0,0.42), rgba(0,0,0,0) 11%)'}} /> : null}
      {srcDate(d) && !quote ? <AbsoluteFill style={{background: 'linear-gradient(to top, rgba(0,0,0,0.42), rgba(0,0,0,0) 11%)'}} /> : null}
      <div style={{position: 'absolute', display: 'flex', flexDirection: 'column', maxWidth: P.align === 'center' ? undefined : 1060, textAlign: P.align, ...P.box}}>
        {label ? <TrackIn start={Math.max(0, t0 - 4)} track={0.2} style={{display: 'flex', alignItems: 'center', gap: 14, flexDirection: P.align === 'right' ? 'row-reverse' : 'row', fontFamily: uType, fontSize: 26, lineHeight: '32px', textTransform: 'uppercase', color: 'rgba(255,255,255,0.94)', textShadow: SOFT, marginBottom: text ? 10 : 0}}>
          <span style={{width: 40, height: 4, background: look.accent2, boxShadow: '0 1px 6px rgba(0,0,0,0.5)', marginTop: -6}} /><span>{label}</span></TrackIn> : null}
        {text ? <TrackIn start={t0} style={{fontFamily: uSerif, fontWeight: 800, fontSize: size, lineHeight: 1.14, color, textShadow: DEEP, textWrap: 'balance' as any, maxWidth: P.align === 'center' ? 1400 : 1060}}>
          <Tinted text={text} marks={d.highlight} color={look.accent2} base={color} at={(d.highlight || []).map((_: any, k: number) => t0 + 10 + k * 6)} /></TrackIn> : null}
        {sub ? <TrackIn start={t0 + 7} track={0.04} style={{fontFamily: uSerif, fontWeight: 600, fontSize: 30, lineHeight: 1.3, color: 'rgba(255,255,255,0.92)', textShadow: SOFT, marginTop: 10, maxWidth: 900}}>{sub}</TrackIn> : null}
      </div>
      {/* a clip that speaks: its exact words as a soft caption (the narrator is silent, so the caption line is free) */}
      {quote ? <div style={{position: 'absolute', left: 260, right: 260, ...(d.quote_place === 'upper' ? {top: 96} : {bottom: 84}), textAlign: 'center', fontFamily: uSerif, fontWeight: 600, fontSize: quote.length > 110 ? 36 : 42, lineHeight: 1.26, color: '#ffffff', textShadow: SOFT, textWrap: 'balance' as any, opacity: interpolate(f, [2, 10], [0, 1], CL)}}>&ldquo;{curly(quote)}&rdquo;</div> : null}
      <InSource text={srcDate(d)} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- behindtext: a word between the photo and its subject
type Layers = {img?: string; cut?: string; w?: number; h?: number; focus?: any};
/** The photo, whatever is given as children, then the cut-out subject of the same photo, all under one camera move. */
const Depth: React.FC<{m: Layers; z: number; bg?: number; fg?: number; bw?: boolean; par?: number; children?: React.ReactNode}> = ({m, z, bg = 0.82, fg = 1, bw, par, children}) => {
  const cover: React.CSSProperties = {position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', objectPosition: focusCss(m.focus, m.w, m.h)};
  const grade = bw ? 'grayscale(1) contrast(1.14)' : 'contrast(1.05) saturate(0.92)';
  // parallax (par = -1 to 1 over the shot): the back layer grows a third as much and slides one way, softly out of focus; the figure grows fully and slides the other
  const cam: React.CSSProperties = {transform: par == null ? `scale(${z})` : `translateX(${par * 14}px) scale(${z + 0.02})`};
  const back: React.CSSProperties = par == null ? cam : {transform: `translateX(${-par * 12}px) scale(${1.04 + (z - 1) * 0.35})`};
  return (
    <AbsoluteFill style={{background: '#0b0b0c', overflow: 'hidden'}}>
      <AbsoluteFill style={back}>{m.img ? <Img src={src(m.img)} style={{...cover, filter: `${grade} brightness(${bg})${par == null ? '' : ' blur(5px)'}`}} /> : null}</AbsoluteFill>
      {children}
      {/* the word takes the picture's own light: a faint pass of the photo over it */}
      {m.img ? <AbsoluteFill style={{...back, mixBlendMode: 'multiply', opacity: 0.3, pointerEvents: 'none'}}><Img src={src(m.img)} style={{...cover, filter: 'grayscale(1) contrast(1.2) brightness(1.5)'}} /></AbsoluteFill> : null}
      {m.cut ? <AbsoluteFill style={{...cam, filter: 'drop-shadow(0 0 26px rgba(0,0,0,0.5))'}}><Img src={src(m.cut)} style={{...cover, filter: `${grade} brightness(${fg})`}} /></AbsoluteFill> : null}
    </AbsoluteFill>
  );
};
export const BehindText: React.FC<SP> = ({d, len, at, theme}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const look = black(theme);
  const text = String(d.text ?? '').toUpperCase(); const n = Math.max(1, text.length);
  const side: string = d.side || 'center';
  // the box comes from tools/longform.py (behind_layout); the same numbers are worked out here for a plan staged without it
  const size0 = n <= 2 ? 520 : n <= 4 ? 460 : n <= 6 ? 400 : n <= 8 ? 340 : 300; const size1 = Math.max(300, Math.min(size0, Math.floor(1760 / (0.5 * n))));
  const w1 = Math.min(1760, Math.round(0.52 * n * size1));
  const box = d.box || {size: size1, w: w1, h: Math.round(size1 * 0.8), x: side === 'left' ? 96 : side === 'right' ? 1824 - w1 : (1920 - w1) / 2, y: 410 - size1 * 0.4};
  const t0 = Math.max(0, Math.min(at && at[0] != null ? at[0] : 6, len - 40));
  const z = Math.min(1.14, 1.03 + (f / fps) * 0.02);                       // the camera pushes in on photo and subject together
  const drift = (side === 'right' ? -1 : 1) * interpolate(f, [0, len], [-22, 22], CL);   // the word travels less than the picture grows
  const arrive = eo(f, t0, t0 + 26);
  const color = d.color === 'highlight' || d.color === 'accent' ? look.accent2 : '#ffffff';
  const sub: string = d.sub || '';
  const subAt = t0 + 16;
  return (
    <AbsoluteFill style={{background: '#0b0b0c'}}>
      <Depth m={{img: d.img, cut: d.cut_staged, w: d.w, h: d.h, focus: d.focus}} z={d.parallax ? 1.02 + (f / fps) * 0.05 : z} bg={d.dim ?? 0.74} bw={d.bw} par={d.parallax ? interpolate(f, [0, len], [-1, 1], CL) * (side === 'right' ? -1 : 1) : undefined}>
        <div style={{position: 'absolute', left: box.x, top: box.y + box.h / 2 - box.size / 2, width: box.w, height: box.size, display: 'flex', justifyContent: side === 'left' ? 'flex-start' : side === 'right' ? 'flex-end' : 'center', alignItems: 'center',
          transform: `translateX(${drift}px) scale(${1.1 - 0.1 * arrive + (f / fps) * 0.004})`, opacity: 0.9 * interpolate(f, [t0, t0 + 12], [0, 1], CL), filter: 'blur(0.5px)'}}>
          <div style={{fontFamily: uCond, fontSize: box.size, lineHeight: 1, letterSpacing: box.size * 0.01, color, whiteSpace: 'nowrap', textShadow: '0 10px 60px rgba(0,0,0,0.35)'}}>{text}</div>
        </div>
      </Depth>
      {sub ? <AbsoluteFill style={{background: 'linear-gradient(to top, rgba(0,0,0,0.6), rgba(0,0,0,0.26) 20%, rgba(0,0,0,0) 40%)', opacity: interpolate(f, [subAt - 4, subAt + 8], [0, 1], CL)}} /> : <AbsoluteFill style={{background: 'linear-gradient(to top, rgba(0,0,0,0.42), rgba(0,0,0,0) 11%)'}} />}
      {sub ? <div style={{position: 'absolute', left: side === 'right' ? undefined : side === 'left' ? 96 : 260, right: side === 'right' ? 96 : side === 'left' ? undefined : 260, bottom: 214, textAlign: side === 'center' ? 'center' : side as any, maxWidth: side === 'center' ? undefined : 1000}}>
        <TrackIn start={subAt} style={{fontFamily: uSerif, fontWeight: 700, fontSize: sub.length > 60 ? 38 : 46, lineHeight: 1.22, color: '#ffffff', textShadow: DEEP, textWrap: 'balance' as any}}><Tinted text={sub} marks={d.highlight} color={look.accent2} at={(d.highlight || []).map((_: any, k: number) => subAt + 10 + k * 6)} /></TrackIn></div> : null}
      <Grain o={0.1} />
      <InSource text={srcDate(d)} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- "style": "inpicture" of bignumber and statement
const Dimmed: React.FC<{m: any; dim: number; bw?: boolean; side?: 'left' | 'center'}> = ({m, dim, bw, side = 'left'}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  return <>
    {m && m.img ? <Photo p={m.img} w={m.w} h={m.h} W={1920} H={1080} focus={m.focus} filter={`grayscale(${bw ? 1 : 0.3}) contrast(1.08) brightness(${dim})`} z={1.03 + (f / fps) * 0.012} dx={-f * 0.1} />
      : m && m.video ? <OffthreadVideo src={src(m.video)} muted startFrom={Math.round((m.start || 0) * fps)} style={{position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', filter: `brightness(${dim})`}} /> : null}
    <AbsoluteFill style={{background: side === 'left' ? 'linear-gradient(90deg, rgba(0,0,0,0.5), rgba(0,0,0,0.18) 46%, rgba(0,0,0,0) 70%)' : 'radial-gradient(ellipse 60% 46% at 50% 46%, rgba(0,0,0,0.42), rgba(0,0,0,0) 78%)'}} />
    <AbsoluteFill style={{boxShadow: 'inset 0 0 200px rgba(0,0,0,0.55)'}} />
    <Grain o={0.12} />
  </>;
};
/** bignumber, "style": "inpicture": the label small above, the number counting up and landing, one comparison line. */
export const InNumber: React.FC<SP> = ({d, len, at, theme}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const look = black(theme);
  const n = Number(d.number) || 0;
  const isNum = Number.isFinite(Number(d.number)) && d.number !== '' && d.number != null;
  const numAt = Math.min(at && at[0] != null ? at[0] : 8, len < 60 ? 2 : Math.max(4, Math.min(24, Math.round(len * 0.3))));
  const run = d.count === false || !isNum ? 0 : Math.min(22, Math.max(10, Math.round(len * 0.16)));
  const cmpAt = Math.max(numAt + run + 8, Math.min(at && at[1] != null ? at[1] : numAt + 34, Math.round(len * 0.55)));
  const show = (v: number) => `${d.prefix || ''}${d.decimals != null ? v.toFixed(d.decimals) : Number.isInteger(n) ? Math.round(v).toLocaleString('en-US') : String(Number(v.toFixed(2)))}${d.suffix || ''}`;
  const full = isNum ? show(n) : String(d.number ?? '');
  const now = isNum && run ? show(n * interpolate(f, [numAt, numAt + run], [0, 1], {...CL, easing: Easing.out(Easing.cubic)})) : full;
  const size = full.length > 12 ? 200 : full.length > 8 ? 260 : 330;
  const label: string = d.label || d.title || ''; const cmp: string = d.compare || '';
  const center = d.place === 'center';
  const color = d.color === 'highlight' || d.color === 'accent' ? look.accent2 : '#ffffff';
  const m = d.media || (d.img ? {img: d.img} : null);
  return (
    <AbsoluteFill style={{background: '#0b0b0c', overflow: 'hidden'}}>
      {m ? null : <Paper look={look} />}
      <Dimmed m={m} dim={d.dim ?? 0.5} bw={d.bw} side={center ? 'center' : 'left'} />
      <div style={{position: 'absolute', left: center ? 160 : 110, right: center ? 160 : undefined, top: 120, height: 720, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: center ? 'center' : 'flex-start', textAlign: center ? 'center' : 'left'}}>
        {label ? <TrackIn start={2} track={0.16} style={{fontFamily: uType, fontSize: 30, lineHeight: '38px', textTransform: 'uppercase', color: 'rgba(255,255,255,0.92)', textShadow: SOFT, maxWidth: 1300}}>
          <span style={{display: 'inline-block', width: 44, height: 4, background: look.accent2, verticalAlign: 'middle', marginRight: 16, marginTop: -6}} />{label}</TrackIn> : null}
        <div style={{display: 'flex', alignItems: 'baseline', gap: 28, opacity: interpolate(f, [numAt, numAt + 6], [0, 1], CL), transform: `translateY(${(1 - eo(f, numAt, numAt + 12)) * 12}px) scale(${thud(f, numAt + run, fps, 0.05)})`, transformOrigin: center ? '50% 60%' : '10% 60%'}}>
          <div style={{position: 'relative', fontFamily: uCond, fontSize: size, lineHeight: 1.1, letterSpacing: size * 0.008, color, whiteSpace: 'nowrap', textShadow: DEEP}}>
            <span style={{visibility: 'hidden'}}>{full}</span><span style={{position: 'absolute', left: 0, top: 0}}>{now}</span></div>
          {d.unit ? <div style={{fontFamily: uSerif, fontWeight: 800, fontSize: Math.min(72, size * 0.24), lineHeight: 1.1, color: '#ffffff', textShadow: SOFT, maxWidth: 520}}>{d.unit}</div> : null}
        </div>
        {cmp ? <TrackIn start={cmpAt} style={{fontFamily: uSerif, fontWeight: 600, fontSize: 44, lineHeight: 1.28, color: 'rgba(255,255,255,0.94)', textShadow: SOFT, maxWidth: 1120, textWrap: 'balance' as any, marginTop: 4}}>{cmp}</TrackIn> : null}
      </div>
      <InSource text={sourceText(d)} />
      {d.credit && d.credit !== sourceText(d) ? <InSource text={d.credit} right /> : null}
    </AbsoluteFill>
  );
};
/** statement, "style": "inpicture": the line set into a dimmed full-frame picture; key words take the highlight colour. */
export const InStatement: React.FC<SP> = ({d, len, at, theme}) => {
  const f = useCurrentFrame();
  const look = black(theme);
  const text: string = d.text || ''; const marks: string[] = d.highlight || [];
  const parts: string[] | null = d.parts && d.parts.length > 1 ? d.parts : null;
  const lines = parts || text.split(/\n|(?<=[.?!])\s+(?=[A-Z“"])/).filter(Boolean);
  const cue = (k: number, dflt: number) => Math.max(0, Math.min(at && at[k] != null ? at[k] : dflt, len - 30));
  const mat = marks.map((_, k) => cue(k, 18 + k * 10));
  const size = text.length > 110 ? 58 : text.length > 60 ? 70 : text.length > 30 ? 84 : 96;
  const center = d.place === 'center';
  const mraw = d.media || d.img || d.video || null; const m = typeof mraw === 'string' ? (/\.(mp4|mov|webm|m4v|mkv|ogv)$/i.test(mraw) ? {video: mraw} : {img: mraw}) : mraw;
  return (
    <AbsoluteFill style={{background: '#0b0b0c', overflow: 'hidden'}}>
      {m ? null : <Paper look={look} />}
      <Dimmed m={m} dim={d.dim ?? 0.5} bw={d.bw} side={center ? 'center' : 'left'} />
      <div style={{position: 'absolute', left: center ? 200 : 120, right: center ? 200 : undefined, width: center ? undefined : 1240, top: 130, height: 700, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: center ? 'center' : 'flex-start', textAlign: center ? 'center' : 'left'}}>
        {d.kicker ? <TrackIn start={2} track={0.16} style={{fontFamily: uType, fontSize: 30, lineHeight: '38px', textTransform: 'uppercase', color: 'rgba(255,255,255,0.9)', textShadow: SOFT, marginBottom: 14}}>{d.kicker}</TrackIn> : null}
        {lines.map((ln, k) => { const s0 = parts && k > 0 ? cue(marks.length + k - 1, 6 + k * 30) : 6 + k * 8;
          return <TrackIn key={k} start={s0} style={{fontFamily: uSerif, fontWeight: 800, fontSize: size, lineHeight: 1.18, color: '#ffffff', textShadow: DEEP, textWrap: 'balance' as any}}><Tinted text={ln} marks={marks} color={look.accent2} at={mat} /></TrackIn>; })}
      </div>
      <InSource text={d.credit || sourceText(d)} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- the five reveals
type RP = {d: any; len: number; land: number; text: string; sub: string; look: Look; dk: Look; media: any[]};
const SubLine: React.FC<{text: string; start: number; color?: string; style?: React.CSSProperties}> = ({text, start, color = 'rgba(255,255,255,0.92)', style}) =>
  text ? <TrackIn start={start} track={0.14} style={{fontFamily: uType, fontSize: 32, lineHeight: '40px', textTransform: 'uppercase', color, textAlign: 'center', ...style}}>{text}</TrackIn> : null;
const Under: React.FC<{w: number; start: number; color: string; seed: string}> = ({w, start, color, seed}) => (
  <svg width={w} height={30} style={{overflow: 'visible', display: 'block'}}><Draw d={wobbly(6, 16, w - 6, 10, seed, 3)} start={start} frames={10} color={color} width={14} /></svg>);

/** depth: the title (or the number) stands behind the subject while the camera pushes in; then the subject dims and the title comes forward. */
const RevealDepth: React.FC<RP> = ({d, len, land, text, sub, dk, media}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const m0 = media[0] || {};
  const m: Layers = {img: d.img || m0.img, cut: d.cut_staged, w: d.w || m0.w, h: d.h || m0.h, focus: d.focus ?? m0.focus};
  const num = d.number != null && d.number !== '' ? String(d.number) : '';
  const T = String(text || '').toUpperCase();
  const back = num || T;
  const bsize = num ? (num.length <= 2 ? 520 : num.length <= 4 ? 440 : 340) : fit(T, 1640, 400, 150);
  const fsize = num ? fit(T, 1500, 210, 90) : bsize;
  const z = 1.02 + 0.09 * eio(f, 0, land + 6) + Math.max(0, f - land) * 0.0002;
  const turn = eo(f, land - 2, land + 12);                       // the subject steps back into the dark, the title steps out
  const s = spring({frame: f - land, fps, config: {damping: 14, stiffness: 170, mass: 0.7}});
  const cy = d.text_y != null ? Number(d.text_y) * 1080 : 430;
  const block: React.CSSProperties = {position: 'absolute', left: 110, right: 110, top: cy - 300, height: 600, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center'};
  const type = (size: number): React.CSSProperties => ({fontFamily: uCond, fontSize: size, lineHeight: 1.02, letterSpacing: size * 0.012, textTransform: 'uppercase', color: '#ffffff', textWrap: 'balance' as any, maxWidth: 1700});
  return (
    <AbsoluteFill style={{background: '#0b0b0c'}}>
      <Depth m={m} z={z} bg={0.78 - 0.5 * turn} fg={1 - 0.62 * turn} bw={d.bw}>
        <div style={{...block, opacity: 0.9 * interpolate(f, [2, 14], [0, 1], CL) * (num ? 1 - 0.72 * turn : 1 - interpolate(f, [land + 2, land + 10], [0, 1], CL)), transform: `scale(${1.14 - 0.14 * eio(f, 0, land)})`, filter: 'blur(0.5px)'}}>
          <div style={{...type(bsize), color: num ? dk.accent2 : '#ffffff'}}>{back}</div>
        </div>
      </Depth>
      {/* in front: the same words in the same place (so they are seen to come forward), or the title under the number */}
      <div style={{...block, top: num ? cy - 150 : block.top, opacity: f >= land - 2 ? interpolate(f, [land - 2, land + 8], [0, 1], CL) : 0, transform: `scale(${num ? interpolate(s, [0, 1], [1.12, 1]) : 1 + 0.03 * s})`}}>
        <div style={{...type(fsize), textShadow: DEEP}}>{T}</div>
        <div style={{marginTop: 6}}><Under w={Math.min(900, 80 + T.length * fsize * 0.22)} start={land + 8} color={dk.accent2} seed={`rd${T}`} /></div>
        <div style={{marginTop: 10}}><SubLine text={sub} start={land + 14} style={{textShadow: SOFT}} /></div>
      </div>
      <Grain o={0.12} />
    </AbsoluteFill>
  );
};

/** press: front pages and headline crops land on the desk one on another; the last sheet is the title, set as a headline. */
const Sheet: React.FC<{m: any; k: number; n: number; start: number; land: number}> = ({m, k, n, start, land}) => {
  const f = useCurrentFrame();
  const rot = (random(`pr${k}${m.img}`) - 0.5) * 11; const ox = (random(`px${k}`) - 0.5) * 380, oy = (random(`py${k}`) - 0.5) * 150;
  const pl = usePlace(start, rot, {from: rot > 0 ? 7 : -7, lift: 80});
  const ar = m.w && m.h ? m.w / m.h : 1.6; const W = ar >= 1 ? 1180 : Math.round(700 * ar), H = ar >= 1 ? Math.min(700, Math.round(1180 / ar)) : 700;
  if (!pl.on) return null;
  return <div style={{position: 'absolute', left: (1920 - W) / 2 + ox, top: (900 - H) / 2 + 30 + oy, width: W, height: H, transform: pl.transform, opacity: pl.opacity, boxShadow: pl.shadow, background: '#f7f3ea', padding: 10, boxSizing: 'border-box',
    filter: `brightness(${1 - 0.3 * eo(f, land - 4, land + 8)})`}}>
    <Img src={src(m.img)} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: focusCss(m.focus, m.w, m.h)}} /></div>;
};
const RevealPress: React.FC<RP> = ({d, len, land, text, sub, look, media}) => {
  const f = useCurrentFrame();
  const pages = media.slice(0, 5); const n = Math.max(1, pages.length);
  const step = Math.max(5, Math.floor((land - 12) / n));
  const pl = usePlace(land - 6, -1.2, {from: -5, lift: 110});
  const W = 1380, H = 740;
  const size = fit(text, W - 220, 160, 72);
  const rule = '#1a1714';
  const mast: string = d.masthead || 'Your Channel';
  return (
    <Paper look={look}>
      {pages.map((m, k) => <Sheet key={k} m={m} k={k} n={n} start={3 + k * step} land={land} />)}
      {pl.on ? <div style={{position: 'absolute', left: (1920 - W) / 2, top: 84, width: W, height: H, transform: pl.transform, opacity: pl.opacity, boxShadow: pl.shadow, background: '#f6f1e6', boxSizing: 'border-box', padding: '26px 60px 0', overflow: 'hidden'}}>
        <div style={{fontFamily: uDisplay, fontSize: 50, lineHeight: 1.1, textAlign: 'center', color: rule, letterSpacing: 1}}>{mast}</div>
        <div style={{display: 'flex', justifyContent: 'space-between', fontFamily: uType, fontSize: 22, lineHeight: '34px', color: rule, borderTop: `3px solid ${rule}`, borderBottom: `1px solid ${rule}`, marginTop: 8, padding: '4px 2px 0', textTransform: 'uppercase', letterSpacing: 2}}>
          <span>{d.dateline || 'Late edition'}</span><span>{d.number != null && d.number !== '' ? `No. ${d.number}` : 'The full story'}</span></div>
        <div style={{height: sub ? 384 : 434, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center'}}>
          <div style={{fontFamily: uSerif, fontWeight: 900, fontSize: size, lineHeight: 1.04, letterSpacing: -size * 0.012, textAlign: 'center', color: '#12100e', textWrap: 'balance' as any, maxWidth: W - 120}}>{curly(text)}</div>
          <div style={{width: interpolate(f, [land + 6, land + 18], [0, Math.min(700, 60 + text.length * size * 0.2)], {...CL, easing: Easing.out(Easing.cubic)}), height: 12, background: look.accent2, marginTop: 14, transform: 'rotate(-0.5deg)'}} />
        </div>
        {sub ? <div style={{fontFamily: uSerif, fontStyle: 'italic', fontWeight: 600, fontSize: 38, lineHeight: 1.25, textAlign: 'center', color: '#2a2622', opacity: interpolate(f, [land + 10, land + 20], [0, 1], CL), borderTop: `1px solid ${rule}`, paddingTop: 12}}>{curly(sub)}</div> : null}
        {/* the columns under the fold: grey lines, the look of body text out of focus */}
        <div style={{position: 'absolute', left: 60, right: 60, bottom: 0, height: sub ? 96 : 110, opacity: 0.2, backgroundImage: `repeating-linear-gradient(0deg, ${rule} 0 4px, transparent 4px 15px), repeating-linear-gradient(90deg, transparent 0 318px, #f6f1e6 318px 352px)`, backgroundBlendMode: 'normal'}} />
      </div> : null}
    </Paper>
  );
};

/** redact: the title lies under black bars on a sheet; the bars lift off one by one. */
const RevealRedact: React.FC<RP> = ({d, len, land, text, sub, look}) => {
  const f = useCurrentFrame();
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const num = d.number != null && d.number !== '' ? String(d.number) : '';
  const all = (num ? [num] : []).concat(words); const n = Math.max(1, all.length);
  const size = fit(all.join(' '), 1300, 200, 84);
  const first = 10, last = land - 8; const lift = (k: number) => Math.round(first + (n > 1 ? (k * (last - first)) / (n - 1) : 0));
  const pl = usePlace(0, -0.8, {from: -3, lift: 40});
  const W = 1560, H = 720;
  return (
    <Paper look={look}>
      <div style={{position: 'absolute', left: (1920 - W) / 2, top: 96, width: W, height: H, background: '#f8f5ee', transform: pl.transform, opacity: pl.opacity, boxShadow: pl.shadow, boxSizing: 'border-box', padding: '44px 90px', display: 'flex', flexDirection: 'column'}}>
        <div style={{display: 'flex', justifyContent: 'space-between', fontFamily: uType, fontSize: 24, letterSpacing: 3, textTransform: 'uppercase', color: '#3a3632', borderBottom: '2px solid #1a1714', paddingBottom: 8}}>
          <span>{d.kicker || 'Your Channel'}</span><span>{d.dateline || 'File copy'}</span></div>
        <div style={{flex: 1, display: 'flex', flexWrap: 'wrap', alignContent: 'center', justifyContent: 'center', columnGap: size * 0.26, rowGap: size * 0.1, fontFamily: uCond, fontSize: size, lineHeight: 1.12, textTransform: 'uppercase', letterSpacing: size * 0.012, color: '#141210'}}>
          {all.map((w, k) => { const a = lift(k); const e = eio(f, a, a + 9);
            return <span key={k} style={{position: 'relative', display: 'inline-block', color: num && k === 0 ? look.accent1 : undefined}}>{w}
              {e < 1 ? <span style={{position: 'absolute', left: -size * 0.07, right: -size * 0.07, top: '9%', bottom: '5%', background: '#0e0d0c', transformOrigin: '100% 50%', transform: `translateY(${-e * size * 0.16}px) rotate(${-e * 2.5}deg)`, clipPath: `inset(0 0 0 ${e * 100}%)`, boxShadow: '0 2px 5px rgba(0,0,0,0.3)'}} /> : null}
            </span>; })}
        </div>
        <div style={{height: 70, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
          <Under w={Math.min(760, 80 + text.length * 20)} start={land + 2} color={look.accent2} seed={`rr${text}`} />
          <SubLine text={sub} start={land + 8} color="#2a2622" style={{fontSize: 30}} />
        </div>
      </div>
    </Paper>
  );
};

/** board: a vote board. Seat dots light up from left to right, the counter runs with them and lands on the number, the title types under it. */
const RevealBoard: React.FC<RP> = ({d, len, land, text, sub, dk}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const total = Math.max(1, Math.min(400, Math.round(Number(d.total) || 120)));
  const num = Math.max(0, Math.min(total, Math.round(Number(d.number) || 0)));
  const rows = total <= 40 ? 3 : total <= 150 ? 5 : 7;
  const seats = React.useMemo(() => {
    const R0 = 300, R1 = 520; const rad = Array.from({length: rows}, (_, j) => R0 + (j * (R1 - R0)) / Math.max(1, rows - 1));
    const sum = rad.reduce((a, b) => a + b, 0); let left = total; const out: {x: number; y: number; a: number}[] = [];
    rad.forEach((r, j) => { const c = j === rows - 1 ? left : Math.round((total * r) / sum); left -= c;
      for (let i = 0; i < c; i++) { const a = Math.PI - ((i + 0.5) / c) * Math.PI; out.push({x: 960 + Math.cos(a) * r, y: 610 - Math.sin(a) * r, a: Math.PI - a + j * 1e-4}); } });
    return out.sort((p, q) => p.a - q.a);
  }, [total, rows]);
  const dot = Math.max(7, Math.min(17, Math.round((Math.PI * 300) / Math.max(8, (total / rows) * 0.8) / 2.6)));
  const lit = Math.round(num * interpolate(f, [8, land], [0, 1], {...CL, easing: Easing.inOut(Easing.quad)}));
  const T = String(text || '');
  const tsize = fit(T, 1500, 104, 60);
  const typed = Math.round(interpolate(f, [land + 4, land + 4 + Math.min(34, 8 + T.length * 1.3)], [0, T.length], CL));
  return (
    <AbsoluteFill style={{background: '#0b0b0c', overflow: 'hidden'}}>
      <Paper look={dk} />
      <svg width={1920} height={1080} style={{position: 'absolute', opacity: interpolate(f, [0, 8], [0, 1], CL)}}>
        {seats.map((p, k) => { const on = k < lit; const pop = on && k >= lit - 3 && f < land ? 1.35 : 1;
          return <circle key={k} cx={p.x} cy={p.y} r={dot * pop} fill={on ? dk.accent2 : 'rgba(255,255,255,0.14)'} />; })}
        {d.majority ? (() => { const a = Math.PI - (Number(d.majority) / total) * Math.PI; return <line x1={960 + Math.cos(a) * 270} y1={610 - Math.sin(a) * 270} x2={960 + Math.cos(a) * 556} y2={610 - Math.sin(a) * 556} stroke="#ffffff" strokeWidth={3} strokeDasharray="10 8" opacity={0.8} />; })() : null}
      </svg>
      <div style={{position: 'absolute', left: 660, width: 600, top: 372, textAlign: 'center', transform: `scale(${thud(f, land, fps, 0.1)})`, transformOrigin: '50% 70%'}}>
        <div style={{fontFamily: uCond, fontSize: 230, lineHeight: 1, color: '#ffffff', textShadow: DEEP}}>{lit}</div>
        <div style={{fontFamily: uType, fontSize: 28, letterSpacing: 4, textTransform: 'uppercase', color: 'rgba(255,255,255,0.8)', marginTop: 2}}>{d.unit || `of ${total}`}</div>
      </div>
      <div style={{position: 'absolute', left: 160, right: 160, top: 668, textAlign: 'center'}}>
        <div style={{fontFamily: uCond, fontSize: tsize, lineHeight: 1.1, letterSpacing: tsize * 0.014, textTransform: 'uppercase', color: '#ffffff', whiteSpace: 'nowrap'}}>
          <span>{T.slice(0, typed)}</span><span style={{display: 'inline-block', width: tsize * 0.09, height: tsize * 0.74, background: dk.accent2, marginLeft: 8, verticalAlign: 'baseline', opacity: f >= land + 2 && (typed < T.length || Math.floor(f / 8) % 2 === 0) ? 1 : 0}} /><span style={{visibility: 'hidden'}}>{T.slice(typed)}</span></div>
        <div style={{marginTop: 8}}><SubLine text={sub} start={land + 4 + Math.min(34, 8 + T.length * 1.3) + 4} /></div>
      </div>
    </AbsoluteFill>
  );
};

/** split: two pictures share the frame, then slide apart; the title stands between them. */
const RevealSplit: React.FC<RP> = ({d, len, land, text, sub, dk, media}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const A = media[0] || {}, B = media[1] || media[0] || {};
  const open = eio(f, 10, land); const shift = open * 480;
  const z = 1.05 + (f / fps) * 0.008;
  const half = (m: any, left: boolean) => (
    <div style={{position: 'absolute', left: left ? 0 : 960, top: 0, width: 960, height: 1080, overflow: 'hidden', transform: `translateX(${left ? -shift : shift}px)`, boxShadow: '0 0 60px rgba(0,0,0,0.8)', background: '#111'}}>
      {m.img ? <Img src={src(m.img)} style={{position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', objectPosition: focusCss(m.focus, m.w, m.h), transform: `translateX(${(left ? 1 : -1) * shift * 0.5}px) scale(${z})`, filter: `${d.bw ? 'grayscale(1) contrast(1.15)' : 'contrast(1.06) saturate(0.9)'} brightness(${1 - 0.18 * open})`}} /> : null}
      <div style={{position: 'absolute', top: 0, bottom: 0, [left ? 'right' : 'left']: 0, width: 5, background: dk.accent2, opacity: open}} />
    </div>);
  const T = String(text || '');
  const num = d.number != null && d.number !== '' ? String(d.number) : '';
  const size = fit(T, 800, 150, 64);
  return (
    <AbsoluteFill style={{background: '#0b0b0c', overflow: 'hidden'}}>
      <Paper look={dk} />
      <div style={{position: 'absolute', left: 500, width: 920, top: 60, height: 820, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center', opacity: interpolate(f, [land - 16, land - 6], [0, 1], CL)}}>
        {num ? <div style={{fontFamily: uCond, fontSize: 210, lineHeight: 1, color: dk.accent2, transform: `scale(${thud(f, land - 6, fps, 0.08)})`}}>{num}</div> : null}
        <Words text={T} start={land - 10} step={3} size={size} color="#ffffff" maxW={860} center />
        <div style={{marginTop: 4}}><Under w={Math.min(620, 80 + T.length * 18)} start={land + 6} color={dk.accent2} seed={`rs${T}`} /></div>
        <div style={{marginTop: 8}}><SubLine text={sub} start={land + 10} style={{fontSize: 28, lineHeight: '36px', maxWidth: 820}} /></div>
      </div>
      {half(A, true)}{half(B, false)}
      <div style={{position: 'absolute', left: 958, top: 0, width: 4, height: 1080, background: '#ffffff', opacity: interpolate(f, [4, 9, 14], [0, 0.9, 0], CL)}} />
      <Grain o={0.1} />
    </AbsoluteFill>
  );
};

/** The title or closing reveal. `style`: depth | press | redact | board | split. Fields: text, sub, image / images
 *  (staged as `media`), number, title_frame (when the title lands; from tools/longform.py). */
export const Reveal: React.FC<SP & {title?: string}> = ({d, len, theme, title}) => {
  const look = lookOf(theme); const dk = black(theme);
  const style: string = REVEAL_STYLES.includes(d.style) ? d.style : 'redact';
  const land = Math.max(12, Math.min(d.title_frame ?? REVEAL_LAND[style], Math.round(len * 0.7)));
  const text: string = d.text || d.title || d.line || title || '';
  const sub: string = d.sub || d.kicker || '';
  const media: any[] = (d.media || []).map((x: any) => (typeof x === 'string' ? {img: x} : x));
  const p: RP = {d, len, land, text, sub, look, dk, media};
  const light = style === 'press' || style === 'redact';
  return (
    <AbsoluteFill>
      {style === 'depth' ? <RevealDepth {...p} /> : style === 'press' ? <RevealPress {...p} /> : style === 'board' ? <RevealBoard {...p} /> : style === 'split' ? <RevealSplit {...p} /> : <RevealRedact {...p} />}
      {light ? <LightSource text={d.credit || sourceText(d)} look={look} /> : <InSource text={d.credit || sourceText(d)} start={land} />}
    </AbsoluteFill>
  );
};
/** The source of a reveal that lies on the paper desk: the same small line, in the paper's ink. */
const LightSource: React.FC<{text?: string; look: Look}> = ({text, look}) => {
  const stage = React.useContext(StageCtx); const t = fitLine(text, 92);
  if (!t || stage.short) return null;
  return <div style={{position: 'absolute', left: 148, bottom: 28, fontFamily: uType, fontSize: 22, lineHeight: '26px', letterSpacing: 0.4, color: look.dark ? '#f1ede4' : look.ink, opacity: 0.8, whiteSpace: 'nowrap'}}>{t}</div>;
};


// ---------------------------------------------------------------- marks: logos and emblems (owner, 2026-12-24)
// "Whenever you show some specific brand, company or institution try to put its logo or symbol." A mark is the logo file
// exactly as it is (never recoloured, cropped, stretched; object-fit contain), on a light paper chip with a soft shadow.
//   MarkOverlay  any shot: `"mark": {...}` (or up to 3) beside the kind in the script; drawn once by CollageShot (Longform.tsx)
//   MarkCard     the stand-alone kind `markcard`: 1 to 4 logos large on the video's paper, names underneath
// tools/longform.py stages the file (`src`, `w`, `h`) and sets `chip: "dark"` when the artwork is mostly light.
export type MarkT = {src?: string; file?: string; name?: string; sub?: string; place?: string; at?: number; chip?: string; w?: number; h?: number};
const CHIP_INK = '#171412';
/** One logo on its paper chip. H = the height of the plate the logo sits on; the chip is H + 16 (+ the name line). */
export const MarkChip: React.FC<{m: MarkT; H: number; look: Look; start: number; i?: number; pad?: number; nameSize?: number; maxW?: number; showName?: boolean}> = ({m, H, look, start, i = 0, pad = 14, nameSize = 28, maxW = 420, showName = true}) => {
  const f = useCurrentFrame();
  const e = eo(f, start, start + 8);
  const sign = i % 2 ? 1 : -1;
  const ih = H - pad * 2; const asp = m.w && m.h ? m.w / m.h : 1;
  const iw = Math.round(Math.min(Math.max(ih * asp, ih * 0.8), Math.max(ih, maxW - pad * 2 - 16)));
  const paper = look.dark ? '#f4f0e6' : look.card;      // the chip is light on a dark desk too
  const plate = m.chip === 'dark' ? '#2a2725' : '#ffffff';  // white under dark or coloured artwork, ink under light artwork
  const name = showName ? String(m.name || '').trim() : '';
  if (!m.src) return null;
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', background: paper, padding: 8, borderRadius: 6, boxSizing: 'border-box',
      boxShadow: '0 1px 2px rgba(0,0,0,0.30), 0 10px 24px rgba(0,0,0,0.32)', opacity: interpolate(f, [start, start + 3], [0, 1], CL),
      transform: `scale(${0.86 + 0.14 * e}) rotate(${sign * (2 - 1.4 * e)}deg)`}}>
      <div style={{alignSelf: 'stretch', minWidth: iw + pad * 2, height: H, boxSizing: 'border-box', padding: pad, background: plate, borderRadius: 3, display: 'flex', justifyContent: 'center', alignItems: 'center',
        boxShadow: m.chip === 'dark' ? 'none' : 'inset 0 0 0 1px rgba(23,20,18,0.08)'}}>
        <Img src={src(m.src)} style={{width: iw, height: ih, objectFit: 'contain', display: 'block'}} />
      </div>
      {name ? <div style={{fontFamily: uType, fontSize: nameSize, lineHeight: `${nameSize + 8}px`, letterSpacing: 2, textTransform: 'uppercase', color: CHIP_INK, whiteSpace: 'nowrap', padding: '6px 8px 0'}}>{name}</div> : null}
    </div>
  );
};
export const marksOf = (x: any): MarkT[] => (Array.isArray(x) ? x : x ? [x] : []).filter((m: any) => m && typeof m === 'object' && m.src).slice(0, 3);
/** The identifying mark(s) of a shot. Inside the title-safe area, clear of the source band (top right), the corner mark,
 *  the in-picture source line and the caption area: the lower places stand 200 px above the bottom edge. */
export const MarkOverlay: React.FC<{marks: MarkT[]; look: Look; inPicture?: boolean; labelBottom?: number; band?: number}> = ({marks, look, inPicture, labelBottom = 0, band = 102}) => {
  const stage = React.useContext(StageCtx);
  if (!marks.length || stage.short) return null;
  const place = String(marks[0].place || 'upper-right');
  const top = Math.max(inPicture ? 70 : band + 16, labelBottom ? labelBottom + 16 : 0);
  const pos: React.CSSProperties = place === 'center' ? {left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'center', alignItems: 'center'}
    : place === 'upper-left' ? {left: 96, top: 70} : place === 'lower-left' ? {left: 96, bottom: inPicture ? 200 : 236} : place === 'lower-right' ? {right: 96, bottom: 200} : {right: 96, top};
  return (
    <div style={{position: 'absolute', display: 'flex', flexDirection: 'row', gap: 18, alignItems: 'flex-start', zIndex: 7, pointerEvents: 'none', ...pos}}>
      {marks.map((m, i) => <MarkChip key={i} m={m} i={i} H={134} look={look} start={Math.round(Math.max(0, Number(m.at ?? marks[0].at ?? 0.3)) * 30) + (m.at == null ? i * 4 : 0)} />)}
    </div>
  );
};

/** `markcard`: 1 to 4 logos large on the video's paper (or its dark desk), each with its name underneath, arriving 0.35 s apart. */
export const MarkCard: React.FC<SP> = ({d, theme}) => {
  const f = useCurrentFrame();
  const look = lookOf(theme);
  const marks: MarkT[] = (Array.isArray(d.marks) ? d.marks : d.marks ? [d.marks] : []).filter((m: any) => m && m.src).slice(0, 4);
  const n = Math.max(1, marks.length); const gap = n > 3 ? 44 : n > 2 ? 64 : 88;
  const cell = Math.min(520, Math.floor((1920 - 192 - gap * (n - 1)) / n));
  const title = String(d.title || '').trim();
  const first = title ? 12 : 6;
  return (
    <Paper look={look}>
      <AbsoluteFill style={{flexDirection: 'column', justifyContent: 'center', alignItems: 'center', paddingBottom: title ? 90 : 70}}>
        {title ? <div style={{fontFamily: uSerif, fontWeight: 700, fontSize: title.length > 34 ? 52 : 64, lineHeight: 1.15, color: look.ink, marginBottom: 58, maxWidth: 1500, textAlign: 'center',
          opacity: eo(f, 2, 12), transform: `translateY(${(1 - eo(f, 2, 14)) * 12}px)`}}>{title}</div> : null}
        <div style={{display: 'flex', flexDirection: 'row', gap, alignItems: 'flex-start', justifyContent: 'center'}}>
          {marks.map((m, i) => { const st = first + Math.round(i * 10.5); const o = eo(f, st + 3, st + 11);
            return (
              <div key={i} style={{width: cell, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
                <MarkChip m={m} i={i} H={264} pad={22} look={look} start={st} maxW={cell} showName={false} />
                {m.name ? <div style={{fontFamily: uSerif, fontWeight: 700, fontSize: n > 3 ? 38 : 44, lineHeight: 1.15, color: look.ink, marginTop: 30, textAlign: 'center', opacity: o}}>{m.name}</div> : null}
                {m.sub ? <div style={{fontFamily: uType, fontSize: 28, lineHeight: '36px', letterSpacing: 0.4, color: look.soft, marginTop: 8, textAlign: 'center', opacity: o}}>{m.sub}</div> : null}
              </div>
            ); })}
        </div>
      </AbsoluteFill>
      <SourceLine text={sourceText(d)} look={look} type style={{left: 96, top: 866}} />
    </Paper>
  );
};


// ---------------------------------------------------------------- backdrop: a related picture inside a made card (owner, 2026-12-24)
// "In this kind of frames I want you to put related images at the back." Any visual may carry `"backdrop"`; CollageShot
// (Longform.tsx) lays it over the card with a blend, so every made kind takes it without a change of its own:
//   light card: the photo is desaturated, lifted and washed toward the paper, then MULTIPLIED onto it (ink type stays dark)
//   dark card:  the photo is darkened toward the desk, then SCREENED onto it (white type stays white)
// The wash keeps every pixel of the graded photo light enough (or dark enough) for 7:1 body text; on the text side the
// picture feathers out into the plain paper. A slow push-in (1.00 to 1.06) and the grain on top.
export type BackdropT = {img?: string; video?: string; start?: number; dim?: number; blur?: number; side?: string; tint?: boolean; source?: string; focus?: any; w?: number; h?: number};
export const BACKDROP_FULL = ['wordcard', 'datecard', 'timeline2', 'markcard', 'calendar', 'seatchart'];
export const backdropOf = (x: any): BackdropT | null => (x && typeof x === 'object' && (x.img || x.video) ? x : null);
export const Backdrop: React.FC<{bd: BackdropT; look: Look; dark?: boolean; len: number; kind?: string; credit?: boolean}> = ({bd, look, dark, len, kind = '', credit = true}) => {
  const f = useCurrentFrame(); const stage = React.useContext(StageCtx);
  if (stage.short) return null;
  const side = bd.side === 'left' || bd.side === 'right' || bd.side === 'full' ? bd.side : BACKDROP_FULL.includes(kind) ? 'full' : 'right';
  const dim = Math.min(0.85, Math.max(0.45, Number(bd.dim ?? 0.55))) + (side === 'full' ? 0.08 : 0) + (dark ? 0 : 0.07);
  const blur = Math.max(0, Math.min(20, Number(bd.blur ?? 6)));
  const sc = interpolate(f, [0, Math.max(30, len)], [1.0, 1.06], CL);
  const paper = dark ? (look.dark ? look.bg : '#0d0c0b') : '#ffffff';
  const filter = dark ? `grayscale(0.55) contrast(1.0) brightness(0.56) blur(${blur}px)` : `grayscale(0.82) contrast(0.56) brightness(1.36) blur(${blur}px)`;
  // the feathered edge into the paper on the text side (an uneven, torn-like falloff: two overlapped gradients)
  const mask = side === 'right' ? 'linear-gradient(96deg, transparent 36%, rgba(0,0,0,0.5) 50%, #000 64%)' : side === 'left' ? 'linear-gradient(264deg, transparent 36%, rgba(0,0,0,0.5) 50%, #000 64%)' : undefined;
  const st: React.CSSProperties = {position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', objectPosition: focusCss(bd.focus, bd.w, bd.h), transform: `scale(${sc * (blur ? 1.03 : 1)})`, filter};
  const o = interpolate(f, [0, 10], [0, 1], CL);
  return (
    <>
      <AbsoluteFill style={{mixBlendMode: dark ? 'screen' : 'multiply', opacity: o, pointerEvents: 'none', zIndex: 1, WebkitMaskImage: mask, maskImage: mask}}>
        <AbsoluteFill style={{overflow: 'hidden', background: paper}}>
          {bd.video ? <OffthreadVideo src={src(bd.video)} muted startFrom={Math.round((bd.start || 0) * 30)} style={st} /> : <Img src={src(bd.img)} style={st} />}
          {bd.tint ? <AbsoluteFill style={{background: look.accent1, mixBlendMode: 'color', opacity: 0.55}} /> : null}
          <AbsoluteFill style={{background: paper, opacity: dim}} />
          {side === 'full' ? <AbsoluteFill style={{background: `radial-gradient(ellipse 62% 56% at 50% 50%, ${paper} 0%, ${dark ? 'rgba(13,12,11,0)' : 'rgba(255,255,255,0)'} 100%)`, opacity: 0.6}} /> : null}
        </AbsoluteFill>
        <Grain o={0.12} />
      </AbsoluteFill>
      {credit && bd.source ? <Credit text={bd.source} side={side === 'left' ? 'left' : 'right'} light={!dark} start={8} /> : null}
    </>
  );
};
