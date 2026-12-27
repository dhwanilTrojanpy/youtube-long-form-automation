// Logo + colour options sheet (a still). The owner picks one per channel; the pick then becomes the brand in Brand.tsx.
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {PICK} from './brandPick';
import {loadFont as loadArchivo} from '@remotion/google-fonts/ArchivoBlack';
import {loadFont as loadFraunces} from '@remotion/google-fonts/Fraunces';
import {loadFont as loadInter} from '@remotion/google-fonts/Inter';
import {loadFont as loadMarcellus} from '@remotion/google-fonts/Marcellus';
import {loadFont as loadSyne} from '@remotion/google-fonts/Syne';
import {loadFont as loadDM} from '@remotion/google-fonts/DMSerifDisplay';

const archivo = loadArchivo('normal', {weights: ['400'], subsets: ['latin']}).fontFamily;
const fraunces = loadFraunces('normal', {weights: ['600', '900'], subsets: ['latin']}).fontFamily;
const inter = loadInter('normal', {weights: ['500', '700'], subsets: ['latin']}).fontFamily;
const marcellus = loadMarcellus('normal', {weights: ['400'], subsets: ['latin']}).fontFamily;
const syne = loadSyne('normal', {weights: ['800'], subsets: ['latin']}).fontFamily;
const dm = loadDM('normal', {weights: ['400'], subsets: ['latin']}).fontFamily;

export type Opt = {id: string; label: string; bg: string; panel: string; ink: string; hi: string; accent: string; font: string; caps?: boolean; spacing?: number; mark: string; tagline: string; name: string;
  c3: string; soft: string; land: string; deep: string; paper?: {bg: string; ink: string; soft: string; hi: string; a: string; b: string}};
export const OPTIONS: Record<string, Opt> = {
  N1: {id: 'N1', label: 'Signal', name: 'Your Channel', tagline: 'The story behind the story.', bg: '#0d0d10', panel: '#1a1a20', ink: '#f6f1e7', hi: '#ff4a2b', accent: '#ffd166', font: archivo, caps: true, spacing: -1, mark: 'fold', c3: '#4fd1c5', soft: '#9a968c', land: '#3a2a26', deep: '#141418'},
  N2: {id: 'N2', label: 'Newsprint', name: 'Your Channel', tagline: 'The story behind the story.', bg: '#f3ecdf', panel: '#e7dcc8', ink: '#14213d', hi: '#e4572e', accent: '#14213d', font: fraunces, spacing: -2, mark: 'plane', c3: '#7fb7be', soft: '#8d97ad', land: '#2b3f6b', deep: '#0f1930'},
  N3: {id: 'N3', label: 'Electric', name: 'Your Channel', tagline: 'The story behind the story.', bg: '#150d2e', panel: '#22164a', ink: '#ffffff', hi: '#c6ff3d', accent: '#8f6bff', font: syne, caps: true, spacing: -2, mark: 'brackets', c3: '#ff7ac6', soft: '#9c8fc9', land: '#3a2a78', deep: '#0e0822'},
  R1: {id: 'R1', label: 'Terracotta & teal', name: 'Second Channel', tagline: 'Lost worlds, rebuilt from the evidence.', bg: '#16302f', panel: '#1f4240', ink: '#f4e6c9', hi: '#e0683c', accent: '#f0b95a', font: marcellus, caps: true, spacing: 6, mark: 'column', c3: '#7fb7a6', soft: '#9db3a8', land: '#2c5a56', deep: '#102322', paper: {bg: '#f4e6c9', ink: '#16302f', soft: '#6f7f74', hi: '#d2562a', a: '#1f5e5a', b: '#c98a2b'}},
  R2: {id: 'R2', label: 'Lapis & gold', name: 'Second Channel', tagline: 'Lost worlds, rebuilt from the evidence.', bg: '#122a66', panel: '#1b3a86', ink: '#fbf4e2', hi: '#eab63e', accent: '#7fd0e6', font: dm, spacing: 1, mark: 'ziggurat', c3: '#7fd0e6', soft: '#a9b6d8', land: '#2a4fa8', deep: '#0c1d4a', paper: {bg: '#f6ecd4', ink: '#122a66', soft: '#6b7696', hi: '#c98a12', a: '#1b3a86', b: '#2a8fb0'}},
  R3: {id: 'R3', label: 'Obsidian & turquoise', name: 'Second Channel', tagline: 'Lost worlds, rebuilt from the evidence.', bg: '#111417', panel: '#1c2126', ink: '#efe6d5', hi: '#35c9b6', accent: '#e9a23b', font: marcellus, caps: true, spacing: 8, mark: 'arch', c3: '#e9a23b', soft: '#8f979c', land: '#2c343b', deep: '#0b0d10', paper: {bg: '#efe6d5', ink: '#111417', soft: '#6f7377', hi: '#159a89', a: '#1c2126', b: '#d98b1f'}},
};

