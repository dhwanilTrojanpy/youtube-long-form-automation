// Hand-made animation kits (original code, techniques learned from studying cut-paper, ink and isometric motion styles):
//  PaperWorldScene - a cut-paper diorama that builds itself sheet by sheet, light moves from morning to dusk,
//                    camera pushes in with parallax, river flows, boat sails, birds flap, workers haul a block.
//  InkDrawScene    - a monument is drawn by hand in ink (line boil on twos), then watercolour washes in.
//  IsoCityScene    - an isometric island where data grows as glowing towers; traffic moves, labels pop.
//  Puppet          - a cut-paper character rig (walk / pull / point / idle) for real character animation.
// Everything is a pure function of the frame (seeded noise), so renders are identical every time.
import React, {useMemo} from 'react';
import {NK, RK} from './BrandOptions';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig, Easing} from 'remotion';
import {cinzel, cormorant, grotesk, mono} from './fonts';

// ---------- seeded helpers ----------
const rng = (seed: number) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const noise1 = (seed: number) => { const r = rng(seed); const v = Array.from({length: 512}, () => r() * 2 - 1); return (x: number) => { const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f); const a = v[((i % 512) + 512) % 512], b = v[(((i + 1) % 512) + 512) % 512]; return a + (b - a) * s; }; };
type P = [number, number];
// resample an outline every `step` px and push each point in/out with seeded noise: a hand-cut paper edge
const cutEdge = (pts: P[], seed: number, step = 9, amp = 2.4): P[] => {
  const out: P[] = []; const r = rng(seed);
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
    const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(L / step));
    for (let k = 0; k < n; k++) { const t = k / n; const nx = -(y1 - y0) / (L || 1), ny = (x1 - x0) / (L || 1); const j = (r() - 0.5) * 2 * amp; out.push([x0 + (x1 - x0) * t + nx * j, y0 + (y1 - y0) * t + ny * j]); }
  }
  return out;
};
const d = (pts: P[]) => 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z';
const ridge = (fn: (x: number) => number, bottom = 1200, x0 = -300, x1 = 2220): P[] => { const p: P[] = []; for (let x = x0; x <= x1; x += 24) p.push([x, fn(x)]); p.push([x1, bottom], [x0, bottom]); return p; };
const mix = (a: string, b: string, t: number) => { const h = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)); const A = h(a), B = h(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const key3 = (cols: [string, string, string], t: number) => (t < 0.5 ? mix(cols[0], cols[1], t * 2) : mix(cols[1], cols[2], (t - 0.5) * 2));

// ---------- shared paper filters ----------
const PaperDefs: React.FC<{id: string; boil?: number}> = ({id, boil = 0}) => (
  <defs>
    <filter id={`${id}-grain`} x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={3} result="n" />
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -0.9 0.62" result="g" />
      <feComposite in="g" in2="SourceGraphic" operator="in" result="gi" />
      <feBlend in="SourceGraphic" in2="gi" mode="multiply" />
    </filter>
    <filter id={`${id}-shadow`} x="-20%" y="-20%" width="140%" height="160%"><feGaussianBlur stdDeviation="9" /></filter>
    <filter id={`${id}-boil`}>
      <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves={2} seed={boil} result="t" />
      <feDisplacementMap in="SourceGraphic" in2="t" scale={3.2} xChannelSelector="R" yChannelSelector="G" />
    </filter>
    <filter id={`${id}-wash`} x="-10%" y="-10%" width="120%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves={3} seed={7} result="t" />
      <feDisplacementMap in="SourceGraphic" in2="t" scale={22} result="d" />
      <feGaussianBlur in="d" stdDeviation="1.6" />
    </filter>
  </defs>
);

// One paper sheet: soft lifted shadow + tight contact shadow + body + sunlit rim on the top edge.
const Sheet: React.FC<{path: string; fill: string; id: string; lift?: number; rim?: string; light?: number}> = ({path, fill, id, lift = 0, rim = '#fff6e6', light = 0.55}) => (
  <g>
    <path d={path} fill="#2b1d12" opacity={0.18 + lift * 0.1} filter={`url(#${id}-shadow)`} transform={`translate(${-6 - lift * 18} ${8 + lift * 30})`} />
    <path d={path} fill="#2b1d12" opacity={0.35} transform="translate(-1.5 2.5)" />
    <path d={path} fill={fill} filter={`url(#${id}-grain)`} />
    <path d={path} fill="none" stroke={rim} strokeOpacity={light} strokeWidth={2.4} transform="translate(0.8 -1.2)" />
  </g>
);

const backOut = (s = 1.4) => (t: number) => { const c = s + 1; return 1 + c * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2); };
const tw = (f: number, start: number, dur: number, e: (t: number) => number = (t) => t) => (f <= start ? 0 : f >= start + dur ? 1 : e((f - start) / dur));

