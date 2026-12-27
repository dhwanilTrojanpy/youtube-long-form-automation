// Paper cut-out scenes for Second Channel: layers of coloured paper with soft shadows that slide at different speeds.
// One look for every explaining scene. Each preset reveals its pieces on the narrator's cue words (at[k] = frame of step k).
import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, Easing, random, OffthreadVideo, staticFile} from 'remotion';
import {noise2D} from '@remotion/noise';
import {body, cinzel} from './fonts';

// narrow: the scene is shown inside a square (Shorts). Labels move into the middle 1,000 px so none is cut off.
const NarrowCtx = React.createContext(false);
const BareCtx = React.createContext(false); // bare: no label cards (thumbnail backgrounds)
const C = {extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const};
const P = {
  sky1: '#f6ecd4', sky2: '#f1d9a6', sun: '#eab63e', ink: '#122a66', lapis: '#1b3a86', teal: '#2a8fb0', cyan: '#7fd0e6',
  j1: '#9fbf8f', j2: '#5f9a6c', j3: '#2f6b52', j4: '#1c4a3d', stone: '#d9c9a3', stone2: '#b9a57c', stone3: '#8d7a56',
  clay: '#c8693c', red: '#b8432f', night: '#0c1d4a', cream: '#fbf4e2', gold: '#c98a12',
};
const SH = 'drop-shadow(0 10px 8px rgba(18,42,102,0.28))';
const SH2 = 'drop-shadow(0 5px 4px rgba(18,42,102,0.25))';

const useAt = (len: number, n: number, at?: number[]) => {
  const f = useCurrentFrame();
  const a = at && at.length ? at : Array.from({length: n}, (_, k) => (k * len) / n);
  let i = 0;
  for (let k = 0; k < n; k++) if (f >= a[k]) i = k;
  return {f, i, a, since: (k: number) => (k < a.length ? f - a[k] : -9999), on: (k: number) => k < a.length && f >= a[k]};
};
const pop = (lf: number, fps = 30, d = 12) => spring({frame: lf, fps, config: {damping: d, stiffness: 150}});

// ------------------------------------------------------------ paper primitives
const Grain: React.FC = () => (
  <AbsoluteFill style={{pointerEvents: 'none', opacity: 0.5, mixBlendMode: 'multiply'}}>
    <svg width={1920} height={1080}>
      <filter id="pg"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={4} /><feColorMatrix values="0 0 0 0 0.45  0 0 0 0 0.4  0 0 0 0 0.3  0 0 0 0.16 0" /></filter>
      <rect width={1920} height={1080} filter="url(#pg)" />
    </svg>
  </AbsoluteFill>
);
// a hill / ground strip with a torn, uneven top edge
const Hill: React.FC<{y: number; amp: number; color: string; seed: string; dx?: number; freq?: number}> = ({y, amp, color, seed, dx = 0, freq = 1}) => {
  const pts = Array.from({length: 51}, (_, k) => { const x = -200 + k * 58; return `${x},${y - amp * (0.5 + 0.5 * noise2D(seed, (k * freq) / 6, 0)) - 6 * noise2D(seed + 'r', k * 1.7, 0)}`; });
  return <svg width={1920} height={1080} style={{position: 'absolute', left: dx, filter: SH, overflow: 'visible'}}><polygon points={`-200,1200 ${pts.join(' ')} 2700,1200`} fill={color} /></svg>;
};
// a fringe of cut-paper treetops
const Trees: React.FC<{y: number; color: string; seed: string; size?: number; dx?: number; sway?: number}> = ({y, color, seed, size = 70, dx = 0, sway = 0}) => (
  <svg width={1920} height={1080} style={{position: 'absolute', left: dx, filter: SH2, overflow: 'visible'}}>
    {Array.from({length: 44}, (_, k) => {
      const x = -120 + k * 64 + 30 * random(seed + k), r = size * (0.7 + 0.6 * random(seed + 'r' + k)), yy = y + 20 * random(seed + 'y' + k);
      return <g key={k} transform={`rotate(${sway * Math.sin(k * 1.3)} ${x} ${yy + r})`}><ellipse cx={x} cy={yy} rx={r} ry={r * 0.78} fill={color} /><ellipse cx={x + r * 0.5} cy={yy + r * 0.3} rx={r * 0.7} ry={r * 0.6} fill={color} /></g>;
    })}
    <rect x={-200} y={y + 20} width={3000} height={1200} fill={color} />
  </svg>
);
// a stepped pyramid built from stacked paper slabs; grow 0..1 raises it slab by slab
export const Pyramid: React.FC<{x: number; base: number; w: number; steps?: number; h?: number; grow?: number; temple?: boolean; c1?: string; c2?: string; stairs?: boolean}> =
  ({x, base, w, steps = 6, h = 46, grow = 1, temple = true, c1 = P.stone, c2 = P.stone2, stairs = true}) => (
  <svg width={1920} height={1080} style={{position: 'absolute', filter: SH, overflow: 'visible'}}>
    {Array.from({length: steps}, (_, k) => {
      const g = Math.min(1, Math.max(0, grow * steps - k)), ww = w * (1 - (k / steps) * 0.72), e = Easing.out(Easing.back(1.4))(g);
      return g <= 0 ? null : <g key={k} opacity={Math.min(1, g * 3)} transform={`translate(0 ${(1 - e) * -60})`}>
        <rect x={x - ww / 2} y={base - (k + 1) * h} width={ww} height={h} fill={k % 2 ? c2 : c1} rx={3} />
        <rect x={x - ww / 2} y={base - (k + 1) * h} width={ww} height={7} fill="#fff" opacity={0.25} />
      </g>;
    })}
    {stairs && grow >= 1 ? <polygon points={`${x - w * 0.07},${base} ${x + w * 0.07},${base} ${x + w * 0.035},${base - steps * h} ${x - w * 0.035},${base - steps * h}`} fill={P.stone3} opacity={0.75} /> : null}
    {temple && grow >= 1 ? <g><rect x={x - w * 0.1} y={base - steps * h - h * 1.1} width={w * 0.2} height={h * 1.1} fill={c2} rx={3} /><rect x={x - w * 0.03} y={base - steps * h - h * 0.75} width={w * 0.06} height={h * 0.75} fill={P.ink} />
      <rect x={x - w * 0.13} y={base - steps * h - h * 1.45} width={w * 0.26} height={h * 0.4} fill={P.clay} rx={3} /></g> : null}
  </svg>
);
// a simple paper person: body, head, optional spear / crown / bag
const Fig: React.FC<{x: number; y: number; s?: number; color?: string; spear?: boolean; crown?: boolean; walk?: number; tilt?: number; opacity?: number; pick?: boolean}> =
  ({x, y, s = 1, color = P.lapis, spear, crown, walk = 0, tilt = 0, opacity = 1, pick}) => (
  <svg width={1920} height={1080} style={{position: 'absolute', filter: SH2, overflow: 'visible', opacity}}>
    <g transform={`translate(${x} ${y + Math.abs(Math.sin(walk)) * -6 * s}) rotate(${tilt}) scale(${s})`}>
      <path d={`M -16 0 L ${-10 + Math.sin(walk) * 10} 46 M 16 0 L ${10 - Math.sin(walk) * 10} 46`} stroke={color} strokeWidth={12} strokeLinecap="round" />
      <path d="M -26 -70 Q 0 -86 26 -70 L 20 6 L -20 6 Z" fill={color} />
      <circle cx={0} cy={-98} r={20} fill={P.stone2} />
      {crown ? <path d="M -22 -112 L -22 -136 L -10 -122 L 0 -142 L 10 -122 L 22 -136 L 22 -112 Z" fill={P.sun} /> : null}
      {spear ? <g><line x1={34} y1={40} x2={34} y2={-150} stroke={P.stone3} strokeWidth={6} strokeLinecap="round" /><polygon points="34,-176 24,-146 44,-146" fill={P.j4} /></g> : null}
      {pick ? <g transform="rotate(-30 30 -40)"><line x1={30} y1={10} x2={30} y2={-80} stroke={P.stone3} strokeWidth={6} /><path d="M 6 -80 Q 30 -98 54 -80" stroke={P.ink} strokeWidth={8} fill="none" /></g> : null}
    </g>
  </svg>
);
const Card: React.FC<{x: number; y: number; lf: number; text: string; sub?: string; color?: string; size?: number; rot?: number; ink?: string; raw?: boolean}> = ({x, y, lf, text, sub, color = P.cream, size = 46, rot = -2, ink = P.ink, raw}) => {
  const s = pop(lf);
  const narrow = React.useContext(NarrowCtx);
  const bare = React.useContext(BareCtx);
  if (bare) return null;
  const cx = narrow && !raw ? 960 + Math.max(-250, Math.min(250, (x - 960) * 0.45)) : x;
  return lf < 0 ? null : (
    <div style={{position: 'absolute', left: cx, top: y, transform: `translate(-50%, -50%) rotate(${rot * s}deg) scale(${0.6 + 0.4 * s})`, opacity: Math.min(1, s * 1.6), background: color, padding: '12px 26px', borderRadius: 8,
      boxShadow: '0 12px 18px rgba(18,42,102,0.3)', textAlign: 'center', whiteSpace: 'nowrap'}}>
      <div style={{fontFamily: cinzel, fontWeight: 800, fontSize: size, color: ink, letterSpacing: 1, lineHeight: 1.1}}>{text}</div>
      {sub ? <div style={{fontFamily: body, fontWeight: 700, fontSize: size * 0.5, color: ink, opacity: 0.75, marginTop: 2}}>{sub}</div> : null}
    </div>
  );
};
const Sky: React.FC<{night?: number; sunX?: number; sunY?: number}> = ({night = 0, sunX = 1450, sunY = 250}) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: `linear-gradient(${P.sky1}, ${P.sky2})`}}>
      <AbsoluteFill style={{background: `linear-gradient(${P.night}, ${P.lapis})`, opacity: night}} />
      <svg width={1920} height={1080} style={{position: 'absolute', filter: SH}}>
        <circle cx={sunX} cy={sunY + Math.sin(f / 60) * 6} r={120} fill={night > 0.5 ? P.cream : P.sun} />
        <circle cx={sunX} cy={sunY + Math.sin(f / 60) * 6} r={170} fill="none" stroke={night > 0.5 ? P.cream : P.sun} strokeWidth={10} strokeDasharray="6 34" opacity={0.6} transform={`rotate(${f / 6} ${sunX} ${sunY})`} />
      </svg>
      {[0, 1, 2].map((k) => <svg key={k} width={1920} height={1080} style={{position: 'absolute', left: ((f * (0.25 + k * 0.12) + k * 700) % 2400) - 400, filter: SH2}}>
        <g transform={`translate(0 ${110 + k * 90})`} fill={P.cream} opacity={0.95}><ellipse cx={120} cy={40} rx={110} ry={34} /><ellipse cx={190} cy={20} rx={70} ry={30} /><ellipse cx={60} cy={24} rx={56} ry={24} /></g></svg>)}
    </AbsoluteFill>
  );
};
const Birds: React.FC<{y?: number}> = ({y = 300}) => {
  const f = useCurrentFrame();
  return <svg width={1920} height={1080} style={{position: 'absolute'}}>{[0, 1, 2, 3].map((k) => { const x = ((f * 2.2 + k * 190) % 2300) - 150, yy = y + k * 26 + Math.sin(f / 9 + k) * 12, w = 14 + Math.sin(f / 3 + k) * 8;
    return <path key={k} d={`M ${x - 18} ${yy - w} Q ${x - 8} ${yy - 4} ${x} ${yy} Q ${x + 8} ${yy - 4} ${x + 18} ${yy - w}`} stroke={P.ink} strokeWidth={4} fill="none" strokeLinecap="round" />; })}</svg>;
};
const Frame: React.FC<{children: React.ReactNode; len: number; zoom?: number}> = ({children, len, zoom = 0.05}) => {
  const f = useCurrentFrame();
  return <AbsoluteFill style={{background: P.sky1, overflow: 'hidden'}}><AbsoluteFill style={{transform: `scale(${1.02 + zoom * (f / len)})`, transformOrigin: '50% 60%'}}>{children}</AbsoluteFill><Grain />
    <AbsoluteFill style={{boxShadow: 'inset 0 0 180px rgba(18,42,102,0.28)'}} /></AbsoluteFill>;
};
const Jungle: React.FC<{drift: number; children?: React.ReactNode; mid?: React.ReactNode}> = ({drift, children, mid}) => {
  const f = useCurrentFrame();
  return (<>
    <Hill y={640} amp={150} color={P.j1} seed="h1" dx={-drift * 0.3} />
    <Hill y={720} amp={120} color={P.j2} seed="h2" dx={-drift * 0.55} freq={1.6} />
    {mid}
    <Trees y={800} color={P.j3} seed="t1" dx={-drift * 0.9} sway={Math.sin(f / 22) * 1.5} />
    {children}
    <Trees y={960} color={P.j4} seed="t2" size={110} dx={-drift * 1.5} sway={Math.sin(f / 18) * 2.2} />
  </>);
};

