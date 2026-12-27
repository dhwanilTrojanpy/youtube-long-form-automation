// Thumbnail studio: 1280x720 designs rendered as stills. 3 layouts x 2 channel looks.
// Rules learned from top channels: 2-4 big words, one highlighted word, one clear subject (cut-out) with a rim glow,
// strong contrast, nothing important in the bottom-right corner (YouTube puts the duration there).
import {LogoMark} from './Brand';
import React from 'react';
import {NK, RK} from './BrandOptions';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {grotesk, cinzel, display} from './fonts';

export type ThumbProps = {
  look: 'news' | 'sand';
  layout: 'right' | 'center' | 'versus';
  words: string;            // 2-4 words; wrap the word to highlight in *stars*
  bg?: string;              // background picture (staticFile path)
  subject?: string;         // cut-out PNG (transparent)
  subject2?: string;        // second cut-out for versus
  label?: string;           // small tag, e.g. "BREAKING DOWN" or "REBUILT"
  arrow?: boolean;
  art?: 'ticket' | 'griddle';  // our own drawn object instead of a background picture
};

const LOOK = {
  news: {bg: `radial-gradient(ellipse at 70% 40%, ${NK.land} 0%, ${NK.bg} 70%)`, text: '#ffffff', hi: NK.accent, hiText: NK.bg, glow: NK.hi, font: grotesk, weight: 700, stroke: NK.bg, tag: NK.hi},
  sand: {bg: `radial-gradient(ellipse at 65% 45%, #f3b86a 0%, #8a4a20 50%, ${RK.bg} 100%)`, text: '#fff4e0', hi: RK.hi, hiText: RK.bg, glow: '#ffcf7a', font: cinzel, weight: 800, stroke: RK.bg, tag: RK.paper!.a},
};

const Words: React.FC<{words: string; look: typeof LOOK.news; size: number; align: 'left' | 'center'}> = ({words, look, size, align}) => {
  const parts = words.split(/(\*[^*]+\*)/).filter(Boolean);
  return (
    <div style={{fontFamily: look.font, fontWeight: look.weight, fontSize: size, lineHeight: 0.98, color: look.text, textAlign: align,
      textTransform: 'uppercase', letterSpacing: look.font === cinzel ? 2 : -2, WebkitTextStroke: `${Math.round(size / 28)}px ${look.stroke}`, paintOrder: 'stroke fill',
      textShadow: `0 8px 30px rgba(0,0,0,0.7)`}}>
      {parts.map((p, i) => p.startsWith('*') ?
        <span key={i} style={{background: look.hi, color: look.hiText, padding: '0 14px', borderRadius: 10, WebkitTextStroke: '0px', display: 'inline-block', transform: 'rotate(-2deg)', margin: '6px 0'}}>{p.slice(1, -1)}</span> :
        <span key={i}>{p}</span>)}
    </div>
  );
};

const Subject: React.FC<{src: string; glow: string; style: React.CSSProperties}> = ({src, glow, style}) => (
  <Img src={staticFile(src)} style={{position: 'absolute', objectFit: 'contain',
    filter: `drop-shadow(0 0 2px ${glow}) drop-shadow(0 0 18px ${glow}aa) drop-shadow(0 25px 35px rgba(0,0,0,0.8)) saturate(1.25) contrast(1.1)`, ...style}} />
);


