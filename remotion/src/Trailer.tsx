import React from 'react';
import {AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Sequence, Easing} from 'remotion';
import {brandOf, LogoMark, Wordmark} from './Brand';
import {noise2D} from '@remotion/noise';
import {Beat} from './types';
import {body, display} from './fonts';

const C = {extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const};

// Fast teaser cuts: aggressive zoom, camera shake, white flash on every cut and a slammed headline.
const TrailerBeat: React.FC<{beat: Beat; len: number; i: number}> = ({beat, len, i}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame, fps, config: {damping: 12, stiffness: 160}});
  const scale = interpolate(p, [0, 1], [1.45, 1.12]) + (frame / len) * 0.08;
  const shakeX = noise2D(`sx${i}`, frame / 3, 0) * 9;
  const shakeY = noise2D(`sy${i}`, 0, frame / 3) * 7;
  const flash = interpolate(frame, [0, 4], [0.85, 0], {extrapolateRight: 'clamp'});
  const txt = spring({frame: frame - 3, fps, config: {damping: 10, stiffness: 200}});
  return (
    <AbsoluteFill style={{backgroundColor: 'black', overflow: 'hidden'}}>
      <Img src={staticFile(beat.img)} style={{width: '100%', height: '100%', objectFit: 'cover',
        transform: `scale(${scale}) translate(${shakeX}px, ${shakeY}px)`, filter: 'contrast(1.25) saturate(0.75) brightness(0.8)'}} />
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(0,0,0,0.35), rgba(0,0,0,0.1) 40%, rgba(0,0,0,0.65))'}} />
      {beat.text ? (
        <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center'}}>
          <div style={{fontFamily: display, fontSize: 170, color: '#fff', letterSpacing: 8, textAlign: 'center', maxWidth: 1700,
            lineHeight: 0.95, opacity: txt, transform: `scale(${interpolate(txt, [0, 1], [1.8, 1])})`,
            textShadow: '0 10px 40px rgba(0,0,0,0.85)'}}>{beat.text.toUpperCase()}</div>
        </AbsoluteFill>
      ) : null}
      <AbsoluteFill style={{backgroundColor: 'white', opacity: flash}} />
      {/* letterbox bars for a cinematic trailer look */}
      <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 90, background: 'black'}} />
      <div style={{position: 'absolute', bottom: 0, left: 0, right: 0, height: 90, background: 'black'}} />
    </AbsoluteFill>
  );
};