// ------------------------------------------------------------ 1. ARRIVAL: a stranger reaches the city
// steps: 0 city · 1 date · 2 stranger walks in · 3 his name · 4 arrow from central Mexico
const Arrival: React.FC<any> = ({len, at, city = 'TIKAL', date = '16 January 378', labels = {}}) => {
  const {f, since, on} = useAt(len, 5, at);
  const drift = f * 0.35;
  const walk = interpolate(since(2), [0, 110], [-120, 700], {...C, easing: Easing.out(Easing.quad)});
  const arrow = interpolate(since(4), [0, 40], [0, 1], {...C, easing: Easing.inOut(Easing.cubic)});
  return (
    <Frame len={len}>
      <Sky />
      <Birds />
      <Jungle drift={drift} mid={<><Pyramid x={1240 - drift * 0.7} base={800} w={560} steps={7} h={50} /><Pyramid x={1650 - drift * 0.7} base={800} w={300} steps={5} h={40} c1={P.stone2} c2={P.stone3} /></>}>
        <Fig x={1240 - drift * 0.7} y={388} s={0.62} color={P.red} crown />
        {on(2) ? <Fig x={walk} y={806} s={1.15} color={P.lapis} spear walk={since(2) < 110 ? f / 4 : 0} /> : null}
      </Jungle>
      {on(4) ? <svg width={1920} height={1080} style={{position: 'absolute', filter: SH2}}>
        <path d="M -20 720 Q 260 590 540 716" stroke={P.red} strokeWidth={14} fill="none" strokeLinecap="round" strokeDasharray={`${arrow * 700} 700`} />
        {arrow > 0.95 ? <polygon points="572,734 520,738 544,692" fill={P.red} /> : null}</svg> : null}
      <Card x={1240} y={250} lf={since(0) - 8} text={city} sub={labels.citySub || 'a great Maya city'} size={54} rot={1.5} />
      <Card x={520} y={250} lf={since(1)} text={date} sub={labels.date || 'carved in stone at Tikal'} color={P.sun} size={52} />
      <Card x={730} y={575} lf={since(3)} text={labels.name || "Sihyaj K'ahk'"} sub={labels.nameSub || '"Fire is Born"'} color={P.lapis} ink={P.cream} size={44} rot={2} />
      <Card x={330} y={440} lf={since(4) - 6} text={labels.from || 'Linked to Teotihuacan'} sub={labels.fromSub || 'by most scholars'} color={P.red} ink={P.cream} size={36} rot={-3} />
    </Frame>
  );
};

// ------------------------------------------------------------ 2. TWO KITCHENS: a paper map, 1,000 km apart
// steps: 0 map · 1 Maya lowlands · 2 the steaming pot · 3 the griddle, central Mexico · 4 "a different kitchen" · 5 distance · 6 the griddle travels · 7 comparison · 8 question
const Kitchens: React.FC<any> = ({len, at, labels = {}}) => {
  const {f, since, on} = useAt(len, 9, at);
  const line = interpolate(since(5), [0, 50], [0, 1], {...C, easing: Easing.inOut(Easing.cubic)});
  const trip = interpolate(since(6), [0, 80], [0, 1], {...C, easing: Easing.inOut(Easing.cubic)});
  const ax = 520, ay = 470, bx = 1340, by = 610;
  const gx = ax + (bx - 150 - ax) * trip, gy = ay + (by + 20 - ay) * trip - Math.sin(trip * Math.PI) * 190;
  return (
    <Frame len={len} zoom={0.035}>
      <AbsoluteFill style={{background: `linear-gradient(${P.cyan}, ${P.teal})`}} />
      {[0, 1, 2, 3, 4].map((k) => <svg key={k} width={1920} height={1080} style={{position: 'absolute', opacity: 0.35}}><path d={`M ${-100 + ((f * 0.6 + k * 300) % 500)} ${180 + k * 190} q 60 -24 120 0 t 120 0 t 120 0`} stroke={P.cream} strokeWidth={5} fill="none" /></svg>)}
      <svg width={1920} height={1080} style={{position: 'absolute', filter: SH}}>
        <path d="M -40 250 Q 300 180 620 330 Q 880 420 1020 380 Q 1120 300 1260 330 Q 1380 360 1400 470 Q 1500 520 1560 660 Q 1640 780 1960 900 L 1960 1120 L 1500 1120 Q 1300 900 1060 780 Q 760 700 520 720 Q 200 700 -40 560 Z" fill={P.stone} />
        <path d="M 1150 360 Q 1300 330 1390 470 Q 1480 560 1450 660 Q 1300 720 1180 640 Q 1080 520 1150 360 Z" fill={P.j1} opacity={on(1) ? pop(since(1)) : 0} />
        <path d="M 280 330 Q 520 300 700 430 Q 720 560 560 620 Q 360 600 280 470 Z" fill={P.stone2} opacity={on(3) ? pop(since(3)) : 0} />
      </svg>
      <svg width={1920} height={1080} style={{position: 'absolute', filter: SH2}}>
        {on(3) ? <g transform={`translate(${ax} ${ay}) scale(${pop(since(3) - 4)})`}><ellipse cx={0} cy={10} rx={86} ry={22} fill={P.stone3} /><ellipse cx={0} cy={0} rx={86} ry={22} fill={P.clay} />
          {[-36, 0, 36].map((x, k) => <ellipse key={k} cx={x} cy={-3} rx={15} ry={5} fill={P.sky2} />)}</g> : null}
        {on(2) ? <g transform={`translate(${bx} ${by}) scale(${pop(since(2))})`}><path d="M -56 -30 Q -70 40 0 48 Q 70 40 56 -30 Z" fill={P.red} /><rect x={-62} y={-42} width={124} height={16} rx={6} fill={P.clay} />
          {[0, 1, 2].map((k) => <path key={k} d={`M ${-24 + k * 24} -50 q -8 -16 0 -30 q 8 -14 0 -28`} stroke={P.cream} strokeWidth={5} fill="none" opacity={0.5 + 0.5 * Math.sin(f / 8 + k)} />)}</g> : null}
        <path d={`M ${ax} ${ay + 60} Q ${(ax + bx) / 2} ${ay + 300} ${bx} ${by + 80}`} stroke={P.ink} strokeWidth={8} fill="none" strokeDasharray="4 22" strokeLinecap="round" opacity={on(5) ? 1 : 0}
          style={{clipPath: `inset(0 ${(1 - line) * 100}% 0 0)`}} />
        {on(6) ? <g transform={`translate(${gx} ${gy}) rotate(${trip * 360})`}><ellipse cx={0} cy={0} rx={50} ry={50} fill={P.clay} /><ellipse cx={0} cy={0} rx={38} ry={38} fill="#d98050" /><ellipse cx={-10} cy={-8} rx={12} ry={8} fill={P.sky2} /></g> : null}
      </svg>
      <Card x={960} y={150} lf={on(6) ? -1 : since(0) - 6} text={labels.title || 'Why a cooking tool matters'} size={44} rot={-1} />
      <Card x={bx} y={by - 150} lf={since(1)} text={labels.b || 'Maya lowlands'} sub={on(2) ? (labels.bSub || 'tamales, steamed in a pot') : undefined} size={36} rot={2} />
      <Card x={ax} y={ay - 110} lf={since(3)} text={labels.a || 'Central Mexico'} sub={labels.aSub || 'flat griddle, tortillas'} size={36} rot={-2} />
      <Card x={ax + 40} y={ay + 150} lf={on(5) ? -1 : since(4)} text={labels.diff || 'A different kitchen'} color={P.lapis} ink={P.cream} size={34} rot={2} />
      <Card x={(ax + bx) / 2} y={ay + 285} lf={since(5) - 20} text={labels.km || 'about 1,000 km'} color={P.sun} size={44} rot={-1} />
      <Card x={960} y={170} lf={since(7)} text={labels.like || 'Like chopsticks in a Viking grave'} color={P.lapis} ink={P.cream} size={40} rot={1} />
      <Card x={960} y={860} lf={since(8)} text={labels.q || 'Who brought it here?'} color={P.red} ink={P.cream} size={50} rot={-1.5} />
    </Frame>
  );
};

