// Motion-graphics board for news explainers: every number or thing the narrator says appears on screen on its word,
// drawn in code (no photos). A scene is a list of elements; element k appears at frame at[k] (the cue word).
// Design rules follow the open-source "motion-explainer" skill (MIT): word-synced beats, nothing moves linearly,
// no pops, one new block at a time, the active block is the focus and the rest dim, gentle camera drift.
import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig, Easing} from 'remotion';
import {noise2D} from '@remotion/noise';
import {NK} from './BrandOptions';
import {body, display, mono} from './fonts';

const C = {extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const};
const INK = NK.ink, HI = NK.hi, AMB = NK.accent, TEAL = NK.c3, SOFT = NK.soft, PANEL = NK.panel, BG = NK.bg, DEEP = NK.deep;
const col = (c?: string) => (c === 'amber' ? AMB : c === 'teal' ? TEAL : c === 'ink' ? INK : c === 'soft' ? SOFT : HI);
const ease = Easing.bezier(0.2, 0.8, 0.2, 1);
const fmt = (v: number, d = 0) => v.toLocaleString('en-US', {minimumFractionDigits: d, maximumFractionDigits: d});

export type El = {
  t: 'num' | 'bars' | 'dots' | 'ring' | 'grade' | 'step' | 'text' | 'vs' | 'peaks' | 'cal' | 'flow' | 'icon' | 'range' | 'stack';
  cue?: string; color?: string; label?: string; sub?: string; w?: number;
  [k: string]: any;
};

// ---------------------------------------------------------------- small drawn icons (stroke style, one weight)
export const Icon: React.FC<{name: string; size: number; color?: string; f?: number}> = ({name, size, color = INK, f = 0}) => {
  const p = {stroke: color, strokeWidth: 5, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const};
  const wob = Math.sin(f / 14) * 2;
  let g: React.ReactNode = null;
  if (name === 'ticket') g = <><path d="M 14 34 L 86 34 L 86 46 A 6 6 0 0 0 86 58 L 86 70 L 14 70 L 14 58 A 6 6 0 0 0 14 46 Z" {...p} /><path d="M 62 38 L 62 66" {...p} strokeDasharray="4 7" /><path d="M 26 46 L 50 46 M 26 58 L 44 58" {...p} /></>;
  else if (name === 'person') g = <><circle cx={50} cy={30} r={13} {...p} /><path d="M 24 84 Q 24 54 50 54 Q 76 54 76 84" {...p} /></>;
  else if (name === 'popcorn') g = <><path d="M 28 46 L 36 88 L 64 88 L 72 46 Z" {...p} /><path d="M 40 46 L 44 88 M 60 46 L 56 88" {...p} /><circle cx={36} cy={36} r={9} {...p} /><circle cx={52} cy={28 + wob} r={10} {...p} /><circle cx={66} cy={37} r={9} {...p} /></>;
  else if (name === 'screen') g = <><path d="M 12 24 Q 50 14 88 24 L 88 62 Q 50 52 12 62 Z" {...p} /><path d="M 22 78 L 78 78 M 30 88 L 70 88" {...p} /></>;
  else if (name === 'dollar') g = <><circle cx={50} cy={50} r={36} {...p} /><path d="M 60 38 Q 50 30 42 37 Q 36 46 50 50 Q 64 54 58 63 Q 50 70 40 62 M 50 26 L 50 74" {...p} /></>;
  else if (name === 'globe') g = <><circle cx={50} cy={50} r={36} {...p} /><ellipse cx={50} cy={50} rx={16} ry={36} {...p} /><path d="M 14 50 L 86 50 M 20 32 L 80 32 M 20 68 L 80 68" {...p} /></>;
  else if (name === 'film') g = <><circle cx={50} cy={50} r={36} {...p} /><circle cx={50} cy={50} r={6} {...p} />{[0, 1, 2, 3, 4].map((k) => <circle key={k} cx={50 + 20 * Math.cos(k * 1.2566 + f / 30)} cy={50 + 20 * Math.sin(k * 1.2566 + f / 30)} r={7} {...p} />)}</>;
  else if (name === 'star') g = <path d="M 50 12 L 61 38 L 89 40 L 67 58 L 74 86 L 50 70 L 26 86 L 33 58 L 11 40 L 39 38 Z" {...p} />;
  else if (name === 'critic') g = <><path d="M 22 22 L 78 22 L 78 78 L 22 78 Z" {...p} /><path d="M 34 40 L 66 40 M 34 52 L 66 52 M 34 64 L 52 64" {...p} /></>;
  else if (name === 'up') g = <path d="M 18 76 L 42 50 L 56 62 L 84 26 M 64 26 L 84 26 L 84 46" {...p} />;
  else if (name === 'down') g = <path d="M 18 26 L 42 52 L 56 40 L 84 76 M 64 76 L 84 76 L 84 56" {...p} />;
  else if (name === 'question') g = <><path d="M 36 36 Q 36 20 50 20 Q 66 20 66 36 Q 66 46 50 54 L 50 64" {...p} /><circle cx={50} cy={80} r={3} {...p} /></>;
  else if (name === 'cinema') g = <><path d="M 14 86 L 14 40 L 50 18 L 86 40 L 86 86 Z" {...p} /><path d="M 30 52 L 70 52 L 70 68 L 30 68 Z M 42 86 L 42 76 L 58 76 L 58 86" {...p} /></>;
  else if (name === 'chat') g = <><path d="M 16 24 L 84 24 L 84 66 L 50 66 L 32 82 L 32 66 L 16 66 Z" {...p} /><path d="M 32 40 L 68 40 M 32 52 L 56 52" {...p} /></>;
  else if (name === 'doc') g = <><path d="M 26 12 L 62 12 L 78 28 L 78 88 L 26 88 Z M 62 12 L 62 28 L 78 28" {...p} /><path d="M 36 46 L 68 46 M 36 58 L 68 58 M 36 70 L 56 70" {...p} /></>;
  else if (name === 'clock') g = <><circle cx={50} cy={50} r={36} {...p} /><path d={`M 50 50 L 50 28 M 50 50 L ${50 + 16 * Math.cos(f / 20)} ${50 + 16 * Math.sin(f / 20)}`} {...p} /></>;
  else g = <circle cx={50} cy={50} r={30} {...p} />;
  return <svg width={size} height={size} viewBox="0 0 100 100">{g}</svg>;
};