// After the promo: the logo builds with "<channel> presents", then the title lands word by word over the brand colours.
const TitleReveal: React.FC<{title: string; subtitle?: string; theme?: string; len: number}> = ({title, subtitle, theme, len}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const b = brandOf(theme);
  const P = Math.min(Math.round(1.9 * fps), Math.round(len * 0.4)); // length of the "presents" card
  const out = interpolate(frame, [len - 10, len], [1, 0], C);
  const logoT = interpolate(frame, [2, 30], [0, 1], C);
  const pIn = spring({frame: frame - 6, fps, config: {damping: 14}});
  const pOut = interpolate(frame, [P - 8, P], [0, 1], {...C, easing: Easing.in(Easing.cubic)});
  const tf = frame - P;
  const words = title.split(/\s+/);
  const size = title.length > 60 ? 96 : title.length > 36 ? 116 : 140;
  const sweep = interpolate(tf, [0, 14], [0, 1], {...C, easing: Easing.out(Easing.cubic)});
  const drift = 1 + (frame / len) * 0.05;
  return (
    <AbsoluteFill style={{background: b.bg, opacity: out, overflow: 'hidden'}}>
      {/* slow moving light + big faint logo so the card is never flat */}
      <AbsoluteFill style={{background: `radial-gradient(circle at ${40 + noise2D('tx', frame / 120, 0) * 14}% ${45 + noise2D('ty', 0, frame / 120) * 12}%, ${b.panel}, ${b.bg} 65%)`}} />
      <div style={{position: 'absolute', right: -160, bottom: -200, opacity: 0.07, transform: `rotate(-12deg) scale(${drift})`}}><LogoMark theme={theme} size={900} /></div>
      {Array.from({length: 26}, (_, k) => {
        const x = (k * 197) % 1920, sp = 0.5 + (k % 5) * 0.25, y = 1080 - ((frame * sp * 2 + k * 97) % 1180);
        return <div key={k} style={{position: 'absolute', left: x, top: y, width: 5 + (k % 3) * 3, height: 5 + (k % 3) * 3, borderRadius: 9, background: k % 3 ? b.hi : b.accent, opacity: 0.25}} />;
      })}
      {/* 1. presents card */}
      {frame < P ? (
        <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', opacity: 1 - pOut, transform: `scale(${1 + pOut * 0.25})`}}>
          <LogoMark theme={theme} size={230} t={logoT} />
          <div style={{marginTop: 30, opacity: pIn, transform: `translateY(${(1 - pIn) * 30}px)`}}><Wordmark theme={theme} size={84} /></div>
          <div style={{marginTop: 22, fontFamily: body, fontWeight: 700, fontSize: 30, letterSpacing: interpolate(pIn, [0, 1], [30, 14]), color: b.accent, opacity: pIn}}>PRESENTS</div>
        </AbsoluteFill>
      ) : null}
      {/* 2. the title */}
      {tf >= 0 ? (
        <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center'}}>
          <div style={{position: 'absolute', left: 0, right: 0, top: '50%', height: 6, background: b.hi, transform: `scaleX(${sweep}) translateY(${-size * 1.5 * Math.min(1, tf / 14)}px)`, opacity: 1 - Math.min(1, Math.max(0, (tf - 14) / 10)) * 0.75}} />
          <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 34}}>
          <div style={{maxWidth: 1620, textAlign: 'center', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: `${size * 0.12}px ${size * 0.26}px`, transform: `scale(${drift})`}}>
            {words.map((w, k) => {
              const s = spring({frame: tf - 4 - k * 3, fps, config: {damping: 12, stiffness: 170}});
              const key = k === words.length - 1 || /\d/.test(w);
              return <span key={k} style={{display: 'inline-block', overflow: 'hidden', paddingBottom: 8}}>
                <span style={{display: 'inline-block', fontFamily: b.head, fontWeight: b.headWeight, fontSize: size, lineHeight: 1.02, letterSpacing: b.spacing * size / 90, textTransform: b.caps ? 'uppercase' : 'none',
                  color: key ? b.hi : b.ink, transform: `translateY(${(1 - s) * 110}%) rotate(${(1 - s) * 6}deg)`, textShadow: '0 8px 30px rgba(0,0,0,0.45)'}}>{w}</span></span>;
            })}
          </div>
          {subtitle ? <div style={{textAlign: 'center', fontFamily: body, fontWeight: 700, fontSize: 38, color: b.ink,
            opacity: interpolate(tf, [words.length * 3 + 12, words.length * 3 + 26], [0, 0.9], C)}}><span style={{background: b.panel, padding: '8px 22px', borderRadius: 10, borderLeft: `8px solid ${b.accent}`}}>{subtitle}</span></div> : null}
          </div>
          <div style={{position: 'absolute', left: 60, bottom: 50, display: 'flex', alignItems: 'center', gap: 12, opacity: interpolate(tf, [10, 22], [0, 0.9], C)}}><LogoMark theme={theme} size={52} /><Wordmark theme={theme} size={26} /></div>
        </AbsoluteFill>
      ) : null}
      <AbsoluteFill style={{background: '#fff', opacity: interpolate(tf, [0, 5], [0.7, 0], C) * (tf >= 0 ? 1 : 0)}} />
    </AbsoluteFill>
  );
};

export const Trailer: React.FC<{beats: Beat[]; titleAt: number; end: number; title: string; subtitle?: string; channel?: string; theme?: string}> = (
  {beats, titleAt, end, title, subtitle, theme}) => {
  const {fps} = useVideoConfig();
  return (
    <AbsoluteFill>
      {beats.map((b, i) => {
        const from = Math.round(b.start * fps);
        const len = Math.max(1, Math.round(b.end * fps) - from);
        return <Sequence key={i} from={from} durationInFrames={len}><TrailerBeat beat={b} len={len} i={i} /></Sequence>;
      })}
      <Sequence from={Math.round(titleAt * fps)} durationInFrames={Math.max(1, Math.round((end - titleAt) * fps))}>
        <TitleReveal title={title} subtitle={subtitle} theme={theme} len={Math.round((end - titleAt) * fps)} />
      </Sequence>
    </AbsoluteFill>
  );
};
