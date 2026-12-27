// Concept explainers: each one SHOWS how something works, in steps that change every 2-3 seconds.
// The diamond press uses the Anatomy kit (MIT, github.com/wheresryan22/anatomy, copied into ./iso) for
// real isometric solids; the others are frame-driven SVG simulations. All are deterministic per frame.
import React from 'react';
import {NK, RK} from './BrandOptions';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig, Easing, random, Img, staticFile} from 'remotion';
import {body, display, mono, cinzel, cormorant} from './fonts';
import './iso/iso.css';
import {BoardScene} from './Board';
import {PaperScene} from './PaperCut';
import {cylinder, extrude, circleRing, fitProjection, iso, knurl, radialTicks, slabOf, type Point3, type Projection, type SolidPaths} from './iso/iso-kit';
import {Solid, Line} from './iso/draw';

const C = {extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const};
type Look = {bg: string; ink: string; soft: string; hi: string; a: string; b: string; head: string; dark: boolean};
const LOOK = (theme?: string): Look => theme === 'news' || theme === 'noir' || theme === 'space'
  ? {bg: NK.bg, ink: NK.ink, soft: NK.soft, hi: NK.hi, a: NK.accent, b: NK.c3, head: display, dark: true}
  : {...RK.paper!, head: cinzel, dark: false};

// Step captions: one short line per step, the active one pops in. Steps split the scene evenly.
// Step boundaries come from the narration (frames where each cue word is spoken); else split evenly.
const AtCtx = React.createContext<number[] | null>(null);
const TxtCtx = React.createContext<string[] | null>(null);
const useTexts = (def: string[]) => { const t = React.useContext(TxtCtx); return t && t.length === def.length ? t : def; };
const useStep = (len: number, n: number) => {
  const f = useCurrentFrame();
  const ctx = React.useContext(AtCtx);
  const at = ctx && ctx.length === n ? ctx : Array.from({length: n}, (_, k) => (k * len) / n);
  let i = 0;
  for (let k = 0; k < n; k++) if (f >= at[k]) i = k;
  const end = i + 1 < n ? at[i + 1] : len;
  const per = Math.max(1, end - at[i]);
  const t = Math.min(1, Math.max(0, (f - at[i]) / per));
  return {i, t, f, per, start: at[i], P: i + t};
};
const StepCaption: React.FC<{steps: string[]; len: number; look: Look; title?: string}> = ({steps, len, look, title}) => {
  const {i, f, per} = useStep(len, steps.length);
  const {fps} = useVideoConfig();
  const {start} = useStep(len, steps.length);
  const s = spring({frame: Math.round(f - start), fps, config: {damping: 13, stiffness: 170}});
  return (
    <>
      {title ? <div style={{position: 'absolute', top: 46, left: 70, fontFamily: look.head, fontSize: 54, color: look.ink, fontWeight: 800, letterSpacing: 1}}>{title}</div> : null}
      <div style={{position: 'absolute', top: title ? 118 : 50, left: 70, display: 'flex', gap: 10}}>
        {steps.map((_, k) => <div key={k} style={{width: k === i ? 46 : 14, height: 14, borderRadius: 7, background: k <= i ? look.hi : look.soft, opacity: k <= i ? 1 : 0.35}} />)}
      </div>
      <div style={{position: 'absolute', bottom: 270, left: 0, right: 0, textAlign: 'center'}}>
        <span style={{display: 'inline-block', transform: `translateY(${(1 - s) * 30}px) scale(${0.85 + 0.15 * s})`, opacity: s, fontFamily: body, fontWeight: 800,
          fontSize: 44, color: look.dark ? '#06101f' : '#fff8ea', background: look.hi, padding: '12px 30px', borderRadius: 16, boxShadow: '0 12px 40px rgba(0,0,0,0.35)'}}>{steps[i]}</span>
      </div>
    </>
  );
};
const Backdrop: React.FC<{look: Look}> = ({look}) => {
  const f = useCurrentFrame();
  return <AbsoluteFill style={{background: look.dark ? `radial-gradient(circle at ${50 + Math.sin(f / 90) * 8}% 45%, ${NK.panel}, ${look.bg} 70%)` : `radial-gradient(circle at 50% 40%, #fffaf0, ${look.bg} 75%)`}} />;
};
// Gentle camera: slow push-in plus a framing change at every step, so the picture never holds still.
const NOZOOM = 0;
const Cam: React.FC<{len: number; n: number; children: React.ReactNode; focus?: [number, number, number][]}> = ({len, n, children, focus}) => {
  const {i, t} = useStep(len, n);
  const fr = focus || [[1, 0, 0]];
  const [z0, x0, y0] = fr[Math.max(0, i - 1) % fr.length], [z1, x1, y1] = fr[i % fr.length];
  const k = interpolate(t, [0, 0.25], [0, 1], {...C, easing: Easing.inOut(Easing.cubic)});
  const z = (i === 0 ? z1 : z0 + (z1 - z0) * k) * (1 + t * 0.03), x = i === 0 ? x1 : x0 + (x1 - x0) * k, y = i === 0 ? y1 : y0 + (y1 - y0) * k;
  return <AbsoluteFill style={{transform: `translate(${x}px, ${y}px) scale(${z})`, transformOrigin: '960px 540px'}}>{children}</AbsoluteFill>;
};

