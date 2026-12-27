// Your Channel hand-made kit (owner, 2026-12-23: "make the animation more interesting"): the small physical things that
// make a collage feel placed by hand. Paper that drops and settles, tape, rubber stamps, live marker strokes, hand-drawn
// circles and arrows, photo prints, paper clips, torn edges, a warm light leak, numbers that land with weight.
// Rules kept: real material carries the screen, nothing moves without a reason, nothing here sits in the bottom 200 px.
// Second Channel does not use this file.
import React from 'react';
import {AbsoluteFill, Easing, interpolate, random, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {uCond, uSerif, uType} from './longformFonts';

const K = {extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const};
/** The marker brand (owner's pick): the exact colours of LongformBrand's marker direction. */
export const MARKER = {paper: '#e8e5de', bannerPaper: '#eeece6', sheet: '#f8f7f3', desk: '#e2dfd7', ink: '#111111', yellow: '#ffd400', yellowDark: '#e0b800'};

// ---------------------------------------------------------------- shared desk
/** Inside LongformVideo one desk lies under every paper-coloured shot, so a handover reads as the camera travelling
 *  across the same desk. `paper` is the desk's paper name; a shot on another paper (black) still fills itself. */
export const DeskCtx = React.createContext<{paper: string} | null>(null);

export type DeskKind = 'plain' | 'grid' | 'blotter' | 'newsprint';
/** The far layer of the desk: a faint, relevant texture that moves less than the items on it (parallax). */
export const DeskFar: React.FC<{kind?: DeskKind; ink: string; dark?: boolean; dx?: number; dy?: number; scale?: number; bg?: string}> = ({kind = 'grid', ink, dark, dx = 0, dy = 0, scale = 1, bg}) => {
  if (kind === 'plain') return null;
  const line = dark ? 'rgba(255,255,255,0.07)' : 'rgba(40,34,24,0.075)';
  const wrap: React.CSSProperties = {position: 'absolute', inset: -120, transform: `scale(${scale})`, filter: 'blur(0.6px)', pointerEvents: 'none'};
  // grid: a cutting mat, faint lines every 96 px (a chart's own finer grid sits on the same lines)
  if (kind === 'grid') return <div style={{...wrap, backgroundImage: `linear-gradient(${line} 1.5px, transparent 1.5px), linear-gradient(90deg, ${line} 1.5px, transparent 1.5px)`, backgroundSize: '96px 96px', backgroundPosition: `${dx + 120}px ${dy + 120}px`}} />;
  if (kind === 'newsprint') {
    // columns of grey lines, like the body text of a page seen out of focus
    return <div style={{...wrap, opacity: 0.8, backgroundImage: `repeating-linear-gradient(0deg, ${line} 0 5px, transparent 5px 17px), repeating-linear-gradient(90deg, transparent 0 300px, ${bg || (dark ? '#0b0b0c' : 'rgba(232,229,222,1)')} 300px 344px)`,
      backgroundPosition: `${dx}px ${dy}px, ${dx}px 0px`, backgroundBlendMode: 'normal'}} />;
  }
  // blotter: one big desk pad with a stitched edge; it repeats every 2600 px so a long pan always has one in view
  const period = 2600; const off = ((dx % period) + period) % period;
  return <div style={wrap}>{[-1, 0, 1].map((k) => (
    <div key={k} style={{position: 'absolute', left: 120 + 150 + off + k * period, top: 120 + 66 + dy, width: 1620, height: 800, borderRadius: 26, background: dark ? 'rgba(255,255,255,0.03)' : 'rgba(60,50,30,0.045)',
      boxShadow: `inset 0 0 0 2px ${line}, inset 0 0 0 16px transparent, inset 0 0 0 17.5px ${line}`}} />))}</div>;
};

// ---------------------------------------------------------------- paper that is placed by hand
/** A sheet dropped on the desk: it comes down from a little above with a slight turn, overshoots its angle, settles,
 *  and its shadow tightens as it lands. Returns the pieces so a component can merge them into its own transform. */
export const usePlace = (start: number, rot = 0, o: {from?: number; lift?: number; dx?: number; soft?: boolean} = {}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const turn = spring({frame: f - start, fps, config: {damping: o.soft ? 16 : 11, stiffness: 150, mass: 0.7}}); // overshoots, then settles
  const land = spring({frame: f - start, fps, config: {damping: 200}, durationInFrames: 9});
  const up = 1 - land;
  return {
    on: f >= start, land,
    transform: `translate(${up * (o.dx ?? 0)}px, ${up * -(o.lift ?? 54)}px) rotate(${rot + (1 - turn) * (o.from ?? 5)}deg) scale(${1 + up * 0.075})`,
    opacity: interpolate(f - start, [0, 3], [0, 1], K),
    shadow: `0 ${3 + up * 46}px ${7 + up * 70}px rgba(30,22,8,${0.30 - up * 0.14}), 0 ${1 + up * 10}px ${2 + up * 12}px rgba(30,22,8,${0.22 - up * 0.1})`,
  };
};

export const Placed: React.FC<{start?: number; rot?: number; from?: number; lift?: number; dx?: number; soft?: boolean; style?: React.CSSProperties; shadow?: boolean; children?: React.ReactNode}> = ({start = 0, rot = 0, from, lift, dx, soft, style, shadow = true, children}) => {
  const p = usePlace(start, rot, {from, lift, dx, soft});
  if (!p.on) return null;
  return <div style={{position: 'absolute', ...style, transform: `${style?.transform ? style.transform + ' ' : ''}${p.transform}`, opacity: p.opacity, boxShadow: shadow ? p.shadow : undefined}}>{children}</div>;
};

/** A strip of matte tape with torn ends. x, y = its centre. It is pressed on just after the paper lands. */
export const Tape: React.FC<{x: number | string; y: number | string; w?: number; h?: number; rot?: number; start?: number; seed?: string}> = ({x, y, w = 150, h = 42, rot = -4, start = 0, seed = 't'}) => {
  const f = useCurrentFrame();
  const t = interpolate(f, [start, start + 4], [0, 1], {...K, easing: Easing.out(Easing.cubic)});
  if (f < start) return null;
  const z = (k: number) => (random(seed + k) * 5).toFixed(1);
  const clip = `polygon(${z(1)}% 0, 100% 0, ${100 - +z(2)}% 22%, 100% 45%, ${100 - +z(3)}% 70%, 100% 100%, ${z(4)}% 100%, 0 76%, ${z(5)}% 52%, 0 26%)`;
  return <div style={{position: 'absolute', left: x, top: y, width: w, height: h, marginLeft: -w / 2, marginTop: -h / 2, transform: `rotate(${rot}deg) scale(${1.25 - 0.25 * t})`, opacity: t,
    background: 'rgba(238,226,178,0.80)', clipPath: clip, boxShadow: 'inset 0 0 0 1px rgba(120,100,40,0.10)', backgroundImage: 'linear-gradient(90deg, rgba(255,255,255,0.20), rgba(255,255,255,0) 30%, rgba(120,100,40,0.07))'}} />;
};

/** A wire paper clip over the top edge of a sheet. x, y = where the top of the clip sits. */
export const PaperClip: React.FC<{x: number; y: number; start?: number; size?: number; rot?: number}> = ({x, y, start = 0, size = 1, rot = 8}) => {
  const f = useCurrentFrame();
  const t = interpolate(f, [start, start + 6], [0, 1], {...K, easing: Easing.out(Easing.cubic)});
  if (f < start) return null;
  return <svg width={46 * size} height={120 * size} viewBox="0 0 46 120" style={{position: 'absolute', left: x, top: y - 34 * size, transform: `translateY(${(1 - t) * -40}px) rotate(${rot}deg)`, opacity: t, overflow: 'visible', filter: 'drop-shadow(1px 2px 1px rgba(0,0,0,0.3))'}}>
    <path d="M 33 30 L 33 92 A 12 12 0 0 1 9 92 L 9 20 A 15 15 0 0 1 39 20 L 39 100 A 17 17 0 0 1 4 100 L 4 44" fill="none" stroke="#8d9299" strokeWidth={4.2} strokeLinecap="round" />
    <path d="M 33 30 L 33 92 A 12 12 0 0 1 9 92 L 9 20 A 15 15 0 0 1 39 20 L 39 100 A 17 17 0 0 1 4 100 L 4 44" fill="none" stroke="#e8ebee" strokeWidth={1.4} strokeLinecap="round" opacity={0.8} />
  </svg>;
};

/** clip-path for a torn paper edge. sides: which edges are torn (t, r, b, l). */
export const torn = (seed: string, sides = 'b', depth = 2.2, steps = 26): string => {
  const pts: string[] = [];
  const edge = (on: boolean, k: string, fn: (u: number, d: number) => string) => { for (let i = 0; i <= steps; i++) { const u = i / steps; const d = on ? random(seed + k + i) * depth * (i % 2 ? 1 : 0.35) : 0; pts.push(fn(u, d)); } };
  edge(sides.includes('t'), 't', (u, d) => `${(u * 100).toFixed(2)}% ${d.toFixed(2)}%`);
  edge(sides.includes('r'), 'r', (u, d) => `${(100 - d * 0.6).toFixed(2)}% ${(u * 100).toFixed(2)}%`);
  edge(sides.includes('b'), 'b', (u, d) => `${(100 - u * 100).toFixed(2)}% ${(100 - d).toFixed(2)}%`);
  edge(sides.includes('l'), 'l', (u, d) => `${(d * 0.6).toFixed(2)}% ${(100 - u * 100).toFixed(2)}%`);
  return `polygon(${pts.join(', ')})`;
};

// ---------------------------------------------------------------- marker
/** Background for inline text: one pass of a highlighter with an uneven edge, a slanted chisel end and the darker band
 *  where two passes overlap (the same shape as the logo). Stretch it with background-size to draw it live. */
export const markerBg = (color: string, seed = 'm') => {
  const j = (k: string, a = 1.6) => ((random(seed + k) - 0.5) * a).toFixed(2);
  const n = 6; const top: string[] = [], bot: string[] = [];
  for (let i = 0; i <= n; i++) { const x = 1.5 + (i / n) * 97; top.push(`${(x + 1.2).toFixed(1)} ${(4 + +j('t' + i)).toFixed(2)}`); bot.push(`${(x - 1.2).toFixed(1)} ${(36 + +j('b' + i)).toFixed(2)}`); }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 40" preserveAspectRatio="none"><path d="M ${top.join(' L ')} L ${bot.reverse().join(' L ')} Z" fill="${color}"/><path d="M 1.2 ${18 + +j('o1')} L 99.4 ${17 + +j('o2')} L 99 ${24 + +j('o3')} L 0.8 ${25 + +j('o4')} Z" fill="#000" opacity="0.075"/></svg>`;
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
};

/** A hand-drawn line that draws on: slightly wobbly, never ruler-straight. */
export const wobbly = (x1: number, y1: number, x2: number, y2: number, seed = 'w', amp = 4, sag = 0) => {
  const n = 4; const L = Math.hypot(x2 - x1, y2 - y1) || 1; const nx = -(y2 - y1) / L, ny = (x2 - x1) / L;
  let d = `M ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  for (let i = 1; i <= n; i++) {
    const u = i / n, um = (i - 0.5) / n;
    const off = (k: string, uu: number) => (random(seed + k + i) - 0.5) * 2 * amp + Math.sin(uu * Math.PI) * sag;
    const cx = x1 + (x2 - x1) * um + nx * off('c', um), cy = y1 + (y2 - y1) * um + ny * off('c', um);
    const ex = x1 + (x2 - x1) * u + (i < n ? nx * off('e', u) * 0.4 : 0), ey = y1 + (y2 - y1) * u + (i < n ? ny * off('e', u) * 0.4 : 0);
    d += ` Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
  }
  return d;
};
/** A hand-drawn loop around something: a little over one turn, the end overshooting the start. */
export const loop = (cx: number, cy: number, rx: number, ry: number, seed = 'l') => {
  const n = 22; const a0 = -2.5; let d = '';
  for (let i = 0; i <= n; i++) {
    const u = i / n; const a = a0 + u * Math.PI * 2.16;
    const r = 1 + (random(seed + i) - 0.5) * 0.05 + u * 0.07;
    const x = cx + Math.cos(a) * rx * r, y = cy + Math.sin(a) * ry * r - u * ry * 0.08;
    d += `${i ? ' L' : 'M'} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
};
/** Draws a path on over `frames` (stroke-dashoffset). Use inside an <svg>. */
export const Draw: React.FC<{d: string; start: number; frames?: number; color: string; width?: number; opacity?: number; dash?: string}> = ({d, start, frames = 12, color, width = 6, opacity = 1}) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [start, start + frames], [0, 1], {...K, easing: Easing.inOut(Easing.quad)});
  if (p <= 0) return null;
  return <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} opacity={opacity} />;
};
/** A hand-drawn arrow from a to b that draws on, the head last. */
export const HandArrow: React.FC<{from: [number, number]; to: [number, number]; start: number; color: string; width?: number; seed?: string; sag?: number}> = ({from, to, start, color, width = 6, seed = 'a', sag = 18}) => {
  const [x1, y1] = from, [x2, y2] = to; const L = Math.hypot(x2 - x1, y2 - y1) || 1; const ux = (x2 - x1) / L, uy = (y2 - y1) / L;
  const h = 26; const hx = x2 - ux * h, hy = y2 - uy * h;
  return <>
    <Draw d={wobbly(x1, y1, x2, y2, seed, 3, sag)} start={start} frames={12} color={color} width={width} />
    <Draw d={`M ${hx - uy * 15 - ux * 4} ${hy + ux * 15 - uy * 4} L ${x2} ${y2} L ${hx + uy * 13} ${hy - ux * 13}`} start={start + 11} frames={5} color={color} width={width} />
  </>;
};

// ---------------------------------------------------------------- rubber stamp
/** A rubber stamp that thumps in: comes down fast, squashes, leaves ink with a worn edge and a little bleed. */
export const Stamp: React.FC<{text: string; sub?: string; start?: number; color: string; size?: number; rot?: number; style?: React.CSSProperties; seed?: number; onDark?: boolean}> = ({text, sub, start = 0, color, size = 44, rot = -5, style, seed = 3, onDark}) => {
  const f = useCurrentFrame() - start;
  if (f < 0) return null;
  const down = interpolate(f, [0, 4], [0, 1], {...K, easing: Easing.in(Easing.cubic)});
  const sc = f < 4 ? interpolate(down, [0, 1], [1.9, 0.93]) : interpolate(f, [4, 6, 10], [0.93, 1.03, 1], K);
  const id = `stw${seed}${Math.round(size)}`;
  return (
    <div style={{position: 'absolute', ...style, transform: `${style?.transform ? style.transform + ' ' : ''}rotate(${rot}deg) scale(${sc})`, opacity: interpolate(f, [0, 2], [0, 1], K), mixBlendMode: onDark ? 'normal' : 'multiply'}}>
      <svg width={0} height={0} style={{position: 'absolute'}}><filter id={id} x="-5%" y="-10%" width="110%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency={0.09} numOctaves={3} seed={seed} result="n" />
        <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  9 0 0 0 -1.9" result="ink" />
        <feComposite in="SourceGraphic" in2="ink" operator="in" />
      </filter></svg>
      {/* the bleed: a soft halo of the same ink that spreads a little after the hit */}
      <div style={{position: 'absolute', inset: 0, border: `${size * 0.11}px solid ${color}`, borderRadius: size * 0.16, filter: `blur(${interpolate(f, [4, 14], [1, 5], K)}px)`, opacity: interpolate(f, [4, 8], [0, 0.32], K)}} />
      <div style={{filter: `url(#${id})`, border: `${size * 0.11}px solid ${color}`, borderRadius: size * 0.16, padding: `${size * 0.1}px ${size * 0.36}px ${size * 0.06}px`, textAlign: 'center', boxShadow: `inset 0 0 0 ${size * 0.05}px transparent, inset 0 0 0 ${size * 0.085}px ${color}`}}>
        <div style={{fontFamily: uCond, fontSize: size, lineHeight: 1.12, letterSpacing: size * 0.07, color, textTransform: 'uppercase', whiteSpace: 'nowrap'}}>{text}</div>
        {sub ? <div style={{fontFamily: uType, fontSize: size * 0.4, letterSpacing: size * 0.05, color, textTransform: 'uppercase', whiteSpace: 'nowrap', marginTop: -size * 0.04, paddingBottom: size * 0.06}}>{sub}</div> : null}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------- light, weight
/** A warm light leak over a change of picture: a quick wash from one side, gone in a third of a second. */
export const LightLeak: React.FC<{start?: number; frames?: number; side?: number; strength?: number; blend?: 'screen' | 'normal'}> = ({start = 0, frames = 9, side = 0, strength = 0.8, blend = 'screen'}) => {
  const f = useCurrentFrame() - start;
  if (f < 0 || f > frames) return null;
  const o = interpolate(f, [0, 2, frames], [strength, strength * 0.75, 0], K);
  const x = (side % 2 ? 82 : 16) + (f / frames) * (side % 2 ? -26 : 26);
  return <AbsoluteFill style={{pointerEvents: 'none', mixBlendMode: blend, opacity: o, background: `radial-gradient(ellipse 70% 120% at ${x}% ${30 + (side * 23) % 40}%, #ffd9a0, #ff9a3c 32%, rgba(255,110,40,0.35) 58%, rgba(255,110,40,0) 80%)`}} />;
};

/** Scale of a number that has just finished counting: a small overshoot, like something heavy coming to rest. */
export const thud = (f: number, at: number, fps: number, amount = 0.13) => {
  if (f < at) return 1;
  const s = spring({frame: f - at, fps, config: {damping: 9, stiffness: 260, mass: 0.6}});
  return 1 + amount * Math.max(-0.4, 1 - s) * Math.min(1, (f - at + 1) / 2);
};
/** Growth with mass: slow to start, runs past the mark a little, comes back (ease-out-back). */
export const grow = (f: number, start: number, frames = 24) => interpolate(f, [start, start + frames], [0, 1], {...K, easing: Easing.out(Easing.back(1.5))});

/** A caption strip under a photo print, in the typewriter face. */
export const PrintCaption: React.FC<{text: string; color?: string; size?: number}> = ({text, color = '#3a3632', size = 24}) => (
  <div style={{fontFamily: uType, fontSize: size, color, letterSpacing: 0.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{text}</div>
);
export const serifItalic: React.CSSProperties = {fontFamily: uSerif, fontStyle: 'italic'};