// ---------- puppet ----------
export const Puppet: React.FC<{x: number; y: number; s?: number; action?: 'walk' | 'pull' | 'point' | 'idle'; color?: string; skin?: string; flip?: boolean; seed?: number; id: string}> =
({x, y, s = 1, action = 'walk', color = '#a4462c', skin = '#8a5a3a', flip, seed = 0, id}) => {
  const f = useCurrentFrame() + seed * 7;
  const sp = action === 'walk' ? 0.32 : action === 'pull' ? 0.22 : 0.08;
  const ph = f * sp;
  const leg = action === 'idle' || action === 'point' ? Math.sin(ph) * 3 : Math.sin(ph) * 28;
  const lean = action === 'pull' ? -16 : action === 'walk' ? -4 : 0;
  const bob = action === 'walk' || action === 'pull' ? Math.abs(Math.sin(ph)) * -4 : Math.sin(ph) * 1.5;
  const armA = action === 'pull' ? 70 + Math.sin(ph) * 8 : action === 'point' ? -95 + Math.sin(f * 0.1) * 4 : -Math.sin(ph) * 24;
  const armB = action === 'pull' ? 75 - Math.sin(ph) * 8 : Math.sin(ph) * 24;
  const limb = (len: number, w: number, c: string) => d(cutEdge([[-w / 2, 0], [w / 2, 0], [w / 2 * 0.8, len], [-w / 2 * 0.8, len]], seed + len, 6, 0.8));
  return (
    <g transform={`translate(${x} ${y + bob}) scale(${(flip ? -1 : 1) * s} ${s})`}>
      <ellipse cx={0} cy={4 - bob} rx={26} ry={6} fill="#2b1d12" opacity={0.25} />
      <g transform={`rotate(${lean} 0 -70)`}>
        <g transform={`translate(-6 -70) rotate(${leg})`}><path d={limb(70, 15, skin)} fill={skin} /></g>
        <g transform={`translate(6 -70) rotate(${-leg})`}><path d={limb(70, 15, skin)} fill={mix(skin, '#000000', 0.15)} /></g>
        <g transform={`translate(8 -128) rotate(${armB})`}><path d={limb(56, 12, skin)} fill={mix(skin, '#000000', 0.2)} /></g>
        <path d={d(cutEdge([[-17, -134], [17, -134], [22, -62], [-22, -62]], seed + 3, 7, 1))} fill={color} filter={`url(#${id}-grain)`} />
        <path d={d(cutEdge([[-22, -76], [22, -76], [26, -56], [-26, -56]], seed + 4, 7, 1))} fill="#efe2c4" filter={`url(#${id}-grain)`} />
        <circle cx={2} cy={-152} r={17} fill={skin} />
        <path d="M -16 -160 Q 2 -182 20 -158 L 18 -150 Q 2 -164 -16 -152 Z" fill="#1d140c" />
        <g transform={`translate(-8 -128) rotate(${armA})`}><path d={limb(58, 12, skin)} fill={skin} /></g>
      </g>
    </g>
  );
};

// ---------- 1. Paper world ----------
type World = {sky: [string, string, string]; far: [string, string, string]; mid: string; near: string; ground: string; water: string; accent: string; noRiver?: boolean; monument: 'pyramids' | 'temple' | 'ziggurat' | 'colosseum' | 'stelae'};
const WORLDS: Record<string, World> = {
  egypt: {sky: ['#f3e3c3', '#f2c48a', '#d98c7a'], far: ['#e3cba8', '#d9b07a', '#a8756a'], mid: '#c99b62', near: '#a8794a', ground: '#8a5a32', water: '#2f5d62', accent: '#d98c7a', monument: 'pyramids'},
  greece: {sky: ['#e8eef0', '#f1d6a8', '#c98a80'], far: ['#c9d3c4', '#b9b38f', '#8f7a70'], mid: '#9cb49a', near: '#5e7f6a', ground: '#4b6b55', water: '#2f5d62', accent: '#d98c7a', monument: 'temple'},
  mesopotamia: {sky: ['#efe0c0', '#e8b77a', '#b8766a'], far: ['#dcc39a', '#cfa36a', '#9b6c5e'], mid: '#b88a55', near: '#97683e', ground: '#7a522f', water: '#355f6b', accent: '#d98c7a', monument: 'ziggurat'},
  aksum: {sky: ['#e9ecdf', '#f0c98f', '#c98478'], far: ['#b9c4a8', '#a9a57a', '#7d6e66'], mid: '#8fa07a', near: '#6b7a52', ground: '#5a5a3a', water: '#2f5d62', accent: '#d98c7a', noRiver: true, monument: 'stelae'},
  rome: {sky: ['#eae6dc', '#f0c995', '#c7837a'], far: ['#d7cdb8', '#cfb088', '#9a7a72'], mid: '#b9a27a', near: '#8f8a5c', ground: '#6c6a45', water: '#2f5d62', accent: '#d98c7a', monument: 'colosseum'},
};