// Drawn objects for thumbnails: one clear thing, bright on a mid-dark ground, nothing small.
const Art: React.FC<{kind: 'ticket' | 'griddle'}> = ({kind}) => kind === 'ticket' ? (
  <AbsoluteFill style={{background: 'linear-gradient(135deg, #1b4a7d 0%, #12355B 45%, #0B1E33 100%)'}}>
    <svg width={1280} height={720} style={{position: 'absolute'}}>
      <ellipse cx={930} cy={400} rx={420} ry={300} fill="#3ef0ff" opacity={0.10} />
      <g transform="translate(1000 440) rotate(-9) scale(0.78)">
        <g transform="translate(-36 0) rotate(-5 -150 0)">
          <path d="M -300 -150 L -10 -150 L 10 -112 L -12 -75 L 10 -37 L -12 0 L 10 37 L -12 75 L 10 112 L -10 150 L -300 150 A 26 26 0 0 0 -300 98 L -300 -98 A 26 26 0 0 0 -300 -150 Z" fill="#FF4B2B" stroke="#fff" strokeWidth={8} strokeLinejoin="round" />
          <text x={-262} y={-70} fontFamily="monospace" fontWeight={800} fontSize={40} fill="#fff">ADMIT ONE</text>
          <text x={-262} y={78} fontFamily="Arial Black, sans-serif" fontWeight={900} fontSize={150} fill="#fff">$12</text>
        </g>
        <g transform="translate(46 14) rotate(7 150 0)">
          <path d="M 300 -150 L 14 -150 L 34 -112 L 12 -75 L 34 -37 L 12 0 L 34 37 L 12 75 L 34 112 L 14 150 L 300 150 A 26 26 0 0 1 300 98 L 300 -98 A 26 26 0 0 1 300 -150 Z" fill="#FFD166" stroke="#fff" strokeWidth={8} strokeLinejoin="round" />
          {[0, 1, 2, 3, 4, 5, 6].map((k) => <rect key={k} x={228} y={-104 + k * 32} width={40} height={12} fill="#0B1E33" opacity={0.75} />)}
          <text x={64} y={50} fontFamily="Arial Black, sans-serif" fontWeight={900} fontSize={120} fill="#0B1E33">½</text>
        </g>
      </g>
    </svg>
  </AbsoluteFill>
) : (
  <AbsoluteFill style={{background: 'radial-gradient(ellipse at 68% 52%, #1f5a58 0%, #0f2f33 45%, #07141a 100%)'}}>
    <svg width={1280} height={720} style={{position: 'absolute'}}>
      <defs>
        <radialGradient id="clay" cx="42%" cy="34%" r="75%"><stop offset="0%" stopColor="#f6b06c" /><stop offset="55%" stopColor="#c9642f" /><stop offset="100%" stopColor="#7a3212" /></radialGradient>
        <radialGradient id="warm" cx="50%" cy="50%" r="50%"><stop offset="0%" stopColor="#ffcf7a" stopOpacity={0.55} /><stop offset="100%" stopColor="#ffcf7a" stopOpacity={0} /></radialGradient>
      </defs>
      <ellipse cx={900} cy={430} rx={520} ry={330} fill="url(#warm)" />
      {/* stone bench */}
      <path d="M 430 560 L 1280 520 L 1280 720 L 380 720 Z" fill="#2c3a3a" />
      <path d="M 430 560 L 1280 520 L 1280 540 L 425 582 Z" fill="#5d7370" />
      {/* dark pots in shadow */}
      {[[520, 505, 62, 88], [640, 478, 54, 104], [1180, 462, 66, 110]].map(([x, y, rx, ry], k) => <g key={k} opacity={0.9}>
        <ellipse cx={x} cy={y + ry * 0.35} rx={rx} ry={ry * 0.75} fill="#10262a" stroke="#2f5653" strokeWidth={4} /><ellipse cx={x} cy={y - ry * 0.38} rx={rx * 0.62} ry={12} fill="#07141a" stroke="#2f5653" strokeWidth={4} /></g>)}
      {/* the griddle: a flat clay disc, three-quarter view */}
      <ellipse cx={905} cy={520} rx={300} ry={66} fill="#000" opacity={0.45} />
      <ellipse cx={900} cy={452} rx={292} ry={118} fill="#6b2c10" />
      <ellipse cx={900} cy={436} rx={292} ry={118} fill="url(#clay)" stroke="#ffe2b0" strokeWidth={5} />
      <ellipse cx={900} cy={440} rx={236} ry={88} fill="none" stroke="#8a3d18" strokeWidth={6} opacity={0.7} />
      <ellipse cx={842} cy={410} rx={96} ry={30} fill="#ffd9a6" opacity={0.35} />
      {/* ring that says: this one */}
      <ellipse cx={900} cy={438} rx={338} ry={150} fill="none" stroke="#ffd23f" strokeWidth={12} strokeDasharray="34 20" />
    </svg>
  </AbsoluteFill>
);

