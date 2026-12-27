// Trailer kit: the building blocks of a scene-based trailer opening (docs/rules/02_STORYTELLING.md, "Trailer: the approved method").
// A trailer is 10 to 14 composed scenes. In each scene several real pieces (film prints, scanned pages, typed labels) move together
// on one surface, a pencil marks the exact words, and the outgoing scene lifts off like a sheet so nothing ever stops at a join.
// Every video gets its own theme (surface, paper, ink, pencil colour); the blocks stay the same.
import React from 'react';
import {AbsoluteFill, Easing, Img, OffthreadVideo, Sequence, interpolate, random, spring, staticFile, useCurrentFrame} from 'remotion';
import {uCond, uType} from './longformFonts';

export const CL = {extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const};
export const fr = (s: number, fps = 30) => Math.round(s * fps);
export const eo = (f: number, a: number, b: number) => interpolate(f, [a, b], [0, 1], {...CL, easing: Easing.out(Easing.cubic)});
export const eio = (f: number, a: number, b: number) => interpolate(f, [a, b], [0, 1], {...CL, easing: Easing.inOut(Easing.cubic)});
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
export const OV = 16; // frames each scene keeps running under the next one

export type TrailerTheme = {
  job: string;        // assets live in remotion/public/jobs/<job>/
  surface: string;    // colour behind everything
  surfaceImg?: string; // optional texture laid over the surface (file in the job folder)
  paper: string;      // print borders and light labels
  ink: string;        // typed text
  pencil: string;     // the one accent colour: strokes, rings, the title's mark
  labelImg?: string;  // optional texture for light labels
  grade?: string;     // CSS filter put on every film print unless the piece sets its own
  grain?: string[];   // optional grain frames, cycled every 2 frames
};
const Ctx = React.createContext<TrailerTheme>({job: 'demo', surface: '#131c2b', paper: '#e9e0c9', ink: '#141a24', pencil: '#a63a30'});
export const ThemeProvider = Ctx.Provider;
export const useTheme = () => React.useContext(Ctx);
export const useAsset = () => { const t = useTheme(); return (n: string) => staticFile(`jobs/${t.job}/${n}`); };

/** The moving surface every scene sits on. */
export const Surface: React.FC<{dx?: number; dark?: number}> = ({dx = 0, dark = 0}) => {
  const f = useCurrentFrame(); const t = useTheme(); const A = useAsset();
  return <AbsoluteFill style={{background: t.surface, overflow: 'hidden'}}>
    {t.surfaceImg ? <Img src={A(t.surfaceImg)} style={{position: 'absolute', left: -340, top: -210, width: 2600, height: 1500, transform: `translate(${dx - f * 0.35}px, ${-f * 0.12}px)`}} /> : null}
    <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 42%, rgba(255,255,255,0.10) 0%, rgba(0,0,0,0) 60%)'}} />
    {dark ? <AbsoluteFill style={{background: '#000', opacity: dark}} /> : null}
  </AbsoluteFill>;
};
/** Film grain over the whole frame. Keep it light: the rulebook caps grain at 0.04 over faces and footage. */
export const Grain: React.FC<{opacity?: number}> = ({opacity = 0.04}) => {
  const f = useCurrentFrame(); const t = useTheme(); const A = useAsset();
  if (!t.grain || !t.grain.length) return null;
  return <AbsoluteFill style={{pointerEvents: 'none', opacity, mixBlendMode: 'overlay'}}><Img src={A(t.grain[Math.floor(f / 2) % t.grain.length])} style={{width: '100%', height: '100%'}} /></AbsoluteFill>;
};
/** A slow camera move over a whole scene: [x, y, scale, rotation] from one state to another. */
export const Cam: React.FC<{len: number; from: [number, number, number, number?]; to: [number, number, number, number?]; children: React.ReactNode}> = ({len, from, to, children}) => {
  const p = interpolate(useCurrentFrame(), [0, len], [0, 1], {...CL, easing: Easing.inOut(Easing.quad)});
  return <AbsoluteFill style={{transform: `translate(${lerp(from[0], to[0], p)}px, ${lerp(from[1], to[1], p)}px) scale(${lerp(from[2], to[2], p)}) rotate(${lerp(from[3] ?? 0, to[3] ?? 0, p)}deg)`}}>{children}</AbsoluteFill>;
};