const monumentShapes = (kind: World['monument']): {pts: P[]; shade?: P[]; x: number}[] => {
  if (kind === 'pyramids') return [[1180, 520, 250], [820, 600, 170], [1500, 610, 120]].map(([cx, top, h]) => ({x: cx, pts: [[cx - h * 1.3, top + h], [cx, top], [cx + h * 1.3, top + h]] as P[], shade: [[cx, top], [cx + h * 1.3, top + h], [cx + h * 0.25, top + h]] as P[]}));
  if (kind === 'stelae') return [[1080, 250, 54], [900, 390, 40], [1250, 420, 36], [760, 470, 30], [1390, 480, 28]].map(([cx, top, w]) => {
    const base = 700; const pts: P[] = [[cx - w / 2, base], [cx + w / 2, base], [cx + w / 2 * 0.86, top + w * 0.5], [cx, top], [cx - w / 2 * 0.86, top + w * 0.5]];
    return {x: cx, pts, shade: [[cx + w * 0.08, base], [cx + w / 2, base], [cx + w / 2 * 0.86, top + w * 0.5], [cx, top], [cx + w * 0.08, top + w * 0.5]] as P[]};
  });
  if (kind === 'ziggurat') return [0, 1, 2, 3].map((l) => { const w = 520 - l * 115, y = 690 - l * 62; return {x: 1080, pts: [[1080 - w / 2, y], [1080 + w / 2, y], [1080 + w / 2 - 14, y - 62], [1080 - w / 2 + 14, y - 62]] as P[]}; });
  if (kind === 'temple') { const out: {pts: P[]; x: number}[] = [{x: 1080, pts: [[800, 690], [1360, 690], [1340, 668], [820, 668]]}, {x: 1080, pts: [[810, 540], [1350, 540], [1080, 452]]}, {x: 1080, pts: [[800, 560], [1360, 560], [1360, 536], [800, 536]]}];
    for (let i = 0; i < 8; i++) { const cx = 840 + i * 68; out.push({x: cx, pts: [[cx - 16, 668], [cx + 16, 668], [cx + 13, 560], [cx - 13, 560]]}); } return out; }
  const out: {pts: P[]; x: number}[] = [{x: 1080, pts: [[760, 700], [1400, 700], [1400, 520], [1300, 500], [860, 500], [760, 540]]}];
  return out;
};