// ---------------------------------------------------------------- elements. lf = frames since this element appeared.
const Label: React.FC<{el: El; size?: number}> = ({el, size = 34}) => (
  <>{el.label ? <div style={{fontFamily: body, fontWeight: 800, fontSize: size, color: INK, textAlign: 'center', lineHeight: 1.15, marginTop: 14, maxWidth: 760}}>{el.label}</div> : null}
    {el.sub ? <div style={{fontFamily: mono, fontWeight: 500, fontSize: size * 0.62, color: SOFT, textAlign: 'center', marginTop: 8, maxWidth: 760}}>{el.sub}</div> : null}</>
);

const Num: React.FC<{el: El; lf: number; big: number; w: number}> = ({el, lf, big: big0, w}) => {
  const chars = `${el.prefix || ''}${el.display || fmt(el.value, el.decimals || 0)}${el.suffix || ''}`.length;
  const big = Math.min(big0, (w * 0.98) / (chars * 0.46));
  const k = interpolate(lf, [2, 30], [0, 1], {...C, easing: ease});
  const from = el.from ?? 0;
  const v = from + (el.value - from) * k;
  const pop = 1 + 0.08 * Math.max(0, Math.sin(Math.min(1, Math.max(0, (lf - 28) / 10)) * Math.PI));
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
      {el.icon ? <div style={{marginBottom: 6}}><Icon name={el.icon} size={big * 0.55} color={col(el.color)} f={lf} /></div> : null}
      <div style={{fontFamily: display, fontSize: big, lineHeight: 0.95, color: col(el.color), transform: `scale(${pop})`, letterSpacing: 2, whiteSpace: 'nowrap', textShadow: `0 0 40px ${col(el.color)}55`}}>
        {el.prefix || ''}{el.display && k > 0.98 ? el.display : fmt(v, el.decimals || 0)}{el.suffix || ''}</div>
      <Label el={el} />
    </div>
  );
};

