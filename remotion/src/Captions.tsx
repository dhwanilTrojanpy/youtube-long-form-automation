import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {Chunk} from './types';
import {body, GOLD} from './fonts';

// Compact subtitle pill; the word being spoken lights up gold.
export const Captions: React.FC<{chunks: Chunk[]; hideBefore?: number}> = ({chunks, hideBefore = 0}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  if (t < hideBefore) return null;
  let lo = 0, hi = chunks.length - 1, idx = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (chunks[m].s <= t) { idx = m; lo = m + 1; } else hi = m - 1; }
  if (idx < 0) return null;
  const c = chunks[idx];
  if (t > c.e + 0.35) return null;
  const inF = spring({frame: Math.round((t - c.s) * fps), fps, config: {damping: 200}, durationInFrames: 6});
  return (
    <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 64}}>
      <div style={{fontFamily: body, fontWeight: 700, fontSize: 36, lineHeight: 1.25, color: 'white',
        background: 'rgba(8,8,12,0.55)', padding: '10px 22px', borderRadius: 14, maxWidth: 1280, textAlign: 'center',
        opacity: inF, transform: `translateY(${interpolate(inF, [0, 1], [10, 0])}px)`, backdropFilter: 'blur(4px)',
        textShadow: '0 2px 6px rgba(0,0,0,0.6)'}}>
        {c.words.map((w, i) => {
          const active = t >= w.s && t < w.e + 0.05;
          const said = t >= w.e;
          return (
            <span key={i} style={{color: active ? GOLD : said ? 'white' : 'rgba(255,255,255,0.72)',
              textShadow: active ? '0 0 14px rgba(242,193,78,0.55)' : undefined}}>{w.w}{i < c.words.length - 1 ? ' ' : ''}</span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