export const PaperWorldScene: React.FC<{world?: string; title?: string; sub?: string; workers?: boolean; scene?: 'haul' | 'caravan' | 'fall' | 'peak'; len: number}> = ({world = 'egypt', title, sub, workers = true, scene, len}) => {
  const mode = scene || (workers ? 'haul' : 'peak');
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const W = WORLDS[world] || WORLDS.egypt; const id = 'pw';
  const T = len / fps; const t = f / fps;
  const light = interpolate(t, [0, T], [0, 1], {extrapolateRight: 'clamp', easing: Easing.inOut(Easing.sin)});
  const shapes = useMemo(() => {
    const nA = noise1(11), nB = noise1(23), nC = noise1(37);
    return {
      far: d(cutEdge(ridge((x) => 560 + nA(x / 260) * 50), 1, 12, 2.6)),
      mid: d(cutEdge(ridge((x) => 700 + nB(x / 200) * 36), 2, 11, 2.4)),
      near: d(cutEdge(ridge((x) => 975 + nC(x / 150) * 30), 3, 10, 2.4)),
      river: d(cutEdge(ridge((x) => 790 + Math.sin(x / 320) * 14, 900), 4, 10, 2)),
      monuments: monumentShapes(W.monument).map((m, i) => ({x: m.x, body: d(cutEdge(m.pts, 40 + i, 9, 1.8)), shade: m.shade ? d(cutEdge(m.shade, 60 + i, 9, 1.6)) : null})),
      sun: d(cutEdge(Array.from({length: 48}, (_, i) => [Math.cos(i / 48 * Math.PI * 2) * 70, Math.sin(i / 48 * Math.PI * 2) * 70] as P), 5, 8, 1.4)),
      palms: Array.from({length: 9}, (_, i) => ({x: 120 + i * 230 + (i % 2) * 60, h: 130 + (i * 37) % 70})),
      clouds: [0, 1, 2].map((i) => d(cutEdge([[0, 0], [60, -40], [140, -50], [210, -20], [260, 0]].concat([[0, 0]] as P[]).slice(0, 5) as P[], 70 + i, 10, 3))),
    };
  }, [world]);
  // landing: one sheet per beat, back to front
  const beat = fps * 0.45;
  const land = (i: number) => tw(f, 4 + i * beat, fps * 0.6, backOut(0.9));
  const yOff = (i: number) => (1 - land(i)) * 820;
  const lift = (i: number) => 1 - land(i);
  // camera push with parallax
  const push = interpolate(t, [0, T], [1, 1.14], {easing: Easing.inOut(Easing.quad)});
  const cam = interpolate(t, [0, T], [0, -60]);
  const layer = (par: number, i: number, child: React.ReactNode) => (
    <g transform={`translate(${960 + cam * par} ${640 + yOff(i)}) scale(${1 + (push - 1) * par}) translate(-960 -640)`}>{child}</g>
  );
  const sunX = interpolate(light, [0, 1], [520, 1500]), sunY = interpolate(light, [0, 1], [230, 470]);
  const rim = mix('#fff6e6', W.accent, light * 0.8);
  const boatX = interpolate(t, [0, T], [-160, 1300]);
  const bob = Math.sin(f / 9) * 3;
  const flow = (f * 2.2) % 1920;
  return (
    <AbsoluteFill style={{background: key3(W.sky, light)}}>
      <svg width={1920} height={1080} viewBox="0 0 1920 1080">
        <PaperDefs id={id} />
        <defs><linearGradient id="pw-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={key3(W.sky, light)} /><stop offset="1" stopColor={mix(key3(W.sky, light), '#ffffff', 0.35)} /></linearGradient></defs>
        <rect width={1920} height={1080} fill="url(#pw-sky)" />
        {layer(0.1, 0, <g transform={`translate(${sunX} ${sunY})`}><Sheet id={id} path={shapes.sun} fill={mix('#f7d9a0', W.accent, light)} lift={lift(0)} /></g>)}
        {shapes.clouds.map((c, i) => layer(0.15, 0, <g key={i} transform={`translate(${((200 + i * 640 + t * (14 + i * 6)) % 2300) - 200} ${150 + i * 60}) scale(${1.1 - i * 0.2})`}><Sheet id={id} path={c} fill="#fbf3e4" lift={0.2} /></g>))}
        {layer(0.25, 0, <Sheet id={id} path={shapes.far} fill={key3(W.far, light)} lift={lift(0)} rim={rim} />)}
        {shapes.monuments.map((m, i) => layer(0.38, 1 + Math.min(i, 2), <g key={i}>
          <Sheet id={id} path={m.body} fill={mix('#ead6ae', W.accent, light * 0.35)} lift={lift(1 + Math.min(i, 2))} rim={rim} />
          {m.shade ? <path d={m.shade} fill={mix('#b88a55', '#5a3a2a', light)} opacity={0.75} filter={`url(#${id}-grain)`} /> : null}
          {W.monument === 'stelae' ? (() => { const st = monumentShapes('stelae')[i].pts; const cx = m.x, w = st[1][0] - st[0][0], top = st[3][1];
            return Array.from({length: Math.floor((700 - top) / 46) - 1}, (_, k) => { const y = top + 50 + k * 46; return <g key={k}>
              <rect x={cx - w * 0.3} y={y} width={w * 0.6} height={6} fill="#5a3a2a" opacity={0.45} />
              <rect x={cx - w * 0.16} y={y + 14} width={w * 0.12} height={18} fill="#5a3a2a" opacity={0.4} />
              <rect x={cx + w * 0.04} y={y + 14} width={w * 0.12} height={18} fill="#5a3a2a" opacity={0.4} /></g>; }); })() : null}
        </g>))}
        {layer(0.5, 3, <Sheet id={id} path={shapes.mid} fill={mix(W.mid, '#5a3a2a', light * 0.3)} lift={lift(3)} rim={rim} />)}
        {layer(0.55, 4, <g>
          {(W.noRiver ? [] : shapes.palms.slice(0, 5)).map((p, i) => { const sway = Math.sin(f / 24 + i) * 3; return (
            <g key={i} transform={`translate(${p.x} ${715 + (i % 2) * 8})`}>
              <path d={`M -4 0 Q ${sway} ${-p.h / 2} ${sway * 2} ${-p.h} L ${sway * 2 + 6} ${-p.h} Q ${sway + 6} ${-p.h / 2} 5 0 Z`} fill="#6a4a2a" />
              {[-60, -25, 15, 50, 85].map((a, k) => <path key={k} transform={`translate(${sway * 2 + 3} ${-p.h}) rotate(${a + 180 + sway * 2})`} d="M 0 0 Q 30 -14 62 4 Q 30 -2 0 0 Z" fill={mix('#5e7f6a', '#2b3b2a', light * 0.4)} />)}
            </g>); })}
        </g>)}
        {layer(0.65, 4, <g>
          <Sheet id={id} path={shapes.river} fill={W.noRiver ? mix(W.mid, '#c9a46a', 0.55) : W.water} lift={lift(4)} rim={W.noRiver ? rim : '#bfe3e6'} light={0.4} />
          {W.noRiver ? null : Array.from({length: 22}, (_, i) => { const x = ((i * 173 + flow * (0.6 + (i % 4) * 0.15)) % 2200) - 140; return <rect key={i} x={x} y={812 + (i % 5) * 14} width={40 + (i % 3) * 30} height={3} rx={1.5} fill="#d8f0ee" opacity={0.45} />; })}
          {W.noRiver ? null : <g transform={`translate(${boatX} ${818 + bob}) rotate(${Math.sin(f / 11) * 2})`}>
            <path d="M -60 0 L 60 0 L 44 20 L -44 20 Z" fill="#6a4a2a" />
            <path d="M 0 0 L 0 -120 L 4 -120 L 4 0 Z" fill="#2b2b2b" />
            <path d={`M 6 -116 Q ${60 + Math.sin(f / 13) * 6} -60 58 -6 L 6 -6 Z`} fill="#fbf3e4" filter={`url(#${id}-grain)`} />
            <path d="M 2 -120 L 26 -112 L 2 -104 Z" fill={W.accent} />
          </g>}
        </g>)}
        {mode === 'haul' ? layer(0.8, 5, <g>
          <g transform={`translate(${interpolate(t, [0, T], [380, 760])} 0)`}>
            {W.monument === 'stelae' ? <path d={d(cutEdge([[-160, 925], [150, 925], [150, 885], [-130, 880], [-160, 900]], 90, 8, 1.4))} fill="#d8c29a" filter={`url(#${id}-grain)`} /> :
              <path d={d(cutEdge([[0, 925], [150, 925], [150, 830], [0, 830]], 90, 8, 1.6))} fill="#e2c895" filter={`url(#${id}-grain)`} />}
            <rect x={-10} y={925} width={170} height={10} rx={4} fill="#6a4a2a" />
            <path d={`M 150 870 L ${215} ${880}`} stroke="#3a2614" strokeWidth={3} />
            {[0, 1, 2].map((k) => <Puppet key={k} id={id} x={230 + k * 70} y={950} s={0.85} action="pull" seed={k * 13} color={['#a4462c', '#5e7f6a', '#c08a3e'][k]} />)}
          </g>
        </g>) : null}
        {mode === 'caravan' ? layer(0.8, 5, <g>
          {[0, 1, 2].map((k) => { const x = ((t * 70 + k * 260) % 2300) - 300; const ph = f * 0.2 + k;
            return <g key={k} transform={`translate(${x} 0)`}>
              <g transform={`translate(0 ${905 + Math.sin(ph * 2) * 3})`}>
                {[-40, -20, 20, 40].map((lx, j) => <path key={j} d={`M ${lx} 0 L ${lx + Math.sin(ph + j * 1.6) * 14} 52`} stroke="#7a5230" strokeWidth={9} strokeLinecap="round" />)}
                <path d={d(cutEdge([[-70, -10], [-50, -60], [-10, -70], [10, -100], [40, -70], [70, -40], [70, 0], [-70, 0]], 300 + k, 8, 1.4))} fill="#b98a52" filter={`url(#${id}-grain)`} />
                <path d={`M 66 -40 Q 100 -70 104 -110 L 120 -112 L 122 -100 L 110 -96 Q 108 -60 76 -28 Z`} fill="#a87a45" />
                <rect x={-34} y={-104} width={44} height={30} rx={4} fill={['#a4462c', '#5e7f6a', '#c08a3e'][k]} />
              </g>
              <Puppet id={id} x={160} y={958} s={0.8} action="walk" seed={k * 5} color={['#5e7f6a', '#a4462c', '#3a5a7a'][k]} />
            </g>; })}
        </g>) : null}
        {mode === 'fall' ? (() => { const a = interpolate(t, [T * 0.3, T * 0.55], [0, 84], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.in(Easing.quad)});
          const hit = t > T * 0.55; const dust = interpolate(t, [T * 0.55, T * 0.85], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
          const segs = hit ? [0, 1, 2, 3] : [0];
          return layer(0.7, 4, <g transform={`translate(1240 ${hit ? 905 + Math.sin(f) * (1 - dust) * 4 : 905})`}>
            {segs.map((k) => { const L = hit ? 140 : 560; const y0 = -k * 146;
              return <g key={k} transform={`rotate(${-a}) translate(0 ${y0})`}>
                <path d={d(cutEdge([[-34, 0], [34, 0], [30, -L], ...(k === segs.length - 1 ? [[0, -L - 40] as P] : []), [-30, -L]], 400 + k, 9, 1.4))} fill="#d8c29a" filter={`url(#${id}-grain)`} />
                {Array.from({length: Math.floor(L / 46)}, (_, j) => <rect key={j} x={-18} y={-30 - j * 46} width={36} height={6} fill="#5a3a2a" opacity={0.4} />)}
              </g>; })}
            {hit ? Array.from({length: 14}, (_, i) => <circle key={i} cx={-i * 40 - 20} cy={-10 - (i % 3) * 8 - dust * 40} r={18 + dust * 30} fill="#e9d8b8" opacity={0.55 * (1 - dust)} />) : null}
          </g>); })() : null}
        {layer(1, 5, <Sheet id={id} path={shapes.near} fill={mix(W.ground, '#3a2614', light * 0.35)} lift={lift(5)} rim={rim} />)}
        {Array.from({length: 7}, (_, i) => { const bx = ((i * 90 + t * 120) % 2400) - 200, by = 200 + Math.sin(i * 2.1) * 50 + Math.sin(t + i) * 10; const fl = Math.sin(f / 3 + i) * 9;
          return <path key={i} d={`M ${bx - 14} ${by - fl} Q ${bx - 6} ${by - 4} ${bx} ${by} Q ${bx + 6} ${by - 4} ${bx + 14} ${by - fl}`} stroke="#2b2b2b" strokeWidth={2.6} fill="none" opacity={tw(f, fps * 2, fps)} />; })}
        <rect width={1920} height={1080} fill={W.accent} opacity={light * 0.12} style={{mixBlendMode: 'soft-light'}} />
      </svg>
      {title ? <div style={{position: 'absolute', left: 90, top: 70, opacity: tw(f, fps * 2.4, fps * 0.6), transform: `translateY(${(1 - tw(f, fps * 2.4, fps * 0.6, backOut(1.2))) * 30}px)`}}>
        <div style={{display: 'inline-block', background: '#fbf3e4', padding: '14px 30px 10px', boxShadow: '4px 8px 0 rgba(43,29,18,0.25)', transform: 'rotate(-1.5deg)'}}>
          <div style={{fontFamily: cinzel, fontWeight: 800, fontSize: 64, color: '#3a2614', letterSpacing: 2}}>{title}</div>
          {sub ? <div style={{fontFamily: cormorant, fontStyle: 'italic', fontWeight: 600, fontSize: 36, color: '#7a4b2a'}}>{sub}</div> : null}
        </div>
      </div> : null}
    </AbsoluteFill>
  );
};