const Bars: React.FC<{el: El; lf: number; w: number}> = ({el, lf, w}) => {
  const items: any[] = el.items || [];
  const max = Math.max(...items.map((i) => i.value));
  const rowH = Math.min(w < 700 ? 110 : 96, 420 / items.length);
  return (
    <div style={{width: w}}>
      {el.label ? <div style={{fontFamily: body, fontWeight: 800, fontSize: 32, color: INK, marginBottom: 16}}>{el.label}</div> : null}
      {items.map((it, k) => {
        const start = it.at != null ? it.at : k * (el.stagger ?? 16);
        const g = interpolate(lf, [start, start + 26], [0, 1], {...C, easing: ease});
        const c = it.hot ? HI : it.color ? col(it.color) : k % 2 ? TEAL : AMB;
        return (
          <div key={k} style={{display: 'flex', alignItems: 'center', height: rowH, opacity: interpolate(lf, [start - 4, start + 6], [0, 1], C)}}>
            <div style={{width: w * 0.36, fontFamily: body, fontWeight: 700, fontSize: Math.min(w < 700 ? 22 : 28, rowH * 0.3), color: INK, lineHeight: 1.1, paddingRight: 16, textAlign: 'right'}}>{it.label}</div>
            <div style={{flex: 1, position: 'relative', height: rowH * 0.56}}>
              <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: `${(it.value / max) * 78 * g}%`, background: c, borderRadius: 8, boxShadow: it.hot ? `0 0 30px ${c}88` : undefined}} />
              <div style={{position: 'absolute', left: `calc(${(it.value / max) * 78 * g}% + 14px)`, top: '50%', transform: 'translateY(-50%)', fontFamily: display, fontSize: Math.min(rowH * 0.5, w < 700 ? 40 : 60), color: INK, whiteSpace: 'nowrap'}}>
                {g > 0.97 && it.display ? it.display : `${el.prefix || ''}${fmt(it.value * g, el.decimals || 0)}${el.unit || ''}`}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

const Dots: React.FC<{el: El; lf: number; w: number}> = ({el, lf, w}) => {
  const total = el.total || 10, cols = el.cols || (w < 700 ? 5 : Math.min(total, 10)), size = Math.min(96, (w - 20) / cols - 10);
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
      <div style={{display: 'grid', gridTemplateColumns: `repeat(${cols}, ${size}px)`, gap: 10}}>
        {Array.from({length: total}, (_, k) => {
          const on = k < el.lit;
          const s = spring({frame: lf - k * 2, fps: 30, config: {damping: 12, stiffness: 180}});
          const lit = interpolate(lf, [18 + k * 3, 26 + k * 3], [0, 1], C);
          return <div key={k} style={{transform: `scale(${s})`, opacity: on ? 1 : 0.3 + 0.7 * (1 - Math.min(1, lf / 30))}}>
            <Icon name={el.icon || 'person'} size={size} color={on && lit > 0.5 ? col(el.color) : SOFT} f={lf + k * 9} /></div>;
        })}
      </div>
      <Label el={el} />
    </div>
  );
};

const Ring: React.FC<{el: El; lf: number; big: number}> = ({el, lf, big}) => {
  const k = interpolate(lf, [2, 34], [0, 1], {...C, easing: ease});
  const R = big * 0.42, L = 2 * Math.PI * R, pct = el.pct * k;
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
      <div style={{position: 'relative', width: big, height: big}}>
        <svg width={big} height={big} style={{transform: 'rotate(-90deg)'}}>
          <circle cx={big / 2} cy={big / 2} r={R} stroke={PANEL} strokeWidth={big * 0.11} fill="none" />
          <circle cx={big / 2} cy={big / 2} r={R} stroke={col(el.color)} strokeWidth={big * 0.11} fill="none" strokeLinecap="round" strokeDasharray={`${(L * pct) / 100} ${L}`} />
        </svg>
        <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: display, fontSize: big * 0.3, color: INK}}>{el.display && k > 0.98 ? el.display : `${Math.round(pct)}%`}</div>
      </div>
      <Label el={el} />
    </div>
  );
};