// ------------------------------------------------------------ 3. TUNNEL: building over building, then looters cut in from the side and miss the lower tomb
// steps: 0 the first building · 1 "never knocked down" · 2 small royal building · 3 a bigger one over it · 4 bigger again, like an onion
//        5 tunnel is dug · 6 first tomb emptied · 7 second tomb, blocked · 8 looters walk past · 9 archaeologists find it
const Tunnel: React.FC<any> = ({len, at, labels = {}}) => {
  const {f, since, on} = useAt(len, 10, at);
  const dig = interpolate(since(5), [0, 80], [0, 1], {...C, easing: Easing.inOut(Easing.quad)});
  const glow = on(9) ? 0.5 + 0.5 * Math.sin(f / 6) : 0;
  const tx = 420 + dig * 600;
  const sh = (k: number) => (on(k) ? Easing.out(Easing.back(1.2))(interpolate(since(k), [0, 22], [0, 1], C)) : 0);
  const t2 = on(7) ? interpolate(since(7), [0, 18], [0, 1], C) : 0;
  return (
    <Frame len={len} zoom={0.1}>
      <Sky sunX={300} sunY={200} />
      <Hill y={560} amp={90} color={P.j1} seed="q1" />
      <Trees y={640} color={P.j3} seed="q2" sway={Math.sin(f / 20) * 1.6} />
      <svg width={1920} height={1080} style={{position: 'absolute', filter: SH, overflow: 'visible'}}>
        {/* the mound cut open: each building grows over the last */}
        <g transform={`translate(960 1100) scale(${0.6 + 0.4 * sh(4)} ${sh(4)}) translate(-960 -1100)`} opacity={Math.min(1, sh(4) * 2)}><path d="M 330 1100 L 560 430 Q 960 300 1360 430 L 1590 1100 Z" fill={P.stone3} /></g>
        <g transform={`translate(960 1100) scale(${0.6 + 0.4 * sh(3)} ${sh(3)}) translate(-960 -1100)`} opacity={Math.min(1, sh(3) * 2)}><path d="M 470 1100 L 660 520 Q 960 420 1260 520 L 1450 1100 Z" fill={P.stone2} /></g>
        <g transform={`translate(960 1100) scale(1 ${sh(0)}) translate(-960 -1100)`}><path d="M 620 1100 L 760 620 Q 960 550 1160 620 L 1300 1100 Z" fill={P.stone} /></g>
        <rect x={1000} y={640} width={210} height={120} rx={10} fill={P.night} opacity={sh(0)} />
        <g opacity={t2}><rect x={980} y={830} width={250} height={140} rx={10} fill={P.night} />
          <rect x={980} y={830} width={250} height={140} rx={10} fill={P.sun} opacity={glow * 0.55} />
          {[0, 1, 2].map((k) => <rect key={k} x={940} y={842 + k * 42} width={46} height={36} rx={6} fill={P.stone2} stroke={P.stone3} strokeWidth={3} transform={`translate(${(1 - pop(since(7) - 6 - k * 4)) * -60} 0)`} />)}
          {[0, 1, 2, 3].map((k) => <g key={k} transform={`translate(${1030 + k * 52} 950)`}><path d="M -16 -26 Q -22 0 0 4 Q 22 0 16 -26 Z" fill={k % 2 ? P.clay : P.red} /></g>)}</g>
        {[0, 1, 2].map((k) => <g key={k} opacity={(on(6) ? interpolate(since(6), [k * 8, k * 8 + 14], [1, 0], C) : 1) * sh(0)} transform={`translate(${1050 + k * 54} ${742 - (on(6) ? interpolate(since(6), [k * 8, k * 8 + 14], [0, 50], C) : 0)})`}><path d="M -16 -26 Q -22 0 0 4 Q 22 0 16 -26 Z" fill={P.clay} /></g>)}
        <path d={`M 420 700 L ${tx} 700`} stroke={P.night} strokeWidth={64} strokeLinecap="round" opacity={on(5) ? 1 : 0} />
      </svg>
      {on(5) && !on(9) ? <Fig x={tx - 30} y={684} s={0.62} color={P.red} pick walk={dig < 1 ? f / 3 : 0} opacity={on(8) ? interpolate(since(8), [0, 50], [1, 0], C) : 1} /> : null}
      {on(9) ? <Fig x={interpolate(since(9), [0, 60], [460, 930], {...C, easing: Easing.out(Easing.quad)})} y={684} s={0.62} color={P.teal} walk={since(9) < 60 ? f / 3 : 0} /> : null}
      <Card x={960} y={150} lf={since(0) - 6} text={labels.title || 'How a tomb stays hidden'} sub={on(4) ? (labels.titleSub || 'building over building') : undefined} size={46} rot={-1.5} />
      <Card x={960} y={410} lf={on(3) ? -1 : since(1)} text={labels.never || 'Old buildings were never knocked down'} color={P.lapis} ink={P.cream} size={34} rot={1.5} />
      <Card x={520} y={560} lf={on(5) ? -1 : since(2)} text={labels.small || 'A small royal building'} size={32} rot={-2} />
      <Card x={1450} y={470} lf={on(5) ? -1 : since(3)} text={labels.bigger || 'A bigger one on top'} color={P.sun} size={32} rot={2} />
      <Card x={1480} y={330} lf={on(5) ? -1 : since(4)} text={labels.onion || 'Layer on layer, like an onion'} color={P.red} ink={P.cream} size={32} rot={-2} />
      <Card x={330} y={610} lf={since(5)} text={labels.tunnel || "Looters' tunnel"} color={P.ink} ink={P.cream} size={34} rot={-3} />
      <Card x={1420} y={690} lf={since(6)} text={labels.t1 || 'Tomb 1: emptied'} color={P.red} ink={P.cream} size={34} rot={2} />
      <Card x={1500} y={905} lf={since(7)} text={labels.t2 || 'Tomb 2: blocked'} sub={labels.t2Sub || 'behind stone'} color={P.sun} size={34} rot={-2} />
      <Card x={600} y={790} lf={since(8)} text={labels.past || 'They walked right past'} size={36} rot={2} />
      <Card x={600} y={862} lf={since(9)} text={labels.found || 'The archaeologists did not'} color={P.teal} ink={P.cream} size={36} rot={-1} />
    </Frame>
  );
};

