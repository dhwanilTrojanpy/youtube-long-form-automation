// Your Channel signature moment (owner, 2026-12-23): the pieces come together. 6 to 12 pieces of THIS video's real
// material start scattered, turned and a little out of focus, drift and shuffle for a beat, then slide in and lock one
// after another with a small overshoot (each lock asks the sound mix for a tick), a flash, and the result holds.
//   form "title"  the pieces close into one wall that fills the frame, graded in the theme's two tones, the title in big type over it
//   form "image"  ONE key picture is put back together from jigsaw tiles; the title lands on a torn band
//   form "grid"   a tidy evidence wall of prints on the desk with the title stamped across
// data: {pieces: [{file, label?}], title, kicker, image, form, line (a closing line instead of a title), is_title, hold, then,
//        tiles: [cols, rows] (form image)}. tools/longform.py adds media (staged pieces), locks (frame of each lock) and title_frame.
// With "is_title": true it is the video's title moment (it replaces latetitle: hold, then silence). The same core is the
// first two seconds of the Shorts end card (LongformShort.tsx). The form changes from video to video (longform.pick_form).
import React from 'react';
import {AbsoluteFill, Img, interpolate, spring, useCurrentFrame, useVideoConfig, Easing, random} from 'remotion';
import {uCond, uType, uSerif} from './longformFonts';
import {CL, SP, Paper, Grain, lookOf, onColor, shade, src, Look, fitLine, TitleHold, sourceFit} from './Collage';
import {Duotone, Words, fit} from './CollageCards';
import {torn, Draw, wobbly} from './CollageKit';

export type Piece = {img?: string; label?: string};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** When each of n pieces locks, and when the result lands (frames), for a run of A frames. The same numbers as tools/longform.py. */
export const assembleTimes = (n: number, A: number) => {
  const first = Math.round(A * 0.34), last = Math.round(A * 0.7);
  return {locks: Array.from({length: n}, (_, k) => Math.round(first + (n > 1 ? (k * (last - first)) / (n - 1) : 0))), land: Math.round(A * 0.78)};
};

/** One jigsaw edge from a to b with a rounded tab (s = 1 outwards, -1 inwards, 0 straight). */
const jig = (ax: number, ay: number, bx: number, by: number, s: number, t: number) => {
  if (!s) return `L ${bx.toFixed(1)} ${by.toFixed(1)}`;
  const L = Math.hypot(bx - ax, by - ay) || 1; const ux = (bx - ax) / L, uy = (by - ay) / L; const nx = uy * s, ny = -ux * s;
  const P = (u: number, v: number) => `${(ax + ux * u + nx * v).toFixed(1)} ${(ay + uy * u + ny * v).toFixed(1)}`;
  const m = L / 2;
  return `L ${P(m - t * 0.42, 0)} C ${P(m - t * 0.2, t * 0.18)} ${P(m - t * 1.0, t * 0.62)} ${P(m - t * 0.52, t * 0.98)} C ${P(m - t * 0.2, t * 1.22)} ${P(m + t * 0.2, t * 1.22)} ${P(m + t * 0.52, t * 0.98)} C ${P(m + t * 1.0, t * 0.62)} ${P(m + t * 0.2, t * 0.18)} ${P(m + t * 0.42, 0)} L ${P(L, 0)}`;
};