const Grade: React.FC<{el: El; lf: number; big: number}> = ({el, lf, big}) => {
  const s = spring({frame: lf - 4, fps: 30, config: {damping: 8, stiffness: 190}});
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 26}}>
        {(el.prev || []).map((p: string, k: number) => <div key={k} style={{width: big * 0.5, height: big * 0.5, borderRadius: 18, border: `4px solid ${SOFT}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: display, fontSize: big * 0.34, color: SOFT,
          opacity: interpolate(lf, [k * 5, k * 5 + 8], [0, 0.8], C)}}>{p}</div>)}
        <div style={{width: big, height: big, borderRadius: 30, border: `10px solid ${col(el.color)}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: display, fontSize: big * 0.78, color: col(el.color),
          transform: `scale(${interpolate(s, [0, 1], [2.4, 1])}) rotate(${interpolate(s, [0, 1], [-18, -5])}deg)`, opacity: Math.min(1, s * 2), background: `${col(el.color)}18`, boxShadow: `0 0 50px ${col(el.color)}55`}}>{el.text}</div>
      </div>
      <Label el={el} />
    </div>
  );
};

const Step: React.FC<{el: El; lf: number; w: number}> = ({el, lf, w}) => {
  const s = spring({frame: lf, fps: 30, config: {damping: 14, stiffness: 150}});
  return (
    <div style={{width: w, display: 'flex', alignItems: 'center', gap: w < 700 ? 16 : 26, background: PANEL, borderRadius: 22, padding: w < 700 ? '16px 20px' : '22px 30px', borderLeft: `12px solid ${col(el.color)}`, transform: `translateX(${(1 - s) * -80}px)`, boxShadow: '0 16px 40px rgba(0,0,0,0.4)'}}>
      {el.n != null ? <div style={{fontFamily: display, fontSize: w < 700 ? 70 : 92, color: col(el.color), lineHeight: 0.9, minWidth: 44, textAlign: 'center'}}>{el.n}</div> : null}
      {el.icon ? <div style={{flexShrink: 0}}><Icon name={el.icon} size={w < 700 ? 66 : 92} color={INK} f={lf} /></div> : null}
      <div><div style={{fontFamily: body, fontWeight: 800, fontSize: w < 700 ? 32 : 40, color: INK, lineHeight: 1.15}}>{el.text}</div>
        {el.sub ? <div style={{fontFamily: mono, fontSize: 24, color: SOFT, marginTop: 6}}>{el.sub}</div> : null}</div>
    </div>
  );
};

const Text: React.FC<{el: El; lf: number; w: number}> = ({el, lf, w}) => {
  const words = String(el.text).split(' ');
  const size = el.size || (el.text.length > 40 ? 84 : 112);
  return (
    <div style={{maxWidth: w, textAlign: 'center'}}>
      {el.icon ? <div style={{marginBottom: 10, opacity: interpolate(lf, [0, 10], [0, 1], C)}}><Icon name={el.icon} size={150} color={col(el.color)} f={lf} /></div> : null}
      <div style={{display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: `4px ${size * 0.24}px`}}>
        {words.map((wd, k) => {
          const s = spring({frame: lf - k * 3, fps: 30, config: {damping: 13, stiffness: 170}});
          const hot = wd.startsWith('*');
          return <span key={k} style={{display: 'inline-block', overflow: 'hidden', paddingBottom: 6}}><span style={{display: 'inline-block', fontFamily: display, fontSize: size, lineHeight: 1, letterSpacing: 2, color: hot ? col(el.color) : INK,
            transform: `translateY(${(1 - s) * 105}%)`}}>{wd.replace(/\*/g, '')}</span></span>;
        })}
      </div>
      {el.sub ? <div style={{fontFamily: body, fontWeight: 700, fontSize: 34, color: SOFT, marginTop: 14, opacity: interpolate(lf, [words.length * 3 + 6, words.length * 3 + 18], [0, 1], C)}}>{el.sub}</div> : null}
    </div>
  );
};

