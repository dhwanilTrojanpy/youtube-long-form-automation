// Space / science toolkit: parallax starfield, size-scale comparisons, animated orbit diagrams.
import React from 'react';
import {AbsoluteFill, interpolate, random, spring, useCurrentFrame, useVideoConfig, Easing} from 'remotion';
import {body, display} from './fonts';

export const Starfield: React.FC<{density?: number; speed?: number}> = ({density = 260, speed = 1}) => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  return (
    <AbsoluteFill style={{background: 'radial-gradient(ellipse at 30% 20%, #101a3a 0%, #05060d 60%)', overflow: 'hidden'}}>
      <AbsoluteFill style={{background: `radial-gradient(ellipse at ${60 + Math.sin(frame / 200) * 10}% 70%, rgba(124,80,255,0.16), rgba(0,0,0,0) 50%)`}} />
      {new Array(density).fill(0).map((_, i) => {
        const z = 0.2 + random(`z${i}`) * 0.8;
        const x = ((random(`x${i}`) * width - frame * speed * z * 0.6) % width + width) % width;
        const y = random(`y${i}`) * height;
        const tw = 0.5 + 0.5 * Math.sin(frame / (8 + random(`t${i}`) * 20) + i);
        const s = z * 2.6;
        return <div key={i} style={{position: 'absolute', left: x, top: y, width: s, height: s, borderRadius: s,
          background: random(`c${i}`) > 0.85 ? '#ffd9a8' : '#dfe9ff', opacity: 0.35 + 0.65 * tw * z, boxShadow: z > 0.8 ? '0 0 6px #fff' : undefined}} />;
      })}
    </AbsoluteFill>
  );
};

const fmt = (n: number) => n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)} million` : n.toLocaleString('en-US');

// Objects appear one by one, the camera pulls back so each new giant dwarfs the last.
export const ScaleScene: React.FC<{items: {label: string; size: number; color?: string}[]; unit?: string; title?: string; len: number}> = (
  {items, unit = 'km', title, len}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const per = Math.max(fps * 1.2, len / Math.max(1, items.length));
  const step = Math.min(items.length - 1, frame / per);
  const i0 = Math.floor(step), t = step - i0;
  const target = (k: number) => (height * 0.55) / items[Math.min(items.length - 1, k)].size;
  const sc = Math.exp(interpolate(Easing.inOut(Easing.cubic)(Math.min(1, t * 1.4)), [0, 1], [Math.log(target(i0)), Math.log(target(i0 + 1))]));
  let x = width * 0.12;
  return (
    <AbsoluteFill>
      <Starfield density={160} speed={0.3} />
      {items.map((it, k) => {
        const d = it.size * sc;
        const cx = x + d / 2; x += d + 30 * (d > 4 ? 1 : 0);
        const appear = spring({frame: frame - k * per, fps, config: {damping: 16}});
        if (appear <= 0.01) return null;
        return (
          <div key={k} style={{position: 'absolute', left: cx - d / 2, top: height * 0.55 - d / 2, width: d, height: d, borderRadius: '50%',
            background: `radial-gradient(circle at 35% 30%, rgba(255,255,255,0.5), ${it.color || '#7cf0ff'} 35%, #000c 100%)`, opacity: appear,
            boxShadow: `0 0 ${Math.min(80, d / 4)}px ${it.color || '#7cf0ff'}55`}}>
            {d > 30 ? <div style={{position: 'absolute', top: '100%', left: '50%', transform: 'translateX(-50%)', marginTop: 14, whiteSpace: 'nowrap',
              textAlign: 'center', fontFamily: body, color: '#fff'}}>
              <div style={{fontWeight: 800, fontSize: 30}}>{it.label}</div>
              <div style={{fontSize: 22, opacity: 0.75}}>{fmt(it.size)} {unit}</div>
            </div> : null}
          </div>
        );
      })}
      {title ? <div style={{position: 'absolute', top: 60, width: '100%', textAlign: 'center', fontFamily: display, fontSize: 80, color: '#fff', letterSpacing: 4}}>{title.toUpperCase()}</div> : null}
    </AbsoluteFill>
  );
};

export const OrbitScene: React.FC<{center?: string; bodies: {label: string; r: number; color?: string; period?: number}[]; title?: string; len: number}> = (
  {center = 'Sun', bodies, title, len}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const maxR = Math.max(...bodies.map((b) => b.r));
  const R = Math.min(width, height) * 0.42;
  const tilt = 0.42;
  return (
    <AbsoluteFill>
      <Starfield density={180} speed={0.2} />
      <svg width={width} height={height} style={{position: 'absolute'}}>
        {bodies.map((b, i) => {
          const rr = (b.r / maxR) * R;
          const draw = interpolate(frame, [i * 6, i * 6 + fps], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
          return <ellipse key={i} cx={width / 2} cy={height / 2} rx={rr} ry={rr * tilt} fill="none" stroke="rgba(124,240,255,0.35)" strokeWidth={2}
            strokeDasharray={`${draw * 4000} 4000`} />;
        })}
      </svg>
      <div style={{position: 'absolute', left: width / 2 - 45, top: height / 2 - 45, width: 90, height: 90, borderRadius: '50%',
        background: 'radial-gradient(circle, #fff6d0, #ffb43a 45%, #ff6a00 75%, #ff6a0000 100%)', boxShadow: '0 0 90px #ff9a2a'}} />
      <div style={{position: 'absolute', left: width / 2, top: height / 2 + 60, transform: 'translateX(-50%)', fontFamily: body, fontWeight: 800, color: '#ffd27a', fontSize: 26}}>{center}</div>
      {bodies.map((b, i) => {
        const rr = (b.r / maxR) * R;
        const per = (b.period || Math.pow(b.r, 1.5)) * fps * 4;
        const a = (frame / per) * Math.PI * 2 + i;
        const x = width / 2 + Math.cos(a) * rr, y = height / 2 + Math.sin(a) * rr * tilt;
        const k = spring({frame: frame - 10 - i * 6, fps, config: {damping: 14}});
        return (
          <div key={i} style={{position: 'absolute', left: x, top: y, transform: `translate(-50%,-50%) scale(${k})`, textAlign: 'center'}}>
            <div style={{width: 26, height: 26, borderRadius: '50%', margin: '0 auto', background: b.color || '#7cf0ff', boxShadow: `0 0 18px ${b.color || '#7cf0ff'}`}} />
            <div style={{fontFamily: body, fontWeight: 700, color: '#fff', fontSize: 24, marginTop: 6}}>{b.label}</div>
          </div>
        );
      })}
      {title ? <div style={{position: 'absolute', top: 60, width: '100%', textAlign: 'center', fontFamily: display, fontSize: 80, color: '#fff', letterSpacing: 4}}>{title.toUpperCase()}</div> : null}
      <div style={{display: 'none'}}>{len}</div>
    </AbsoluteFill>
  );
};