type Slot = {x: number; y: number; w: number; h: number; rot: number};
/** The pieces alone, inside a W x H box: scattered, shuffling, then locking into the form. */
export const AssembleCore: React.FC<{pieces: Piece[]; image?: string; form: string; W: number; H: number; A: number; locks?: number[]; land?: number; look: Look; seed?: string; tiles?: [number, number]; focus?: string}> = ({pieces, image, form, W, H, A, locks, land, look, seed = 'as', tiles, focus}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const jigsaw = form === 'image' && !!(image || pieces[0]?.img);
  const tall = H > W;
  const cols = jigsaw ? (tiles?.[0] || (tall ? 3 : 4)) : 0, rows = jigsaw ? (tiles?.[1] || (tall ? 4 : 3)) : 0;
  const n = jigsaw ? cols * rows : pieces.length;
  const T = assembleTimes(n, A); const lk = locks && locks.length === n ? locks : T.locks; const ld = land ?? T.land;
  // where each piece ends
  const slots: Slot[] = [];
  if (jigsaw) {
    const w = W / cols, h = H / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) slots.push({x: c * w, y: r * h, w, h, rot: 0});
  } else if (form === 'title') {
    // a wall with no gaps: rows of uneven widths that together fill the box
    const R = n <= 4 ? 1 : n <= 8 ? 2 : 3; const per = Math.ceil(n / R); let k = 0;
    for (let r = 0; r < R; r++) { const cnt = Math.min(per, n - k); const ws = Array.from({length: cnt}, (_, i) => 0.75 + random(`${seed}w${r}${i}`) * 0.6); const sum = ws.reduce((a, b) => a + b, 0); let x = 0;
      for (let i = 0; i < cnt; i++) { const w = (ws[i] / sum) * W; slots.push({x, y: (r * H) / R, w: w + 1, h: H / R + 1, rot: 0}); x += w; k++; } }
  } else {
    // an evidence wall in even rows (9 pieces = 3 rows of 3, 7 = 4 + 3): no piece left alone on the last row
    const R = tall ? Math.ceil(n / (n <= 4 ? 2 : 3)) : n <= 3 ? 1 : n <= 8 ? 2 : 3; const C = Math.ceil(n / R); const g = Math.min(W, H) * 0.03;
    const w = (W - g * (C + 1)) / C, h = (H - g * (R + 1)) / R; let k = 0;
    for (let r = 0; r < R; r++) { const inRow = Math.ceil((n - k) / (R - r)); const off = ((C - inRow) * (w + g)) / 2;
      for (let c = 0; c < inRow; c++, k++) slots.push({x: g + off + c * (w + g), y: g + r * (h + g), w, h, rot: (random(`${seed}r${k}`) - 0.5) * 3.4}); }
  }
  // the order they lock in is shuffled, so the form does not fill like a table
  const order = Array.from({length: n}, (_, k) => k).sort((a, b) => random(`${seed}o${a}`) - random(`${seed}o${b}`));
  const rank: number[] = []; order.forEach((k, i) => { rank[k] = i; });
  const H0 = (k: number) => random(`${seed}h${k}`) > 0.5 ? 1 : -1, V0 = (k: number) => random(`${seed}v${k}`) > 0.5 ? 1 : -1;
  const flashAt = ld;
  return (
    <div style={{position: 'absolute', left: 0, top: 0, width: W, height: H}}>
      {slots.map((sl, k) => {
        const lock = lk[rank[k]];
        const p = spring({frame: f - (lock - 9), fps, config: {damping: 12, stiffness: 150, mass: 0.8}}); // overshoots a little, then sits
        const pc = Math.max(0, Math.min(1, p));
        // two scattered places; the piece wanders from the first to the second (the shuffle), wobbling as it goes
        const a = {x: random(`${seed}ax${k}`) * (W - sl.w * 0.8) - sl.w * 0.1, y: random(`${seed}ay${k}`) * (H - sl.h * 0.8) - sl.h * 0.1, r: (random(`${seed}ar${k}`) - 0.5) * 56};
        const b = {x: random(`${seed}bx${k}`) * (W - sl.w * 0.8) - sl.w * 0.1, y: random(`${seed}by${k}`) * (H - sl.h * 0.8) - sl.h * 0.1, r: (random(`${seed}br${k}`) - 0.5) * 40};
        const sh = interpolate(f, [2, Math.max(8, lock - 9)], [0, 1], {...CL, easing: Easing.inOut(Easing.cubic)});
        const wob = (1 - pc) * 14;
        const sx = mix(a.x, b.x, sh) + Math.sin(f / 9 + k * 1.7) * wob, sy = mix(a.y, b.y, sh) + Math.cos(f / 11 + k * 2.3) * wob;
        const x = mix(sx, sl.x, p), y = mix(sy, sl.y, p), rot = mix(mix(a.r, b.r, sh), sl.rot, p);
        const thump = f >= lock ? interpolate(f - lock, [0, 2, 7], [1.07, 0.985, 1], CL) : 1;
        const sc = mix(jigsaw ? 0.9 : 0.74, 1, pc) * thump;
        const blur = (1 - pc) * 3.2;
        const o = interpolate(f, [rank[k] * 1.2, rank[k] * 1.2 + 6], [0, 1], CL);
        const lift = (1 - pc);
        const shadow = `drop-shadow(0 ${4 + lift * 26}px ${5 + lift * 26}px rgba(10,8,4,${0.42 - lift * 0.16}))`;
        const flare = f >= lock ? interpolate(f - lock, [0, 6], [0.5, 0], CL) : 0;
        const z = 10 + rank[k] + (f < lock ? 40 : 0);
        if (jigsaw) {
          const c = k % cols, r = Math.floor(k / cols); const t = Math.min(sl.w, sl.h) * 0.2, pad = t * 1.4;
          const top = r === 0 ? 0 : -H0((r - 1) * cols + c), bot = r === rows - 1 ? 0 : H0(r * cols + c), left = c === 0 ? 0 : -V0(r * cols + c - 1), right = c === cols - 1 ? 0 : V0(r * cols + c);
          const x0 = pad, y0 = pad, x1 = pad + sl.w, y1 = pad + sl.h;
          const d = `M ${x0} ${y0} ${jig(x0, y0, x1, y0, top, t)} ${jig(x1, y0, x1, y1, right, t)} ${jig(x1, y1, x0, y1, bot, t)} ${jig(x0, y1, x0, y0, left, t)} Z`;
          return (
            <div key={k} style={{position: 'absolute', left: x - pad, top: y - pad, width: sl.w + 2 * pad, height: sl.h + 2 * pad, transform: `rotate(${rot}deg) scale(${sc})`, opacity: o, filter: `${shadow} blur(${blur}px)`, zIndex: z}}>
              <div style={{position: 'absolute', inset: 0, clipPath: `path('${d}')`}}>
                <Img src={src(image || pieces[0]?.img)} style={{position: 'absolute', left: pad - sl.x, top: pad - sl.y, width: W, height: H, objectFit: 'cover', objectPosition: focus || '50% 30%', filter: 'contrast(1.05) saturate(0.92)'}} />
                <div style={{position: 'absolute', inset: 0, boxShadow: 'inset 0 0 0 2px rgba(255,255,255,0.28), inset 0 0 14px rgba(0,0,0,0.35)', opacity: 1 - interpolate(f, [flashAt, flashAt + 10], [0, 0.8], CL)}} />
                <div style={{position: 'absolute', inset: 0, background: '#fff', opacity: flare}} />
              </div>
            </div>
          );
        }
        const pc2 = pieces[k] || {};
        const wall = form === 'title';
        const edge = wall ? undefined : k % 3 === 1 ? torn(`${seed}t${k}`, 'b', 3.2, 18) : k % 3 === 2 ? torn(`${seed}t${k}`, 'r', 2.6, 14) : undefined;
        const B = wall ? 0 : Math.max(5, Math.min(sl.w, sl.h) * 0.035);
        return (
          <div key={k} style={{position: 'absolute', left: x, top: y, width: sl.w, height: sl.h, transform: `rotate(${rot}deg) scale(${sc})`, opacity: o, filter: `${wall && pc > 0.98 ? '' : shadow} blur(${blur}px)`, zIndex: z}}>
            <div style={{position: 'absolute', inset: 0, background: wall ? '#000' : '#fdfcf8', clipPath: edge, padding: B, boxSizing: 'border-box'}}>
              <div style={{position: 'relative', width: '100%', height: '100%', overflow: 'hidden', background: '#111'}}>
                {wall ? <Duotone p={pc2.img} dark={look.duo[0]} light={shade(look.accent2, 0.42)} focus="50% 25%" dim={interpolate(f, [flashAt, flashAt + 12], [1, 0.62], CL)} />
                  : <Img src={src(pc2.img)} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 25%', filter: 'grayscale(1) contrast(1.16)'}} />}
                <div style={{position: 'absolute', inset: 0, background: '#fff', opacity: flare}} />
              </div>
            </div>
            {pc2.label && !wall && f >= lock + 3 ? <div style={{position: 'absolute', left: -6, bottom: -10, fontFamily: uType, fontSize: Math.max(16, sl.h * 0.085), letterSpacing: 1, textTransform: 'uppercase', color: look.hiText, background: look.accent2, padding: '5px 10px 1px', transform: 'rotate(-2deg)', whiteSpace: 'nowrap'}}>{pc2.label}</div> : null}
          </div>
        );
      })}
    </div>
  );
};

