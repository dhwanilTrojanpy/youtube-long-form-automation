import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {body, display, serif, GOLD} from './fonts';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

// Chapter card: band of darkness, chapter number, title letters spring in, gold rule draws across.
export const ChapterCard: React.FC<{index: number; title: string; len: number}> = ({index, title, len}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const out = interpolate(frame, [len - 10, len], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const band = spring({frame, fps, config: {damping: 200}, durationInFrames: 10});
  const line = interpolate(frame, [6, 24], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', opacity: out}}>
      <div style={{position: 'absolute', left: 0, right: 0, top: 330, height: 420,
        background: 'linear-gradient(90deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.72) 25%, rgba(0,0,0,0.72) 75%, rgba(0,0,0,0) 100%)',
        transform: `scaleY(${band})`}} />
      <div style={{textAlign: 'center'}}>
        <div style={{fontFamily: body, fontWeight: 700, letterSpacing: 14, fontSize: 26, color: GOLD,
          opacity: interpolate(frame, [0, 8], [0, 1], {extrapolateRight: 'clamp'})}}>CHAPTER {ROMAN[index] ?? index + 1}</div>
        <div style={{height: 3, width: 520 * line, background: GOLD, margin: '18px auto'}} />
        <div style={{fontFamily: serif, fontWeight: 900, fontSize: 84, color: '#fff', textShadow: '0 6px 24px rgba(0,0,0,0.7)'}}>
          {title.split('').map((ch, i) => {
            const s = spring({frame: frame - 4 - Math.round(i * 1.2), fps, config: {damping: 14, stiffness: 140}});
            return <span key={i} style={{display: 'inline-block', opacity: s, transform: `translateY(${(1 - s) * 40}px)`,
              whiteSpace: 'pre'}}>{ch}</span>;
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// Short on-screen title (place / date / key phrase) at the top.
export const KineticCard: React.FC<{text: string; len: number}> = ({text, len}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame, fps, config: {damping: 16, stiffness: 120}});
  const out = interpolate(frame, [len - 10, len], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{alignItems: 'center', paddingTop: 70, opacity: out}}>
      <div style={{fontFamily: display, fontSize: 76, letterSpacing: 6, color: '#fff3dc',
        transform: `scale(${interpolate(s, [0, 1], [1.4, 1])})`, filter: `blur(${(1 - s) * 8}px)`, opacity: s,
        textShadow: '0 4px 20px rgba(0,0,0,0.8)', borderBottom: `3px solid ${GOLD}`, paddingBottom: 4}}>{text.toUpperCase()}</div>
    </AbsoluteFill>
  );
};
