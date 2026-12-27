import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig, Easing} from 'remotion';
import {evolvePath} from '@remotion/paths';
import {body, display, serif, GOLD} from './fonts';
import {Graphic} from './types';

const Panel: React.FC<{children: React.ReactNode; len: number}> = ({children, len}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame, fps, config: {damping: 18, stiffness: 110}});
  const out = interpolate(frame, [len - 12, len], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', opacity: Math.min(s, out)}}>
      <AbsoluteFill style={{background: 'rgba(5,6,10,0.55)'}} />
      <div style={{background: 'rgba(14,14,20,0.82)', border: `1px solid rgba(242,193,78,0.4)`, borderRadius: 22,
        padding: '48px 64px', boxShadow: '0 40px 90px rgba(0,0,0,0.6)', transform: `scale(${interpolate(s, [0, 1], [0.9, 1])})`}}>
        {children}
      </div>
    </AbsoluteFill>
  );
};

const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

const Counter: React.FC<{g: Graphic; len: number}> = ({g, len}) => {
  const frame = useCurrentFrame();
  const v = interpolate(frame, [8, Math.min(len - 20, 60)], [g.from ?? 0, g.to ?? 100],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  return (
    <Panel len={len}>
      <div style={{fontFamily: body, color: '#cfc6b4', fontSize: 30, letterSpacing: 6, textAlign: 'center'}}>{(g.label || '').toUpperCase()}</div>
      <div style={{fontFamily: display, color: GOLD, fontSize: 200, lineHeight: 1, textAlign: 'center',
        textShadow: '0 0 40px rgba(242,193,78,0.35)'}}>{g.prefix || ''}{fmt(v)}{g.suffix || ''}</div>
      {g.note ? <div style={{fontFamily: body, color: '#fff', fontSize: 28, textAlign: 'center', opacity: 0.85}}>{g.note}</div> : null}
    </Panel>
  );
};

const Chart: React.FC<{g: Graphic; len: number}> = ({g, len}) => {
  const frame = useCurrentFrame();
  const W = 1100, H = 460;
  const pts: number[] = g.points || [];
  const max = Math.max(...pts, 1);
  const xy = pts.map((p, i) => [90 + (i * (W - 180)) / Math.max(1, pts.length - 1), H - 40 - (p / max) * (H - 100)]);
  const d = xy.map(([x, y], i) => `${i ? 'L' : 'M'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const prog = interpolate(frame, [10, Math.min(len - 24, 80)], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic)});
  const ev = evolvePath(prog, d);
  const shown = Math.min(xy.length - 1, Math.floor(prog * (xy.length - 1) + 0.0001));
  const crash = (g.points || []).length > 1 && pts[pts.length - 1] < max * 0.5;
  return (
    <Panel len={len}>
      <div style={{fontFamily: serif, fontWeight: 700, color: '#fff', fontSize: 44, marginBottom: 12}}>{g.title}</div>
      <svg width={W} height={H}>
        {[0.25, 0.5, 0.75, 1].map((k) => <line key={k} x1={40} x2={W - 40} y1={H - 40 - k * (H - 100)} y2={H - 40 - k * (H - 100)}
          stroke="rgba(255,255,255,0.08)" />)}
        <path d={d} fill="none" stroke={crash && prog > 0.8 ? '#e5534b' : GOLD} strokeWidth={7} strokeLinecap="round"
          strokeLinejoin="round" strokeDasharray={ev.strokeDasharray} strokeDashoffset={ev.strokeDashoffset} />
        {xy.slice(0, shown + 1).map(([x, y], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r={9} fill="#fff" />
            <text x={x} y={y - 22} fill="#fff" fontSize={26} fontFamily={body} fontWeight={700} textAnchor="middle">
              {g.valueLabels?.[i] ?? fmt(pts[i])}</text>
            <text x={x} y={H - 6} fill="#cfc6b4" fontSize={22} fontFamily={body} textAnchor="middle">{g.labels?.[i] ?? ''}</text>
          </g>
        ))}
      </svg>
    </Panel>
  );
};

const Timeline: React.FC<{g: Graphic; len: number}> = ({g, len}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const ev: [string, string][] = g.events || [];
  const W = 1400;
  const line = interpolate(frame, [6, 30], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <Panel len={len}>
      {g.title ? <div style={{fontFamily: serif, fontWeight: 700, color: '#fff', fontSize: 44, marginBottom: 30, textAlign: 'center'}}>{g.title}</div> : null}
      <div style={{position: 'relative', width: W, height: 220}}>
        <div style={{position: 'absolute', top: 100, left: 0, height: 4, width: W * line, background: GOLD}} />
        {ev.map(([year, label], i) => {
          const x = (i + 0.5) * (W / ev.length);
          const s = spring({frame: frame - 18 - i * 10, fps, config: {damping: 12, stiffness: 150}});
          return (
            <div key={i} style={{position: 'absolute', left: x - 130, width: 260, textAlign: 'center', opacity: s,
              transform: `translateY(${(1 - s) * 30}px)`}}>
              <div style={{fontFamily: display, fontSize: 64, color: GOLD, height: 80}}>{year}</div>
              <div style={{width: 22, height: 22, borderRadius: 11, background: '#fff', margin: '0 auto', marginTop: 9}} />
              <div style={{fontFamily: body, fontWeight: 700, fontSize: 26, color: '#fff', marginTop: 16}}>{label}</div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
};

const Quote: React.FC<{g: Graphic; len: number}> = ({g, len}) => {
  const frame = useCurrentFrame();
  const words = String(g.text || '').split(' ');
  return (
    <Panel len={len}>
      <div style={{fontFamily: serif, fontWeight: 700, fontSize: 60, color: '#fff', maxWidth: 1300, lineHeight: 1.25, textAlign: 'center'}}>
        <span style={{color: GOLD}}>“</span>
        {words.map((w, i) => <span key={i} style={{opacity: interpolate(frame, [6 + i * 2, 12 + i * 2], [0, 1],
          {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>{w} </span>)}
        <span style={{color: GOLD}}>”</span>
      </div>
      {g.author ? <div style={{fontFamily: body, fontSize: 30, color: GOLD, textAlign: 'center', marginTop: 24}}>— {g.author}</div> : null}
    </Panel>
  );
};

export const GraphicView: React.FC<{g: Graphic; len: number}> = ({g, len}) => {
  if (g.type === 'counter') return <Counter g={g} len={len} />;
  if (g.type === 'chart') return <Chart g={g} len={len} />;
  if (g.type === 'timeline') return <Timeline g={g} len={len} />;
  if (g.type === 'quote') return <Quote g={g} len={len} />;
  return null;
};