export const Thumbnail: React.FC<ThumbProps> = (p) => {
  const L = LOOK[p.look];
  return (
    <AbsoluteFill style={{background: L.bg, overflow: 'hidden'}}>
      {p.bg ? <Img src={staticFile(p.bg)} style={{position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', filter: /bg(_\d)?\.png$/.test(p.bg) ? 'brightness(0.78) contrast(1.45) saturate(1.35)' : 'brightness(0.5) contrast(1.45) saturate(1.35) blur(1.5px)', transform: 'scale(1.06)'}} /> : null}
      {p.art ? <Art kind={p.art} /> : null}
      {p.art ? null : p.look === 'news' ? <AbsoluteFill style={{backgroundImage: 'linear-gradient(rgba(62,240,255,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(62,240,255,0.08) 1px, transparent 1px)', backgroundSize: '48px 48px'}} /> :
        <AbsoluteFill style={{background: 'linear-gradient(115deg, rgba(255,230,180,0.25) 0%, transparent 40%)'}} />}
      <AbsoluteFill style={{boxShadow: p.art ? 'inset 0 0 160px rgba(0,0,0,0.55)' : 'inset 0 0 260px rgba(0,0,0,0.9)'}} />

      {p.layout === 'right' ? <>
        {p.subject ? <Subject src={p.subject} glow={L.glow} style={{right: -20, bottom: 0, height: '100%', maxWidth: '58%'}} /> : null}
        <div style={{position: 'absolute', left: 56, top: 70, width: '56%'}}><Words words={p.words} look={L} size={128} align="left" /></div>
      </> : null}

      {p.layout === 'center' ? <>
        {p.subject ? <Subject src={p.subject} glow={L.glow} style={{left: '50%', transform: 'translateX(-50%)', bottom: 0, height: '78%'}} /> : null}
        <div style={{position: 'absolute', left: 40, right: 40, top: 26}}><Words words={p.words} look={L} size={112} align="center" /></div>
      </> : null}

      {p.layout === 'versus' ? <>
        {p.subject ? <Subject src={p.subject} glow={L.glow} style={{left: 10, bottom: 0, height: '84%', maxWidth: '46%', filter: 'grayscale(0.7) brightness(0.85)'}} /> : null}
        {p.subject2 ? <Subject src={p.subject2} glow={L.glow} style={{right: 10, bottom: 0, height: '90%', maxWidth: '46%'}} /> : null}
        <div style={{position: 'absolute', left: '50%', top: '46%', transform: 'translate(-50%,-50%)', width: 150, height: 150, borderRadius: 75, background: L.hi,
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: display, fontSize: 96, color: L.hiText, boxShadow: '0 10px 40px rgba(0,0,0,0.7)'}}>→</div>
        <div style={{position: 'absolute', left: 30, right: 30, top: 24}}><Words words={p.words} look={L} size={96} align="center" /></div>
      </> : null}

      {p.arrow ? <svg width={1280} height={720} style={{position: 'absolute'}}>
        <path d="M 560 520 Q 640 600 760 560" stroke={L.hi} strokeWidth={16} fill="none" strokeLinecap="round" />
        <path d="M 740 530 L 772 562 L 730 585" stroke={L.hi} strokeWidth={16} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg> : null}
      {p.label ? <div style={{position: 'absolute', left: 126, bottom: 42, padding: '8px 18px', background: L.tag, color: '#fff', fontFamily: grotesk, fontWeight: 700, fontSize: 34, letterSpacing: 3, borderRadius: 8}}>{p.label}</div> : null}
      <div style={{position: 'absolute', left: 26, bottom: 22, filter: 'drop-shadow(0 6px 14px rgba(0,0,0,0.7))'}}><LogoMark theme={p.look} size={84} /></div>
    </AbsoluteFill>
  );
};