// ------------------------------------------------------------ 4. CITY: a planned metropolis rises
// steps: 0 pyramid grows · 1 avenue + blocks · 2 population · 3 height compare
const City: React.FC<any> = ({len, at, name = 'TEOTIHUACAN', labels = {}}) => {
  const {f, since, on} = useAt(len, 4, at);
  const grow = interpolate(since(0), [6, 80], [0, 1], {...C, easing: Easing.out(Easing.cubic)});
  const n = Math.round(interpolate(since(2), [0, 50], [0, 100000], {...C, easing: Easing.out(Easing.cubic)}) / 1000) * 1000;
  return (
    <Frame len={len} zoom={0.06}>
      <Sky sunX={420} sunY={230} />
      <Hill y={600} amp={170} color={'#c9b6dd'} seed="m1" dx={-f * 0.1} />
      <Hill y={680} amp={110} color={P.stone2} seed="m2" dx={-f * 0.2} freq={1.7} />
      <svg width={1920} height={1080} style={{position: 'absolute', filter: SH}}><rect x={-100} y={760} width={2200} height={400} fill={P.stone} />
        <polygon points="860,1100 1060,1100 1000,760 920,760" fill={P.cream} opacity={on(1) ? pop(since(1)) : 0} /></svg>
      <Pyramid x={960} base={770} w={760} steps={8} h={52} grow={grow} c1={'#d6b58a'} c2={'#b98f62'} />
      {on(3) ? <svg width={1920} height={1080} style={{position: 'absolute', filter: SH2}}>
        <g transform={`translate(1560 ${770 - 416 * pop(since(3), 30, 16)})`}><rect x={-50} y={0} width={100} height={416} fill={P.lapis} rx={4} />
          {Array.from({length: 20}, (_, k) => <rect key={k} x={-36} y={8 + k * 20.5} width={72} height={9} fill={P.cyan} opacity={0.85} />)}</g>
        <line x1={600} y1={354} x2={1640} y2={354} stroke={P.red} strokeWidth={5} strokeDasharray="14 12" opacity={pop(since(3) - 16)} /></svg> : null}
      {on(1) ? <svg width={1920} height={1080} style={{position: 'absolute', filter: SH2}}>
        {Array.from({length: 12}, (_, k) => { const left = k % 2 === 0, row = Math.floor(k / 2), s = pop(since(1) - k * 3), w = 150 + row * 26, x = left ? 830 - row * 120 - w : 1090 + row * 120, y = 800 + row * 44;
          return <g key={k} transform={`translate(0 ${(1 - s) * 60})`} opacity={s}><rect x={x} y={y} width={w} height={36 + row * 6} rx={5} fill={k % 3 ? P.stone2 : '#d6b58a'} /><rect x={x + 12} y={y + 10} width={w - 24} height={8} fill={P.stone3} opacity={0.5} /></g>; })}</svg> : null}
      <Card x={960} y={150} lf={since(0) - 4} text={name} sub={labels.sub || 'central Mexico'} size={56} rot={-1} />
      <Card x={420} y={900} lf={since(1) - 14} text={labels.plan || 'A planned city'} sub={labels.planSub || 'straight avenues, stone blocks'} size={34} rot={-2} />
      <Card x={360} y={470} lf={since(2)} text={`${n.toLocaleString('en-US')}`} sub={labels.pop || 'people, perhaps'} color={P.sun} size={64} rot={-2} />
      <Card x={1560} y={300} lf={since(3) - 10} text={labels.tall || 'As tall as 20 storeys'} color={P.lapis} ink={P.cream} size={34} rot={2} />
    </Frame>
  );
};

// ------------------------------------------------------------ 5. THRONE: the Entrada. a king dies, a foreign son is crowned
// steps: 0 the stranger is here · 1 king dies · 2 next year, new king · 3 the father: Spearthrower Owl · 4 the name: Entrada
const Throne: React.FC<any> = ({len, at, labels = {}}) => {
  const six = !!at && at.length === 6; // with six cues, step 4 is the theory card and the name comes last
  const {f, since, on} = useAt(len, six ? 6 : 5, at);
  const fall = interpolate(since(1), [0, 34], [0, 1], {...C, easing: Easing.in(Easing.quad)});
  const drift = f * 0.2;
  const crownY = interpolate(since(2), [10, 46], [-260, 0], {...C, easing: Easing.out(Easing.bounce)});
  return (
    <Frame len={len} zoom={0.05}>
      <Sky night={on(1) ? interpolate(since(1), [0, 50], [0, 0.4], C) - (on(2) ? interpolate(since(2), [0, 50], [0, 0.3], C) : 0) : 0} sunX={1620} sunY={210} />
      <Jungle drift={drift} mid={<Pyramid x={1300 - drift * 0.7} base={800} w={520} steps={7} h={48} />}>
        <Fig x={560} y={806} s={1.1} color={P.lapis} spear />
        <Fig x={1300 - drift * 0.7} y={400 + fall * 300} s={0.6} color={P.red} crown tilt={fall * 96} opacity={1 - Math.max(0, fall - 0.75) * 3.4} />
        {on(2) ? <><Fig x={1300 - drift * 0.7} y={404} s={0.46 * pop(since(2))} color={P.teal} />
          <svg width={1920} height={1080} style={{position: 'absolute', filter: SH2}}><path transform={`translate(${1300 - drift * 0.7} ${352 + crownY})`} d="M -16 0 L -16 -18 L -8 -8 L 0 -22 L 8 -8 L 16 -18 L 16 0 Z" fill={P.sun} /></svg></> : null}
        {on(3) ? <svg width={1920} height={1080} style={{position: 'absolute', filter: SH}}>
          <g transform={`translate(300 330) scale(${pop(since(3))})`}><circle r={120} fill={P.lapis} /><ellipse cx={-38} cy={-20} rx={34} ry={40} fill={P.cream} /><ellipse cx={38} cy={-20} rx={34} ry={40} fill={P.cream} />
            <circle cx={-38} cy={-20} r={15} fill={P.ink} /><circle cx={38} cy={-20} r={15} fill={P.ink} /><polygon points="0,6 -14,34 14,34" fill={P.sun} />
            <line x1={-150} y1={90} x2={150} y2={60} stroke={P.stone3} strokeWidth={10} strokeLinecap="round" /><polygon points="176,56 140,46 146,78" fill={P.j4} /></g>
          <path d={`M 440 330 Q 860 200 ${1230 - drift * 0.7} 370`} stroke={P.sun} strokeWidth={10} fill="none" strokeLinecap="round" strokeDasharray="4 22" opacity={pop(since(3) - 14)} /></svg> : null}
      </Jungle>
      <Card x={660} y={655} lf={since(0) - 6} text={labels.arrive || 'The stranger is here'} size={34} rot={-2} />
      <Card x={1300} y={180} lf={since(1)} text={labels.dies || 'The king of Tikal dies'} sub={labels.diesSub || 'the very same day'} color={P.red} ink={P.cream} size={40} rot={1.5} />
      <Card x={1300} y={640} lf={since(2) - 20} text={labels.crown || 'AD 379: a new king'} color={P.sun} size={40} rot={-1.5} />
      <Card x={300} y={520} lf={since(3) - 10} text={labels.owl || 'Spearthrower Owl'} sub={labels.owlSub || "named as the new king's father"} color={P.lapis} ink={P.cream} size={36} rot={2} />
      {six ? <Card x={860} y={300} lf={since(4)} text={labels.theory || 'A foreign king’s son on a Maya throne?'} sub={labels.theorySub || 'a theory, not proven'} size={34} rot={-1.5} /> : null}
      <Card x={960} y={835} lf={since(six ? 5 : 4)} text={labels.name || 'THE ENTRADA'} sub={labels.nameSub || 'the arrival'} color={P.ink} ink={P.cream} size={62} rot={-1} />
    </Frame>
  );
};