export const Assemble: React.FC<SP & {title?: string}> = ({d, len, theme, title}) => {
  const f = useCurrentFrame(); const {fps, width: VW, height: VH} = useVideoConfig();
  const look = lookOf(theme); const dk = lookOf({...theme, paper: 'black'});
  const W = VW >= 1900 ? 1920 : VW, H = VW >= 1900 ? 1080 : VH; const tall = H > W;
  const pieces: Piece[] = (d.media || d.pieces || []).map((x: any) => (typeof x === 'string' ? {img: x} : x));
  const form: string = d.form || look.v.assemble || 'grid';
  const hold = d.is_title ? Math.round((d.hold || 5) * fps) : len;
  const A = Math.max(30, Math.min(len, hold, 102)); // the pieces take 3.4 s at most; the rest of the shot holds the result
  const n = form === 'image' ? 0 : pieces.length;
  const T = assembleTimes(form === 'image' ? (tall ? 12 : 12) : n, A);
  const land: number = d.title_frame ?? T.land;
  const text: string = d.line || d.title || (d.is_title ? title : '') || '';
  const black = d.is_title && d.then !== 'drop' && f >= hold;
  const slam = spring({frame: f - land, fps, config: {damping: 11, stiffness: 210, mass: 0.7}});
  const flash = <AbsoluteFill style={{background: '#fff', opacity: f >= land ? interpolate(f - land, [0, 2, 9], [0.75, 0.5, 0], CL) : 0, pointerEvents: 'none', zIndex: 90}} />;
  const settle = 1 + (f >= land ? interpolate(f - land, [0, 5, 14], [0.02, -0.006, 0], CL) : 0) + (f / fps) * 0.004;
  // the silence after the title plays over the theme's paper with the title held on it, never over black (review: 1.4 s of black)
  const fade = black ? <TitleHold from={hold} text={text} kicker={d.kicker} look={look} /> : null;
  const kicker = d.kicker ? <div style={{fontFamily: uType, fontSize: tall ? 34 : 32, letterSpacing: 5, textTransform: 'uppercase', color: '#fff', background: 'rgba(12,12,12,0.86)', padding: '9px 18px 4px', display: 'inline-block', opacity: interpolate(f, [land + 6, land + 14], [0, 1], CL)}}>{d.kicker}</div> : null;
  const srcPill = d.source_line && !tall ? <div style={{position: 'absolute', right: 96, top: 54, zIndex: 80, height: 48, boxSizing: 'border-box', fontFamily: uType, fontSize: 28, lineHeight: '50px', color: '#f1ede4', background: 'rgba(18,16,14,0.86)', padding: '0 16px', whiteSpace: 'nowrap', transformOrigin: '100% 0', transform: `scale(${Math.min(1, 62 / Math.max(1, sourceFit(d.credit_run || d.source_line, 60).text.length))})`}}>{sourceFit(d.credit_run || d.source_line, 60).text}</div> : null;
  const safeB = tall ? 420 : 200;

  if (form === 'image') {
    // the key picture, put back together; the title on a torn band across its lower third
    const bw = tall ? W - 100 : 1500, bh = tall ? Math.round((W - 100) * 1.2) : 844; const bx = (W - bw) / 2, by = tall ? 300 : 28;
    const size = fit(text, tall ? W - 260 : 1300, tall ? 150 : 170, 70);
    return (
      <AbsoluteFill style={{background: '#0b0b0c', overflow: 'hidden'}}>
        <Paper look={dk} />
        <div style={{position: 'absolute', left: bx, top: by, width: bw, height: bh, transform: `scale(${settle})`}}>
          <AssembleCore pieces={pieces} image={d.image_staged || d.image} form="image" W={bw} H={bh} A={A} locks={d.locks} land={land} look={dk} seed={`a${text}`} tiles={d.tiles} focus={d.focus} />
        </div>
        {text ? <div style={{position: 'absolute', left: tall ? 50 : 150, top: by + bh - size * (tall ? 2.6 : 1.5) - 30, zIndex: 85, transform: `rotate(-2deg) scale(${interpolate(slam, [0, 1], [1.5, 1])})`, transformOrigin: '0 60%', opacity: f >= land ? Math.min(1, slam * 3) : 0, filter: 'drop-shadow(0 14px 16px rgba(0,0,0,0.55))', maxWidth: tall ? W - 200 : 1500}}>
          <div style={{background: dk.accent2, clipPath: torn(`ab${text}`, 'tb', 6, 30), padding: `${size * 0.12}px ${size * 0.34}px ${size * 0.02}px`}}>
            <div style={{fontFamily: uCond, fontSize: size, lineHeight: 1.16, textTransform: 'uppercase', letterSpacing: size * 0.012, color: dk.hiText}}>{text}</div>
          </div>
          <div style={{marginTop: 14}}>{kicker}</div>
        </div> : null}
        {srcPill}{flash}{fade}
      </AbsoluteFill>
    );
  }

  if (form === 'title') {
    // the pieces close into one wall; the title in big type over it
    const size = fit(text, W - (tall ? 240 : 360), tall ? 190 : 250, 80);
    return (
      <AbsoluteFill style={{background: '#000', overflow: 'hidden'}}>
        <div style={{position: 'absolute', left: 0, top: 0, width: W, height: H, transform: `scale(${settle})`}}>
          <AssembleCore pieces={pieces} form="title" W={W} H={H} A={A} locks={d.locks} land={land} look={dk} seed={`a${text}`} />
        </div>
        <AbsoluteFill style={{background: 'radial-gradient(ellipse 70% 60% at 50% 42%, rgba(0,0,0,0.6), rgba(0,0,0,0.2))', opacity: interpolate(f, [land - 2, land + 8], [0, 1], CL), zIndex: 70}} />
        <AbsoluteFill style={{boxShadow: 'inset 0 0 240px rgba(0,0,0,0.85)', zIndex: 71}} />
        <AbsoluteFill style={{zIndex: 85, justifyContent: 'center', alignItems: 'center', paddingBottom: safeB, paddingTop: tall ? 200 : 0, paddingRight: tall ? 100 : 0}}>
          {f >= land ? <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', transform: `rotate(-1.4deg) scale(${interpolate(slam, [0, 1], [1.3, 1])})`}}>
            <div style={{marginBottom: 12}}>{kicker}</div>
            <div style={{textShadow: '0 8px 40px rgba(0,0,0,0.8)'}}><Words text={text} start={land} step={3} size={size} color="#ffffff" maxW={W - (tall ? 220 : 300)} center /></div>
            <svg width={Math.min(W - 300, 900)} height={40} style={{overflow: 'visible', marginTop: 6}}><Draw d={wobbly(6, 20, Math.min(W - 300, 900) - 6, 12, `at${text}`, 3)} start={land + 10} frames={10} color={dk.accent2} width={16} /></svg>
          </div> : null}
        </AbsoluteFill>
        <Grain o={0.2} />
        {srcPill}{flash}{fade}
      </AbsoluteFill>
    );
  }

  // grid: a tidy wall of prints on the desk, the title stamped across on a torn strip of the highlight colour
  const bx = tall ? 40 : 150, by = tall ? 290 : 30; const bw = W - 2 * bx - (tall ? 100 : 0), bh = tall ? 1000 : 830;
  const size = fit(text, tall ? W - 280 : 1400, tall ? 150 : 190, 70);
  return (
    <Paper look={look}>
      <div style={{position: 'absolute', left: bx, top: by, width: bw, height: bh, transform: `scale(${settle})`}}>
        <AssembleCore pieces={pieces} form="grid" W={bw} H={bh} A={A} locks={d.locks} land={land} look={look} seed={`a${text}`} />
      </div>
      {text ? <div style={{position: 'absolute', left: 0, right: tall ? 100 : 0, top: by + bh / 2 - size * 0.8, zIndex: 85, display: 'flex', flexDirection: 'column', alignItems: 'center', opacity: f >= land ? Math.min(1, slam * 3) : 0, transform: `rotate(-3deg) scale(${interpolate(slam, [0, 1], [1.7, 1])})`, filter: 'drop-shadow(0 16px 18px rgba(0,0,0,0.5))'}}>
        <div style={{background: look.accent2, clipPath: torn(`ag${text}`, 'tblr', 5, 26), padding: `${size * 0.14}px ${size * 0.42}px ${size * 0.03}px`, maxWidth: W - (tall ? 200 : 260)}}>
          <div style={{fontFamily: uCond, fontSize: size, lineHeight: 1.16, textTransform: 'uppercase', letterSpacing: size * 0.012, color: look.hiText, textAlign: 'center'}}>{text}</div>
        </div>
        <div style={{marginTop: 12}}>{kicker}</div>
      </div> : null}
      {srcPill}{flash}{fade}
    </Paper>
  );
};