// two blocks whose AREA shows the size of each value; the verdict lands last
const Vs: React.FC<{el: El; lf: number; w: number}> = ({el, lf, w}) => {
  const max = Math.max(el.a.value, el.b.value), H = 300;
  const blk = (x: any, k: number, c: string) => {
    const g = interpolate(lf, [k * 18 + 2, k * 18 + 30], [0, 1], {...C, easing: ease});
    return (
      <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', width: w * 0.4}}>
        <div style={{height: H, display: 'flex', alignItems: 'flex-end'}}>
          <div style={{width: w * 0.24, height: (x.value / max) * H * g, background: c, borderRadius: '14px 14px 0 0', position: 'relative', boxShadow: `0 0 40px ${c}55`}}>
            <div style={{position: 'absolute', top: -74, left: -80, right: -80, textAlign: 'center', fontFamily: display, fontSize: 68, color: INK, whiteSpace: 'nowrap', opacity: g}}>{g > 0.97 && x.display ? x.display : `${el.prefix || ''}${fmt(x.value * g, el.decimals || 0)}${el.unit || ''}`}</div>
          </div>
        </div>
        <div style={{width: '100%', height: 5, background: SOFT, opacity: 0.6}} />
        <div style={{fontFamily: body, fontWeight: 800, fontSize: 30, color: INK, marginTop: 12, textAlign: 'center', opacity: interpolate(lf, [k * 18, k * 18 + 10], [0, 1], C)}}>{x.label}</div>
      </div>
    );
  };
  const v = spring({frame: lf - (el.verdictAt ?? 52), fps: 30, config: {damping: 11, stiffness: 170}});
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
      <div style={{display: 'flex', gap: w * 0.06, alignItems: 'flex-end'}}>{blk(el.a, 0, el.a.hot ? HI : TEAL)}{blk(el.b, 1, el.b.hot ? HI : AMB)}</div>
      {el.verdict ? <div style={{marginTop: 22, fontFamily: body, fontWeight: 800, fontSize: 38, color: BG, background: AMB, padding: '8px 26px', borderRadius: 14, transform: `scale(${v})`, opacity: v}}>{el.verdict}</div> : null}
    </div>
  );
};