// ---------- 2. Ink drawing ----------
const INK: Record<string, {lines: P[][]; wash: {pts: P[]; c: string}[]}> = {
  pyramid: {lines: [[[560, 760], [960, 300], [1360, 760], [560, 760]], [[960, 300], [1060, 760]], ...Array.from({length: 9}, (_, i) => { const y = 350 + i * 46; const k = (y - 300) / 460; return [[960 - 400 * k, y], [960 + 400 * k, y]] as P[]; }), [[300, 800], [1620, 800]], [[1480, 760], [1540, 700], [1600, 760]]],
    wash: [{pts: [[560, 760], [960, 300], [1060, 760]], c: '#e9c58a'}, {pts: [[960, 300], [1360, 760], [1060, 760]], c: '#b9824a'}, {pts: [[260, 800], [1660, 800], [1660, 860], [260, 860]], c: '#e0b878'}]},
  temple: {lines: [[[600, 740], [1320, 740]], [[620, 700], [1300, 700]], [[640, 420], [1280, 420], [960, 300], [640, 420]], [[640, 450], [1280, 450]], ...Array.from({length: 8}, (_, i) => { const x = 680 + i * 80; return [[x, 450], [x, 700]] as P[]; }), ...Array.from({length: 8}, (_, i) => { const x = 712 + i * 80; return [[x, 450], [x, 700]] as P[]; })],
    wash: [{pts: [[640, 420], [1280, 420], [960, 300]], c: '#d98c7a'}, {pts: [[620, 700], [1300, 700], [1320, 740], [600, 740]], c: '#e9d2a8'}, {pts: [[640, 420], [1280, 420], [1280, 450], [640, 450]], c: '#9cb49a'}]},
  ship: {lines: [[[600, 640], [1320, 640], [1240, 740], [680, 740], [600, 640]], [[960, 640], [960, 260]], [[960, 280], [1200, 600], [960, 600]], [[960, 300], [760, 600], [960, 600]], [[560, 780], [640, 760], [720, 780], [800, 760], [880, 780], [960, 760], [1040, 780], [1120, 760], [1200, 780], [1280, 760], [1360, 780]]],
    wash: [{pts: [[600, 640], [1320, 640], [1240, 740], [680, 740]], c: '#9b6a3e'}, {pts: [[960, 280], [1200, 600], [960, 600]], c: '#f1e6d0'}, {pts: [[500, 760], [1420, 760], [1420, 840], [500, 840]], c: '#7fa8b0'}]},
};
INK.stele = {lines: [[[880, 820], [1040, 820], [1030, 300], [960, 220], [890, 300], [880, 820]], ...Array.from({length: 9}, (_, i) => { const y = 330 + i * 52; return [[905, y], [1015, y]] as P[]; }),
  ...Array.from({length: 8}, (_, i) => { const y = 350 + i * 52; return [[930, y], [930, y + 22], [950, y + 22], [950, y], [930, y]] as P[]; }), [[720, 860], [1200, 860]], [[900, 760], [1020, 760], [1020, 820], [900, 820], [900, 760]]],
  wash: [{pts: [[880, 820], [1040, 820], [1030, 300], [960, 220], [890, 300]], c: '#c9b28a'}, {pts: [[700, 860], [1220, 860], [1220, 900], [700, 900]], c: '#9cb49a'}]};
