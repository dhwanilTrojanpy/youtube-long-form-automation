// "Your Channel" news look: dark navy data-room, electric cyan + hot magenta, real 3D globe, glitch type,
// 3D headline wall, network of who-is-involved, 2.5D parallax photos, live counters.
import React, {useMemo} from 'react';
import {NK, RK} from './BrandOptions';
import {AbsoluteFill, Img, interpolate, random, spring, staticFile, useCurrentFrame, useVideoConfig, Easing} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import * as THREE from 'three';
import {geoEquirectangular, geoPath} from 'd3-geo';
import {feature} from 'topojson-client';
import world from 'world-atlas/countries-110m.json';
import {grotesk, mono} from './fonts';

export const NEWS = {bg: NK.bg, panel: NK.panel, cyan: NK.hi, pink: NK.accent, yellow: NK.c3, text: NK.ink, dim: NK.soft};

const Grid: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 40%, ${NK.panel} 0%, ${NEWS.bg} 70%)`}}>
      <AbsoluteFill style={{backgroundImage: 'linear-gradient(rgba(62,240,255,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(62,240,255,0.06) 1px, transparent 1px)',
        backgroundSize: '60px 60px', backgroundPosition: `0 ${f % 60}px`}} />
      <AbsoluteFill style={{background: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.18) 0 2px, transparent 2px 4px)', mixBlendMode: 'multiply'}} />
    </AbsoluteFill>
  );
};

const Kicker: React.FC<{text?: string; sub?: string}> = ({text, sub}) => {
  const f = useCurrentFrame();
  if (!text) return null;
  const w = interpolate(f, [0, 14], [0, 100], {extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  return (
    <div style={{position: 'absolute', left: 80, top: 70}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
        <div style={{width: 14, height: 14, borderRadius: 7, background: NEWS.pink, boxShadow: `0 0 16px ${NEWS.pink}`, opacity: 0.5 + 0.5 * Math.sin(f / 4)}} />
        <div style={{fontFamily: mono, fontWeight: 700, fontSize: 26, color: NEWS.cyan, letterSpacing: 4, clipPath: `inset(0 ${100 - w}% 0 0)`}}>{text.toUpperCase()}</div>
      </div>
      {sub ? <div style={{fontFamily: grotesk, fontWeight: 700, fontSize: 64, color: NEWS.text, marginTop: 8, opacity: w / 100}}>{sub}</div> : null}
    </div>
  );
};

// ---------- real 3D globe: country texture drawn from Natural Earth, rotates to the story, pings + arcs
const useEarthTexture = (highlight: string[]) => useMemo(() => {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024;
  const g = c.getContext('2d')!;
  g.fillStyle = NK.deep; g.fillRect(0, 0, 2048, 1024);
  const proj = geoEquirectangular().fitSize([2048, 1024], {type: 'Sphere'} as any);
  const path = geoPath(proj, g);
  const feats = (feature(world as any, (world as any).objects.countries) as any).features;
  const hi = highlight.map((h) => h.toLowerCase());
  for (const f of feats) {
    g.beginPath(); path(f);
    const on = hi.includes(String(f.properties.name).toLowerCase());
    g.fillStyle = on ? NK.accent : NK.land; g.fill();
    g.strokeStyle = on ? '#fff' : NK.hi + '55'; g.lineWidth = on ? 2.5 : 1; g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [highlight.join('|')]);

const ll2v = (lon: number, lat: number, r = 1): THREE.Vector3 => {
  const phi = (90 - lat) * Math.PI / 180, th = (lon + 180) * Math.PI / 180;
  return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th));
};

const Globe: React.FC<{focus: [number, number]; highlight: string[]; pins: {at: [number, number]}[]; arcs: {from: [number, number]; to: [number, number]}[]}> = ({focus, highlight, pins, arcs}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const tex = useEarthTexture(highlight);
  const k = spring({frame: f, fps, config: {damping: 30, mass: 2}});
  // rotate so focus faces the camera
  const ry = interpolate(k, [0, 1], [-(focus[0] + 90) * Math.PI / 180 - 1.4, -(focus[0] + 90) * Math.PI / 180]) + f * 0.0015;
  const rx = (focus[1] * Math.PI / 180) * k;
  const z = interpolate(k, [0, 1], [4.6, 2.6]);
  return (
    <>
      <ambientLight intensity={0.55} />
      <directionalLight position={[3, 2, 4]} intensity={1.6} />
      <group position={[0, 0, -z + 2.6]} rotation={[rx, ry, 0]}>
        <mesh><sphereGeometry args={[1, 96, 96]} /><meshStandardMaterial map={tex} roughness={0.85} metalness={0.1} /></mesh>
        <mesh scale={1.035}><sphereGeometry args={[1, 64, 64]} /><meshBasicMaterial color={NK.hi} transparent opacity={0.07} side={THREE.BackSide} /></mesh>
        {pins.map((p, i) => {
          const v = ll2v(p.at[0], p.at[1], 1.01); const pulse = 1 + 0.6 * ((f / 20 + i * 0.3) % 1);
          return <group key={i} position={v}>
            <mesh><sphereGeometry args={[0.022, 16, 16]} /><meshBasicMaterial color="#ffd23e" /></mesh>
            <mesh scale={pulse}><sphereGeometry args={[0.04, 16, 16]} /><meshBasicMaterial color="#ffd23e" transparent opacity={0.5 * (2 - pulse)} /></mesh>
          </group>;
        })}
        {arcs.map((a, i) => {
          const A = ll2v(a.from[0], a.from[1], 1.01), B = ll2v(a.to[0], a.to[1], 1.01);
          const M = A.clone().add(B).multiplyScalar(0.5).normalize().multiplyScalar(1 + A.distanceTo(B) * 0.45);
          const curve = new THREE.QuadraticBezierCurve3(A, M, B);
          const prog = interpolate(f, [20 + i * 10, 60 + i * 10], [0.02, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
          const pts = curve.getPoints(80).slice(0, Math.max(2, Math.floor(80 * prog)));
          return <mesh key={i}><tubeGeometry args={[new THREE.CatmullRomCurve3(pts), 64, 0.006, 8, false]} /><meshBasicMaterial color={NK.accent} /></mesh>;
        })}
      </group>
    </>
  );
};

export const GlobeScene: React.FC<{focus?: [number, number]; highlight?: string[]; pins?: {at: [number, number]; label?: string}[];
  arcs?: {from: [number, number]; to: [number, number]}[]; kicker?: string; title?: string; len: number}> = (
  {focus = [0, 20], highlight = [], pins = [], arcs = [], kicker, title}) => {
  const {width, height} = useVideoConfig();
  return (
    <AbsoluteFill>
      <Grid />
      <ThreeCanvas width={width} height={height} camera={{fov: 40, position: [0.55, 0, 3.4]}}>
        <Globe focus={focus} highlight={highlight} pins={pins} arcs={arcs} />
      </ThreeCanvas>
      <Kicker text={kicker} sub={title} />
    </AbsoluteFill>
  );
};

// ---------- glitch title: RGB split + slice jitter, then settles
export const GlitchScene: React.FC<{text: string; sub?: string; len: number}> = ({text, sub}) => {
  const f = useCurrentFrame();
  const g = Math.max(0, 1 - f / 18) + (f % 47 < 3 ? 0.6 : 0);
  const slice = (i: number) => (random(`s${i}-${Math.floor(f / 2)}`) - 0.5) * 60 * g;
  const style: React.CSSProperties = {fontFamily: grotesk, fontWeight: 700, fontSize: 150, letterSpacing: -3, lineHeight: 1, textAlign: 'center', width: '100%'};
  return (
    <AbsoluteFill style={{justifyContent: 'center'}}>
      <Grid />
      <div style={{position: 'relative'}}>
        <div style={{...style, color: NEWS.cyan, position: 'absolute', transform: `translate(${-8 * g}px, ${3 * g}px)`, mixBlendMode: 'screen', opacity: g ? 0.9 : 0}}>{text}</div>
        <div style={{...style, color: NEWS.pink, position: 'absolute', transform: `translate(${8 * g}px, ${-3 * g}px)`, mixBlendMode: 'screen', opacity: g ? 0.9 : 0}}>{text}</div>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} style={{...style, color: NEWS.text, position: i ? 'absolute' : 'relative', top: 0, clipPath: `inset(${i * 25}% 0 ${75 - i * 25}% 0)`, transform: `translateX(${slice(i)}px)`}}>{text}</div>
        ))}
      </div>
      {sub ? <div style={{fontFamily: mono, fontSize: 34, color: NEWS.cyan, textAlign: 'center', marginTop: 40, letterSpacing: 3, opacity: interpolate(f, [12, 24], [0, 1], {extrapolateRight: 'clamp'})}}>{sub}</div> : null}
    </AbsoluteFill>
  );
};

// ---------- 3D headline wall: our own typeset cards (outlet named as text, no logos), flying through perspective
export const HeadlineWall: React.FC<{items: {outlet: string; headline: string; date?: string}[]; kicker?: string; len: number}> = ({items, kicker, len}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const camZ = interpolate(f, [0, len], [0, 600]);
  return (
    <AbsoluteFill style={{perspective: 1400, overflow: 'hidden'}}>
      <Grid />
      <AbsoluteFill style={{transformStyle: 'preserve-3d', transform: `translateZ(${camZ}px) rotateY(${interpolate(f, [0, len], [-10, 6])}deg)`}}>
        {items.map((it, i) => {
          const k = spring({frame: f - i * 8, fps, config: {damping: 15}});
          const x = (i % 2 ? 1 : -1) * (280 + 60 * (i % 3)), y = -170 + i * 150, z = -i * 260;
          return (
            <div key={i} style={{position: 'absolute', left: '50%', top: '50%', width: 760, padding: '26px 32px', background: 'rgba(13,22,48,0.92)',
              border: `1px solid ${i === 0 ? NEWS.pink : 'rgba(62,240,255,0.35)'}`, borderRadius: 14, boxShadow: `0 20px 60px rgba(0,0,0,0.6), 0 0 30px ${i === 0 ? NEWS.pink + '55' : 'transparent'}`,
              transform: `translate(-50%,-50%) translate3d(${x}px, ${y}px, ${z}px) rotateY(${(1 - k) * 70}deg)`, opacity: k}}>
              <div style={{fontFamily: mono, fontSize: 22, color: NEWS.cyan, letterSpacing: 3}}>{it.outlet.toUpperCase()}{it.date ? `  ·  ${it.date}` : ''}</div>
              <div style={{fontFamily: grotesk, fontWeight: 700, fontSize: 40, color: NEWS.text, marginTop: 10, lineHeight: 1.15}}>{it.headline}</div>
            </div>
          );
        })}
      </AbsoluteFill>
      <Kicker text={kicker || 'What the headlines say'} />
    </AbsoluteFill>
  );
};

// ---------- who-is-involved network: nodes pop in, links draw, the key link glows
export const NetworkScene: React.FC<{nodes: {id: string; label: string; img?: string; main?: boolean}[]; links: {a: string; b: string; label?: string; hot?: boolean}[]; kicker?: string; len: number}> = (
  {nodes, links, kicker}) => {
  const f = useCurrentFrame(); const {fps, width, height} = useVideoConfig();
  const pos = useMemo(() => {
    const m: Record<string, [number, number]> = {}; const others = nodes.filter((n) => !n.main);
    const mains = nodes.filter((n) => n.main); mains.forEach((n, i) => (m[n.id] = [width / 2 + (i - (mains.length - 1) / 2) * 420, height / 2 + 30]));
    others.forEach((n, i) => { const a = (i / others.length) * Math.PI * 2 - Math.PI / 2; m[n.id] = [width / 2 + Math.cos(a) * 560, height / 2 + 30 + Math.sin(a) * 300]; });
    return m;
  }, [nodes, width, height]);
  return (
    <AbsoluteFill>
      <Grid />
      <svg width={width} height={height} style={{position: 'absolute'}}>
        {links.map((l, i) => {
          const A = pos[l.a], B = pos[l.b]; if (!A || !B) return null;
          const p = interpolate(f, [10 + i * 6, 30 + i * 6], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
          const x2 = A[0] + (B[0] - A[0]) * p, y2 = A[1] + (B[1] - A[1]) * p;
          return <g key={i}>
            <line x1={A[0]} y1={A[1]} x2={x2} y2={y2} stroke={l.hot ? NEWS.pink : NEWS.cyan} strokeWidth={l.hot ? 5 : 2.5} strokeDasharray={l.hot ? undefined : '10 8'} strokeDashoffset={-f} opacity={0.9} />
            {l.label && p > 0.9 ? <text x={(A[0] + B[0]) / 2} y={(A[1] + B[1]) / 2 - 12} fill={NEWS.text} fontFamily={mono} fontSize={22} textAnchor="middle" paintOrder="stroke" stroke={NEWS.bg} strokeWidth={8}>{l.label}</text> : null}
          </g>;
        })}
      </svg>
      {nodes.map((n, i) => {
        const [x, y] = pos[n.id]; const k = spring({frame: f - i * 5, fps, config: {damping: 12}}); const s = n.main ? 190 : 140;
        return (
          <div key={n.id} style={{position: 'absolute', left: x - s / 2, top: y - s / 2, width: s, transform: `scale(${k})`, textAlign: 'center'}}>
            <div style={{width: s, height: s, borderRadius: '50%', border: `4px solid ${n.main ? NEWS.pink : NEWS.cyan}`, background: NEWS.panel, overflow: 'hidden',
              boxShadow: `0 0 30px ${n.main ? NEWS.pink : NEWS.cyan}66`, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
              {n.img ? <Img src={staticFile(n.img)} style={{width: '100%', height: '100%', objectFit: 'cover'}} /> :
                <div style={{fontFamily: grotesk, fontWeight: 700, fontSize: s / 3, color: NEWS.text}}>{n.label.includes(' ') ? n.label.split(' ').map((w) => w[0]).join('').slice(0, 3) : n.label.slice(0, 3).toUpperCase()}</div>}
            </div>
            <div style={{fontFamily: grotesk, fontWeight: 700, fontSize: 26, color: NEWS.text, marginTop: 10, whiteSpace: 'nowrap', marginLeft: -60, marginRight: -60}}>{n.label}</div>
          </div>
        );
      })}
      <Kicker text={kicker || "Who's involved"} />
    </AbsoluteFill>
  );
};

// ---------- 2.5D parallax: background photo + cut-out foreground move at different depths (fake camera dolly)
export const ParallaxScene: React.FC<{bg: string; fg?: string; kicker?: string; title?: string; tint?: string; len: number}> = ({bg, fg, kicker, title, tint, len}) => {
  const f = useCurrentFrame();
  const t = f / Math.max(1, len);
  return (
    <AbsoluteFill style={{overflow: 'hidden', background: '#000'}}>
      <AbsoluteFill style={{transform: `scale(${1.15 + 0.05 * t}) translateX(${interpolate(t, [0, 1], [20, -20])}px)`, filter: fg ? 'blur(3px) brightness(0.6)' : 'brightness(0.8)'}}>
        <Img src={staticFile(bg)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
      </AbsoluteFill>
      {tint ? <AbsoluteFill style={{background: tint, mixBlendMode: 'color', opacity: 0.35}} /> : null}
      {fg ? <AbsoluteFill style={{alignItems: 'center', justifyContent: 'flex-end', transform: `scale(${1 + 0.16 * t}) translateX(${interpolate(t, [0, 1], [-40, 40])}px)`}}>
        <Img src={staticFile(fg)} style={{height: '88%', objectFit: 'contain', filter: 'drop-shadow(0 30px 40px rgba(0,0,0,0.7))'}} />
      </AbsoluteFill> : null}
      <AbsoluteFill style={{background: 'linear-gradient(0deg, rgba(6,11,26,0.85) 0%, transparent 40%)'}} />
      <Kicker text={kicker} sub={title} />
    </AbsoluteFill>
  );
};

// ---------- live counter: a number racing up with a sparkline drawing behind it
export const CounterScene: React.FC<{value: number; prefix?: string; suffix?: string; label: string; series?: number[]; kicker?: string; len: number}> = (
  {value, prefix = '', suffix = '', label, series, kicker, len}) => {
  const f = useCurrentFrame(); const {width} = useVideoConfig();
  const p = interpolate(f, [5, Math.min(len - 10, 60)], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.exp)});
  const v = value * p;
  const s = series && series.length > 1 ? series : null;
  const max = s ? Math.max(...s) : 1, min = s ? Math.min(...s) : 0;
  const pts = s ? s.map((y, i) => `${120 + (i / (s.length - 1)) * (width - 240)},${860 - ((y - min) / (max - min || 1)) * 380}`).join(' ') : '';
  const fmtd = Math.abs(value) >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(1);
  return (
    <AbsoluteFill>
      <Grid />
      {s ? <svg width={width} height={1080} style={{position: 'absolute'}}>
        <polyline points={pts} fill="none" stroke={NEWS.cyan} strokeWidth={5} strokeDasharray={5000} strokeDashoffset={5000 * (1 - p)} opacity={0.8} />
      </svg> : null}
      <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center'}}>
        <div style={{fontFamily: grotesk, fontWeight: 700, fontSize: 220, color: NEWS.text, letterSpacing: -6, textShadow: `0 0 40px ${NEWS.cyan}55`}}>{prefix}{fmtd}{suffix}</div>
        <div style={{fontFamily: mono, fontSize: 36, color: NEWS.yellow, letterSpacing: 3, marginTop: 8}}>{label.toUpperCase()}</div>
      </AbsoluteFill>
      <Kicker text={kicker} />
    </AbsoluteFill>
  );
};
