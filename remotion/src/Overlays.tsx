import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig, random} from 'remotion';
import {noise2D} from '@remotion/noise';

// Cinematic finishing layer: floating dust, film grain, flickering light leak and vignette.
export const Overlays: React.FC = () => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const dust = new Array(36).fill(0).map((_, i) => {
    const x = (random(`dx${i}`) * width + noise2D(`nx${i}`, frame / 240, i) * 220 + frame * (0.2 + random(`v${i}`) * 0.5)) % width;
    const y = (random(`dy${i}`) * height + noise2D(`ny${i}`, i, frame / 240) * 160 - frame * 0.25 + height * 4) % height;
    const s = 1.5 + random(`s${i}`) * 3.5;
    const o = 0.15 + 0.35 * Math.abs(noise2D(`o${i}`, frame / 60, i));
    return <div key={i} style={{position: 'absolute', left: x, top: y, width: s, height: s, borderRadius: s,
      background: 'rgba(255,236,200,1)', opacity: o, filter: 'blur(0.6px)'}} />;
  });
  const leakX = 50 + noise2D('leak', frame / 300, 0) * 45;
  const leakO = 0.10 + 0.08 * noise2D('leako', frame / 50, 1);
  const flicker = 0.035 * Math.abs(noise2D('fl', frame / 4, 0));
  const seed = Math.floor(frame / 2) % 7;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <AbsoluteFill style={{background: `radial-gradient(circle at ${leakX}% 20%, rgba(255,150,60,0.9), rgba(255,120,40,0) 45%)`,
        mixBlendMode: 'screen', opacity: leakO}} />
      {dust}
      <AbsoluteFill style={{opacity: 0.09, mixBlendMode: 'overlay'}}>
        <svg width={width} height={height}>
          <filter id={`g${seed}`}><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={seed} /></filter>
          <rect width="100%" height="100%" filter={`url(#g${seed})`} />
        </svg>
      </AbsoluteFill>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,0.65) 100%)'}} />
      <AbsoluteFill style={{backgroundColor: 'black', opacity: flicker}} />
    </AbsoluteFill>
  );
};