// a Maya burial chamber in cross-section: corbelled vault, a narrow gap at the top with a rope, a bench with vessels
INK.chamber = {lines: [[[520, 800], [1400, 800]],
  [[620, 800], [620, 520], [680, 520], [680, 460], [740, 460], [740, 400], [800, 400], [800, 340], [900, 340], [900, 240]],
  [[1300, 800], [1300, 520], [1240, 520], [1240, 460], [1180, 460], [1180, 400], [1120, 400], [1120, 340], [1020, 340], [1020, 240]],
  [[960, 190], [960, 560]], [[480, 240], [900, 240]], [[1020, 240], [1440, 240]],
  [[700, 800], [700, 720], [1220, 720], [1220, 800]],
  ...[760, 840, 920, 1000, 1080, 1160].map((x) => [[x - 22, 720], [x - 26, 690], [x - 14, 672], [x + 14, 672], [x + 26, 690], [x + 22, 720]] as P[])],
  wash: [{pts: [[620, 800], [620, 520], [680, 520], [680, 460], [740, 460], [740, 400], [800, 400], [800, 340], [1120, 340], [1120, 400], [1180, 400], [1180, 460], [1240, 460], [1240, 520], [1300, 520], [1300, 800]], c: '#e9d2a8'},
    {pts: [[700, 800], [700, 720], [1220, 720], [1220, 800]], c: '#b9824a'}, {pts: [[480, 240], [1440, 240], [1440, 200], [480, 200]], c: '#9cb49a'}]};
INK.coin = {lines: [Array.from({length: 61}, (_, i) => [960 + Math.cos(i / 60 * Math.PI * 2) * 260, 540 + Math.sin(i / 60 * Math.PI * 2) * 260] as P),
  Array.from({length: 61}, (_, i) => [960 + Math.cos(i / 60 * Math.PI * 2) * 225, 540 + Math.sin(i / 60 * Math.PI * 2) * 225] as P),
  [[900, 470], [960, 420], [1020, 470], [1020, 560], [900, 560], [900, 470]], [[930, 470], [960, 395], [990, 470]], [[880, 640], [1040, 640]], [[960, 330], [960, 360]], [[945, 345], [975, 345]]],
  wash: [{pts: Array.from({length: 40}, (_, i) => [960 + Math.cos(i / 40 * Math.PI * 2) * 262, 540 + Math.sin(i / 40 * Math.PI * 2) * 262] as P), c: '#e8c35a'}]};