// "higher peaks, lower ground": spikes rise while the baseline sinks
const Peaks: React.FC<{el: El; lf: number; w: number}> = ({el, lf, w}) => {
  const H = 380, n = 44;
  const k = interpolate(lf, [10, 90], [0, 1], {...C, easing: Easing.inOut(Easing.cubic)});
  const pts = Array.from({length: n}, (_, i) => {
    const x = (i / (n - 1)) * w, t = i / (n - 1);
    const ground = 150 - 90 * t * k + noise2D('g', i / 3, 0) * 14;
    const spikes = [0.18, 0.47, 0.78, 0.93].reduce((a, c, j) => a + Math.exp(-Math.pow((t - c) / 0.018, 2)) * (70 + j * 62 * k), 0);
    return [x, H - 30 - ground - spikes];
  });
  const show = interpolate(lf, [0, 40], [0, 1], C);
  const d = pts.filter((_, i) => i / n <= show).map((p, i) => `${i ? 'L' : 'M'} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
      <svg width={w} height={H}>
        <line x1={0} y1={H - 30} x2={w} y2={H - 30} stroke={SOFT} strokeWidth={3} opacity={0.5} />
        <path d={`${d} L ${show * w} ${H - 30} L 0 ${H - 30} Z`} fill={`${HI}33`} /><path d={d} stroke={HI} strokeWidth={7} fill="none" strokeLinejoin="round" />
        <text x={w * 0.93} y={54} textAnchor="end" fontFamily={body} fontWeight={800} fontSize={30} fill={AMB} opacity={k}>{el.top || 'record openings'}</text>
        <text x={w * 0.6} y={H - 46} textAnchor="middle" fontFamily={body} fontWeight={800} fontSize={30} fill={TEAL} opacity={k}>{el.bottom || 'ordinary weeks'}</text>
      </svg>
      <Label el={el} />
    </div>
  );
};

const Cal: React.FC<{el: El; lf: number}> = ({el, lf}) => {
  const days: number[] = el.days || [], hot: number[] = el.hot || [];
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
      <div style={{background: PANEL, borderRadius: 24, overflow: 'hidden', boxShadow: '0 20px 50px rgba(0,0,0,0.45)'}}>
        <div style={{background: HI, color: BG, fontFamily: display, fontSize: 50, textAlign: 'center', padding: '6px 60px', letterSpacing: 4}}>{el.month}</div>
        <div style={{display: 'flex', gap: 12, padding: 22}}>
          {days.map((dd, k) => {
            const on = hot.includes(dd), s = spring({frame: lf - k * 3, fps: 30, config: {damping: 13}});
            const ring = on ? spring({frame: lf - 22 - hot.indexOf(dd) * 6, fps: 30, config: {damping: 9, stiffness: 180}}) : 0;
            return <div key={k} style={{width: 92, height: 92, borderRadius: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: display, fontSize: 54, color: on ? BG : SOFT,
              background: on ? `rgba(255,209,102,${ring})` : 'transparent', border: `3px solid ${on ? AMB : SOFT}55`, transform: `scale(${s * (1 + 0.12 * ring)})`}}>{dd}</div>;
          })}
        </div>
      </div>
      <Label el={el} />
    </div>
  );
};

const Flow: React.FC<{el: El; lf: number; w: number}> = ({el, lf, w}) => {
  const nodes: any[] = el.nodes || [];
  const bw = Math.min(330, (w - (nodes.length - 1) * 80) / nodes.length);
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
      <div style={{display: 'flex', alignItems: 'center'}}>
        {nodes.map((nd, k) => {
          const st = nd.at ?? k * 24;
          const s = spring({frame: lf - st, fps: 30, config: {damping: 13, stiffness: 160}});
          const ar = interpolate(lf, [st - 14, st], [0, 1], {...C, easing: ease});
          return (
            <React.Fragment key={k}>
              {k ? <svg width={80} height={60}><path d={`M 6 30 L ${6 + 56 * ar} 30`} stroke={AMB} strokeWidth={6} strokeLinecap="round" /><path d="M 54 16 L 70 30 L 54 44" stroke={AMB} strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={ar > 0.9 ? 1 : 0} /></svg> : null}
              <div style={{width: bw, minHeight: 190, background: PANEL, border: `4px solid ${nd.hot ? HI : SOFT}`, borderRadius: 22, padding: 18, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                transform: `scale(${0.7 + 0.3 * s})`, opacity: s, boxShadow: nd.hot ? `0 0 40px ${HI}55` : undefined}}>
                {nd.icon ? <Icon name={nd.icon} size={84} color={nd.hot ? HI : INK} f={lf} /> : null}
                {nd.big ? <div style={{fontFamily: display, fontSize: 70, color: nd.hot ? HI : AMB, lineHeight: 1}}>{nd.big}</div> : null}
                <div style={{fontFamily: body, fontWeight: 800, fontSize: 28, color: INK, textAlign: 'center', lineHeight: 1.15, marginTop: 6}}>{nd.label}</div>
              </div>
            </React.Fragment>
          );
        })}
      </div>
      <Label el={el} />
    </div>
  );
};

// a full amount with a highlighted range inside it (what the studio keeps)
const Range: React.FC<{el: El; lf: number; w: number}> = ({el, lf, w}) => {
  const g = interpolate(lf, [2, 28], [0, 1], {...C, easing: ease});
  const r = interpolate(lf, [el.rangeAt ?? 40, (el.rangeAt ?? 40) + 26], [0, 1], {...C, easing: ease});
  const W = w * 0.9, lo = el.lo / el.total, hi = el.hi / el.total;
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
      <div style={{position: 'relative', width: W, height: 230}}>
        <div style={{position: 'absolute', left: 0, top: 70, height: 90, width: W * g, background: PANEL, border: `4px solid ${SOFT}`, borderRadius: 14}} />
        <div style={{position: 'absolute', left: 0, top: 70, height: 90, width: W * lo * r, background: HI, borderRadius: '14px 0 0 14px'}} />
        <div style={{position: 'absolute', left: W * lo * r, top: 70, height: 90, width: W * (hi - lo) * r, background: `repeating-linear-gradient(45deg, ${HI}, ${HI} 12px, ${AMB} 12px, ${AMB} 24px)`}} />
        <div style={{position: 'absolute', right: W * (1 - g), top: 4, fontFamily: display, fontSize: 56, color: SOFT, opacity: g, whiteSpace: 'nowrap', transform: 'translateX(0)'}}>{el.totalLabel}</div>
        <div style={{position: 'absolute', left: 0, top: 172, fontFamily: display, fontSize: 56, color: HI, opacity: r, whiteSpace: 'nowrap'}}>{el.rangeLabel}</div>
      </div>
      <Label el={el} />
    </div>
  );
};

// icons falling into a pile, with a count (people, tickets)
const Stack: React.FC<{el: El; lf: number; w: number}> = ({el, lf, w}) => {
  const n = el.count || 12, cols = el.cols || 6, size = Math.min(84, w / cols - 8);
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
      <div style={{display: 'grid', gridTemplateColumns: `repeat(${cols}, ${size}px)`, gap: 8}}>
        {Array.from({length: n}, (_, k) => {
          const s = spring({frame: lf - k * 2, fps: 30, config: {damping: 11, stiffness: 150}});
          const gone = el.gone && k >= n - el.gone ? interpolate(lf, [el.goneAt ?? 50, (el.goneAt ?? 50) + 16], [0, 1], C) : 0;
          return <div key={k} style={{transform: `translateY(${(1 - s) * -120}px)`, opacity: s * (1 - gone * 0.8)}}><Icon name={el.icon || 'person'} size={size} color={gone > 0.5 ? SOFT : col(el.color)} f={lf + k * 5} /></div>;
        })}
      </div>
      <Label el={el} />
    </div>
  );
};

const View: React.FC<{el: El; lf: number; w: number; h: number}> = ({el, lf, w, h}) => {
  const big = Math.min(w * 0.5, h * 0.52);
  switch (el.t) {
    case 'num': return <Num el={el} lf={lf} w={w} big={el.size || Math.min(300, big)} />;
    case 'bars': return <Bars el={el} lf={lf} w={w} />;
    case 'dots': return <Dots el={el} lf={lf} w={w} />;
    case 'ring': return <Ring el={el} lf={lf} big={Math.min(330, big)} />;
    case 'grade': return <Grade el={el} lf={lf} big={Math.min(250, big)} />;
    case 'step': return <Step el={el} lf={lf} w={w} />;
    case 'vs': return <Vs el={el} lf={lf} w={w} />;
    case 'peaks': return <Peaks el={el} lf={lf} w={w} />;
    case 'cal': return <Cal el={el} lf={lf} />;
    case 'flow': return <Flow el={el} lf={lf} w={w} />;
    case 'range': return <Range el={el} lf={lf} w={w} />;
    case 'stack': return <Stack el={el} lf={lf} w={w} />;
    case 'icon': return <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}><Icon name={el.name} size={Math.min(260, big)} color={col(el.color)} f={lf} /><Label el={el} /></div>;
    default: return <Text el={el} lf={lf} w={w} />;
  }
};

// ---------------------------------------------------------------- the board
export const BoardScene: React.FC<{len: number; els: El[]; title?: string; kicker?: string; layout?: 'row' | 'col' | 'grid' | 'one'; at?: number[]; width?: number; pad?: number; center?: boolean}> = ({len, els, title, kicker, layout, at, width, pad = 0, center}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const n = els.length;
  const starts = at && at.length === n ? at : els.map((_, k) => (k * len) / n);
  let active = 0;
  for (let k = 0; k < n; k++) if (f >= starts[k]) active = k;
  const mode = layout || (n === 1 ? 'one' : els.every((e) => e.t === 'step') ? 'col' : n <= 3 ? 'row' : 'grid');
  const W = width || 1760, H = (title ? 700 : 780) - pad, top = (title ? 190 : 110) + pad;
  const cols = mode === 'col' ? 1 : mode === 'one' ? 1 : mode === 'row' ? n : Math.ceil(n / 2);
  const rows = mode === 'col' ? n : mode === 'one' ? 1 : mode === 'row' ? 1 : 2;
  const cw = W / cols, ch = H / rows;
  const drift = 1 + 0.045 * (f / len);
  const tIn = spring({frame: f, fps, config: {damping: 16}});
  return (
    <AbsoluteFill style={{background: BG, overflow: 'hidden'}}>
      {/* living background: slow light, drifting dot grid, accent bar */}
      <AbsoluteFill style={{background: `radial-gradient(circle at ${50 + noise2D('bx', f / 160, 0) * 22}% ${42 + noise2D('by', 0, f / 160) * 16}%, ${PANEL}, ${BG} 62%)`}} />
      <svg width={1920} height={1080} style={{position: 'absolute', opacity: 0.5}}>
        {Array.from({length: 13 * 8}, (_, k) => { const x = (k % 13) * 160 + ((f * 0.35) % 160) - 80, y = Math.floor(k / 13) * 150 + 30; return <circle key={k} cx={x} cy={y} r={2.4} fill={SOFT} opacity={0.35} />; })}
      </svg>
      <div style={{position: 'absolute', left: 0, top: 0, height: 8, width: `${(f / len) * 100}%`, background: HI}} />
      {title ? (
        <div style={{position: 'absolute', left: 80, top: 54, opacity: tIn, transform: `translateX(${(1 - tIn) * -40}px)`}}>
          {kicker ? <div style={{fontFamily: mono, fontWeight: 700, fontSize: 24, letterSpacing: 5, color: AMB, marginBottom: 4}}>{kicker.toUpperCase()}</div> : null}
          <div style={{fontFamily: display, fontSize: 72, color: INK, letterSpacing: 2, lineHeight: 1}}>{title}</div>
          <div style={{height: 6, width: 150 * tIn, background: HI, marginTop: 10, borderRadius: 3}} />
        </div>
      ) : null}
      <div style={{position: 'absolute', left: width && !center ? 80 : (1920 - W) / 2, top, width: W, height: H, transform: `scale(${drift})`, transformOrigin: '50% 55%'}}>
        {els.map((el, k) => {
          if (f < starts[k] - 1) return null;
          const lf = f - starts[k];
          const s = spring({frame: lf, fps, config: {damping: 15, stiffness: 140}});
          const isActive = k === active;
          const dim = interpolate(f - starts[active], [0, 12], [isActive ? 0.6 : 1, isActive ? 1 : 0.68], C);
          const lastRow = mode === 'grid' && Math.floor(k / cols) === rows - 1 ? (cols * rows - n) * cw / 2 : 0;
          const cx = mode === 'col' || mode === 'one' ? 0 : (k % cols) * cw + lastRow, cy = mode === 'col' ? k * ch : mode === 'row' || mode === 'one' ? 0 : Math.floor(k / cols) * ch;
          const bob = Math.sin((f + k * 40) / 34) * 5;
          return (
            <div key={k} style={{position: 'absolute', left: cx, top: cy, width: cw, height: ch, display: 'flex', alignItems: 'center', justifyContent: 'center',
              opacity: Math.min(1, s * 1.4) * (k === active ? 1 : dim), transform: `translateY(${(1 - s) * 50 + bob}px) scale(${(0.86 + 0.14 * s) * (isActive ? 1.03 : 0.96)})`}}>
              <View el={el} lf={lf} w={cw - 70} h={ch - 30} />
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