// ------------------------------------------------------------ 6. DESCENT: down a rope into a sealed room
// steps: 0 the jungle (a model-made clip when given) · 1 she lowers herself · 2 how narrow · 3 the sealed room · 4 the vessels · 5 the odd one out
const Descent: React.FC<any> = ({len, at, clip, clipNote, labels = {}, count = 13, narrow}) => {
  const {f, since, on} = useAt(len, 6, at);
  const a1 = at && at.length > 1 ? at[1] : len / 6;
  const down = interpolate(since(1), [0, (at && at.length > 3 ? at[3] - at[1] : 200) + 30], [0, 1], {...C, easing: Easing.inOut(Easing.quad)});
  const cam = interpolate(since(1), [0, 150], [0, -400], {...C, easing: Easing.inOut(Easing.cubic)});
  const ry = 250 + down * 560;
  const light = on(3) ? interpolate(since(3), [0, 40], [0, 1], C) : 0;
  const clipO = clip ? interpolate(f, [a1 - 14, a1 + 4], [1, 0], C) : 0;
  return (
    <AbsoluteFill style={{background: P.sky1}}>
      <Frame len={len} zoom={0.03}>
        <AbsoluteFill style={{transform: `translateY(${cam}px)`}}>
          <div style={{position: 'absolute', left: 0, top: -320, width: 1920, height: 1400}}><Sky sunX={1500} sunY={500} /></div>
          <Hill y={430} amp={120} color={P.j1} seed="d1" />
          <Trees y={480} color={P.j3} seed="d2" sway={Math.sin(f / 20) * 1.6} />
          <svg width={1920} height={1500} style={{position: 'absolute', filter: SH, overflow: 'visible'}}>
            {/* stone mass with a narrow gap and a chamber below */}
            <path d="M -100 560 L 900 540 L 900 900 L 560 900 L 560 1330 L 1500 1330 L 1500 900 L 1020 900 L 1020 540 L 2100 560 L 2100 1500 L -100 1500 Z" fill={P.stone3} />
            {Array.from({length: 26}, (_, k) => <rect key={k} x={(k * 263) % 1900 - 40} y={600 + ((k * 97) % 620)} width={150} height={52} rx={6} fill={k % 2 ? P.stone2 : '#a08a62'} opacity={((k * 263) % 1900 > 500 && (k * 263) % 1900 < 1500 && 600 + ((k * 97) % 620) > 860) ? 0 : 0.8} />)}
            <rect x={560} y={900} width={940} height={430} fill={P.night} />
            <rect x={900} y={540} width={120} height={370} fill={P.night} />
            <ellipse cx={960} cy={1130} rx={520} ry={260} fill={P.sun} opacity={light * 0.22} />
            {/* bench and vessels */}
            <rect x={640} y={1230} width={780} height={46} rx={6} fill={P.stone2} opacity={0.35 + 0.65 * light} />
            {Array.from({length: count}, (_, k) => { const s = on(4) ? pop(since(4) - k * 3) : 0, x = 676 + k * (708 / (count - 1)), odd = k === 8, glow = odd && on(5) ? 0.5 + 0.5 * Math.sin(f / 5) : 0;
              return <g key={k} transform={`translate(${x} 1230) scale(${s})`}>
                {odd ? <><ellipse cx={0} cy={-8} rx={34 + glow * 6} ry={12 + glow * 3} fill={P.sun} opacity={on(5) ? 0.35 + glow * 0.4 : 0} /><ellipse cx={0} cy={-8} rx={28} ry={8} fill={on(5) ? '#e8894f' : P.clay} /></>
                  : <path d={k % 3 === 0 ? 'M -15 -40 Q -24 -4 0 0 Q 24 -4 15 -40 Z' : k % 3 === 1 ? 'M -20 -26 Q -22 0 0 0 Q 22 0 20 -26 Z' : 'M -10 -48 L -14 -30 Q -22 -4 0 0 Q 22 -4 14 -30 L 10 -48 Z'} fill={k % 2 ? P.clay : P.red} opacity={on(5) ? 0.55 : 1} />}
              </g>; })}
            {/* rope and the student */}
            <line x1={960} y1={470} x2={960} y2={ry} stroke={P.cream} strokeWidth={6} opacity={on(1) ? 1 : 0} />
          </svg>
          {on(1) ? <Fig x={960 + Math.sin(f / 14) * 5} y={ry + 120} s={0.72} color={P.teal} /> : null}
          {on(2) && !on(3) ? <svg width={1920} height={1500} style={{position: 'absolute'}}>
            <g opacity={pop(since(2))} stroke={P.sun} strokeWidth={7} fill={P.sun}><line x1={820} y1={720} x2={890} y2={720} /><polygon points="900,720 878,708 878,732" stroke="none" /><line x1={1100} y1={720} x2={1030} y2={720} /><polygon points="1020,720 1042,708 1042,732" stroke="none" /></g></svg> : null}
        </AbsoluteFill>
        <Card x={420} y={170} lf={clip ? -1 : since(0) - 6} text={labels.when || 'August 2025'} sub={labels.where || 'northern Guatemala'} size={50} rot={-2} />
        <Card raw x={narrow ? 1220 : 1400} y={narrow ? 380 : 420} lf={on(3) ? -1 : since(2)} text={labels.narrow || 'Room for one person'} color={P.sun} size={narrow ? 30 : 36} rot={2} />
        <Card raw x={narrow ? 690 : 400} y={narrow ? 300 : 420} lf={since(3)} text={labels.sealed || 'Sealed about 1,600 years'} color={P.lapis} ink={P.cream} size={narrow ? 30 : 40} rot={1.5} />
        <Card raw x={narrow ? 1240 : 1480} y={narrow ? 400 : 420} lf={since(4)} text={labels.vessels || `${count} clay vessels`} size={narrow ? 34 : 40} rot={-2} />
        <Card x={1060} y={640} lf={since(5)} text={labels.odd || 'One should not be there'} color={P.red} ink={P.cream} size={40} rot={-1.5} />
      </Frame>
      {clip && clipO > 0 ? <AbsoluteFill style={{opacity: clipO, background: 'black', overflow: 'hidden'}}>
        <OffthreadVideo src={staticFile(clip)} muted style={{width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${1.03 + 0.05 * (f / a1)})`, filter: 'contrast(1.06) saturate(1.05)'}} />
        <div style={{position: 'absolute', left: narrow ? 480 : 60, bottom: 150, fontFamily: cinzel, fontWeight: 800, fontSize: 60, color: P.cream, textShadow: '0 4px 18px rgba(0,0,0,0.7)', opacity: interpolate(f, [8, 24], [0, 1], C)}}>{labels.when || 'August 2025'}
          <div style={{fontFamily: body, fontWeight: 700, fontSize: 32, opacity: 0.9}}>{labels.where || 'northern Guatemala'}</div></div>
        <div style={{position: 'absolute', right: narrow ? 470 : 40, top: 30, fontFamily: body, fontWeight: 700, fontSize: 22, color: '#fff', background: 'rgba(0,0,0,0.45)', padding: '6px 14px', borderRadius: 6}}>{clipNote || 'AI-generated scene, not real footage'}</div>
      </AbsoluteFill> : null}
    </AbsoluteFill>
  );
};

// ============================================================ LUXOR story (cycle 2026-12-22): the untouched tomb of governor Teti-Nefer.
// Own colours for this story: desert rose, faience turquoise, ochre and wine red (no jungle greens, no lapis cards).
const E = {sand1: '#f3dcc0', sand2: '#e3b98a', rose: '#d99a84', rose2: '#b9705f', rock: '#c9a67c', rock2: '#a8845c', rock3: '#7d5f41', dark: '#2b1a14', faience: '#2fa7a0', faience2: '#8fd6cf',
  wine: '#8c2f39', ochre: '#d9952b', cream: '#fff3df', nile: '#3b7fa6', ink: '#3a2118', wood: '#9c6b3f', wood2: '#6f4526'};
const ESky: React.FC<{night?: number; sunX?: number; sunY?: number}> = ({night = 0, sunX = 1500, sunY = 190}) => {
  const f = useCurrentFrame();
  return (<AbsoluteFill style={{background: `linear-gradient(${E.sand1}, ${E.sand2})`}}>
    <AbsoluteFill style={{background: `linear-gradient(#2a1d3a, ${E.rose2})`, opacity: night}} />
    <svg width={1920} height={1080} style={{position: 'absolute', filter: SH2}}><circle cx={sunX} cy={sunY + Math.sin(f / 70) * 5} r={86} fill={night > 0.5 ? E.cream : E.ochre} /></svg>
  </AbsoluteFill>);
};
// the Theban cliffs: a tall, stepped rock wall
const Cliffs: React.FC<{y?: number; color?: string; seed?: string; dx?: number; h?: number}> = ({y = 330, color = E.rose, seed = 'c1', dx = 0, h = 210}) => {
  const pts = Array.from({length: 34}, (_, k) => { const x = -100 + k * 64; return `${x},${y - h * (0.55 + 0.45 * noise2D(seed, k / 4, 0)) - (k % 3 === 0 ? 26 : 0)} ${x + 64},${y - h * (0.55 + 0.45 * noise2D(seed, k / 4, 0)) - (k % 3 === 0 ? 26 : 0)}`; });
  return <svg width={1920} height={1080} style={{position: 'absolute', left: dx, filter: SH, overflow: 'visible'}}><polygon points={`-100,${y + 40} ${pts.join(' ')} 2100,${y + 40}`} fill={color} /></svg>;
};
const ECard: React.FC<any> = (p) => <Card color={E.cream} ink={E.ink} {...p} />;
// a clay pot (whole or broken)
const Pot: React.FC<{x: number; y: number; s?: number; c?: string; broken?: boolean; rot?: number}> = ({x, y, s = 1, c = E.rose2, broken, rot = 0}) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>{broken ? <path d="M -18 0 Q -24 -22 -10 -30 L -4 -16 L 6 -28 L 12 -12 L 20 -20 Q 24 -6 16 0 Z" fill={c} /> : <path d="M -12 -44 L -16 -30 Q -26 -6 0 0 Q 26 -6 16 -30 L 12 -44 Z" fill={c} />}</g>);
// a body-shaped coffin lying down, seen from the side; feathers 0..1 paints the feather rows
const Coffin: React.FC<{x: number; y: number; w?: number; feathers?: number; glow?: number; c?: string}> = ({x, y, w = 300, feathers = 0, glow = 0, c = E.ochre}) => (
  <g transform={`translate(${x} ${y})`}>
    <ellipse cx={0} cy={-30} rx={w * 0.62} ry={70} fill={E.ochre} opacity={glow * 0.45} />
    <path d={`M ${-w / 2} 0 Q ${-w / 2} -46 ${-w / 2 + 50} -50 L ${w / 2 - 30} -40 Q ${w / 2} -34 ${w / 2} 0 Z`} fill={c} />
    <circle cx={-w / 2 + 34} cy={-34} r={20} fill={E.sand1} /><path d={`M ${-w / 2 + 8} -34 Q ${-w / 2 + 34} -70 ${-w / 2 + 62} -34 L ${-w / 2 + 62} -14 L ${-w / 2 + 8} -14 Z`} fill={E.faience} opacity={0.9} />
    {Array.from({length: 9}, (_, k) => k / 9 < feathers ? <path key={k} d={`M ${-w / 2 + 80 + k * (w - 120) / 9} -44 q 10 20 0 40`} stroke={k % 2 ? E.faience : E.wine} strokeWidth={9} fill="none" strokeLinecap="round" /> : null)}
  </g>);

// ------------------------------------------------------------ L1. SHAFT (hero): down the shaft, past the broken pots, through the west wall
// steps: 0 the cliffs · 1 the shaft is cleared · 2 broken pots · 3 "robbed?" · 4 a room of furniture · 5 the west wall · 6 the coffin · 7 nothing moved
const Shaft: React.FC<any> = ({len, at, labels = {}}) => {
  const {f, since, on} = useAt(len, 8, at);
  const dig = interpolate(since(1), [0, 70], [0, 1], {...C, easing: Easing.inOut(Easing.quad)});
  const cam = interpolate(since(1), [0, 90], [0, -150], {...C, easing: Easing.inOut(Easing.cubic)});
  const lit1 = on(4) ? interpolate(since(4), [0, 30], [0, 1], C) : 0, lit2 = on(6) ? interpolate(since(6), [0, 30], [0, 1], C) : 0;
  const G = 400; // ground line
  return (
    <Frame len={len} zoom={0.04}>
      <AbsoluteFill style={{transform: `translateY(${cam}px)`}}>
        <div style={{position: 'absolute', left: 0, top: -200, width: 1920, height: 1280}}><ESky /></div>
        <Cliffs y={G} h={250} color={E.rose} seed="s1" /><Cliffs y={G} h={150} color={E.rose2} seed="s2" dx={-40} />
        <svg width={1920} height={1300} style={{position: 'absolute', filter: SH, overflow: 'visible'}}>
          <rect x={-100} y={G} width={2200} height={900} fill={E.rock2} />
          {Array.from({length: 30}, (_, k) => <rect key={k} x={(k * 271) % 1960 - 30} y={G + 30 + ((k * 113) % 640)} width={170} height={44} rx={6} fill={k % 2 ? E.rock : E.rock3} opacity={0.5} />)}
          {/* shaft, room of furniture, sealed west room (drawn to the right) */}
          <rect x={560} y={G} width={110} height={520 * dig} fill={E.dark} />
          <rect x={670} y={G + 330} width={430} height={190} fill={E.dark} opacity={on(4) ? 1 : 0} />
          <rect x={670} y={G + 330} width={430} height={190} fill={E.ochre} opacity={lit1 * 0.2} />
          <rect x={1140} y={G + 330} width={400} height={190} fill={E.dark} opacity={on(5) ? 1 : 0} />
          <rect x={1140} y={G + 330} width={400} height={190} fill={E.ochre} opacity={lit2 * 0.22} />
          <rect x={1100} y={G + 400} width={40} height={120} fill={E.dark} opacity={on(5) ? 1 : 0} />
          {/* broken pots in the shaft */}
          {on(2) ? Array.from({length: 9}, (_, k) => <g key={k} opacity={pop(since(2) - k * 2)}><Pot x={580 + (k % 4) * 24} y={G + 512 - Math.floor(k / 4) * 22} s={0.8} broken rot={k * 37} c={k % 2 ? E.rose2 : E.rose} /></g>) : null}
          {/* furniture */}
          <g opacity={lit1}><rect x={730} y={G + 440} width={70} height={10} fill={E.wood} /><rect x={730} y={G + 380} width={10} height={140} fill={E.wood} /><rect x={790} y={G + 450} width={10} height={70} fill={E.wood} />
            <rect x={860} y={G + 470} width={130} height={10} fill={E.wood2} /><rect x={870} y={G + 480} width={8} height={40} fill={E.wood2} /><rect x={972} y={G + 480} width={8} height={40} fill={E.wood2} /><rect x={864} y={G + 462} width={122} height={8} fill={E.faience2} />
            <Pot x={1030} y={G + 520} s={0.9} /><Pot x={1065} y={G + 520} s={0.7} c={E.rose} /></g>
          <g opacity={lit2}><Coffin x={1330} y={G + 512} w={280} feathers={1} glow={on(7) ? 0.6 + 0.4 * Math.sin(f / 6) : 0.3} /><rect x={1190} y={G + 470} width={60} height={50} rx={4} fill={E.wood} /></g>
        </svg>
        <Fig x={500} y={G - 4} s={0.6} color={E.faience} /><Fig x={740} y={G - 4} s={0.55} color={E.wine} />
      </AbsoluteFill>
      <ECard x={430} y={150} lf={on(4) ? -1 : since(0) - 6} text={labels.where || 'East Asasif, Luxor'} sub={labels.whereSub || 'in front of Deir el-Bahari'} size={46} rot={-2} />
      <ECard x={1250} y={330} lf={on(4) ? -1 : since(1)} text={labels.shaft || 'A shaft cut into the rock'} color={E.ochre} size={36} rot={2} />
      <ECard x={1000} y={560} lf={on(4) ? -1 : since(2)} text={labels.pots || 'Broken pottery, lots of it'} color={E.wine} ink={E.cream} size={36} rot={-2} />
      <ECard x={1000} y={650} lf={on(4) ? -1 : since(3)} text={labels.robbed || 'Robbed long ago?'} size={40} rot={1.5} />
      <ECard x={880} y={470} lf={on(6) ? -1 : since(4)} text={labels.room || 'A room of furniture'} color={E.ochre} size={34} rot={-1.5} />
      <ECard x={1130} y={380} lf={on(7) ? -1 : since(5)} text={labels.wall || 'Off the west wall'} color={E.faience} ink={E.cream} size={34} rot={2} />
      <ECard x={1340} y={470} lf={since(6)} text={labels.coffin || 'The coffin, still in place'} size={36} rot={-1.5} />
      <ECard x={760} y={300} lf={since(7)} text={labels.intact || 'Found intact'} color={E.wine} ink={E.cream} size={48} rot={-1} />
    </Frame>
  );
};

// ------------------------------------------------------------ L2. SPLIT NILE: one river, three rulers
// steps: 0 the Nile · 1 north: Hyksos kings · 2 south: Kush · 3 the middle: Thebes · 4 squeezed · 5 about a century
const SplitNile: React.FC<any> = ({len, at, labels = {}}) => {
  const {f, since, on} = useAt(len, 6, at);
  const squeeze = on(4) ? 0.5 + 0.5 * Math.sin(f / 7) : 0;
  const reg = (k: number) => (on(k) ? pop(since(k)) : 0);
  return (
    <Frame len={len} zoom={0.04}>
      <AbsoluteFill style={{background: `linear-gradient(90deg, ${E.sand2}, ${E.sand1} 50%, ${E.sand2})`}} />
      <svg width={1920} height={1080} style={{position: 'absolute', filter: SH}}>
        <rect x={560} y={40} width={800} height={300} rx={40} fill={E.wine} opacity={reg(1) * 0.8} />
        <rect x={560} y={760} width={800} height={280} rx={40} fill={E.dark} opacity={reg(2) * 0.75} />
        <rect x={560} y={350 + squeeze * 14} width={800} height={400 - squeeze * 28} rx={40} fill={E.ochre} opacity={reg(3) * 0.85} />
        {/* the river: south at the bottom, the delta fan at the top */}
        <path d="M 980 1100 Q 900 900 990 760 Q 1070 620 950 480 Q 900 380 960 300" stroke={E.nile} strokeWidth={34} fill="none" strokeLinecap="round" strokeDasharray="2400" strokeDashoffset={2400 - Math.min(1, since(0) / 50) * 2400} />
        <path d="M 960 300 L 800 80 L 1120 80 Z" fill={E.nile} opacity={Math.min(1, Math.max(0, (since(0) - 40) / 20))} />
        {[0, 1, 2].map((k) => <path key={k} d={`M ${940 + k * 14} ${900 - ((f * 2 + k * 90) % 500)} q 10 -10 20 0`} stroke={E.cream} strokeWidth={4} fill="none" opacity={0.6} />)}
        <circle cx={1010} cy={150} r={16} fill={E.cream} opacity={reg(1)} /><circle cx={985} cy={560} r={16} fill={E.cream} opacity={reg(3)} /><circle cx={965} cy={930} r={16} fill={E.cream} opacity={reg(2)} />
        {on(4) ? <g fill={E.cream} opacity={0.9}><polygon points={`960,${352 + squeeze * 26} 930,${312 + squeeze * 26} 990,${312 + squeeze * 26}`} /><polygon points={`960,${748 - squeeze * 26} 930,${788 - squeeze * 26} 990,${788 - squeeze * 26}`} /></g> : null}
      </svg>
      <ECard x={300} y={330} lf={since(0) - 6} text={labels.title || 'One river, three rulers'} sub={labels.titleSub || 'Egypt, about 1650 to 1550 BC'} size={34} rot={-2} />
      <ECard x={1500} y={170} lf={since(1)} text={labels.north || 'North: the Hyksos kings'} sub={labels.northSub || 'ruling from Avaris'} color={E.wine} ink={E.cream} size={36} rot={2} />
      <ECard x={1500} y={850} lf={since(2)} text={labels.south || 'South: the kingdom of Kush'} sub={labels.southSub || 'ruling from Kerma'} color={E.dark} ink={E.cream} size={36} rot={-2} />
      <ECard x={420} y={540} lf={since(3)} text={labels.mid || 'The middle: Thebes'} sub={labels.midSub || 'today, Luxor'} color={E.ochre} size={40} rot={1.5} />
      <ECard x={1500} y={480} lf={since(4)} text={labels.squeeze || 'Squeezed from both sides'} size={36} rot={-1.5} />
      <ECard x={1500} y={600} lf={since(5)} text={labels.span || 'For about a century'} color={E.faience} ink={E.cream} size={40} rot={2} />
    </Frame>
  );
};

// ------------------------------------------------------------ L3. FEATHERS: what a "rishi" coffin is
// steps: 0 the older box coffin · 1 a body-shaped coffin · 2 feathers, row by row · 3 the name · 4 kings used them too · 5 his was hurt by damp
const Feathers: React.FC<any> = ({len, at, labels = {}}) => {
  const {f, since, on} = useAt(len, 6, at);
  const fe = on(2) ? interpolate(since(2), [0, 70], [0, 1], C) : 0;
  const up = on(1) ? pop(since(1), 30, 14) : 0;
  return (
    <Frame len={len} zoom={0.05}>
      <AbsoluteFill style={{background: `radial-gradient(circle at 50% 45%, ${E.sand1}, ${E.rose})`}} />
      <svg width={1920} height={1080} style={{position: 'absolute', filter: SH}}>
        <rect x={-100} y={760} width={2200} height={400} fill={E.rock2} />
        <g opacity={on(1) ? 0.35 : pop(since(0))} transform="translate(420 700)"><rect x={-190} y={-110} width={380} height={110} rx={6} fill={E.wood} /><rect x={-190} y={-110} width={380} height={18} fill={E.wood2} /><rect x={-150} y={-70} width={300} height={10} fill={E.cream} opacity={0.5} /></g>
        {/* the standing rishi coffin, seen from the front */}
        <g transform={`translate(1000 ${760 + (1 - up) * 500})`}>
          <path d="M -120 0 L -150 -360 Q -150 -470 -80 -500 Q 0 -560 80 -500 Q 150 -470 150 -360 L 120 0 Z" fill={E.ochre} />
          <path d="M -100 -400 Q 0 -560 100 -400 L 100 -330 Q 0 -300 -100 -330 Z" fill={E.faience} /><ellipse cx={0} cy={-420} rx={58} ry={66} fill={E.sand1} />
          <circle cx={-22} cy={-430} r={7} fill={E.ink} /><circle cx={22} cy={-430} r={7} fill={E.ink} /><rect x={-10} y={-360} width={20} height={44} rx={8} fill={E.ink} />
          {Array.from({length: 7}, (_, r) => r / 7 < fe ? <g key={r}>{Array.from({length: 8}, (_, k) => { const side = k < 4 ? -1 : 1, i = k % 4; return <path key={k} d={`M ${side * (14 + i * 30)} ${-290 + r * 38} q ${side * 16} 18 0 36`} stroke={(r + i) % 2 ? E.faience : E.wine} strokeWidth={12} fill="none" strokeLinecap="round" />; })}</g> : null)}
          <rect x={-12} y={-296} width={24} height={280} fill={E.cream} opacity={on(3) ? pop(since(3)) : 0} />
          {on(5) ? [0, 1, 2, 3].map((k) => <path key={k} d={`M ${-90 + k * 60} ${-220 + ((f * 2 + k * 50) % 180)} q -8 14 0 22 q 8 -8 0 -22`} fill={E.nile} opacity={0.8} />) : null}
        </g>
        {on(4) ? [0, 1, 2].map((k) => <g key={k} transform={`translate(${1420 + k * 130} ${400}) scale(${pop(since(4) - k * 6)})`}><path d="M -34 0 L -34 -40 L -16 -18 L 0 -48 L 16 -18 L 34 -40 L 34 0 Z" fill={E.ochre} /><rect x={-34} y={0} width={68} height={10} fill={E.wine} /></g>) : null}
      </svg>
      <ECard x={420} y={480} lf={on(2) ? -1 : since(0) - 4} text={labels.box || 'Before: a rectangular box'} size={36} rot={-2} />
      <ECard x={1480} y={640} lf={on(4) ? -1 : since(1)} text={labels.body || 'Now: shaped like a person'} color={E.ochre} size={36} rot={2} />
      <ECard x={470} y={330} lf={since(2) - 10} text={labels.feath || 'Painted feathers, head to foot'} color={E.faience} ink={E.cream} size={38} rot={-1.5} />
      <ECard x={470} y={180} lf={since(3)} text={labels.name || '"RISHI"'} sub={labels.nameSub || 'from the Arabic word for feather'} size={56} rot={1.5} />
      <ECard x={1450} y={270} lf={since(4)} text={labels.kings || 'Kings of Thebes used them too'} color={E.wine} ink={E.cream} size={34} rot={2} />
      <ECard x={1500} y={640} lf={since(5)} text={labels.damp || 'His is badly hurt by damp'} sub={labels.dampSub || 'it needs conservation'} color={E.nile} ink={E.cream} size={34} rot={-2} />
    </Frame>
  );
};

// ------------------------------------------------------------ L4. CANOPIC: a chest and four jars
// steps: 0 a wooden chest · 1 four jars · 2..5 one organ each · 6 the heart stays
const Canopic: React.FC<any> = ({len, at, labels = {}}) => {
  const {f, since, on} = useAt(len, 7, at);
  const lid = on(1) ? interpolate(since(1), [0, 30], [0, 1], {...C, easing: Easing.out(Easing.cubic)}) : 0;
  const names = labels.organs || ['Liver', 'Lungs', 'Stomach', 'Intestines'];
  return (
    <Frame len={len} zoom={0.05}>
      <AbsoluteFill style={{background: `linear-gradient(${E.dark}, #4a2a1e)`}} />
      <svg width={1920} height={1080} style={{position: 'absolute', filter: SH}}>
        <ellipse cx={960} cy={560} rx={760} ry={330} fill={E.ochre} opacity={0.16 + 0.03 * Math.sin(f / 9)} />
        <rect x={-100} y={790} width={2200} height={400} fill={E.rock3} />
        <g opacity={on(1) ? interpolate(since(1), [20, 44], [1, 0.25], C) : pop(since(0))}><rect x={700} y={560} width={520} height={230} rx={8} fill={E.wood} /><rect x={700} y={600} width={520} height={12} fill={E.wood2} />
          <rect x={690} y={520 - lid * 190} width={540} height={46} rx={8} fill={E.wood2} transform={`rotate(${-lid * 14} 690 540)`} /></g>
        {[0, 1, 2, 3].map((k) => { const s = on(1) ? pop(since(1) - 16 - k * 5) : 0, hot = on(2 + k), x = 520 + k * 290;
          return <g key={k} transform={`translate(${x} ${790 - s * 10}) scale(${s})`}>
            <path d="M -70 0 Q -96 -130 -60 -220 L 60 -220 Q 96 -130 70 0 Z" fill={E.cream} stroke={hot ? E.faience : 'none'} strokeWidth={8} />
            <path d="M -50 -226 Q -56 -300 0 -310 Q 56 -300 50 -226 Z" fill={E.sand2} /><circle cx={-16} cy={-268} r={6} fill={E.ink} /><circle cx={16} cy={-268} r={6} fill={E.ink} />
            <rect x={-40} y={-150} width={80} height={70} rx={6} fill={hot ? E.faience : E.rock} opacity={0.85} /></g>; })}
        {on(6) ? <g transform={`translate(960 330) scale(${pop(since(6)) * (1 + 0.06 * Math.sin(f / 5))})`}><path d="M 0 40 Q -70 -10 -40 -50 Q -14 -76 0 -40 Q 14 -76 40 -50 Q 70 -10 0 40 Z" fill={E.wine} /></g> : null}
      </svg>
      <ECard x={960} y={150} lf={on(6) ? -1 : since(0) - 4} text={labels.title || 'A wooden chest beside the coffin'} size={44} rot={-1} />
      <ECard x={960} y={270} lf={on(2) ? -1 : since(1) - 10} text={labels.four || 'Four jars, four guardians'} sub={labels.fourSub || 'the Four Sons of Horus'} color={E.ochre} size={40} rot={1.5} />
      {[0, 1, 2, 3].map((k) => <ECard key={k} x={520 + k * 290} y={420} lf={since(2 + k)} text={names[k]} color={E.faience} ink={E.cream} size={38} rot={k % 2 ? 2 : -2} />)}
      <ECard x={960} y={170} lf={since(6) - 6} text={labels.heart || 'The heart stayed in the body'} color={E.wine} ink={E.cream} size={44} rot={-1} />
    </Frame>
  );
};

// ------------------------------------------------------------ L5. FURNISH: a room packed for the next life
// steps: 0 the room · 1 a chair · 2 a bathing seat · 3 an offering table with a mat · 4 jars with offerings · 5 a home for forever
const Furnish: React.FC<any> = ({len, at, labels = {}}) => {
  const {f, since, on} = useAt(len, 6, at);
  const it = (k: number) => ({opacity: on(k) ? Math.min(1, pop(since(k)) * 1.5) : 0, transform: `translate(0 ${on(k) ? (1 - pop(since(k))) * -90 : 0})`});
  return (
    <Frame len={len} zoom={0.05}>
      <AbsoluteFill style={{background: E.rock3}} />
      <svg width={1920} height={1080} style={{position: 'absolute', filter: SH}}>
        <path d="M 140 860 L 140 250 Q 960 150 1780 250 L 1780 860 Z" fill={E.dark} /><path d="M 140 860 L 140 250 Q 960 150 1780 250 L 1780 860 Z" fill={E.ochre} opacity={0.13 + 0.03 * Math.sin(f / 10)} />
        <rect x={100} y={850} width={1720} height={60} fill={E.rock2} />
        <g {...it(1)}><rect x={330} y={640} width={150} height={16} fill={E.wood} /><rect x={330} y={470} width={16} height={380} fill={E.wood} /><rect x={464} y={656} width={16} height={194} fill={E.wood} /><rect x={346} y={500} width={12} height={130} fill={E.wood2} /><rect x={330} y={470} width={30} height={14} fill={E.wood2} /></g>
        <g {...it(2)}><rect x={640} y={730} width={170} height={18} rx={6} fill={E.wood2} /><rect x={650} y={748} width={14} height={102} fill={E.wood2} /><rect x={786} y={748} width={14} height={102} fill={E.wood2} /><ellipse cx={725} cy={730} rx={36} ry={8} fill={E.dark} />
          {[0, 1, 2].map((k) => <path key={k} d={`M ${690 + k * 34} ${700 - ((f + k * 20) % 60)} q -6 8 0 14 q 6 -6 0 -14`} fill={E.nile} opacity={0.8} />)}</g>
        <g {...it(3)}><rect x={980} y={700} width={260} height={18} fill={E.wood} /><rect x={996} y={718} width={14} height={132} fill={E.wood} /><rect x={1210} y={718} width={14} height={132} fill={E.wood} />
          <rect x={990} y={686} width={240} height={14} fill={E.faience2} />{Array.from({length: 12}, (_, k) => <line key={k} x1={994 + k * 20} y1={686} x2={994 + k * 20} y2={700} stroke={E.faience} strokeWidth={3} />)}</g>
        <g {...it(4)}><Pot x={1420} y={850} s={2.1} /><Pot x={1540} y={850} s={1.6} c={E.rose} /><Pot x={1640} y={850} s={1.9} c={E.rock} /><Pot x={1080} y={686} s={1} c={E.rose} /><Pot x={1150} y={686} s={0.8} /></g>
      </svg>
      <ECard x={960} y={170} lf={on(5) ? -1 : since(0) - 4} text={labels.title || 'The room before the coffin'} size={44} rot={-1} />
      <ECard x={400} y={400} lf={since(1)} text={labels.chair || 'A chair with a woven seat'} color={E.ochre} size={34} rot={-2} />
      <ECard x={725} y={610} lf={since(2)} text={labels.bath || 'A wooden bathing seat'} sub={labels.bathSub || 'a rare find'} color={E.nile} ink={E.cream} size={34} rot={2} />
      <ECard x={1110} y={520} lf={since(3)} text={labels.table || 'An offering table'} sub={labels.tableSub || 'under a woven mat'} color={E.faience} ink={E.cream} size={34} rot={-1.5} />
      <ECard x={1400} y={620} lf={since(4)} text={labels.jars || 'Dishes with traces of offerings'} size={32} rot={2} />
      <ECard x={960} y={190} lf={since(5)} text={labels.home || 'A home, packed for forever'} color={E.wine} ink={E.cream} size={50} rot={-1} />
    </Frame>
  );
};

// ------------------------------------------------------------ L6. WAR PATH: Thebes fights its way north
// steps: 0 Thebes · 1 a king dies of battle wounds · 2 Kamose sails north · 3 Ahmose · 4 Avaris falls · 5 one Egypt again
const WarPath: React.FC<any> = ({len, at, labels = {}}) => {
  const {f, since, on} = useAt(len, 6, at);
  const fall = on(1) ? interpolate(since(1), [0, 30], [0, 1], {...C, easing: Easing.in(Easing.quad)}) : 0;
  const sail = on(2) ? interpolate(since(2), [0, 110], [0, 1], {...C, easing: Easing.inOut(Easing.quad)}) : 0;
  const take = on(4) ? interpolate(since(4), [0, 40], [0, 1], C) : 0, one = on(5) ? interpolate(since(5), [0, 40], [0, 1], C) : 0;
  // the river runs left (south, Thebes) to right (north, Avaris)
  return (
    <Frame len={len} zoom={0.05}>
      <ESky night={0.15} sunX={300} sunY={170} />
      <svg width={1920} height={1080} style={{position: 'absolute', filter: SH}}>
        <rect x={-100} y={520} width={2200} height={640} fill={E.sand2} />
        <rect x={-100} y={520} width={760} height={640} fill={E.ochre} opacity={0.55 + one * 0.3} /><rect x={1240} y={520} width={860} height={640} fill={take > 0.5 ? E.ochre : E.wine} opacity={0.6 + one * 0.25} />
        <path d="M -100 760 Q 400 690 900 770 Q 1400 850 2100 740" stroke={E.nile} strokeWidth={70} fill="none" />
        {[0, 1, 2, 3].map((k) => <path key={k} d={`M ${((f * 1.5 + k * 520) % 2100) - 60} ${760 + (k % 2) * 16} q 14 -10 28 0`} stroke={E.cream} strokeWidth={4} fill="none" opacity={0.6} />)}
        {/* fortress of Avaris */}
        <g transform="translate(1560 620)" opacity={1 - take * 0.55}><rect x={-120} y={-110} width={240} height={110} fill={E.rock3} />{[0, 1, 2, 3, 4].map((k) => <rect key={k} x={-120 + k * 54} y={-136} width={28} height={28} fill={E.rock3} />)}<rect x={-22} y={-60} width={44} height={60} fill={E.dark} /></g>
        {on(2) ? <g transform={`translate(${420 + sail * 820} ${748 + Math.sin(f / 9) * 5})`}><path d="M -90 0 Q 0 46 90 0 L 70 22 L -70 22 Z" fill={E.wood2} /><rect x={-4} y={-90} width={8} height={90} fill={E.wood} /><path d="M 4 -88 L 64 -50 L 4 -16 Z" fill={E.cream} /></g> : null}
      </svg>
      <Fig x={330} y={560 + fall * 60} s={0.9} color={E.ochre} crown tilt={fall * 88} opacity={1 - Math.max(0, fall - 0.8) * 4} />
      {on(2) ? <Fig x={470} y={560} s={0.9 * pop(since(2))} color={E.faience} crown spear opacity={on(3) ? 0.45 : 1} /> : null}
      {on(3) ? <Fig x={600 + take * 700} y={560} s={0.95 * pop(since(3))} color={E.wine} crown spear walk={take > 0 && take < 1 ? f / 4 : 0} /> : null}
      <ECard x={330} y={300} lf={on(2) ? -1 : since(0) - 4} text={labels.thebes || 'Thebes'} sub={labels.thebesSub || 'the 17th Dynasty'} color={E.ochre} size={46} rot={-2} />
      <ECard x={1560} y={390} lf={on(5) ? -1 : since(0) + 4} text={labels.avaris || 'Avaris'} sub={labels.avarisSub || 'the Hyksos capital'} color={E.wine} ink={E.cream} size={40} rot={2} />
      <ECard x={520} y={300} lf={on(2) ? -1 : since(1)} text={labels.tao || 'Seqenenre Tao'} sub={labels.taoSub || 'killed, probably in this war'} size={38} rot={1.5} />
      <ECard x={620} y={330} lf={on(3) ? -1 : since(2)} text={labels.kamose || 'Kamose sails north'} color={E.faience} ink={E.cream} size={38} rot={-1.5} />
      <ECard x={560} y={330} lf={on(5) ? -1 : since(3)} text={labels.ahmose || 'Ahmose finishes it'} color={E.wine} ink={E.cream} size={38} rot={2} />
      <ECard x={1500} y={300} lf={on(5) ? -1 : since(4)} text={labels.falls || 'Avaris falls'} size={44} rot={-2} />
      <ECard x={960} y={300} lf={since(5)} text={labels.one || 'One Egypt again'} sub={labels.oneSub || 'the New Kingdom'} color={E.ochre} size={54} rot={-1} />
    </Frame>
  );
};

// ------------------------------------------------------------ L7. NEIGHBOURS: a famous temple rises next door, and nobody looks down
// steps: 0 the sealed shaft · 1 years pass · 2 the temple rises, terrace by terrace · 3 crowds come · 4 nobody looks down
const Neighbours: React.FC<any> = ({len, at, labels = {}}) => {
  const {f, since, on} = useAt(len, 5, at);
  const grow = on(2) ? interpolate(since(2), [0, 90], [0, 1], {...C, easing: Easing.out(Easing.cubic)}) : 0;
  const G = 760;
  return (
    <Frame len={len} zoom={0.05}>
      <ESky sunX={380} sunY={170} />
      <Cliffs y={G - 120} h={420} color={E.rose} seed="n1" /><Cliffs y={G - 60} h={250} color={E.rose2} seed="n2" dx={-30} />
      <svg width={1920} height={1080} style={{position: 'absolute', filter: SH}}>
        <rect x={-100} y={G} width={2200} height={400} fill={E.rock2} />
        <rect x={420} y={G} width={60} height={150} fill={E.dark} /><rect x={410} y={G - 8} width={80} height={16} rx={4} fill={E.rock3} />
        <circle cx={450} cy={G + 190} r={30 + 5 * Math.sin(f / 7)} fill={E.ochre} opacity={0.5} />
        {[0, 1, 2].map((k) => { const g = Math.min(1, Math.max(0, grow * 3 - k)), w = 820 - k * 170, y = G - (k + 1) * 86;
          return g <= 0 ? null : <g key={k} opacity={g} transform={`translate(0 ${(1 - g) * 50})`}><rect x={1250 - w / 2} y={y} width={w} height={86} fill={k % 2 ? E.sand1 : E.cream} />
            {Array.from({length: Math.floor(w / 46)}, (_, c) => <rect key={c} x={1250 - w / 2 + 12 + c * 46} y={y + 16} width={18} height={70} fill={E.rock3} opacity={0.75} />)}</g>; })}
        {grow >= 1 ? <polygon points={`1210,${G} 1290,${G} 1270,${G - 258} 1230,${G - 258}`} fill={E.sand2} /> : null}
      </svg>
      {on(3) ? [0, 1, 2, 3, 4].map((k) => <Fig key={k} x={((since(3) * 3 + k * 260) % 1500) + 100} y={G - 2} s={0.5} color={k % 2 ? E.wine : E.faience} walk={f / 4 + k} />) : null}
      <ECard x={450} y={560} lf={on(3) ? -1 : since(0) - 4} text={labels.sealed || 'His shaft, filled in'} color={E.ochre} size={34} rot={-2} />
      <ECard x={450} y={300} lf={on(2) ? -1 : since(1)} text={labels.later || 'About a century later'} size={40} rot={1.5} />
      <ECard x={1250} y={330} lf={since(2) - 20} text={labels.temple || "Hatshepsut's temple"} sub={labels.templeSub || 'built about 1470 BC'} color={E.faience} ink={E.cream} size={44} rot={-1.5} />
      <ECard x={620} y={560} lf={since(3)} text={labels.crowds || 'Priests, pilgrims, tourists'} size={34} rot={2} />
      <ECard x={700} y={180} lf={since(4)} text={labels.nobody || 'Nobody found it'} sub={labels.nobodySub || 'until now'} color={E.wine} ink={E.cream} size={52} rot={-1} />
    </Frame>
  );
};

const PRESETS: Record<string, React.FC<any>> = {arrival: Arrival, kitchens: Kitchens, tunnel: Tunnel, city: City, throne: Throne, descent: Descent,
  shaft: Shaft, splitnile: SplitNile, feathers: Feathers, canopic: Canopic, furnish: Furnish, warpath: WarPath, neighbours: Neighbours};
export const PaperScene: React.FC<any> = (p) => { const S = PRESETS[p.scene] || Arrival; return <BareCtx.Provider value={!!p.bare}><NarrowCtx.Provider value={!!p.narrow}><S {...p} /></NarrowCtx.Provider></BareCtx.Provider>; };