INK.anvil = {lines: [[[760, 200], [1160, 200], [1060, 470], [860, 470], [760, 200]], [[860, 470], [960, 520], [1060, 470]],
  [[760, 880], [1160, 880], [1060, 610], [860, 610], [760, 880]], [[860, 610], [960, 560], [1060, 610]],
  [[935, 532], [985, 532], [985, 548], [935, 548], [935, 532]], [[620, 140], [620, 300]], [[600, 280], [620, 310], [640, 280]], [[620, 940], [620, 780]], [[600, 800], [620, 770], [640, 800]]],
  wash: [{pts: [[760, 200], [1160, 200], [1060, 470], [960, 520], [860, 470]], c: '#bfe6f2'}, {pts: [[760, 880], [1160, 880], [1060, 610], [960, 560], [860, 610]], c: '#bfe6f2'}, {pts: [[935, 532], [985, 532], [985, 548], [935, 548]], c: NK.accent}]};
const plen = (pts: P[]) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);

export const InkDrawScene: React.FC<{shape?: string; label?: string; note?: string; len: number}> = ({shape = 'pyramid', label, note, len}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const S = INK[shape] || INK.pyramid; const id = 'ink';
  const boil = Math.floor(f / 3) % 6;  // "on twos/threes" line boil: the classic hand-drawn shimmer
  const drawEnd = Math.min(len * 0.55, fps * 4.5);
  const total = S.lines.reduce((s, l) => s + plen(l), 0);
  let acc = 0;
  const drawn = interpolate(f, [fps * 0.3, drawEnd], [0, total], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.quad)});
  const washT = (i: number) => tw(f, drawEnd - fps * 0.4 + i * fps * 0.35, fps * 1.1, (x) => 1 - Math.pow(1 - x, 3));
  const zoom = interpolate(f, [0, len], [1.0, 1.06]);
  return (
    <AbsoluteFill style={{background: '#f4ead6'}}>
      <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{transform: `scale(${zoom})`}}>
        <PaperDefs id={id} boil={boil + 1} />
        <rect width={1920} height={1080} fill="#f4ead6" filter={`url(#${id}-grain)`} />
        {S.wash.map((w, i) => (
          <path key={i} d={d(w.pts)} fill={w.c} opacity={0.75 * washT(i)} filter={`url(#${id}-wash)`} style={{mixBlendMode: 'multiply'}}
            transform={`translate(960 600) scale(${0.92 + 0.08 * washT(i)}) translate(-960 -600)`} />
        ))}
        <g filter={`url(#${id}-boil)`}>
          {S.lines.map((l, i) => { const L = plen(l); const start = acc; acc += L; const shown = Math.max(0, Math.min(L, drawn - start));
            return <path key={i} d={'M' + l.map((p) => p.join(' ')).join('L')} fill="none" stroke="#2a1c12" strokeWidth={i === 0 ? 6 : 4} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${L} ${L}`} strokeDashoffset={L - shown} />; })}
          {(() => { // the pen nib that draws
            let a2 = 0; for (const l of S.lines) { const L = plen(l); if (drawn <= a2 + L) { let r = drawn - a2; for (let k = 1; k < l.length; k++) { const s = Math.hypot(l[k][0] - l[k - 1][0], l[k][1] - l[k - 1][1]); if (r <= s) { const x = l[k - 1][0] + (l[k][0] - l[k - 1][0]) * r / s, y = l[k - 1][1] + (l[k][1] - l[k - 1][1]) * r / s; return f < drawEnd ? <g transform={`translate(${x} ${y}) rotate(-35)`}><path d="M 0 0 L 10 -18 L 16 -90 L 4 -90 L -2 -18 Z" fill="#3a2614" /></g> : null; } r -= s; } } a2 += L; } return null; })()}
        </g>
        {note ? <g opacity={tw(f, drawEnd + fps * 0.6, fps * 0.5)} filter={`url(#${id}-boil)`}>
          <path d="M 1420 330 Q 1380 280 1300 300" stroke="#a4462c" strokeWidth={4} fill="none" strokeDasharray="200" strokeDashoffset={200 * (1 - tw(f, drawEnd + fps * 0.6, fps * 0.6))} />
          <path d="M 1310 285 L 1296 302 L 1318 312" stroke="#a4462c" strokeWidth={4} fill="none" />
        </g> : null}
      </svg>
      {label ? <div style={{position: 'absolute', left: 0, right: 0, top: 60, textAlign: 'center', fontFamily: cinzel, fontWeight: 800, fontSize: 70, color: '#2a1c12', letterSpacing: 3, opacity: tw(f, drawEnd * 0.6, fps * 0.6)}}>{label}</div> : null}
      {note ? <div style={{position: 'absolute', left: 1440, top: 300, width: 380, fontFamily: cormorant, fontStyle: 'italic', fontWeight: 700, fontSize: 44, lineHeight: 1.05, color: '#a4462c', opacity: tw(f, drawEnd + fps * 0.8, fps * 0.5), transform: 'rotate(-3deg)'}}>{note}</div> : null}
    </AbsoluteFill>
  );
};

// ---------- 3. Isometric data city ----------
const ISO = (x: number, y: number, z = 0): P => [960 + (x - y) * 38, 700 + (x + y) * 22 - z];
export const IsoCityScene: React.FC<{items: {label: string; value: number}[]; title?: string; unit?: string; len: number}> = ({items, title, unit = '', len}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const max = Math.max(...items.map((i) => i.value), 1);
  const spin = interpolate(f, [0, len], [0, 1]);
  const camY = interpolate(f, [0, len], [30, -20]);
  const lots = items.slice(0, 6).map((it, k) => ({...it, gx: [-3, 1, 5, -3, 1, 5][k], gy: [-3, -3, -3, 1, 1, 1][k]}));
  const tiles: React.ReactNode[] = [];
  for (let gx = -6; gx <= 8; gx++) for (let gy = -6; gy <= 4; gy++) {
    const road = gx % 4 === 0 || gy % 4 === -1 || gy % 4 === 3;
    const p = [ISO(gx, gy), ISO(gx + 1, gy), ISO(gx + 1, gy + 1), ISO(gx, gy + 1)];
    const rise = tw(f, (Math.abs(gx) + Math.abs(gy)) * 1.2, fps * 0.5, backOut(1.2));
    tiles.push(<path key={`${gx}_${gy}`} d={d(p)} transform={`translate(0 ${(1 - rise) * 60})`} opacity={rise} fill={road ? NK.deep : (gx + gy) % 2 ? NK.panel : NK.land} stroke={NK.land} strokeWidth={1} />);
  }
  const tower = (gx: number, gy: number, h: number, hot: boolean, key: string, delay: number) => {
    const g = spring({frame: f - delay, fps, config: {damping: 13, stiffness: 90}});
    const H = h * g; const c = hot ? NK.hi : '#ffd23e';
    const top = [ISO(gx, gy, H), ISO(gx + 2, gy, H), ISO(gx + 2, gy + 2, H), ISO(gx, gy + 2, H)];
    const left = [ISO(gx, gy + 2, 0), ISO(gx + 2, gy + 2, 0), ISO(gx + 2, gy + 2, H), ISO(gx, gy + 2, H)];
    const right = [ISO(gx + 2, gy, 0), ISO(gx + 2, gy + 2, 0), ISO(gx + 2, gy + 2, H), ISO(gx + 2, gy, H)];
    const win = Math.floor(H / 22);
    return (
      <g key={key}>
        <path d={d(left)} fill={NK.land} /><path d={d(right)} fill={NK.deep} /><path d={d(top)} fill={mix(NK.land, c, 0.35)} />
        {Array.from({length: win}, (_, w) => { const z = 14 + w * 22; const on = (w * 7 + gx * 3 + Math.floor(f / 20)) % 5 !== 0;
          const a = ISO(gx + 0.3, gy + 2, z), b = ISO(gx + 1.7, gy + 2, z); return <line key={w} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={c} strokeWidth={4} opacity={on ? 0.85 : 0.15} strokeDasharray="10 8" />; })}
        <path d={d(top)} fill="none" stroke={c} strokeWidth={2} opacity={0.9} />
      </g>
    );
  };
  return (
    <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 55%, ${NK.panel} 0%, ${NK.bg} 70%)`}}>
      <svg width={1920} height={1080} viewBox="0 0 1920 1080">
        <g transform={`translate(0 ${camY}) translate(960 560) scale(${1 + spin * 0.08}) translate(-960 -560)`}>
          {tiles}
          {Array.from({length: 10}, (_, i) => { const lane = i % 2; const s = ((f * (0.03 + (i % 3) * 0.01) + i * 0.37) % 1) * 14 - 6; const p = lane ? ISO(s, -1.5, 2) : ISO(4.5, s - 2, 2);
            return <g key={i}><circle cx={p[0]} cy={p[1]} r={5} fill={i % 3 ? NK.accent : NK.ink} /><circle cx={p[0]} cy={p[1]} r={14} fill={i % 3 ? NK.accent : NK.ink} opacity={0.18} /></g>; })}
          {lots.map((l, k) => tower(l.gx, l.gy, 40 + 220 * l.value / max, k === 0, l.label, fps * 0.8 + k * fps * 0.35))}
          {lots.map((l, k) => { const g = spring({frame: f - fps * 1.2 - k * fps * 0.35, fps, config: {damping: 14}}); const H = (40 + 220 * l.value / max) * g; const p = ISO(l.gx + 1, l.gy + 1, H + 40);
            return <g key={'t' + k} opacity={g} transform={`translate(${p[0]} ${p[1]})`}>
              <line x1={0} y1={0} x2={0} y2={30} stroke={NK.ink} strokeOpacity={0.5} strokeWidth={2} />
              <rect x={-110} y={-62} width={220} height={62} rx={10} fill={NK.panel} stroke={k === 0 ? NK.hi : NK.land} strokeWidth={2} />
              <text x={0} y={-36} textAnchor="middle" fontFamily={grotesk} fontWeight={700} fontSize={22} fill={NK.ink}>{l.label}</text>
              <text x={0} y={-12} textAnchor="middle" fontFamily={mono} fontWeight={700} fontSize={20} fill={k === 0 ? NK.hi : '#ffd23e'}>{Math.round(l.value * Math.min(1, g)).toLocaleString()}{unit}</text>
            </g>; })}
        </g>
      </svg>
      {title ? <div style={{position: 'absolute', left: 80, top: 60, fontFamily: grotesk, fontWeight: 700, fontSize: 52, color: NK.ink, maxWidth: 760, lineHeight: 1.05, opacity: tw(f, 6, 14)}}>{title}</div> : null}
    </AbsoluteFill>
  );
};