export const NK = OPTIONS[PICK.news];
export const RK = OPTIONS[PICK.sand];

export const Mark: React.FC<{o: Opt; size: number; t?: number}> = ({o, size, t = 1}) => {
  const e = (a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));
  const R = 26;
  const frame = <rect x={0} y={0} width={120} height={120} rx={R} fill={o.hi} />;
  let inner: React.ReactNode = null;
  if (o.mark === 'fold') { // a page whose corner peels open to show the story underneath
    const k = 30 * e(0.3, 1);
    inner = <><rect width={120} height={120} rx={R} fill={o.hi} />
      <path d={`M 28 24 L ${92 - k} 24 L 92 ${24 + k} L 92 96 L 28 96 Z`} fill={o.ink} />
      <path d={`M ${92 - k} 24 L 92 ${24 + k} L ${92 - k} ${24 + k} Z`} fill={o.bg} />
      <rect x={40} y={50} width={40 * e(0.2, 0.6)} height={8} rx={4} fill={o.bg} /><rect x={40} y={66} width={30 * e(0.35, 0.75)} height={8} rx={4} fill={o.bg} />
      <rect x={40} y={82} width={18 * e(0.5, 0.9)} height={8} rx={4} fill={o.hi} /></>;
  } else if (o.mark === 'plane') { // a folded paper plane: news that travels
    inner = <><rect width={120} height={120} rx={R} fill={o.ink} />
      <g transform={`translate(${(1 - e(0, 0.8)) * -40} ${(1 - e(0, 0.8)) * 30})`} opacity={e(0, 0.4)}>
        <path d="M 22 62 L 98 26 L 70 96 L 58 70 Z" fill={o.bg} /><path d="M 58 70 L 98 26 L 52 84 Z" fill={o.hi} /></g></>;
  } else if (o.mark === 'brackets') { // a headline opening up
    const g = 14 * e(0.2, 0.9);
    inner = <><rect width={120} height={120} rx={R} fill={o.hi} />
      <path d={`M ${50 - g} 30 L ${34 - g} 30 L ${34 - g} 90 L ${50 - g} 90`} stroke={o.bg} strokeWidth={11} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <path d={`M ${70 + g} 30 L ${86 + g} 30 L ${86 + g} 90 L ${70 + g} 90`} stroke={o.bg} strokeWidth={11} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={60} cy={60} r={9 * e(0.5, 1)} fill={o.bg} /></>;
  } else if (o.mark === 'column') { // a broken column that stands back up
    const drums = [0, 1, 2, 3];
    inner = <><rect width={120} height={120} rx={R} fill={o.panel} stroke={o.accent} strokeWidth={3} />
      <rect x={30} y={92} width={60} height={9} rx={2} fill={o.ink} />
      {drums.map((d) => { const on = e(0.1 + d * 0.15, 0.35 + d * 0.15); return <g key={d} transform={`translate(0 ${(1 - on) * -40}) rotate(${(1 - on) * (d % 2 ? 18 : -18)} 60 ${82 - d * 15})`} opacity={on}>
        <rect x={42} y={76 - d * 15} width={36} height={13} rx={2} fill={d === 3 ? o.hi : o.ink} />
        {[48, 56, 64, 72].map((x) => <line key={x} x1={x} y1={78 - d * 15} x2={x} y2={87 - d * 15} stroke={o.panel} strokeWidth={2} />)}</g>; })}
      <rect x={36} y={20} width={48} height={9} rx={2} fill={o.hi} opacity={e(0.75, 1)} /></>;
  } else if (o.mark === 'ziggurat') { // stepped temple with the sun rising behind it
    inner = <><rect width={120} height={120} rx={R} fill={o.bg} stroke={o.hi} strokeWidth={4} />
      <circle cx={60} cy={62 - 14 * e(0.5, 1)} r={24} fill={o.hi} />
      {[0, 1, 2].map((d) => { const on = e(0.05 + d * 0.18, 0.3 + d * 0.18); const w = 84 - d * 24; return <rect key={d} x={60 - w / 2} y={86 - d * 14 + (1 - on) * 20} width={w} height={14} fill={o.ink} opacity={on} />; })}
      <rect x={54} y={72} width={12} height={28} fill={o.bg} /></>;
  } else { // arch: the last stone, the keystone, drops in
    const key = (1 - e(0.6, 1)) * -40;
    inner = <><rect width={120} height={120} rx={R} fill={o.panel} stroke={o.hi} strokeWidth={3} />
      <path d="M 26 98 L 26 60 A 34 34 0 0 1 94 60 L 94 98 L 78 98 L 78 60 A 18 18 0 0 0 42 60 L 42 98 Z" fill={o.ink} opacity={e(0, 0.5)} />
      <path d={`M 51 ${24 + key} L 69 ${24 + key} L 66 ${44 + key} L 54 ${44 + key} Z`} fill={o.hi} /></>;
  }
  return <svg width={size} height={size} viewBox="0 0 120 120">{o.mark === 'x' ? frame : null}{inner}</svg>;
};