export type PieceMove = {at?: number; out?: number; rot?: number; from?: [number, number, number]; to?: [number, number, number]; z?: number; drift?: number};
/** A film print: a clip that plays (or a still) in a paper border, with its source typed in the margin. The source line is not optional. */
export const Print: React.FC<PieceMove & {src: string; video?: boolean; seconds?: number; start?: number; x: number; y: number; w: number; cap: string; filter?: string; ratio?: number; pos?: string; capSize?: number; children?: React.ReactNode}> =
  ({src, video, seconds = 8, start = 0, x, y, w, cap, at = 0, out = 1e6, rot = 0, from = [0, 500, 8], to = [0, -1300, -6], filter, z, ratio = 0.75, pos = '50% 30%', capSize = 26, children, drift = 1}) => {
  const f = useCurrentFrame(); const t = useTheme(); const A = useAsset();
  if (f < at) return null;
  const s = at <= 0 ? 1 : spring({frame: f - at, fps: 30, config: {damping: 17, stiffness: 120}});
  const o = interpolate(f, [out, out + 14], [0, 1], {...CL, easing: Easing.in(Easing.cubic)}); if (o >= 1) return null;
  const b = Math.max(12, Math.round(w * 0.018)), h = Math.round((w - 2 * b) * ratio), age = f - at;
  const fill: React.CSSProperties = {position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: pos, filter: filter ?? t.grade};
  return <div style={{position: 'absolute', left: x, top: y, width: w, zIndex: z, padding: b, paddingBottom: 0, boxSizing: 'border-box', background: t.paper, boxShadow: '0 26px 60px rgba(0,0,0,0.6), 0 3px 8px rgba(0,0,0,0.45)', opacity: from[0] || from[1] ? Math.min(1, s * 3) : 1,
    transform: `translate(${from[0] * (1 - s) + to[0] * o}px, ${from[1] * (1 - s) + to[1] * o + age * -0.1 * drift}px) rotate(${rot + from[2] * (1 - s) + to[2] * o + age * 0.006 * drift}deg)`}}>
    <div style={{position: 'relative', width: '100%', height: h, overflow: 'hidden', background: '#0b0f16'}}>
      {video
        ? <Sequence from={Math.max(0, at)} durationInFrames={Math.max(1, Math.floor(seconds * 30) - Math.round(start * 30))} layout="none"><OffthreadVideo src={A(src)} muted startFrom={Math.round(start * 30)} style={fill} /></Sequence>
        : <Img src={A(src)} style={{...fill, transform: `scale(${1.02 + age * 0.0005})`}} />}
      <div style={{position: 'absolute', inset: 0, boxShadow: 'inset 0 0 60px rgba(5,10,18,0.5)'}} />
      {children}
    </div>
    <div style={{fontFamily: uType, fontSize: capSize, lineHeight: 1, color: t.ink, padding: `${capSize * 0.45}px 4px ${capSize * 0.36}px`, whiteSpace: 'nowrap', overflow: 'hidden'}}>{cap}</div>
  </div>;
};
/** A real document: the scan laid on paper, never written over except by the pencil on top. `size` is the scan's [width, height]. */
export const Doc: React.FC<PieceMove & {src: string; size: [number, number]; x: number; y: number; w: number; cap?: string; children?: React.ReactNode}> =
  ({src, size, x, y, w, at = 0, out = 1e6, rot = 0, cap, from = [0, 700, -7], to = [0, -1300, 5], children, z, drift = 1}) => {
  const f = useCurrentFrame(); const t = useTheme(); const A = useAsset();
  if (f < at) return null;
  const s = at <= 0 ? 1 : spring({frame: f - at, fps: 30, config: {damping: 18, stiffness: 110}});
  const o = interpolate(f, [out, out + 14], [0, 1], {...CL, easing: Easing.in(Easing.cubic)}); if (o >= 1) return null;
  const age = f - at;
  return <div style={{position: 'absolute', left: x, top: y, width: w, zIndex: z, background: '#e8e2d2', boxShadow: '0 26px 60px rgba(0,0,0,0.6)', transform: `translate(${from[0] * (1 - s) + to[0] * o}px, ${from[1] * (1 - s) + to[1] * o - age * 0.16 * drift}px) rotate(${rot + from[2] * (1 - s) + to[2] * o}deg)`}}>
    <div style={{position: 'relative', width: w, height: w * size[1] / size[0]}}><Img src={A(src)} style={{width: '100%', height: '100%', mixBlendMode: 'multiply', opacity: 0.92}} />{children}</div>
    {cap ? <div style={{fontFamily: uType, fontSize: 26, color: t.paper, background: t.ink, padding: '9px 16px 5px', position: 'absolute', left: 0, top: '100%', whiteSpace: 'nowrap'}}>{cap}</div> : null}
  </div>;
};
/** A typed label that wipes in: a date, a place, a half-told line. */
export const Label: React.FC<{t: React.ReactNode; x: number; y: number; at?: number; out?: number; size?: number; dark?: boolean; rot?: number; z?: number}> = ({t, x, y, at = 0, out = 1e6, size = 38, dark, rot = 0, z = 20}) => {
  const f = useCurrentFrame(); const th = useTheme(); const A = useAsset();
  if (f < at || f > out + 10) return null; const p = eo(f, at, at + 10);
  return <div style={{position: 'absolute', left: x, top: y, zIndex: z, fontFamily: uType, fontSize: size, lineHeight: 1.12, color: dark ? th.paper : th.ink, padding: '12px 22px 7px', whiteSpace: 'nowrap', transform: `rotate(${rot}deg)`, clipPath: `inset(-20px ${100 - p * 100 - (p >= 1 ? 20 : 0)}% -20px -20px)`, opacity: 1 - eo(f, out, out + 8)}}>
    <div style={{position: 'absolute', inset: 0, background: dark ? th.ink : th.paper, backgroundImage: !dark && th.labelImg ? `url(${A(th.labelImg)})` : undefined, boxShadow: '0 10px 24px rgba(0,0,0,0.5)'}} /><div style={{position: 'relative'}}>{t}</div></div>;
};
/** The pencil: a rough drawn stroke along an SVG path in a local box. `p` runs 0 to 1. Use it on the exact words of a page. */
export const Pencil: React.FC<{d: string; w: number; h: number; p: number; sw?: number; style?: React.CSSProperties; seed?: number; color?: string}> = ({d, w, h, p, sw = 11, style, seed = 3, color}) => {
  const t = useTheme();
  return p <= 0 ? null : <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{position: 'absolute', overflow: 'visible', ...style}}>
    <defs><filter id={'pc' + seed} x="-20%" y="-200%" width="140%" height="500%"><feTurbulence type="fractalNoise" baseFrequency="0.35" numOctaves={2} seed={seed} result="n" /><feDisplacementMap in="SourceGraphic" in2="n" scale="5" result="r" /><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -4 3.1" result="g" /><feComposite in="r" in2="g" operator="in" /></filter></defs>
    <path d={d} pathLength={1} fill="none" stroke={color ?? t.pencil} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 1" strokeDashoffset={1 - Math.min(1, p)} filter={`url(#pc${seed})`} />
  </svg>;
};
/** A hand-drawn ring around a point. */
export const Ring: React.FC<{x: number; y: number; r: number; p: number; seed: number; sw?: number}> = ({x, y, r, p, seed, sw = 8}) =>
  <Pencil d={`M ${r * 1.5} ${r * 0.2} C ${r * 0.4} ${-r * 0.1}, ${-r * 0.1} ${r}, ${r * 0.3} ${r * 1.6} C ${r} ${r * 2.3}, ${r * 2.2} ${r * 1.7}, ${r * 2} ${r * 0.8} C ${r * 1.8} ${r * 0.1}, ${r * 1.2} 0, ${r * 0.8} ${r * 0.14}`} w={r * 2} h={r * 2} p={p} sw={sw} seed={seed} style={{left: x - r, top: y - r}} />;