// ---------------------------------------------------------------- 1. Diamond anvil cell (Anatomy kit)
function frustum(cx: number, cy: number, r0: number, r1: number, z0: number, z1: number, P: Projection, sides = 8) {
  const a = circleRing(cx, cy, r0, sides), b = circleRing(cx, cy, r1, sides);
  const faces = a.map((p, k) => {
    const q = a[(k + 1) % sides], q2 = b[(k + 1) % sides], p2 = b[k];
    const pts: Point3[] = [[p[0], p[1], z0], [q[0], q[1], z0], [q2[0], q2[1], z1], [p2[0], p2[1], z1]];
    const mid = (p[0] + q[0]) / 2 - cx + (p[1] + q[1]) / 2 - cy;
    return {d: 'M' + pts.map((pt) => iso(pt, P).join(' ')).join('L') + 'Z', depth: mid, shade: k % 4};
  });
  return faces.sort((u, v) => u.depth - v.depth);
}
export const DiamondPressScene: React.FC<{len: number; theme?: string; pressure?: number; title?: string}> = ({len, theme, pressure = 2500000, title}) => {
  const look = LOOK(theme);
  const f = useCurrentFrame();
  const steps = useTexts(['Two diamonds, tip to tip', 'Turn the screw: the top diamond presses down', 'Tiny tips turn force into huge pressure', 'Deeper than the ocean floor', 'Close to the centre of the Earth', 'The sample is squeezed: atoms pushed together']);
  const {i, t, P: SP} = useStep(len, steps.length);
  const P = fitProjection([[-60, -60, 0], [60, 60, 0], [-60, -60, 150], [60, 60, 150]], 900, 760, {pad: 40});
  // press travel: 0 -> 1 across steps 1..4
  const press = interpolate(SP, [1, 5], [0, 1], {...C, easing: Easing.inOut(Easing.cubic)});
  const gap = 10 - 8.5 * press;
  const logP = interpolate(press, [0, 0.25, 0.55, 1], [0, Math.log10(1100), Math.log10(3.6e5), Math.log10(pressure)]);
  const atm = Math.round(Math.pow(10, logP));
  const base = slabOf({x: -55, y: -40, w: 110, d: 80, r: 6}, 0, 8, P, 8, 1);
  const postL = cylinder(-40, 0, 6, 8, 120, P), postR = cylinder(40, 0, 6, 8, 120, P);
  const lowSeat = cylinder(0, 0, 14, 8, 30, P);
  const topZ = 60 + gap + 22 - 28;
  const beam = slabOf({x: -52, y: -12, w: 104, d: 24, r: 4}, 128, 10, P, 8, 1);
  const carriage = slabOf({x: -30, y: -14, w: 60, d: 28, r: 4}, topZ + 28, 10, P);
  const screw = cylinder(0, 0, 4, topZ + 38, 128 - topZ - 38 + 22, P);
  const knob = cylinder(0, 0, 12, 150, 8, P);
  const kn = knurl(0, 0, 12, 150, 158, 24, P);
  const tipZ = 60 + gap;
  const dLow = frustum(0, 0, 13, 3, 38, 60, P), dTop = frustum(0, 0, 3, 13, tipZ, tipZ + 22, P);
  const tipLow = iso([0, 0, 60], P), tipTop = iso([0, 0, tipZ], P);
  const shadeCol = look.dark ? ['#9fe8ff', '#6fd3f5', '#4ab6e0', '#c6f4ff'] : ['#cfe9ef', '#a9d5df', '#86bfcc', '#e8f6f9'];
  const needle = interpolate(logP, [0, Math.log10(pressure)], [-130, 130]);
  // inset: atoms squeezed (last step)
  const squeeze = interpolate(SP, [5, 6], [0, 1], C);
  return (
    <AbsoluteFill className="iso" data-theme="light" style={{background: look.bg}}>
      <Backdrop look={look} />
      <Cam len={len} n={steps.length} focus={[[1, 0, 0], [1.08, 0, 30], [1.6, 0, 220], [1.05, -40, 0], [1.05, -40, 0], [1.0, 0, 0]]}>
        <svg viewBox={`0 0 900 760`} width={1080} height={912} style={{position: 'absolute', left: 140, top: 40, overflow: 'visible', filter: look.dark ? 'drop-shadow(0 0 40px rgba(62,240,255,0.25))' : undefined}}>
          <Solid paths={base} tone="mid" halo />
          <Solid paths={postL} tone="mid" />
          <Solid paths={lowSeat} tone="mid" />
          {dLow.map((q, k) => <path key={'l' + k} d={q.d} fill={shadeCol[q.shade]} stroke={look.dark ? '#e8fbff' : '#4b7480'} strokeWidth={0.8} />)}
          {dTop.map((q, k) => <path key={'t' + k} d={q.d} fill={shadeCol[(q.shade + 1) % 4]} stroke={look.dark ? '#e8fbff' : '#4b7480'} strokeWidth={0.8} />)}
          <Solid paths={carriage} tone="hi" lit={i === 1} />
          <Solid paths={screw} tone="mid" />
          <Solid paths={postR} tone="mid" />
          <Solid paths={beam} tone="mid" />
          <g style={{transformBox: 'fill-box', transformOrigin: 'center', transform: `rotate(${press * 720}deg)`}}><Solid paths={knob} tone="hi" lit={i === 1} /><Line d={kn as any} tone="mid" /></g>
          {/* sample glow between the tips */}
          <circle cx={(tipLow[0] + tipTop[0]) / 2} cy={(tipLow[1] + tipTop[1]) / 2} r={4 + press * 2} fill={look.a} opacity={0.5 + 0.5 * press} style={{filter: `drop-shadow(0 0 ${6 + press * 14}px ${look.a})`}} />
          {/* force arrows */}
          {i >= 1 && i <= 4 ? [0, 1].map((k) => { const y = iso([0, 0, 175 + k * 16 - ((f / 2) % 16)], P); return <path key={k} d={`M ${y[0]} ${y[1]} l -10 -16 l 20 0 Z`} fill={look.hi} opacity={0.9} transform={`rotate(180 ${y[0]} ${y[1]})`} />; }) : null}
        </svg>
        {/* dial gauge with a log scale */}
        <svg width={460} height={460} style={{position: 'absolute', left: 1330, top: 220}}>
          <circle cx={230} cy={230} r={200} fill={look.dark ? NK.panel : '#fffaf0'} stroke={look.ink} strokeWidth={6} />
          {Array.from({length: 27}, (_, k) => { const a = (-130 + k * 10) * Math.PI / 180 - Math.PI / 2; const L = k % 5 === 0 ? 26 : 12;
            return <line key={k} x1={230 + Math.cos(a) * 180} y1={230 + Math.sin(a) * 180} x2={230 + Math.cos(a) * (180 - L)} y2={230 + Math.sin(a) * (180 - L)} stroke={look.ink} strokeWidth={k % 5 === 0 ? 4 : 2} />; })}
          <line x1={230} y1={230} x2={230 + Math.cos((needle - 90) * Math.PI / 180) * 160} y2={230 + Math.sin((needle - 90) * Math.PI / 180) * 160} stroke={look.a} strokeWidth={8} strokeLinecap="round" />
          <circle cx={230} cy={230} r={16} fill={look.ink} />
          <text x={230} y={330} textAnchor="middle" fontFamily={display} fontSize={50} fill={look.ink}>{atm.toLocaleString('en-US')}</text>
          <text x={230} y={366} textAnchor="middle" fontFamily={mono} fontSize={20} fill={look.soft}>× AIR PRESSURE</text>
        </svg>
        {[['Ocean floor ~1,100×', 0.25], ["Earth's centre ~3,600,000×", 0.55]].map(([txt, at], k) => {
          const on = press >= (at as number);
          return <div key={k} style={{position: 'absolute', left: 1360, top: 700 + k * 64, fontFamily: body, fontWeight: 800, fontSize: 30, color: on ? look.hi : look.soft, opacity: on ? 1 : 0.4}}>{on ? '✓ ' : '○ '}{txt as string}</div>;
        })}
        {/* inset: atoms pushed together */}
        {i >= steps.length - 1 ? (
          <svg width={520} height={520} style={{position: 'absolute', left: 90, top: 250}}>
            <rect x={10} y={10} width={500} height={500} rx={30} fill={look.dark ? NK.deep : '#fff8ea'} stroke={look.hi} strokeWidth={5} />
            {Array.from({length: 36}, (_, k) => { const gx = k % 6, gy = Math.floor(k / 6); const sp = 70 - 26 * squeeze; const ox = 260 - sp * 2.5, oy = 260 - sp * 2.5;
              return <circle key={k} cx={ox + gx * sp + Math.sin(f / 4 + k) * 2} cy={oy + gy * sp + Math.cos(f / 5 + k) * 2} r={14} fill={k % 7 === 0 ? look.a : look.hi} />; })}
            <text x={260} y={490} textAnchor="middle" fontFamily={mono} fontSize={22} fill={look.ink}>ATOMS IN THE SAMPLE</text>
          </svg>) : null}
      </Cam>
      <StepCaption steps={steps} len={len} look={look} title={title || 'How the squeeze works'} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 2. Resistance vs superconductor
export const ResistanceScene: React.FC<{len: number; theme?: string; title?: string}> = ({len, theme, title}) => {
  const look = LOOK(theme);
  const f = useCurrentFrame();
  const steps = useTexts(['Electricity = electrons moving through metal', 'Normal metal: they bump into atoms', 'Every bump wastes energy as heat', 'Cool it past the critical point…', 'Electrons pair up and glide', 'Resistance: exactly zero']);
  const {i, P} = useStep(len, steps.length);
  const superOn = i >= 4;
  const heat = interpolate(i, [1, 2, 3, 4], [0.2, 1, 0.8, 0], C);
  const cool = interpolate(P, [3, 4], [0, 1], C);
  const W0 = 160, W1 = 1760, Y0 = 330, Y1 = 750;
  const atoms = Array.from({length: 7 * 4}, (_, k) => [W0 + 120 + (k % 7) * 230, Y0 + 60 + Math.floor(k / 7) * 100] as [number, number]);
  const ohm = superOn ? interpolate(P, [4, 4.8], [12.4, 0], C) : 12.4;
  return (
    <AbsoluteFill style={{background: look.bg}}>
      <Backdrop look={look} />
      <Cam len={len} n={steps.length} focus={[[1, 0, 0], [1.15, 0, 0], [1.05, 0, 0], [1, 0, 0], [1.2, -100, 0], [1, 0, 0]]}>
        <svg width={1920} height={1080} style={{position: 'absolute'}}>
          <rect x={W0} y={Y0} width={W1 - W0} height={Y1 - Y0} rx={40} fill={look.dark ? '#13213f' : '#e2cfa8'} stroke={look.ink} strokeWidth={4} />
          <rect x={W0} y={Y0} width={W1 - W0} height={Y1 - Y0} rx={40} fill="#ff5a1f" opacity={0.35 * heat} />
          <rect x={W0} y={Y0} width={W1 - W0} height={Y1 - Y0} rx={40} fill="#7fd8ff" opacity={0.3 * cool} />
          {atoms.map(([x, y], k) => { const jig = superOn ? 0.5 : 3 + heat * 5; return <circle key={k} cx={x + Math.sin(f * 0.9 + k) * jig} cy={y + Math.cos(f * 1.1 + k * 2) * jig} r={26} fill={look.dark ? '#2b3f6e' : '#b9a27a'} stroke={look.soft} strokeWidth={3} />; })}
          {Array.from({length: 14}, (_, k) => {
            const lane = k % 4; const speed = superOn ? 9 : 4;
            let x = W0 + ((f * speed + k * 137) % (W1 - W0)); let y = Y0 + 110 + lane * 100 - 50;
            if (!superOn && i >= 1) { y += Math.sin(f * 0.5 + k) * 34; x += Math.sin(f * 0.37 + k * 3) * 30; }
            const pair = superOn && k % 2 === 1;
            if (pair) { const prev = W0 + ((f * speed + (k - 1) * 137) % (W1 - W0)); x = prev - 46; y = Y0 + 110 + ((k - 1) % 4) * 100 - 50; }
            return <g key={k}><circle cx={x} cy={y} r={13} fill={look.hi} style={{filter: `drop-shadow(0 0 8px ${look.hi})`}} />
              {superOn && !pair ? <line x1={x} y1={y} x2={x - 46} y2={y} stroke={look.hi} strokeWidth={3} strokeDasharray="6 6" /> : null}</g>;
          })}
          {/* heat sparks */}
          {heat > 0.1 ? Array.from({length: 10}, (_, k) => { const x = W0 + 100 + random('h' + k) * (W1 - W0 - 200); const ph = ((f + k * 9) % 30) / 30;
            return <path key={k} d={`M ${x} ${Y0 - 10 - ph * 120} q 10 -20 0 -40`} stroke="#ff7a2f" strokeWidth={5} fill="none" opacity={(1 - ph) * heat} />; }) : null}
        </svg>
        {/* meter */}
        <div style={{position: 'absolute', right: 120, top: 120, width: 360, padding: 24, borderRadius: 24, background: look.dark ? NK.panel : '#fff8ea', border: `4px solid ${look.ink}`, textAlign: 'center'}}>
          <div style={{fontFamily: mono, fontSize: 22, color: look.soft}}>RESISTANCE</div>
          <div style={{fontFamily: display, fontSize: 96, color: ohm === 0 ? look.hi : look.ink}}>{ohm.toFixed(1)} Ω</div>
          <div style={{fontFamily: mono, fontSize: 22, color: look.soft}}>{superOn ? 'SUPERCONDUCTING' : cool > 0.5 ? 'COOLING…' : 'NORMAL METAL'}</div>
        </div>
      </Cam>
      <StepCaption steps={steps} len={len} look={look} title={title || 'Why "zero resistance" matters'} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 3. Cooper pair
export const CooperPairScene: React.FC<{len: number; theme?: string; title?: string}> = ({len, theme, title}) => {
  const look = LOOK(theme);
  const f = useCurrentFrame();
  const steps = useTexts(['Atoms sit in a grid', 'An electron passes and tugs on them', 'The atoms bunch up behind it', 'That bunch pulls a second electron in', 'Now they move as a pair', 'Pairs slip through without bumping']);
  const {i, P} = useStep(len, steps.length);
  const ex = interpolate(P, [1, 6], [180, 1760], C);
  const e2 = ex - interpolate(i, [2, 3, 4], [520, 260, 150], C);
  return (
    <AbsoluteFill style={{background: look.bg}}>
      <Backdrop look={look} />
      <Cam len={len} n={steps.length} focus={[[1, 0, 0], [1.1, 0, 0], [1.25, -80, 0], [1.2, 40, 0], [1.05, 0, 0], [1, 0, 0]]}>
        <svg width={1920} height={1080} style={{position: 'absolute'}}>
          {Array.from({length: 10 * 5}, (_, k) => {
            const gx = 160 + (k % 10) * 180, gy = 300 + Math.floor(k / 10) * 120;
            const dx = ex - gx, dist = Math.abs(gy - 540);
            const pull = i >= 1 ? Math.exp(-((dx + 120) ** 2) / 40000) * Math.max(0, 1 - dist / 300) : 0;
            const ty = gy + (540 - gy) * 0.22 * pull;
            return <circle key={k} cx={gx + Math.sin(f / 7 + k) * 2} cy={ty} r={24} fill={look.dark ? '#2b3f6e' : '#b9a27a'} stroke={pull > 0.3 ? look.b : look.soft} strokeWidth={pull > 0.3 ? 6 : 3} />;
          })}
          {i >= 1 ? <circle cx={ex} cy={540} r={20} fill={look.hi} style={{filter: `drop-shadow(0 0 12px ${look.hi})`}} /> : null}
          {i >= 3 ? <circle cx={e2} cy={540} r={20} fill={look.a} style={{filter: `drop-shadow(0 0 12px ${look.a})`}} /> : null}
          {i >= 4 ? <path d={`M ${e2} 540 Q ${(ex + e2) / 2} ${470 + Math.sin(f / 4) * 10} ${ex} 540`} stroke={look.b} strokeWidth={5} fill="none" strokeDasharray="10 8" /> : null}
        </svg>
      </Cam>
      <StepCaption steps={steps} len={len} look={look} title={title || 'How electrons pair up (1957)'} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 4. Kelvin vs Celsius ruler
export const TempScaleScene: React.FC<{len: number; theme?: string; marks?: {k: number; label: string}[]; title?: string}> = ({len, theme, marks, title}) => {
  const look = LOOK(theme);
  const f = useCurrentFrame();
  const M = marks || [{k: 0, label: 'Absolute zero'}, {k: 4, label: 'Mercury, 1911'}, {k: 77, label: 'Liquid nitrogen'}, {k: 203, label: 'H3S, 2015'}, {k: 270, label: 'New record'}, {k: 273, label: 'Water freezes'}];
  const steps = useTexts(M.map((m) => `${m.k} K = ${Math.round(m.k - 273)} °C: ${m.label}`));
  const {i, P} = useStep(len, steps.length);
  const X = (k: number) => 220 + (k / 320) * 1480;
  const level = interpolate(P, M.map((_, k) => k), M.map((m) => m.k), C);
  return (
    <AbsoluteFill style={{background: look.bg}}>
      <Backdrop look={look} />
      <Cam len={len} n={steps.length} focus={M.map((m) => [1.05, (960 - X(m.k)) * 0.25, 0] as [number, number, number])}>
        <svg width={1920} height={1080} style={{position: 'absolute'}}>
          <rect x={200} y={500} width={1520} height={70} rx={35} fill={look.dark ? '#13213f' : '#e2cfa8'} stroke={look.ink} strokeWidth={4} />
          <rect x={200} y={500} width={X(level) - 200} height={70} rx={35} fill={look.hi} />
          {Array.from({length: 33}, (_, k) => <line key={k} x1={X(k * 10)} y1={580} x2={X(k * 10)} y2={k % 5 === 0 ? 620 : 600} stroke={look.ink} strokeWidth={3} />)}
          {[0, 100, 200, 300].map((k) => <text key={k} x={X(k)} y={660} textAnchor="middle" fontFamily={mono} fontSize={26} fill={look.ink}>{k} K</text>)}
          {[-273, -200, -100, 0].map((c) => <text key={c} x={X(c + 273)} y={470} textAnchor="middle" fontFamily={mono} fontSize={26} fill={look.soft}>{c} °C</text>)}
          {M.map((m, k) => {
            const on = k <= i; const s = on ? spring({frame: Math.round((P - k) * 60), fps: 30, config: {damping: 12}}) : 0;
            return <g key={k} opacity={on ? 1 : 0.15} transform={`translate(${X(m.k)} ${k % 2 ? 760 : 330}) scale(${0.6 + 0.4 * s})`}>
              <line x1={0} y1={k % 2 ? -190 : 170} x2={0} y2={k % 2 ? -40 : 40} stroke={look.a} strokeWidth={4} />
              <text x={0} y={k % 2 ? 10 : 0} textAnchor="middle" fontFamily={body} fontWeight={800} fontSize={30} fill={look.ink}>{m.label}</text>
              <text x={0} y={k % 2 ? 46 : -36} textAnchor="middle" fontFamily={display} fontSize={34} fill={look.a}>{m.k} K</text>
            </g>;
          })}
        </svg>
      </Cam>
      <StepCaption steps={steps} len={len} look={look} title={title || 'Kelvin, explained'} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 5. Magnet test (Meissner effect)
export const MagnetTestScene: React.FC<{len: number; theme?: string; title?: string}> = ({len, theme, title}) => {
  const look = LOOK(theme);
  const f = useCurrentFrame();
  const steps = useTexts(['Test 3: the magnet test', 'Above the critical point: the magnet just sits', 'Cool the material down…', 'A superconductor pushes magnetic fields out', 'So the magnet floats', 'This test is still to come for the new material']);
  const {i, P} = useStep(len, steps.length);
  const lift = interpolate(P, [3.6, 4.4], [0, 1], {...C, easing: Easing.out(Easing.back(1.6))});
  const my = 560 - lift * 170 + Math.sin(f / 10) * 6 * lift;
  return (
    <AbsoluteFill style={{background: look.bg}}>
      <Backdrop look={look} />
      <Cam len={len} n={steps.length} focus={[[1, 0, 0], [1.1, 0, 40], [1, 0, 0], [1.2, 0, -40], [1.1, 0, 0], [1, 0, 0]]}>
        <svg width={1920} height={1080} style={{position: 'absolute'}}>
          <ellipse cx={960} cy={720} rx={360} ry={70} fill={look.dark ? NK.land : '#d8c29a'} stroke={look.ink} strokeWidth={4} />
          <rect x={600} y={650} width={720} height={70} fill={look.dark ? NK.land : '#cdb38a'} />
          <ellipse cx={960} cy={650} rx={360} ry={70} fill={i >= 2 ? '#8fdcff' : (look.dark ? '#2b4580' : '#e2cfa8')} stroke={look.ink} strokeWidth={4} />
          {i >= 2 ? Array.from({length: 8}, (_, k) => { const ph = ((f + k * 11) % 60) / 60; return <circle key={k} cx={700 + k * 75} cy={640 - ph * 120} r={10 + ph * 20} fill="#cff3ff" opacity={(1 - ph) * 0.6} />; }) : null}
          {/* field lines bending around */}
          {Array.from({length: 7}, (_, k) => { const x = 760 + k * 66; const bend = (x - 960) * 0.9 * (i >= 3 ? lift : 0);
            return <path key={k} d={`M ${x} ${my - 60} Q ${x + bend} ${my + 80} ${x + bend * 1.6} ${i >= 3 ? 580 : 700}`} stroke={look.hi} strokeWidth={3} fill="none" opacity={0.7} strokeDasharray="8 8" strokeDashoffset={-f * 2} />; })}
          <rect x={880} y={my - 70} width={160} height={70} rx={10} fill={look.a} stroke={look.ink} strokeWidth={4} />
          <text x={920} y={my - 25} fontFamily={display} fontSize={40} fill="#fff">N</text><text x={985} y={my - 25} fontFamily={display} fontSize={40} fill="#fff">S</text>
          {lift > 0.5 ? <ellipse cx={960} cy={640} rx={90 * (1 - lift * 0.3)} ry={14} fill="#000" opacity={0.25} /> : null}
        </svg>
      </Cam>
      <StepCaption steps={steps} len={len} look={look} title={title || 'The magnet test'} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 6. Power line losses
export const GridLossScene: React.FC<{len: number; theme?: string; pct?: number; title?: string}> = ({len, theme, pct = 5, title}) => {
  const look = LOOK(theme);
  const f = useCurrentFrame();
  const steps = useTexts(['Power plant to your home', 'Wires resist the current', 'Some energy leaks out as heat', `About ${pct}% is lost on the way (US)`, 'A superconducting line would lose none', 'If it worked without the squeeze']);
  const {i, P} = useStep(len, steps.length);
  const superOn = i >= 4;
  const towers = [360, 760, 1160, 1560];
  return (
    <AbsoluteFill style={{background: look.bg}}>
      <Backdrop look={look} />
      <Cam len={len} n={steps.length} focus={[[1, 0, 0], [1.25, 200, 0], [1.25, 0, 0], [1, 0, 0], [1.1, -150, 0], [1, 0, 0]]}>
        <svg width={1920} height={1080} style={{position: 'absolute'}}>
          <rect x={60} y={560} width={180} height={220} fill={look.dark ? NK.land : '#cdb38a'} stroke={look.ink} strokeWidth={4} />
          <rect x={100} y={460} width={40} height={100} fill={look.soft} /><text x={150} y={830} textAnchor="middle" fontFamily={mono} fontSize={24} fill={look.ink}>PLANT</text>
          <path d="M 1700 640 L 1790 560 L 1880 640 Z" fill={look.a} /><rect x={1720} y={640} width={140} height={120} fill={look.dark ? NK.land : '#e2cfa8'} stroke={look.ink} strokeWidth={4} />
          <text x={1790} y={810} textAnchor="middle" fontFamily={mono} fontSize={24} fill={look.ink}>HOME</text>
          {towers.map((x, k) => <path key={k} d={`M ${x - 50} 780 L ${x} 420 L ${x + 50} 780 M ${x - 70} 450 L ${x + 70} 450`} stroke={look.ink} strokeWidth={6} fill="none" />)}
          <path d={`M 240 520 ${towers.map((x) => `Q ${x - 200} 560 ${x - 70} 452`).join(' ')} Q 1640 560 1720 650`} stroke={superOn ? look.hi : look.soft} strokeWidth={6} fill="none" />
          {Array.from({length: 12}, (_, k) => { const p = ((f * 6 + k * 140) % 1560) / 1560; const x = 240 + p * 1480; const y = 470 + Math.sin(p * Math.PI * 8) * 30;
            const sz = superOn ? 16 : 16 * (1 - p * pct / 100 * 4);
            return <circle key={k} cx={x} cy={y} r={sz} fill={look.b} style={{filter: `drop-shadow(0 0 8px ${look.b})`}} />; })}
          {!superOn && i >= 2 ? Array.from({length: 12}, (_, k) => { const ph = ((f + k * 7) % 40) / 40; const x = 300 + k * 120;
            return <path key={k} d={`M ${x} ${450 - ph * 140} q 12 -22 0 -44`} stroke="#ff7a2f" strokeWidth={5} fill="none" opacity={1 - ph} />; }) : null}
        </svg>
        <div style={{position: 'absolute', left: 760, top: 150, fontFamily: display, fontSize: 120, color: superOn ? look.hi : '#ff7a2f'}}>{superOn ? '~0%' : `${pct}%`}<span style={{fontSize: 40, color: look.ink}}> LOST AS HEAT</span></div>
      </Cam>
      <StepCaption steps={steps} len={len} look={look} title={title || 'Why it would matter'} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 7. Monsoon trade winds (history)
export const TradeWindsScene: React.FC<{len: number; theme?: string; title?: string}> = ({len, theme, title}) => {
  const look = LOOK(theme);
  const f = useCurrentFrame();
  const steps = useTexts(['Adulis on the Red Sea, India across the ocean', 'Summer: the monsoon blows toward India', 'Ships ride the wind east', 'Winter: the wind turns around', 'Ships sail home west', 'One round trip a year, like a clock']);
  const {i, t} = useStep(len, steps.length);
  const summer = i <= 2, winter = i >= 3 && i <= 4;
  const sea = look.dark ? NK.panel : '#b9d3cf', land = look.dark ? NK.land : '#e2cfa8';
  const route = (p: number): [number, number] => [interpolate(p, [0, 0.3, 1], [520, 760, 1500]), interpolate(p, [0, 0.3, 1], [470, 640, 560])];
  const shipP = summer ? (i === 2 ? t : 0) : winter ? (i === 4 ? 1 - t : 1) : (f / 40) % 1;
  const [sx, sy] = route(shipP);
  return (
    <AbsoluteFill style={{background: sea}}>
      <Cam len={len} n={steps.length} focus={[[1, 0, 0], [1.05, 0, 0], [1.2, -100, -40], [1.05, 0, 0], [1.2, 100, -40], [1, 0, 0]]}>
        <svg width={1920} height={1080} style={{position: 'absolute'}}>
          <path d="M 0 0 L 640 0 L 600 200 L 520 380 L 470 520 L 420 700 L 360 1080 L 0 1080 Z" fill={land} stroke={look.ink} strokeWidth={4} />
          <path d="M 700 0 L 1100 0 L 1150 300 L 980 520 L 760 560 L 620 420 L 660 200 Z" fill={land} stroke={look.ink} strokeWidth={4} />
          <path d="M 1400 0 L 1920 0 L 1920 420 L 1700 700 L 1560 1000 L 1470 760 L 1420 420 Z" fill={land} stroke={look.ink} strokeWidth={4} />
          <text x={250} y={420} fontFamily={cinzel} fontSize={40} fill={look.ink} fontWeight={800}>AKSUM</text>
          <circle cx={520} cy={470} r={12} fill={look.hi} /><text x={380} y={500} fontFamily={cormorant} fontSize={34} fill={look.ink} fontWeight={700}>Adulis</text>
          <text x={850} y={300} fontFamily={cinzel} fontSize={34} fill={look.ink}>ARABIA</text>
          <text x={1620} y={300} fontFamily={cinzel} fontSize={40} fill={look.ink} fontWeight={800}>INDIA</text>
          {/* wind arrows */}
          {(summer || winter) ? Array.from({length: 9}, (_, k) => { const ph = ((f * 3 + k * 70) % 600) / 600; const dir = summer ? 1 : -1;
            const x = summer ? 700 + ph * 800 : 1500 - ph * 800; const y = 700 + (k % 3) * 90;
            return <path key={k} d={`M ${x} ${y} l ${-40 * dir} -14 l 0 28 Z M ${x - 120 * dir} ${y} L ${x - 40 * dir} ${y}`} stroke={look.a} fill={look.a} strokeWidth={6} opacity={Math.sin(ph * Math.PI)} />; }) : null}
          <path d={`M 520 470 Q 760 640 1100 640 T 1500 560`} stroke={look.ink} strokeWidth={3} strokeDasharray="12 10" fill="none" opacity={0.6} />
          <g transform={`translate(${sx} ${sy}) scale(${summer || i === 5 ? 1 : -1} 1)`}>
            <path d="M -40 0 L 40 0 L 28 18 L -28 18 Z" fill="#7a4a2a" stroke={look.ink} strokeWidth={3} />
            <path d={`M 0 -4 L 0 -70 L ${34 + Math.sin(f / 6) * 4} -20 Z`} fill="#fbf3df" stroke={look.ink} strokeWidth={3} />
          </g>
        </svg>
        <div style={{position: 'absolute', right: 80, bottom: 260, fontFamily: cinzel, fontSize: 52, color: look.ink, fontWeight: 800}}>{summer ? 'SUMMER' : winter ? 'WINTER' : 'EVERY YEAR'}</div>
      </Cam>
      <StepCaption steps={steps} len={len} look={look} title={title || 'How the monsoon ran the trade'} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 8. Coin minting: moon to cross
export const CoinMintScene: React.FC<{len: number; theme?: string; title?: string; before?: string; after?: string}> = ({len, theme, title, before = 'Crescent and disc', after = 'The cross'}) => {
  const look = LOOK(theme);
  const f = useCurrentFrame();
  const steps = useTexts(['A blank of gold on the die', 'Strike! The design is stamped in', `Early coins: ${before.toLowerCase()}`, 'Then the king changes faith…', `Later coins: ${after.toLowerCase()}`, 'The coin told everyone, far and wide']);
  const {i, t} = useStep(len, steps.length);
  const strikeAt = (k: number) => i === k ? interpolate(t, [0, 0.3, 0.4, 1], [-260, -260, 0, -200], C) : -260;
  const hy = i === 1 || i === 4 ? strikeAt(i) : -260;
  const struck = i >= 2;
  const cross = i >= 4;
  const flip = i === 3 ? Math.cos(t * Math.PI * 2) : 1;
  const flash = (i === 1 || i === 4) ? interpolate(t, [0.38, 0.42, 0.6], [0, 1, 0], C) : 0;
  return (
    <AbsoluteFill style={{background: look.bg}}>
      <Backdrop look={look} />
      <Cam len={len} n={steps.length} focus={[[1, 0, 0], [1.1, 0, 0], [1.4, 0, -40], [1.2, 0, 0], [1.4, 0, -40], [1, 0, 0]]}>
        <svg width={1920} height={1080} style={{position: 'absolute'}}>
          <rect x={760} y={700} width={400} height={240} fill={look.dark ? '#2b3f6e' : '#8a6f52'} stroke={look.ink} strokeWidth={5} />
          <g transform={`translate(960 620) scale(${flip} 1)`}>
            <ellipse cx={0} cy={0} rx={190} ry={190} fill="#e0b23c" stroke="#8a6414" strokeWidth={10} />
            <ellipse cx={0} cy={0} rx={160} ry={160} fill="none" stroke="#b8901f" strokeWidth={4} strokeDasharray="4 10" />
            {struck && !cross ? <g stroke="#6b4a0c" strokeWidth={12} fill="none"><path d="M -60 -10 A 70 70 0 1 0 60 -10 A 54 54 0 1 1 -60 -10" fill="#c99a2a" /><circle cx={0} cy={-70} r={26} fill="#c99a2a" /></g> : null}
            {cross ? <g fill="#6b4a0c"><rect x={-16} y={-90} width={32} height={180} /><rect x={-90} y={-16} width={180} height={32} /></g> : null}
          </g>
          <g transform={`translate(960 ${380 + hy})`}>
            <rect x={-30} y={-360} width={60} height={300} fill="#7a4a2a" stroke={look.ink} strokeWidth={4} />
            <rect x={-120} y={-80} width={240} height={110} rx={10} fill="#6c6f75" stroke={look.ink} strokeWidth={5} />
          </g>
          <circle cx={960} cy={560} r={300 * flash} fill="#fff6c8" opacity={flash * 0.8} />
        </svg>
        <div style={{position: 'absolute', left: 1300, top: 520, fontFamily: cinzel, fontWeight: 800, fontSize: 50, color: look.ink, width: 520}}>{cross ? after : struck ? before : ''}</div>
      </Cam>
      <StepCaption steps={steps} len={len} look={look} title={title || 'Read the coins'} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 9. One stone, three scripts
export const TriScriptScene: React.FC<{len: number; theme?: string; title?: string; scripts?: string[]}> = ({len, theme, title, scripts = ["Ge'ez", 'Sabaean (stylised)', 'Greek']}) => {
  const look = LOOK(theme);
  const f = useCurrentFrame();
  const steps = useTexts(['A big stone slab', ...scripts.map((s) => `Carved in ${s}`), 'One message, three audiences', 'Locals, Arabia and the Greek-speaking traders']);
  const {i, t} = useStep(len, steps.length);
  const glyph = (seed: string, n: number, kind: number) => Array.from({length: n}, (_, k) => {
    const r = random(seed + k);
    if (kind === 2) return 'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ'[Math.floor(r * 24)];
    if (kind === 1) return 'ᚼᛘᚿᛉᚴᛦᛋᛏ⊓⊔ΠΧ'[Math.floor(r * 12)];
    return 'ሀለሐመሠረሰቀበተኀነአከወዐዘየደገጠጰጸፀፈፐ'[Math.floor(r * 28)];
  }).join('');
  return (
    <AbsoluteFill style={{background: look.bg}}>
      <Backdrop look={look} />
      <Cam len={len} n={steps.length} focus={[[1, 0, 0], [1.35, 0, 160], [1.35, 0, 0], [1.35, 0, -160], [1, 0, 0], [1.05, 0, 0]]}>
        <div style={{position: 'absolute', left: 560, top: 150, width: 800, height: 800, borderRadius: '60px 60px 20px 20px', background: 'linear-gradient(135deg,#bdb3a3,#8f8676)',
          boxShadow: 'inset 0 0 60px rgba(0,0,0,0.35), 0 30px 60px rgba(0,0,0,0.35)', border: '6px solid #5b5246'}}>
          {scripts.map((s, k) => {
            const on = i >= k + 1; const reveal = i === k + 1 ? t : on ? 1 : 0;
            const txt = glyph(s, 36, /greek/i.test(s) ? 2 : /arab|sabae/i.test(s) ? 1 : 0);
            return <div key={k} style={{position: 'absolute', left: 60, right: 60, top: 70 + k * 240, height: 200, overflow: 'hidden', borderTop: '3px solid #6b6153'}}>
              <div style={{fontFamily: /greek/i.test(s) ? cormorant : body, fontSize: 52, lineHeight: 1.25, color: '#3b342a', letterSpacing: 6, textShadow: '1px 1px 0 #d8cfbf',
                clipPath: `inset(0 ${100 - reveal * 100}% 0 0)`}}>{txt}</div>
              {on ? <div style={{position: 'absolute', right: 0, bottom: 6, fontFamily: mono, fontSize: 24, color: '#fff', background: look.hi, padding: '4px 12px', borderRadius: 8}}>{s}</div> : null}
            </div>;
          })}
          {i >= scripts.length + 1 ? <div style={{position: 'absolute', inset: 0, border: `10px solid ${look.hi}`, borderRadius: '60px 60px 20px 20px', opacity: 0.5 + 0.5 * Math.sin(f / 6)}} /> : null}
        </div>
      </Cam>
      <StepCaption steps={steps} len={len} look={look} title={title || 'One stone, three scripts'} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 10. Pressure = force / area (elephant on a dot)
export const ForceAreaScene: React.FC<{len: number; theme?: string; title?: string}> = ({len, theme, title}) => {
  const look = LOOK(theme);
  const f = useCurrentFrame();
  const steps = useTexts(['Pressure = force ÷ area', 'An elephant: about 6 tonnes', 'On its four big feet: no problem', 'Now balance it on one tiny dot', 'Same weight, tiny area: enormous pressure', 'That is what the sample feels']);
  const {i, t, P} = useStep(len, steps.length);
  const dot = i >= 3;
  const shrink = interpolate(P, [3, 3.8], [1, 0], {...C, easing: Easing.inOut(Easing.cubic)});
  const footW = 90 * shrink + 6 * (1 - shrink);
  const meter = interpolate(P, [2, 3, 4, 5], [0.08, 0.08, 0.35, 1], C);
  const wob = dot ? Math.sin(f / 5) * 2.5 : 0;
  const ey = 500 - (dot ? 40 : 0);
  return (
    <AbsoluteFill style={{background: look.bg}}>
      <Backdrop look={look} />
      <Cam len={len} n={steps.length} focus={[[1, 0, 0], [1.05, 60, 0], [1.08, 60, -30], [1.12, 60, -60], [1, 0, 0], [1.03, 0, 0]]}>
        <svg width={1920} height={1080} style={{position: 'absolute'}}>
          <text x={960} y={250} textAnchor="middle" fontFamily={display} fontSize={i === 0 ? 110 : 64} fill={look.ink} opacity={i === 0 ? 1 : 0.55}>PRESSURE = FORCE ÷ AREA</text>
          <rect x={300} y={860} width={1000} height={18} rx={9} fill={look.soft} />
          <g transform={`translate(800 ${ey}) rotate(${wob})`} opacity={i >= 1 ? 1 : 0.15}>
            <ellipse cx={0} cy={140} rx={250} ry={160} fill={look.dark ? '#7d8db5' : '#9a8f86'} stroke={look.ink} strokeWidth={5} />
            <ellipse cx={-250} cy={70} rx={110} ry={100} fill={look.dark ? '#8a9ac0' : '#a59a90'} stroke={look.ink} strokeWidth={5} />
            <path d="M -320 110 Q -380 260 -330 330" stroke={look.ink} strokeWidth={34} fill="none" strokeLinecap="round" />
            <path d="M -180 20 Q -120 90 -190 150 Q -240 90 -180 20" fill={look.dark ? '#a6b4d6' : '#b9aea4'} stroke={look.ink} strokeWidth={4} />
            <circle cx={-285} cy={50} r={10} fill={look.ink} />
            {dot ? <path d={`M -60 290 L 0 ${360 - 0} L 60 290 Z`} fill={look.dark ? '#7d8db5' : '#9a8f86'} stroke={look.ink} strokeWidth={5} />
              : [-170, -60, 60, 170].map((x, k) => <rect key={k} x={x - footW / 2} y={260} width={footW} height={100} rx={20} fill={look.dark ? '#7d8db5' : '#9a8f86'} stroke={look.ink} strokeWidth={5} />)}
          </g>
          {dot ? <circle cx={800} cy={860} r={6 + Math.sin(f / 3) * 2} fill={look.a} style={{filter: `drop-shadow(0 0 14px ${look.a})`}} /> : null}
          {dot ? <text x={840} y={930} fontFamily={mono} fontSize={28} fill={look.ink}>← a dot ½ mm wide</text> : null}
          {i === 1 ? <text x={800} y={420} textAnchor="middle" fontFamily={display} fontSize={90} fill={look.hi}>6 TONNES</text> : null}
          {/* pressure meter */}
          <rect x={1500} y={260} width={120} height={600} rx={24} fill={look.dark ? NK.panel : '#fff8ea'} stroke={look.ink} strokeWidth={5} />
          <rect x={1515} y={845 - 570 * meter} width={90} height={570 * meter} rx={16} fill={meter > 0.9 ? look.a : look.hi} />
          <text x={1560} y={920} textAnchor="middle" fontFamily={mono} fontSize={26} fill={look.ink}>PRESSURE</text>
        </svg>
      </Cam>
      <StepCaption steps={steps} len={len} look={look} title={title || 'Why tiny tips make huge pressure'} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 11. Case file: a document on the desk, key line highlighted as it is spoken
export const CaseFileScene: React.FC<{len: number; theme?: string; title?: string; lines: string[]; mark?: number; stamp?: string; stampColor?: string; img?: string; source?: string; kicker?: string}> =
  ({len, theme, title, lines, mark = 0, stamp, stampColor, img, source, kicker}) => {
  const look = LOOK(theme);
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const steps = useTexts(['', '', '', '']);
  const {i, t, P} = useStep(len, 4);
  const sheetIn = spring({frame: f, fps, config: {damping: 15, stiffness: 90}});
  const chars = lines.join('\n').length;
  const typed = Math.floor(interpolate(P, [0.6, 2], [0, chars], C));
  let left = typed;
  const sweep = interpolate(P, [2, 2.5], [0, 1], {...C, easing: Easing.out(Easing.cubic)});
  const slam = i >= 3 ? spring({frame: Math.round((P - 3) * 40), fps, config: {damping: 9, stiffness: 220}}) : 0;
  const desk = look.dark ? 'radial-gradient(circle at 40% 30%, #2a2f3a, #0b0d12 75%)' : 'radial-gradient(circle at 40% 30%, #8a5a36, #3b2414 80%)';
  const camZ = 1 + P * 0.035, camX = interpolate(P, [0, 2, 2.6, 4], [0, 0, -40, 0], C), camY = interpolate(P, [2, 2.6], [0, -30 + mark * -10], C);
  return (
    <AbsoluteFill style={{background: desk, overflow: 'hidden'}}>
      <AbsoluteFill style={{transform: `translate(${camX}px, ${camY}px) scale(${camZ}) rotate(${-1.5 + P * 0.3}deg)`, transformOrigin: '50% 45%'}}>
        <div style={{position: 'absolute', left: 430, top: 150 + (1 - sheetIn) * 900, width: 1060, height: 900, background: '#f4ecd8',
          boxShadow: '0 40px 80px rgba(0,0,0,0.55)', transform: `rotate(${(1 - sheetIn) * 8 - 1}deg)`, padding: '70px 90px', boxSizing: 'border-box'}}>
          <div style={{fontFamily: mono, fontSize: 24, color: '#8a6f52', letterSpacing: 4, borderBottom: '2px solid #c9b896', paddingBottom: 14}}>{kicker || 'FROM THE RECORD'}</div>
          {lines.map((ln, k) => {
            const show = ln.slice(0, Math.max(0, Math.min(ln.length, left))); left -= ln.length + 1;
            return <div key={k} style={{position: 'relative', marginTop: 34, fontFamily: k === mark ? body : cormorant, fontWeight: k === mark ? 800 : 600, fontSize: k === mark ? 46 : 40, lineHeight: 1.3, color: '#2b1d12'}}>
              {k === mark ? <div style={{position: 'absolute', left: -12, top: 4, bottom: 0, width: `calc(${sweep * 100}% + 24px)`, background: '#ffd84d', opacity: 0.75, borderRadius: 6, transform: 'skewX(-8deg)'}} /> : null}
              <span style={{position: 'relative'}}>{show}{show.length < ln.length && show.length > 0 ? <span style={{opacity: f % 16 < 8 ? 1 : 0}}>▌</span> : null}</span>
            </div>;
          })}
          {source ? <div style={{position: 'absolute', bottom: 50, left: 90, fontFamily: mono, fontSize: 22, color: '#8a6f52'}}>{source}</div> : null}
          {stamp && i >= 3 ? <div style={{position: 'absolute', right: 70, bottom: 120, transform: `rotate(-12deg) scale(${2.2 - 1.2 * slam})`, opacity: Math.min(1, slam * 1.4),
            border: `8px solid ${stampColor || '#b3261e'}`, color: stampColor || '#b3261e', fontFamily: display, fontSize: 76, padding: '8px 28px', letterSpacing: 4, mixBlendMode: 'multiply'}}>{stamp}</div> : null}
        </div>
        {img ? <div style={{position: 'absolute', left: 140, top: 520 - (1 - spring({frame: f - 12, fps, config: {damping: 14}})) * 700, width: 380, padding: 16, paddingBottom: 50, background: '#fbfaf6',
          transform: `rotate(-7deg)`, boxShadow: '0 25px 50px rgba(0,0,0,0.5)'}}>
          <Img src={staticFile(img)} style={{width: '100%', height: 300, objectFit: 'cover', filter: 'sepia(0.25) contrast(1.05)'}} />
          <div style={{position: 'absolute', left: 150, top: -24, width: 80, height: 40, background: 'rgba(240,230,200,0.85)', transform: 'rotate(4deg)'}} /></div> : null}
      </AbsoluteFill>
      {title ? <div style={{position: 'absolute', top: 46, left: 70, fontFamily: look.head, fontSize: 50, color: '#fff', fontWeight: 800, textShadow: '0 4px 20px rgba(0,0,0,0.6)'}}>{title}</div> : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 12. Tabletop: a tilted map board with standing pieces moving along routes
type Piece = {kind: 'ship' | 'camel' | 'soldier' | 'flag'; route: [number, number][]; step: number; label?: string; n?: number};
const PieceSvg: React.FC<{kind: Piece['kind']; c: string; ink: string; f: number}> = ({kind, c, ink, f}) => {
  if (kind === 'ship') return <g><path d="M -34 0 L 34 0 L 24 16 L -24 16 Z" fill="#7a4a2a" stroke={ink} strokeWidth={3} /><path d={`M 0 -2 L 0 -62 L ${30 + Math.sin(f / 6) * 4} -16 Z`} fill="#fbf3df" stroke={ink} strokeWidth={3} /></g>;
  if (kind === 'camel') return <g><path d="M -30 0 L -26 -26 Q -18 -46 -4 -30 Q 6 -48 16 -30 L 28 -40 L 36 -34 L 24 -16 L 22 0 M -22 -10 L -22 10 M 14 -10 L 14 10" fill="#c08a3e" stroke={ink} strokeWidth={3} /></g>;
  if (kind === 'soldier') return <g><circle cx={0} cy={-46} r={9} fill={c} stroke={ink} strokeWidth={3} /><path d="M -12 -36 L 12 -36 L 9 0 L -9 0 Z" fill={c} stroke={ink} strokeWidth={3} /><line x1={16} y1={-62} x2={16} y2={2} stroke={ink} strokeWidth={3} /></g>;
  return <g><line x1={0} y1={0} x2={0} y2={-70} stroke={ink} strokeWidth={4} /><path d={`M 0 -70 L ${40 + Math.sin(f / 5) * 4} -60 L 0 -50 Z`} fill={c} stroke={ink} strokeWidth={3} /></g>;
};
export const TabletopScene: React.FC<{len: number; theme?: string; title?: string; region?: string; pieces: Piece[]; places?: {x: number; y: number; label: string; big?: boolean}[]; steps_n?: number}> =
  ({len, theme, title, pieces, places = [], steps_n = 4}) => {
  const look = LOOK(theme);
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const n = steps_n;
  const {P} = useStep(len, n);
  const sea = look.dark ? NK.panel : '#9fc3bd', land = look.dark ? NK.land : '#e7d5b0';
  const tilt = 52 - Math.min(1, P / n) * 6, spin = -6 + P * 1.6;
  const posOn = (route: [number, number][], u: number): [number, number] => {
    const seg = Math.min(route.length - 2, Math.floor(u * (route.length - 1))); const k = u * (route.length - 1) - seg;
    const a = route[seg], b = route[seg + 1] || a; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  };
  const proj = (x: number, y: number): [number, number] => { // same tilt as the board, so pieces stand on it
    const r = (spin * Math.PI) / 180; const dx = x - 960, dy = y - 540; const rx = dx * Math.cos(r) - dy * Math.sin(r), ry = dx * Math.sin(r) + dy * Math.cos(r);
    const th = (tilt * Math.PI) / 180; const z = ry * Math.sin(th); const persp = 1400 / (1400 + z);
    return [960 + rx * persp, 560 + ry * Math.cos(th) * persp];
  };
  const pts = places.length ? places : pieces.flatMap((pc) => pc.route.map(([x, y]) => ({x, y, label: ''})));
  const fp = pts.map((q) => proj(q.x, q.y));
  const fx = fp.reduce((a, q) => a + q[0], 0) / fp.length, fy = fp.reduce((a, q) => a + q[1], 0) / fp.length;
  const zoom = 1.75 + P * 0.06;
  return (
    <AbsoluteFill style={{background: look.dark ? NK.deep : '#2b1d12'}}>
     <AbsoluteFill style={{transform: `translate(${960 - fx}px, ${600 - fy}px) scale(${zoom})`, transformOrigin: `${fx}px ${fy}px`}}>
      <AbsoluteFill style={{perspective: 1400}}>
        <div style={{position: 'absolute', left: 0, top: 20, width: 1920, height: 1080, transform: `rotateX(${tilt}deg) rotateZ(${spin}deg)`, transformOrigin: '50% 50%'}}>
          <svg width={1920} height={1080} style={{position: 'absolute', boxShadow: '0 60px 120px rgba(0,0,0,0.6)'}}>
            <rect width={1920} height={1080} fill={sea} />
            {Array.from({length: 18}, (_, k) => <line key={k} x1={0} y1={k * 60} x2={1920} y2={k * 60} stroke="#fff" opacity={0.06} />)}
            <path d="M 0 0 L 640 0 L 600 200 L 520 380 L 470 520 L 420 700 L 360 1080 L 0 1080 Z" fill={land} stroke={look.ink} strokeWidth={4} />
            <path d="M 700 0 L 1100 0 L 1150 300 L 980 520 L 760 560 L 620 420 L 660 200 Z" fill={land} stroke={look.ink} strokeWidth={4} />
            <path d="M 1400 0 L 1920 0 L 1920 420 L 1700 700 L 1560 1000 L 1470 760 L 1420 420 Z" fill={land} stroke={look.ink} strokeWidth={4} />
            {pieces.map((pc, k) => { const u = interpolate(P, [pc.step, pc.step + 1], [0, 1], {...C, easing: Easing.inOut(Easing.cubic)});
              const dd = 'M' + pc.route.map((q) => q.join(' ')).join(' L ');
              return <path key={k} d={dd} stroke={look.a} strokeWidth={6} fill="none" strokeDasharray="14 12" pathLength={1000} style={{strokeDasharray: `14 12`, opacity: P >= pc.step ? 0.9 : 0}} strokeDashoffset={-f * 1.5} opacity={u > 0 ? 0.9 : 0} />; })}
          </svg>
        </div>
      </AbsoluteFill>
      {/* standing pieces and labels (billboards, drawn upright) */}
      <svg width={1920} height={1080} style={{position: 'absolute'}}>
        {places.map((pl, k) => { const [x, y] = proj(pl.x, pl.y); return <g key={k}><circle cx={x} cy={y} r={pl.big ? 12 : 8} fill={look.hi} stroke={look.ink} strokeWidth={3} />
          <text x={x} y={y - 20} textAnchor="middle" fontFamily={pl.big ? cinzel : cormorant} fontWeight={800} fontSize={pl.big ? 40 : 32} fill="#fff" stroke="#2b1d12" strokeWidth={6} paintOrder="stroke">{pl.label}</text></g>; })}
        {pieces.flatMap((pc, k) => Array.from({length: pc.n || 1}, (_, j) => {
          const u = interpolate(P - j * 0.08, [pc.step, pc.step + 1], [0, 1], {...C, easing: Easing.inOut(Easing.cubic)});
          if (P < pc.step - 0.3) return null;
          const [x, y] = proj(...posOn(pc.route, u)); const pop = spring({frame: Math.round((P - pc.step + 0.3) * 40), fps, config: {damping: 10}});
          const bob = Math.sin(f / 5 + j) * 3;
          return <g key={k + '-' + j} transform={`translate(${x + j * 26} ${y + bob}) scale(${pop * 1.25})`}>
            <ellipse cx={0} cy={4} rx={30} ry={8} fill="#000" opacity={0.3} /><PieceSvg kind={pc.kind} c={look.a} ink={look.ink} f={f + j * 7} /></g>;
        }))}
        {pieces.map((pc, k) => { if (!pc.label || P < pc.step) return null; const [x, y] = proj(...posOn(pc.route, Math.min(1, P - pc.step)));
          return <text key={k} x={x} y={y - 90} textAnchor="middle" fontFamily={body} fontWeight={800} fontSize={30} fill={look.dark ? '#06101f' : '#2b1d12'} stroke="#fff6dc" strokeWidth={8} paintOrder="stroke">{pc.label}</text>; })}
      </svg>
     </AbsoluteFill>
      {title ? <div style={{position: 'absolute', top: 46, left: 70, fontFamily: look.head, fontSize: 54, color: '#fff6dc', fontWeight: 800, textShadow: '0 4px 20px rgba(0,0,0,0.6)'}}>{title}</div> : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 13. Person: the real face (public-domain / CC photo, cut out) on a hand-drawn doodle body,
// with the facts about them popping in as they are spoken. Never an AI-made face.
export const PersonScene: React.FC<{len: number; theme?: string; img?: string; name: string; role?: string; years?: string; facts?: string[]; pose?: 'point' | 'write' | 'think' | 'stand'; side?: 'left' | 'right'; credit?: string}> =
  ({len, theme, img, name, role, years, facts = [], pose = 'point', side = 'left', credit}) => {
  const look = LOOK(theme);
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const n = Math.max(2, facts.length + 1);
  const {i, P} = useStep(len, n);
  const enter = spring({frame: f, fps, config: {damping: 13, stiffness: 110}});
  const cx = side === 'left' ? 520 : 1400, dir = side === 'left' ? 1 : -1;
  const bob = Math.sin(f / 9) * 6, nod = Math.sin(f / 13) * 2.5;
  const wob = (k: number) => Math.sin(f / 4 + k) * 1.2; // boiling line, like a hand-drawn loop
  const ink = look.dark ? NK.ink : RK.paper!.ink, paper = look.dark ? NK.panel : '#fbf3df';
  const arm = pose === 'point' ? -50 + Math.sin(f / 10) * 8 : pose === 'write' ? 30 + Math.sin(f / 3) * 6 : pose === 'think' ? -120 : 20;
  return (
    <AbsoluteFill style={{background: look.bg}}>
      <Backdrop look={look} />
      <svg width={1920} height={1080} style={{position: 'absolute'}}>
        {Array.from({length: 9}, (_, k) => <path key={k} d={`M ${120 + k * 210 + wob(k) * 3} ${930 + wob(k + 2) * 2} q 60 -14 120 0`} stroke={ink} strokeWidth={3} fill="none" opacity={0.25} />)}
        <g transform={`translate(${cx + (1 - enter) * -700 * dir} ${bob})`}>
          <ellipse cx={0} cy={950} rx={150} ry={18} fill="#000" opacity={0.22} />
          {/* doodle body */}
          <path d={`M -70 ${470 + wob(1)} Q ${-110 + wob(2)} 640 -60 800 L 60 800 Q ${110 + wob(3)} 640 70 ${470 + wob(4)} Z`} fill={look.dark ? look.a : look.hi} stroke={ink} strokeWidth={7} strokeLinejoin="round" />
          <path d={`M -34 800 L ${-44 + wob(5)} 940 M 34 800 L ${44 + wob(6)} 940`} stroke={ink} strokeWidth={9} strokeLinecap="round" />
          <path d={`M -44 940 l -34 4 M 44 940 l 34 4`} stroke={ink} strokeWidth={9} strokeLinecap="round" />
          <path d={`M ${-66} 520 Q ${-130 + wob(7)} 600 ${-110} 690`} stroke={ink} strokeWidth={9} strokeLinecap="round" fill="none" />
          <g transform={`translate(${66 * dir} 520) rotate(${arm * dir})`}><path d={`M 0 0 Q ${60 * dir} ${20 + wob(8)} ${150 * dir} 0`} stroke={ink} strokeWidth={9} strokeLinecap="round" fill="none" />
            <circle cx={156 * dir} cy={0} r={13} fill={paper} stroke={ink} strokeWidth={6} /></g>
        </g>
      </svg>
      {/* the real face: cut-out photo, sketch-toned, with a paper outline */}
      <div style={{position: 'absolute', left: cx - 190 + (1 - enter) * -700 * dir, top: 110 + bob, width: 380, height: 400, transform: `rotate(${nod}deg)`, transformOrigin: '50% 90%'}}>
        {img ? <Img src={staticFile(img)} style={{width: '100%', height: '100%', objectFit: 'contain', objectPosition: 'bottom',
          filter: `grayscale(0.85) contrast(1.25) brightness(1.08) drop-shadow(5px 0 0 ${paper}) drop-shadow(-5px 0 0 ${paper}) drop-shadow(0 -5px 0 ${paper}) drop-shadow(0 5px 0 ${paper}) drop-shadow(0 14px 18px rgba(0,0,0,0.45))`}} />
          : <svg width={380} height={400}><circle cx={190} cy={230} r={150} fill={paper} stroke={ink} strokeWidth={7} /><circle cx={140} cy={210} r={11} fill={ink} /><circle cx={240} cy={210} r={11} fill={ink} /><path d={`M 150 ${280 + wob(3)} Q 190 ${306 + wob(5) * 2} 232 ${278 + wob(1)}`} stroke={ink} strokeWidth={7} fill="none" strokeLinecap="round" /></svg>}
      </div>
      {/* name plate */}
      <div style={{position: 'absolute', left: cx - 300, top: 22, width: 600, textAlign: 'center', opacity: enter}}>
        <span style={{fontFamily: look.head, fontWeight: 800, fontSize: 46, color: look.dark ? '#06101f' : '#fff8ea', background: look.hi, padding: '6px 26px', borderRadius: 12}}>{name}</span>
        {role || years ? <div style={{marginTop: 8, fontFamily: mono, fontSize: 24, color: look.ink}}>{[role, years].filter(Boolean).join(' · ')}</div> : null}
      </div>
      {/* facts as hand-drawn note cards, one per step */}
      {facts.map((t, k) => {
        if (i < k + 1) return null;
        const s2 = spring({frame: Math.round((P - (k + 1)) * 45), fps, config: {damping: 11, stiffness: 160}});
        const x = side === 'left' ? 900 : 140, y = 150 + k * 190;
        return <div key={k} style={{position: 'absolute', left: x + (k % 2) * 60, top: y, width: 820, transform: `scale(${0.6 + 0.4 * s2}) rotate(${(k % 2 ? 1.5 : -1.5) + wob(k) * 0.2}deg)`, opacity: s2, transformOrigin: side === 'left' ? '0 50%' : '100% 50%',
          background: paper, border: `5px solid ${ink}`, borderRadius: 18, padding: '20px 28px', fontFamily: body, fontWeight: 800, fontSize: 40, lineHeight: 1.2, color: ink, boxShadow: `8px 8px 0 ${look.hi}`}}>{t}</div>;
      })}
      {credit ? <div style={{position: 'absolute', right: 40, bottom: 20, fontFamily: mono, fontSize: 18, color: look.soft}}>Photo: {credit}</div> : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 14. Layer cake (Maya tombs, Dec 2026): buildings built over buildings,
// looters' tunnels that miss the sealed chamber, archaeologists who follow the same tunnels.
export const LayerCakeScene: React.FC<{len: number; theme?: string; title?: string; pots?: number}> = ({len, theme, title, pots = 13}) => {
  const look = LOOK(theme);
  const f = useCurrentFrame();
  const steps = useTexts(['First, a small royal building', 'Later kings build right over it', 'Layer on layer, like an onion', 'Centuries later: looters tunnel in', 'They empty one tomb, and miss a blocked opening', 'Archaeologists follow the same tunnels']);
  const {i, P} = useStep(len, steps.length);
  const grow = (k: number) => interpolate(P, [k, k + 0.6], [0, 1], {...C, easing: Easing.out(Easing.cubic)});
  const on = (k: number) => interpolate(P, [k, k + 0.3], [0, 1], C);
  const stone = ['#e9cf9c', '#cfa76a', '#a9783f'];
  const layer = (w: number, h: number, steps_: number, fill: string, g: number, key: string) => {
    const base = 860, sh = h / steps_; const parts: React.ReactNode[] = [];
    for (let s = 0; s < steps_; s++) { const ww = w - s * (w / (steps_ + 1.5)); parts.push(<rect key={s} x={960 - ww / 2} y={base - (s + 1) * sh} width={ww} height={sh + 1} fill={fill} stroke={look.ink} strokeWidth={3} />); }
    return <g key={key} style={{clipPath: `inset(${(1 - g) * 100}% 0 0 0)`}} opacity={g > 0 ? 1 : 0}>{parts}</g>;
  };
  const tun = on(3), tunLen = 1200;
  const glow = on(5), pulse = 0.5 + 0.5 * Math.sin(f / 5);
  const rope = interpolate(P, [5, 5.7], [0, 1], C);
  return (
    <AbsoluteFill style={{background: look.bg}}>
      <Backdrop look={look} />
      <Cam len={len} n={steps.length} focus={[[1.5, 0, -260], [1.25, 0, -220], [1, 0, -130], [1.15, -120, -170], [1.7, 0, -500], [1.7, 0, -520]]}>
        <svg width={1920} height={1080} style={{position: 'absolute'}}>
          <rect x={0} y={860} width={1920} height={220} fill={look.dark ? NK.land : '#8a6a3c'} />
          {Array.from({length: 14}, (_, k) => <path key={k} d={`M ${k * 150 + 20} ${900 + (k % 3) * 30} q 30 -8 60 0`} stroke={look.ink} strokeWidth={3} opacity={0.25} fill="none" />)}
          {layer(1180, 470, 5, stone[2], grow(2), 'c')}
          {layer(760, 300, 4, stone[1], grow(1), 'b')}
          {layer(420, 170, 3, stone[0], Math.max(grow(0), 0.001), 'a')}
          {/* upper tomb (looted) and lower tomb (sealed) */}
          <rect x={905} y={742} width={110} height={56} fill={i >= 4 ? '#5b5148' : '#3a2614'} stroke={look.ink} strokeWidth={3} />
          <rect x={915} y={808} width={90} height={46} fill="#3a2614" stroke={glow ? look.hi : look.ink} strokeWidth={glow ? 6 : 3} style={{filter: glow ? `drop-shadow(0 0 ${14 + pulse * 18}px ${look.hi})` : undefined}} />
          {Array.from({length: pots}, (_, k) => <circle key={k} cx={922 + (k % 7) * 12.5} cy={846 - Math.floor(k / 7) * 12} r={4.6} fill={look.hi} opacity={glow * (0.6 + 0.4 * Math.sin(f / 6 + k))} />)}
          {/* blocked opening between the two */}
          <rect x={945} y={798} width={30} height={10} fill={i === 4 ? look.a : '#7a5a34'} stroke={look.ink} strokeWidth={2} opacity={i === 4 ? 0.6 + 0.4 * pulse : 1} />
          {/* looters' tunnels */}
          {[`M 1560 800 L 1330 770 L 1150 790 L 1015 770`, `M 1480 640 L 1260 660 L 1120 610 L 1000 640`, `M 420 760 L 610 720 L 760 760`].map((d, k) => (
            <path key={k} d={d} stroke="#1d130b" strokeWidth={26} strokeLinecap="round" strokeLinejoin="round" fill="none" strokeDasharray={tunLen} strokeDashoffset={tunLen * (1 - interpolate(P, [3 + k * 0.18, 3.7 + k * 0.18], [0, 1], C))} opacity={tun > 0 ? 1 : 0} />))}
          {i === 3 ? <g transform={`translate(${1560 - interpolate(P, [3, 4], [0, 520], C)} ${792 - interpolate(P, [3, 4], [0, 20], C)}) rotate(${Math.sin(f / 2.5) * 25})`}><path d="M 0 0 L 0 -40 M -18 -40 Q 0 -54 18 -40" stroke={look.a} strokeWidth={6} fill="none" strokeLinecap="round" /></g> : null}
          {/* archaeologist on a rope */}
          {i >= 5 ? <g><line x1={960} y1={770} x2={960} y2={770 + rope * 52} stroke={look.hi} strokeWidth={3} />
            <g transform={`translate(960 ${772 + rope * 52})`}><circle r={6} fill={look.hi} stroke={look.ink} strokeWidth={2} /><path d="M 0 6 L 0 18 M -7 11 L 7 11" stroke={look.ink} strokeWidth={3} /></g></g> : null}
          {i >= 4 ? <text x={1022} y={776} fontFamily={mono} fontSize={20} fontWeight={800} fill="#fff8ea" stroke="#2b1d12" strokeWidth={5} paintOrder="stroke" opacity={on(4)}>emptied</text> : null}
          {i >= 5 ? <text x={1020} y={842} fontFamily={mono} fontSize={20} fontWeight={800} fill={look.hi} stroke={look.bg} strokeWidth={5} paintOrder="stroke" opacity={glow}>sealed · untouched</text> : null}
          {i === 4 ? <text x={990} y={812} fontFamily={mono} fontSize={18} fill={look.a} stroke={look.bg} strokeWidth={5} paintOrder="stroke">blocked</text> : null}
        </svg>
      </Cam>
      <div style={{position: 'absolute', right: 60, top: 50, fontFamily: mono, fontSize: 24, color: look.soft}}>ARTISTIC RECONSTRUCTION · not to scale</div>
      <StepCaption steps={steps} len={len} look={look} title={title || 'How a tomb stays hidden'} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 15. Steam pot vs griddle: why a comal in a Maya tomb is strange
export const GriddleScene: React.FC<{len: number; theme?: string; title?: string; km?: number; pots?: number}> = ({len, theme, title, km = 1000, pots = 13}) => {
  const look = LOOK(theme);
  const f = useCurrentFrame();
  const steps = useTexts(['Classic Maya kitchens: maize as tamales', 'Wrapped, and steamed in a pot', 'Central Mexico: flat tortillas on a griddle', `Two food habits, about ${km.toLocaleString()} km apart`, `Yet a griddle sits among the ${pots} vessels`, 'A small object, a big question']);
  const {i, P} = useStep(len, steps.length);
  const on = (k: number) => interpolate(P, [k, k + 0.35], [0, 1], C);
  const flip = (k: number) => Math.abs(Math.sin(f / 14 + k * 1.7));
  const drop = interpolate(P, [4, 4.6], [0, 1], {...C, easing: Easing.bounce});
  const fire = (x: number, y: number) => Array.from({length: 5}, (_, k) => <path key={k} d={`M ${x - 40 + k * 20} ${y} q ${6 + Math.sin(f / 3 + k) * 6} ${-26 - (k % 2) * 14 - Math.sin(f / 4 + k) * 8} 0 ${-52 - (k % 2) * 10}`} stroke={k % 2 ? '#ffb347' : '#ff7a2f'} strokeWidth={9} strokeLinecap="round" fill="none" />);
  return (
    <AbsoluteFill style={{background: look.bg}}>
      <Backdrop look={look} />
      <Cam len={len} n={steps.length} focus={[[1.1, 150, 0], [1.15, 200, 0], [1.1, -150, 0], [1, 0, 0], [1.06, 0, 0], [1, 0, 0]]}>
        <svg width={1920} height={1080} style={{position: 'absolute'}}>
          <g transform="translate(0 -150)">
          {/* left: steam pot with tamales */}
          <g opacity={i >= 4 ? 0.35 : 1}>
            {fire(520, 800)}
            <path d="M 380 560 Q 360 760 520 770 Q 680 760 660 560 Z" fill={look.a} stroke={look.ink} strokeWidth={6} />
            <ellipse cx={520} cy={560} rx={140} ry={26} fill={look.dark ? NK.panel : '#5a3a1e'} stroke={look.ink} strokeWidth={6} />
            {Array.from({length: 4}, (_, k) => <rect key={k} x={436 + k * 44} y={520 - on(0) * 10 + Math.sin(f / 9 + k) * 3} width={36} height={58} rx={12} fill="#9bb36a" stroke={look.ink} strokeWidth={4} opacity={on(0)} />)}
            {i >= 1 ? Array.from({length: 6}, (_, k) => { const ph = ((f + k * 11) % 60) / 60; return <path key={k} d={`M ${430 + k * 36} ${500 - ph * 190} q 18 -30 0 -60`} stroke={look.ink} strokeWidth={5} fill="none" opacity={(1 - ph) * 0.5} />; }) : null}
            <text x={520} y={1030} textAnchor="middle" fontFamily={look.head} fontWeight={800} fontSize={44} fill={look.ink}>MAYA LOWLANDS</text>
            <text x={520} y={1072} textAnchor="middle" fontFamily={mono} fontSize={26} fill={look.soft}>tamales · steamed</text>
          </g>
          {/* right: comal on three stones */}
          <g opacity={on(2) * (i >= 4 ? 0.35 : 1)}>
            {fire(1400, 800)}
            {[1290, 1400, 1510].map((x, k) => <ellipse key={k} cx={x} cy={770} rx={44} ry={30} fill="#8a8178" stroke={look.ink} strokeWidth={5} />)}
            <ellipse cx={1400} cy={712} rx={200} ry={34} fill="#6b4a2e" stroke={look.ink} strokeWidth={6} />
            {[1320, 1410, 1490].map((x, k) => <ellipse key={k} cx={x} cy={704 - flip(k) * 46 * (i >= 2 ? 1 : 0)} rx={44} ry={11 + flip(k) * 5} fill="#f1dca0" stroke={look.ink} strokeWidth={4} />)}
            <text x={1400} y={1030} textAnchor="middle" fontFamily={look.head} fontWeight={800} fontSize={44} fill={look.ink}>CENTRAL MEXICO</text>
            <text x={1400} y={1072} textAnchor="middle" fontFamily={mono} fontSize={26} fill={look.soft}>tortillas · on a comal (griddle)</text>
          </g>
          {/* distance */}
          {i >= 3 ? <g opacity={on(3) * (i >= 4 ? 0.35 : 1)}><path d="M 700 640 Q 960 520 1200 640" stroke={look.hi} strokeWidth={6} fill="none" strokeDasharray="18 14" strokeDashoffset={-f * 2} />
            <text x={960} y={540} textAnchor="middle" fontFamily={display} fontSize={84} fill={look.hi}>~{km.toLocaleString()} km</text></g> : null}
          </g>
          {/* the tomb shelf */}
          {i >= 4 ? <g opacity={on(4)} transform="translate(0 -70)">
            <rect x={560} y={330} width={800} height={26} fill={look.ink} opacity={0.8} />
            {Array.from({length: pots - 1}, (_, k) => <path key={k} d={`M ${590 + k * 62} 330 q -16 -46 6 -62 l 22 0 q 22 16 6 62 Z`} fill={look.a} stroke={look.ink} strokeWidth={4} />)}
            <g transform={`translate(1310 ${330 - (1 - drop) * 300})`}><ellipse cx={0} cy={-12} rx={62} ry={14} fill="#6b4a2e" stroke={look.hi} strokeWidth={6} style={{filter: `drop-shadow(0 0 ${10 + Math.sin(f / 5) * 8}px ${look.hi})`}} /></g>
            {i >= 5 ? <text x={1400} y={300} fontFamily={display} fontSize={130} fill={look.hi} transform={`rotate(${Math.sin(f / 8) * 6} 1420 260)`}>?</text> : null}
          </g> : null}
        </svg>
      </Cam>
      <StepCaption steps={steps} len={len} look={look} title={title || 'Why a griddle is strange'} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 16. Scales: evidence drops onto two readings, one card per step
export const ScalesScene: React.FC<{len: number; theme?: string; title?: string; left: string; right: string; items: {side: 'L' | 'R'; text: string}[]; verdict?: string}> =
  ({len, theme, title, left, right, items, verdict = 'Not settled yet'}) => {
  const look = LOOK(theme);
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const n = items.length + 2;
  const {i, P} = useStep(len, n);
  const shown = items.filter((_, k) => i >= k + 1);
  const l = shown.filter((x) => x.side === 'L').length, r = shown.filter((x) => x.side === 'R').length;
  const target = (r - l) * 4.5;
  const tilt = target + Math.sin(f / 11) * 1.3;
  const done = i >= n - 1;
  const pan = (side: 'L' | 'R') => {
    const sx = side === 'L' ? -520 : 520; const rad = (tilt * Math.PI) / 180;
    const x = 960 + sx * Math.cos(rad), y = 330 + sx * Math.sin(rad);
    const mine = items.map((it, k) => ({...it, k})).filter((it) => it.side === side && i >= it.k + 1);
    return <g key={side}>
      <line x1={x} y1={y} x2={x - 170} y2={y + 250} stroke={look.ink} strokeWidth={4} /><line x1={x} y1={y} x2={x + 170} y2={y + 250} stroke={look.ink} strokeWidth={4} />
      <path d={`M ${x - 210} ${y + 250} Q ${x} ${y + 320} ${x + 210} ${y + 250} Z`} fill={side === 'L' ? look.a : look.hi} stroke={look.ink} strokeWidth={5} />
      {mine.map((it, j) => { const s = spring({frame: Math.round((P - (it.k + 1)) * 40), fps, config: {damping: 11, stiffness: 150}});
        return <g key={it.k} transform={`translate(${x} ${y + 236 - j * 62 - (1 - s) * 260})`} opacity={s}>
          <rect x={-200} y={-52} width={400} height={56} rx={10} fill={look.dark ? NK.panel : '#fbf3df'} stroke={look.ink} strokeWidth={4} />
          <text x={0} y={-15} textAnchor="middle" fontFamily={body} fontWeight={800} fontSize={25} fill={look.ink}>{it.text}</text></g>; })}
      <text x={x} y={y + 372} textAnchor="middle" fontFamily={look.head} fontWeight={800} fontSize={40} fill={look.ink}>{side === 'L' ? left : right}</text>
    </g>;
  };
  return (
    <AbsoluteFill style={{background: look.bg}}>
      <Backdrop look={look} />
      <AbsoluteFill style={{transform: `scale(${1 + (P / n) * 0.06})`, transformOrigin: '960px 500px'}}>
        <svg width={1920} height={1080} style={{position: 'absolute'}}>
          <path d="M 960 330 L 960 800 M 820 800 L 1100 800" stroke={look.ink} strokeWidth={12} strokeLinecap="round" />
          <g transform={`rotate(${tilt} 960 330)`}><line x1={440} y1={330} x2={1480} y2={330} stroke={look.ink} strokeWidth={12} strokeLinecap="round" /></g>
          <circle cx={960} cy={330} r={20} fill={look.hi} stroke={look.ink} strokeWidth={5} />
          {pan('L')}{pan('R')}
          {done ? <g><rect x={640} y={836} width={640} height={86} rx={16} fill={look.hi} /><text x={960} y={894} textAnchor="middle" fontFamily={look.head} fontWeight={800} fontSize={50} fill={look.dark ? '#06101f' : '#fff8ea'}>{verdict}</text></g> : null}
        </svg>
      </AbsoluteFill>
      {title ? <div style={{position: 'absolute', top: 46, left: 70, fontFamily: look.head, fontSize: 54, color: look.ink, fontWeight: 800}}>{title}</div> : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 17. Tooth test: how strontium in a tooth shows where a person grew up
export const IsotopeScene: React.FC<{len: number; theme?: string; title?: string; home?: string; away?: string; pending?: string}> = ({len, theme, title, home = 'Region A', away = 'Region B', pending = 'Result: still to come'}) => {
  const look = LOOK(theme);
  const f = useCurrentFrame();
  const steps = useTexts(['Every region’s rock has its own chemical signature', 'Rain carries it into water, soil and food', 'A child’s teeth lock that signature in', 'The adult moves. The teeth do not change', 'A lab reads the tooth and matches the rock', pending]);
  const {i, P} = useStep(len, steps.length);
  const on = (k: number) => interpolate(P, [k, k + 0.35], [0, 1], C);
  const walk = interpolate(P, [3, 3.9], [0, 1], {...C, easing: Easing.inOut(Easing.cubic)});
  const px = 480 + walk * 960;
  const dots = (x0: number, c: string, shape: 'c' | 'd') => Array.from({length: 16}, (_, k) => { const x = x0 + ((k * 73) % 420), y = 760 + ((k * 41) % 150);
    return shape === 'c' ? <circle key={k} cx={x} cy={y} r={9} fill={c} /> : <rect key={k} x={x - 8} y={y - 8} width={16} height={16} fill={c} transform={`rotate(45 ${x} ${y})`} />; });
  const tooth = (x: number, y: number, s: number, c: string) => <g transform={`translate(${x} ${y}) scale(${s})`}><path d="M -30 -34 Q 0 -52 30 -34 Q 40 0 22 44 Q 12 20 0 22 Q -12 20 -22 44 Q -40 0 -30 -34 Z" fill="#fffaf0" stroke={look.ink} strokeWidth={4} /><circle cx={0} cy={-8} r={11} fill={c} /></g>;
  return (
    <AbsoluteFill style={{background: look.bg}}>
      <Backdrop look={look} />
      <Cam len={len} n={steps.length} focus={[[1, 0, 0], [1.12, 150, 0], [1.15, 170, 20], [1, 0, 0], [1.06, 0, 0], [1, 0, 0]]}>
        <svg width={1920} height={1080} style={{position: 'absolute'}}>
          <g transform="translate(0 -230)">
          <path d="M 120 940 L 120 760 Q 300 600 480 700 Q 700 620 900 760 L 900 940 Z" fill={look.dark ? NK.land : '#d9b98a'} stroke={look.ink} strokeWidth={5} />
          <path d="M 1020 940 L 1020 760 Q 1200 640 1440 720 Q 1640 600 1800 760 L 1800 940 Z" fill={look.dark ? NK.panel : '#b9c4a8'} stroke={look.ink} strokeWidth={5} />
          {dots(280, look.a, 'c')}{dots(1200, look.b, 'd')}
          <text x={510} y={1110} textAnchor="middle" fontFamily={look.head} fontWeight={800} fontSize={40} fill={look.ink}>{home}</text>
          <text x={1410} y={1110} textAnchor="middle" fontFamily={look.head} fontWeight={800} fontSize={40} fill={look.ink}>{away}</text>
          {i >= 1 ? Array.from({length: 14}, (_, k) => { const ph = ((f * 1.4 + k * 17) % 70) / 70; return <line key={k} x1={200 + k * 48} y1={360 + ph * 330} x2={194 + k * 48} y2={384 + ph * 330} stroke={look.b} strokeWidth={4} opacity={on(1) * (1 - ph) * (i >= 3 ? 0.3 : 1)} />; }) : null}
          {i >= 1 ? Array.from({length: 5}, (_, k) => <g key={k} opacity={on(1)}><path d={`M ${300 + k * 90} 700 q ${Math.sin(f / 10 + k) * 6} -50 0 -90`} stroke="#6f8f3a" strokeWidth={6} fill="none" /><circle cx={300 + k * 90} cy={650} r={7} fill={look.a} /></g>) : null}
          {/* the person */}
          {i >= 2 ? <g transform={`translate(${px} ${640 + Math.abs(Math.sin(f / 4)) * (i === 3 ? 8 : 0)})`} opacity={on(2)}>
            <circle cx={0} cy={-86 * (i >= 3 ? 1 : 0.7)} r={i >= 3 ? 26 : 20} fill="#fffaf0" stroke={look.ink} strokeWidth={5} />
            <path d={`M 0 ${-60 * (i >= 3 ? 1 : 0.7)} L 0 10 M -26 -30 L 26 -30 M 0 10 L -18 56 M 0 10 L 18 56`} stroke={look.ink} strokeWidth={7} strokeLinecap="round" />
            {tooth(70, -110, 0.9, look.a)}
          </g> : null}
          </g>
          {i >= 4 ? <g opacity={on(4)} transform="translate(-960 -40)">
            <rect x={1130} y={210} width={700} height={260} rx={18} fill={look.dark ? NK.panel : '#fbf3df'} stroke={look.ink} strokeWidth={5} />
            {tooth(1220, 340, 1.5, look.a)}
            <text x={1320} y={300} fontFamily={mono} fontSize={26} fill={look.ink}>tooth signature</text>
            <circle cx={1340} cy={350} r={12} fill={look.a} /><text x={1366} y={360} fontFamily={body} fontWeight={800} fontSize={30} fill={look.ink}>= {home} ✓</text>
            <rect x={1330} y={398} width={22} height={22} fill={look.b} transform="rotate(45 1341 409)" /><text x={1366} y={420} fontFamily={body} fontWeight={800} fontSize={30} fill={look.soft}>≠ {away}</text>
          </g> : null}
        </svg>
      </Cam>
      <StepCaption steps={steps} len={len} look={look} title={title || 'The tooth test'} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 18. Ticket split (box office, Dec 2026): one ticket torn between theater and studio
export const TicketSplitScene: React.FC<{len: number; theme?: string; title?: string; price?: number; low?: number; high?: number; weekend?: number}> = ({len, theme, title, price = 12, low = 50, high = 65, weekend = 380}) => {
  const look = LOOK(theme);
  const f = useCurrentFrame();
  const lo = Math.round(weekend * low / 1000) * 10, hi = Math.round(weekend * high / 1000) * 10;
  const steps = useTexts(['The studio does not keep it all', `Take one ticket: about $${price}`, 'The biggest US chain paid about half to studios', 'For the very biggest films, studios ask for more', `Reported on one past blockbuster: about ${high}%`, 'One reason cinemas lean on snacks', `So a $${weekend}M weekend…`, `…is roughly $${lo}M to $${hi}M for the studio`, 'This film’s exact terms are not public']);
  const {i, P} = useStep(len, steps.length);
  const on = (k: number) => interpolate(P, [k, k + 0.35], [0, 1], C);
  const pct = interpolate(P, [4, 4.6], [low, high], {...C, easing: Easing.inOut(Easing.cubic)});
  const gap = interpolate(P, [2, 2.6], [0, 90], {...C, easing: Easing.out(Easing.back(1.5))});
  const W = 900, X0 = 510, cut = X0 + W * pct / 100;
  const zig = (x: number) => 'M ' + Array.from({length: 13}, (_, k) => `${x + (k % 2 ? 14 : -14)} ${330 + k * 25}`).join(' L ');
  const big = i >= 6;
  return (
    <AbsoluteFill style={{background: look.bg}}>
      <Backdrop look={look} />
      <Cam len={len} n={steps.length} focus={[[1.2, 0, 0], [1.12, 0, 0], [1.1, 0, 0], [1.16, 60, 0], [1.15, 40, 0], [1.08, -120, 0], [1, 0, 60], [1.04, 0, 50], [1, 0, 60]]}>
        <svg width={1920} height={1080} style={{position: 'absolute'}}>
          <g opacity={big ? 0 : 1} transform={`rotate(${Math.sin(f / 30) * 1.2} 960 480)`}>
            {/* studio part */}
            <g transform={`translate(${-gap} 0)`}>
              <rect x={X0} y={330} width={cut - X0} height={300} rx={18} fill={look.hi} />
              <text x={X0 + 40} y={420} fontFamily={mono} fontSize={30} fill="#06101f">ADMIT ONE</text>
              <text x={X0 + 40} y={540} fontFamily={display} fontSize={130} fill="#06101f">{i >= 2 ? `${Math.round(pct)}%` : `$${price}`}</text>
              {i >= 2 ? <text x={X0 + 40} y={600} fontFamily={body} fontWeight={800} fontSize={34} fill="#06101f">to the studio</text> : null}
            </g>
            {/* theater part */}
            <g transform={`translate(${gap} 0)`}>
              <rect x={cut} y={330} width={X0 + W - cut} height={300} rx={18} fill={look.a} />
              {i >= 2 ? <><text x={X0 + W - 40} y={540} textAnchor="end" fontFamily={display} fontSize={110} fill="#fff">{100 - Math.round(pct)}%</text>
                <text x={X0 + W - 40} y={600} textAnchor="end" fontFamily={body} fontWeight={800} fontSize={34} fill="#fff">theater keeps</text></> : null}
              {Array.from({length: 7}, (_, k) => <rect key={k} x={X0 + W - 60} y={352 + k * 12} width={34} height={6} fill="#fff" opacity={0.5} />)}
            </g>
            {i >= 2 ? <path d={zig(cut)} stroke={look.bg} strokeWidth={6} fill="none" opacity={gap > 4 ? 0 : 1} /> : null}
          </g>
          {/* popcorn */}
          {i >= 5 && !big ? <g transform={`translate(1690 ${420 - on(5) * 40})`} opacity={on(5)}>
            <path d="M -70 0 L 70 0 L 52 170 L -52 170 Z" fill="#fff" stroke={look.ink} strokeWidth={5} />
            {[-46, -16, 14, 44].map((x, k) => <path key={k} d={`M ${x} 0 L ${x + 12} 0 L ${x * 0.76 + 10} 170 L ${x * 0.76} 170 Z`} fill={look.a} />)}
            {Array.from({length: 9}, (_, k) => <circle key={k} cx={-56 + k * 14} cy={-14 - (k % 3) * 16 - Math.abs(Math.sin(f / 5 + k)) * 14} r={17} fill="#ffe9a8" stroke={look.ink} strokeWidth={3} />)}
            <text x={0} y={230} textAnchor="middle" fontFamily={mono} fontSize={28} fill={look.ink}>where theaters earn</text>
          </g> : null}
          {/* weekend bar */}
          {big ? <g opacity={on(6)}>
            <text x={960} y={300} textAnchor="middle" fontFamily={display} fontSize={190} fill={look.ink}>${weekend}M</text>
            <text x={960} y={350} textAnchor="middle" fontFamily={mono} fontSize={28} fill={look.soft}>opening weekend, US and Canada (studio estimate)</text>
            <rect x={360} y={420} width={1200} height={110} rx={14} fill={look.a} />
            <rect x={360} y={420} width={1200 * (i >= 7 ? interpolate(P, [7, 7.6], [0, high / 100], C) : 0)} height={110} rx={14} fill={look.hi} opacity={0.55} />
            <rect x={360} y={420} width={1200 * (i >= 7 ? interpolate(P, [7, 7.5], [0, low / 100], C) : 0)} height={110} rx={14} fill={look.hi} />
            {i >= 7 ? <><text x={380} y={600} fontFamily={display} fontSize={84} fill={look.hi}>${lo}M – ${hi}M</text><text x={380} y={646} fontFamily={body} fontWeight={800} fontSize={32} fill={look.ink}>studio's share (our estimate)</text>
              <text x={1540} y={600} textAnchor="end" fontFamily={body} fontWeight={800} fontSize={32} fill={look.ink}>the rest stays with theaters</text></> : null}
          </g> : null}
        </svg>
      </Cam>
      <StepCaption steps={steps} len={len} look={look} title={title || 'Where a ticket goes'} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 19. Seats: same dollars, fewer people. Each seat = 1 million tickets.
export const SeatsScene: React.FC<{len: number; theme?: string; title?: string; a: {label: string; gross: number; price: number}; b: {label: string; gross: number; price: number}}> = ({len, theme, title, a, b}) => {
  const look = LOOK(theme);
  const f = useCurrentFrame();
  const ta = Math.round(a.gross / a.price), tb = Math.round(b.gross / b.price);
  const steps = useTexts(['Two openings, counted in dollars', `${a.label}: $${a.gross} million`, `${b.label}: heading for about $${b.gross} million`, `But in ${a.label.slice(-4)} a ticket averaged about $${a.price.toFixed(2)}`, `Now it is about $${b.price.toFixed(2)}`, `${a.label}: roughly ${ta} million tickets`, `${b.label}: roughly ${tb} million`, 'Our estimate: nobody publishes the real count', `About ${ta - tb} million fewer tickets`]);
  const {i, P} = useStep(len, steps.length);
  const on = (k: number) => interpolate(P, [k, k + 0.35], [0, 1], C);
  const seat = (x: number, y: number, fill: string, k: number, lit: boolean) => <g key={k} transform={`translate(${x} ${y})`} opacity={lit ? 1 : 0.16}>
    <rect x={-17} y={-22} width={34} height={30} rx={8} fill={fill} /><rect x={-21} y={6} width={42} height={12} rx={5} fill={fill} /></g>;
  const grid = (x0: number, n: number, fill: string, k0: number) => Array.from({length: 40}, (_, k) => {
    const lit = k < n * interpolate(P, [k0, k0 + 0.8], [0, 1], C);
    return seat(x0 + (k % 8) * 50, 452 + Math.floor(k / 8) * 56 + (lit ? Math.sin(f / 8 + k) * 1.5 : 0), fill, k, lit); });
  const bar = (x: number, v: number, fill: string, lab: string, pr: number, k: number) => { const h = (v / 400) * 200 * on(k + 1);
    return <g key={k}><rect x={x} y={390 - h} width={150} height={h} rx={8} fill={fill} /><text x={x + 75} y={380 - h} textAnchor="middle" fontFamily={display} fontSize={56} fill={look.ink} opacity={on(k + 1)}>${v}M</text>
      <text x={x + 250} y={250} fontFamily={body} fontWeight={800} fontSize={40} fill={look.ink}>{lab}</text>
      {i >= k + 3 ? <g opacity={on(k + 3)} transform={`translate(${x + 250} 300) rotate(${Math.sin(f / 12 + k) * 3})`}><path d="M 0 0 L 30 -30 L 210 -30 L 210 30 L 30 30 Z" fill={fill} /><text x={50} y={12} fontFamily={mono} fontWeight={800} fontSize={34} fill="#06101f">${pr.toFixed(2)}</text></g> : null}</g>; };
  return (
    <AbsoluteFill style={{background: look.bg}}>
      <Backdrop look={look} />
      <Cam len={len} n={steps.length} focus={[[1.05, 0, 90], [1.1, 110, 90], [1.1, -110, 90], [1.1, 110, 90], [1.1, -110, 90], [1.06, 60, -20], [1.06, -60, -20], [1.03, 0, -10], [1, 0, 0]]}>
        <svg width={1920} height={1080} style={{position: 'absolute'}}>
          {bar(260, a.gross, look.b, a.label, a.price, 0)}{bar(1160, b.gross, look.hi, b.label, b.price, 1)}
          {grid(230, ta, look.b, 5)}{grid(1130, tb, look.hi, 6)}
          {i >= 5 ? <text x={405} y={890} textAnchor="middle" fontFamily={display} fontSize={70} fill={look.b} opacity={on(5)}>~{ta}M tickets</text> : null}
          {i >= 6 ? <text x={1305} y={890} textAnchor="middle" fontFamily={display} fontSize={70} fill={look.hi} opacity={on(6)}>~{tb}M tickets</text> : null}
          <text x={960} y={420} textAnchor="middle" fontFamily={mono} fontSize={22} fill={look.soft}>1 seat = 1 million tickets</text>
        </svg>
      </Cam>
      <StepCaption steps={steps} len={len} look={look} title={title || 'Dollars or people?'} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 20. Break-even: cost blocks on one side, the worldwide gross rising toward the line
export const BreakEvenScene: React.FC<{len: number; theme?: string; title?: string; budget?: number; need?: number; have?: number; haveNote?: string}> = ({len, theme, title, budget = 400, need = 1000, have = 533, haveNote = 'worldwide so far'}) => {
  const look = LOOK(theme);
  const f = useCurrentFrame();
  const steps = useTexts([`Reported budget: about $${budget}M`, 'Plus marketing: not disclosed', 'And the studio keeps only part of each ticket', `So analysts say it needs about $${(need / 1000).toFixed(need % 1000 ? 1 : 0)} billion worldwide`, `$${have}M ${haveNote}`, 'The opening is the easy part. Week two decides']);
  const {i, P} = useStep(len, steps.length);
  const on = (k: number) => interpolate(P, [k, k + 0.35], [0, 1], C);
  const BASE = 720; const Y = (v: number) => BASE - (v / (need * 1.2)) * 520;
  const fill = interpolate(P, [4, 4.9], [0, have], {...C, easing: Easing.out(Easing.cubic)});
  const drift = i >= 5 ? Math.sin(f / 14) * 10 : 0;
  return (
    <AbsoluteFill style={{background: look.bg}}>
      <Backdrop look={look} />
      <Cam len={len} n={steps.length} focus={[[1.15, 200, 0], [1.15, 200, 30], [1.08, 0, 0], [1, 0, 0], [1.1, -150, 0], [1, 0, 0]]}>
        <svg width={1920} height={1080} style={{position: 'absolute'}}>
          <line x1={200} y1={BASE} x2={1720} y2={BASE} stroke={look.ink} strokeWidth={5} />
          {/* costs */}
          <g transform={`translate(0 ${(1 - on(0)) * -300})`} opacity={on(0)}><rect x={330} y={Y(budget)} width={320} height={BASE - Y(budget)} rx={10} fill={look.a} />
            <text x={490} y={Y(budget) + 70} textAnchor="middle" fontFamily={display} fontSize={70} fill="#fff">${budget}M</text><text x={490} y={Y(budget) + 112} textAnchor="middle" fontFamily={body} fontWeight={800} fontSize={28} fill="#fff">to make it</text></g>
          {i >= 1 ? <g opacity={on(1) * (0.65 + 0.35 * Math.sin(f / 6))}><rect x={330} y={Y(budget) - 190} width={320} height={180} rx={10} fill="none" stroke={look.a} strokeWidth={6} strokeDasharray="16 12" />
            <text x={490} y={Y(budget) - 80} textAnchor="middle" fontFamily={display} fontSize={110} fill={look.a}>?</text></g> : null}
          <text x={490} y={890} textAnchor="middle" fontFamily={mono} fontSize={26} fill={look.soft}>COSTS</text>
          {/* income tank */}
          <rect x={1050} y={Y(need * 1.2)} width={360} height={BASE - Y(need * 1.2)} rx={12} fill="none" stroke={look.ink} strokeWidth={5} />
          <rect x={1054} y={Y(fill) + drift} width={352} height={Math.max(0, BASE - 2 - Y(fill) - drift)} fill={look.hi} opacity={0.85} />
          {i >= 2 ? <g opacity={on(2)}><rect x={1054} y={Y(fill * 0.5) + drift} width={352} height={Math.max(0, BASE - 2 - Y(fill * 0.5) - drift)} fill={look.b} opacity={i >= 4 ? 0.9 : 0} />
            <text x={1440} y={BASE - 30} fontFamily={mono} fontSize={24} fill={look.b}>studio's part (about half)</text></g> : null}
          {i >= 3 ? <g opacity={on(3)}><line x1={980} y1={Y(need)} x2={1700} y2={Y(need)} stroke={look.a} strokeWidth={6} strokeDasharray="20 12" strokeDashoffset={-f} />
            <text x={1440} y={Y(need) - 18} fontFamily={display} fontSize={60} fill={look.a}>~${(need / 1000).toFixed(need % 1000 ? 1 : 0)}B to break even</text></g> : null}
          {i >= 4 ? <text x={1440} y={Y(fill) + drift + (have / need > 0.8 ? 96 : 16)} fontFamily={display} fontSize={64} fill={look.hi}>${Math.round(fill)}M</text> : null}
          <text x={1230} y={890} textAnchor="middle" fontFamily={mono} fontSize={26} fill={look.soft}>WORLDWIDE TICKET SALES</text>
        </svg>
      </Cam>
      <StepCaption steps={steps} len={len} look={look} title={title || 'Is a record enough?'} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- Sky field: how much sky one shot covers (Roman first images, Dec 2026)
// steps: 0 the night sky · 1 the full Moon for scale · 2 Hubble's small square · 3 "a drinking straw" · 4 Roman's 18 sensors · 5 a hundred Hubble squares fill it · 6 same mirror, same sharpness · 7 a hundred times wider
export const SkyFieldScene: React.FC<{len: number; theme?: string; title?: string; times?: number}> = ({len, theme, title, times = 100}) => {
  const look = LOOK(theme);
  const f = useCurrentFrame();
  const steps = useTexts(['Hold a thumb up to the night sky', 'The full Moon: about half a degree wide', "Hubble's infrared camera: a far smaller patch", 'Like looking through a drinking straw', "Roman's camera: 18 sensors, bigger than the Moon", `About ${times} Hubble pictures fit inside one`, 'Same 2.4 m mirror, so just as sharp', `Not deeper. About ${times} times wider`]);
  const {i, P} = useStep(len, steps.length);
  const on = (k: number) => interpolate(P, [k, k + 0.3], [0, 1], C);
  const VIO = '#9b7bff', GOLD = '#ffd166';
  const MX = 960, MY = 470, MR = 150;            // the Moon: 31 arcmin = 300 px
  const HS = 21;                                  // Hubble WFC3/IR: about 2.2 arcmin = 21 px
  const SW = 72, SH = 72, GAP = 8;                // one Roman sensor: about 7.5 arcmin
  // 6 columns x 3 rows, columns stepped in a shallow arc (the real footprint is curved)
  const cell = (c: number, r: number) => ({x: MX - 3 * (SW + GAP) + c * (SW + GAP) + GAP / 2, y: MY - 1.5 * (SH + GAP) + r * (SH + GAP) + Math.abs(c - 2.5) * 14 - 16});
  const tiles = Array.from({length: times}, (_, k) => { const c = k % 6, r = Math.floor(k / 6) % 3, n = Math.floor(k / 18), b = cell(c, r); return {x: b.x + 6 + (n % 3) * 22, y: b.y + 6 + Math.floor(n / 3) * 22 + (k % 2) * 3}; });
  const shown = Math.round(interpolate(P, [5, 5.85], [0, times], {...C, easing: Easing.out(Easing.cubic)}));
  return (
    <AbsoluteFill style={{background: look.bg}}>
      <Backdrop look={look} />
      <Cam len={len} n={steps.length} focus={[[1, 0, 0], [1.25, 0, 30], [2.1, 520, 120], [2.1, 520, 120], [1.3, 0, 30], [1.45, 0, 20], [1.2, 0, 20], [1.05, 0, 0]]}>
        <svg width={1920} height={1080} style={{position: 'absolute'}}>
          {Array.from({length: 170}, (_, k) => { const x = random('sx' + k) * 1920, y = random('sy' + k) * 900, r = 1 + random('sr' + k) * 2.4; return <circle key={k} cx={x} cy={y} r={r} fill={look.ink} opacity={0.25 + 0.55 * Math.abs(Math.sin(f / 30 + k))} />; })}
          {/* the Moon */}
          <g opacity={on(1) * (i >= 4 ? 0.45 : 1)}><circle cx={MX} cy={MY} r={MR} fill="#e9e4d4" /><circle cx={MX - 50} cy={MY - 40} r={26} fill="#cfc8b4" /><circle cx={MX + 46} cy={MY + 30} r={36} fill="#d6cfbb" /><circle cx={MX + 20} cy={MY - 70} r={14} fill="#cfc8b4" />
            <line x1={MX - MR} y1={MY + MR + 34} x2={MX + MR} y2={MY + MR + 34} stroke={look.ink} strokeWidth={3} /><text x={MX} y={MY + MR + 72} textAnchor="middle" fontFamily={mono} fontSize={26} fill={look.ink}>FULL MOON · 0.5°</text></g>
          {/* Hubble's square */}
          {i >= 2 && i < 5 ? <g opacity={on(2)}><rect x={MX - 260 - HS / 2} y={MY - 60 - HS / 2} width={HS} height={HS} fill="none" stroke={GOLD} strokeWidth={3} />
            <circle cx={MX - 260} cy={MY - 60} r={i === 3 ? 30 + 6 * Math.sin(f / 5) : 0} fill="none" stroke={GOLD} strokeWidth={2} opacity={0.7} />
            <text x={MX - 260} y={MY - 92} textAnchor="middle" fontFamily={mono} fontSize={13} fill={GOLD}>HUBBLE (INFRARED)</text></g> : null}
          {/* Roman's footprint */}
          {i >= 4 ? Array.from({length: 18}, (_, k) => { const c = k % 6, r = Math.floor(k / 6), b = cell(c, r), s = spring({frame: Math.round((P - 4) * 40 - k * 1.2), fps: 30, config: {damping: 14}});
            return <rect key={k} x={b.x} y={b.y} width={SW} height={SH} rx={5} fill={VIO} fillOpacity={0.22 * s} stroke={VIO} strokeWidth={4} opacity={s} transform={`translate(0 ${(1 - s) * -40})`} />; }) : null}
          {i >= 5 ? tiles.slice(0, shown).map((t, k) => <rect key={k} x={t.x} y={t.y} width={HS - 4} height={HS - 4} fill="none" stroke={GOLD} strokeWidth={2} opacity={0.9} />) : null}
          {i >= 5 ? <text x={MX + 420} y={MY - 150} fontFamily={display} fontSize={150} fill={GOLD}>{shown}</text> : null}
          {i >= 5 ? <text x={MX + 424} y={MY - 104} fontFamily={mono} fontSize={24} fill={look.ink}>HUBBLE PICTURES</text> : null}
          {i >= 4 ? <text x={MX} y={MY - 170} textAnchor="middle" fontFamily={mono} fontSize={24} fill={VIO} opacity={on(4)}>ROMAN · ONE SHOT</text> : null}
          {/* two equal mirrors */}
          {i >= 6 ? <g opacity={on(6)}>{[0, 1].map((k) => <g key={k} transform={`translate(${250 + k * 250} 330)`}><circle r={86} fill="none" stroke={k ? VIO : GOLD} strokeWidth={8} /><circle r={24} fill="none" stroke={k ? VIO : GOLD} strokeWidth={5} />
            <text y={128} textAnchor="middle" fontFamily={mono} fontSize={22} fill={look.ink}>{k ? 'ROMAN' : 'HUBBLE'} · 2.4 m</text></g>)}
            <text x={375} y={342} textAnchor="middle" fontFamily={display} fontSize={64} fill={look.ink}>=</text></g> : null}
          {i >= 7 ? <text x={MX + 420} y={MY + 250} fontFamily={display} fontSize={96} fill={VIO} opacity={on(7)}>{times}× THE SKY</text> : null}
        </svg>
      </Cam>
      <StepCaption steps={steps} len={len} look={look} title={title || 'How much sky in one shot?'} />
    </AbsoluteFill>
  );
};

const RAW: Record<string, React.FC<any>> = {
  press: DiamondPressScene, resistance: ResistanceScene, cooper: CooperPairScene, tempscale: TempScaleScene,
  magnet: MagnetTestScene, gridloss: GridLossScene, tradewinds: TradeWindsScene, coinmint: CoinMintScene, triscript: TriScriptScene,
  forcearea: ForceAreaScene, casefile: CaseFileScene, tabletop: TabletopScene, person: PersonScene,
  layercake: LayerCakeScene, griddle: GriddleScene, scales: ScalesScene, isotope: IsotopeScene,
  ticketsplit: TicketSplitScene, seats: SeatsScene, breakeven: BreakEvenScene, board: BoardScene, papercut: PaperScene, skyfield: SkyFieldScene,
};
// at: frame where each step starts (from the narration cue words); stepText: optional captions, same count.
export const EXPLAIN: Record<string, React.FC<any>> = Object.fromEntries(Object.entries(RAW).map(([k, C0]) => [k, (p: any) => (
  <AtCtx.Provider value={p.at || null}><TxtCtx.Provider value={p.stepText || null}><C0 {...p} /></TxtCtx.Provider></AtCtx.Provider>)]));
export const EXPLAIN_STEPS: Record<string, number> = {press: 6, resistance: 6, cooper: 6, tempscale: 6, magnet: 6, gridloss: 6, tradewinds: 6, coinmint: 6, triscript: 6, forcearea: 6, layercake: 6, griddle: 6, isotope: 6, ticketsplit: 9, seats: 9, breakeven: 6, skyfield: 8};