export const Wordmark: React.FC<{o: Opt; size: number}> = ({o, size}) => (
  <div style={{fontFamily: o.font, fontWeight: 900, fontSize: size, color: o.ink, lineHeight: 0.95, letterSpacing: o.spacing, textTransform: o.caps ? 'uppercase' : 'none'}}>
    {o.name.split(' ')[0]} <span style={{color: o.hi}}>{o.name.split(' ')[1]}</span></div>
);

const Card: React.FC<{o: Opt}> = ({o}) => (
  <div style={{width: 820, height: 470, background: o.bg, borderRadius: 26, position: 'relative', overflow: 'hidden', boxShadow: '0 20px 50px rgba(0,0,0,0.35)'}}>
    <div style={{position: 'absolute', left: 30, top: 22, fontFamily: inter, fontWeight: 700, fontSize: 26, color: o.ink, opacity: 0.75}}>{o.id} · {o.label}</div>
    <div style={{position: 'absolute', left: 60, top: 110, display: 'flex', alignItems: 'center', gap: 34}}>
      <Mark o={o} size={190} />
      <div><Wordmark o={o} size={o.caps ? 62 : 72} /><div style={{fontFamily: inter, fontWeight: 500, fontSize: 24, color: o.ink, opacity: 0.8, marginTop: 12}}>{o.tagline}</div></div>
    </div>
    <div style={{position: 'absolute', left: 60, bottom: 34, display: 'flex', gap: 10}}>
      {[o.bg, o.panel, o.ink, o.hi, o.accent].map((c, i) => <div key={i} style={{width: 54, height: 54, borderRadius: 12, background: c, border: '2px solid rgba(128,128,128,0.5)'}} />)}
    </div>
    <div style={{position: 'absolute', right: 30, bottom: 30, display: 'flex', alignItems: 'center', gap: 10, background: o.panel, padding: '10px 16px', borderRadius: 14}}>
      <Mark o={o} size={40} /><Wordmark o={o} size={22} /></div>
    <div style={{position: 'absolute', right: 30, top: 24, width: 96, height: 96, borderRadius: 48, overflow: 'hidden', background: o.bg, display: 'flex', justifyContent: 'center', alignItems: 'center', border: '2px solid rgba(128,128,128,0.4)'}}><Mark o={o} size={78} /></div>
  </div>
);

export const BrandOptions: React.FC = () => (
  <AbsoluteFill style={{background: '#d9d6d0', padding: 50, display: 'flex', flexDirection: 'row', flexWrap: 'wrap', gap: 40, alignContent: 'center', justifyContent: 'center'}}>
    {['N1', 'N2', 'N3', 'R1', 'R2', 'R3'].map((k) => <Card key={k} o={OPTIONS[k]} />)}
  </AbsoluteFill>
);