/** Text that types itself, one letter at a time, slightly uneven like a typewriter. */
export const Typed: React.FC<{t: string; f: number; at: number; per?: number; style?: React.CSSProperties}> = ({t, f, at, per = 2.4, style}) => {
  const n = Math.max(0, Math.min(t.length, Math.floor((f - at) / per) + 1));
  return <span style={{fontFamily: uType, ...style}}>{t.split('').map((c, i) => <span key={i} style={{opacity: f >= at && i < n ? 0.86 + random(t + i) * 0.14 : 0, display: 'inline-block', whiteSpace: 'pre', transform: `translateY(${(random(t + 'y' + i) - 0.5) * 4}px)`}}>{c}</span>)}</span>;
};
/** The join: the outgoing scene is a sheet that lifts off while the next scene is already moving under it. */
export const Lift: React.FC<{at: number; children: React.ReactNode; dir?: 'up' | 'left' | 'right'}> = ({at, children, dir = 'up'}) => {
  const f = useCurrentFrame(); const p = interpolate(f, [at, at + OV - 1], [0, 1], {...CL, easing: Easing.in(Easing.quad)});
  if (p <= 0) return <>{children}</>;
  const t = dir === 'up' ? `translateY(${-p * 1180}px) rotate(${p * -4}deg)` : `translateX(${(dir === 'left' ? -1 : 1) * p * 2060}px) rotate(${(dir === 'left' ? -1 : 1) * p * 4}deg)`;
  return <AbsoluteFill style={{transform: t, transformOrigin: dir === 'up' ? '0% 100%' : '50% 100%', boxShadow: '0 40px 90px rgba(0,0,0,0.85)', zIndex: 50}}>{children}</AbsoluteFill>;
};
/** One scene on the timeline, in frames. Every scene but the last hands over with a Lift. */
export const Scene: React.FC<{from: number; to: number; dir?: 'up' | 'left' | 'right'; last?: boolean; children: React.ReactNode; z: number}> = ({from, to, dir, last, children, z}) => {
  const t = useTheme();
  return <Sequence from={from} durationInFrames={to - from + (last ? 0 : OV)} style={{zIndex: z}}>{last ? children : <Lift at={to - from} dir={dir}><AbsoluteFill style={{overflow: 'hidden', background: t.surface}}>{children}</AbsoluteFill></Lift>}</Sequence>;
};
/** The ending: pieces of the story fly in, lock into one wall, and the title is printed across the pieces themselves. */
export const TitleWall: React.FC<{pieces: string[]; title: string; len: number; cols?: number; rows?: number}> = ({pieces, title, len, cols = 6, rows = 4}) => {
  const f = useCurrentFrame(); const t = useTheme(); const A = useAsset();
  const cw = 1920 / cols, ch = 1080 / rows, lock = Math.min(len - 40, 70);
  return <AbsoluteFill style={{background: t.surface, overflow: 'hidden'}}>
    {Array.from({length: cols * rows}).map((_, i) => {
      const src = pieces[i % Math.max(1, pieces.length)]; const c = i % cols, r = Math.floor(i / cols);
      const at = Math.round(random('tw' + i) * (lock - 24)); const s = spring({frame: f - at, fps: 30, config: {damping: 19, stiffness: 90}});
      const dx = (random('twx' + i) - 0.5) * 2600, dy = (random('twy' + i) - 0.5) * 1800, dr = (random('twr' + i) - 0.5) * 50;
      return <div key={i} style={{position: 'absolute', left: c * cw, top: r * ch, width: cw, height: ch, padding: 5, boxSizing: 'border-box', opacity: f >= at ? 1 : 0, transform: `translate(${dx * (1 - s)}px, ${dy * (1 - s)}px) rotate(${dr * (1 - s)}deg)`}}>
        {src ? <Img src={A(src)} style={{width: '100%', height: '100%', objectFit: 'cover', filter: t.grade}} /> : <div style={{width: '100%', height: '100%', background: t.paper}} />}</div>;
    })}
    <AbsoluteFill style={{background: '#000', opacity: 0.45 * eo(f, lock - 10, lock + 14)}} />
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center'}}>
      <div style={{fontFamily: uCond, fontSize: 210, lineHeight: 0.95, letterSpacing: 4, textTransform: 'uppercase', color: t.paper, textAlign: 'center', maxWidth: 1700, mixBlendMode: 'screen', opacity: eo(f, lock, lock + 12), transform: `scale(${lerp(1.08, 1, eo(f, lock, lock + 26))})`}}>{title}</div>
      <Pencil d="M 6 16 C 240 2, 520 28, 820 8" w={826} h={28} p={eio(f, lock + 14, lock + 34)} sw={13} seed={31} style={{position: 'relative', marginTop: 18}} />
    </AbsoluteFill>
  </AbsoluteFill>;
};
