import React from 'react';
import {AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing, random} from 'remotion';
import {noise2D} from '@remotion/noise';

// One picture on screen, animated in one of several styles so the video never feels like a slideshow.
// The shot is mounted `lead` frames before its start time so its entrance overlaps the previous shot.
export const Shot: React.FC<{img: string; prev?: string; style: string; seed: number; lenFrames: number; lead: number}> = ({
  img, prev, style, seed, lenFrames, lead,
}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const total = lenFrames + lead * 2;
  const t = interpolate(frame, [0, total], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const enter = spring({frame, fps, config: {damping: 200}, durationInFrames: Math.max(8, lead * 2)});
  const r = (k: string) => random(`${seed}-${k}`);
  const dir = r('dir') > 0.5 ? 1 : -1;
  const src = staticFile(img);

  // gentle hand-held drift shared by all styles
  const driftX = noise2D(`x${seed}`, frame / 90, 0) * 10;
  const driftY = noise2D(`y${seed}`, 0, frame / 90) * 8;

  const blurBg = (
    <AbsoluteFill style={{overflow: 'hidden'}}>
      <Img src={src} style={{width: '100%', height: '100%', objectFit: 'cover',
        transform: `scale(${1.25 + t * 0.1})`, filter: 'blur(28px) brightness(0.35) saturate(1.2)'}} />
    </AbsoluteFill>
  );

  if (style === 'card' || style === 'stack') {
    // photo card on a dark blurred copy of itself; "stack" leaves the previous picture underneath
    const slide = interpolate(enter, [0, 1], [dir * width * 0.6, 0]);
    const rot = interpolate(enter, [0, 1], [dir * 9, dir * -1.5]) + t * dir * 1.2;
    const scale = 0.86 + t * 0.06;
    return (
      <AbsoluteFill style={{opacity: interpolate(frame, [0, 3], [0, 1], {extrapolateRight: 'clamp'})}}>
        {blurBg}
        {style === 'stack' && prev ? (
          <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center'}}>
            <div style={{transform: `translate(${-dir * 120}px, 30px) rotate(${-dir * 5}deg) scale(0.72)`, opacity: 0.7}}>
              <Img src={staticFile(prev)} style={{maxWidth: width * 0.62, maxHeight: height * 0.72, border: '14px solid #efe6d2',
                boxShadow: '0 30px 60px rgba(0,0,0,0.6)'}} />
            </div>
          </AbsoluteFill>
        ) : null}
        <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center'}}>
          <div style={{transform: `translate(${slide + driftX}px, ${driftY}px) rotate(${rot}deg) scale(${scale})`}}>
            <Img src={src} style={{maxWidth: width * 0.72, maxHeight: height * 0.8, border: '16px solid #f1e8d4',
              boxShadow: '0 40px 80px rgba(0,0,0,0.7), 0 0 0 1px rgba(0,0,0,0.2)'}} />
          </div>
        </AbsoluteFill>
      </AbsoluteFill>
    );
  }

  if (style === 'tilt') {
    // 3D plane slowly turning in space
    const rotY = interpolate(t, [0, 1], [dir * 16, dir * -6]);
    const rotX = interpolate(t, [0, 1], [6, -2]);
    const z = interpolate(enter, [0, 1], [-400, 0]);
    return (
      <AbsoluteFill style={{opacity: enter}}>
        {blurBg}
        <AbsoluteFill style={{perspective: 1800, justifyContent: 'center', alignItems: 'center'}}>
          <Img src={src} style={{width: width * 0.8, height: height * 0.8, objectFit: 'cover', borderRadius: 6,
            transform: `translateZ(${z}px) rotateY(${rotY}deg) rotateX(${rotX}deg) translate(${driftX}px, ${driftY}px)`,
            boxShadow: '0 50px 100px rgba(0,0,0,0.75)'}} />
        </AbsoluteFill>
      </AbsoluteFill>
    );
  }

  // full-bleed styles: kenburns (fade in), reveal (circle wipe), punch (zoom punch + flash), pan (wide slide)
  const zoomIn = r('zoom') > 0.4;
  let scale = zoomIn ? 1.05 + t * 0.16 : 1.21 - t * 0.16;
  let tx = interpolate(t, [0, 1], [r('px') * 60 - 30, r('px2') * 60 - 30]);
  const ty = interpolate(t, [0, 1], [r('py') * 40 - 20, r('py2') * 40 - 20]);
  let clip = 'none';
  let opacity = 1;
  let flash = 0;
  if (style === 'reveal') {
    const rad = interpolate(enter, [0, 1], [0, 110]);
    clip = `circle(${rad}% at ${30 + r('cx') * 40}% ${35 + r('cy') * 30}%)`;
  } else if (style === 'punch') {
    const p = spring({frame: frame - lead, fps, config: {damping: 14, stiffness: 120}});
    scale = interpolate(p, [0, 1], [1.35, 1.08]) + t * 0.06;
    opacity = interpolate(frame, [Math.max(0, lead - 3), Math.max(1, lead)], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
    flash = interpolate(frame, [lead, lead + 5], [0.55, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  } else if (style === 'pan') {
    scale = 1.25;
    tx = interpolate(t, [0, 1], [dir * 140, -dir * 140], {easing: Easing.inOut(Easing.sin)});
    opacity = interpolate(frame, [0, Math.max(1, lead * 2)], [0, 1], {extrapolateRight: 'clamp'});
  } else {
    opacity = interpolate(frame, [0, Math.max(1, lead * 2)], [0, 1], {extrapolateRight: 'clamp'});
  }
  return (
    <AbsoluteFill style={{opacity, clipPath: clip, overflow: 'hidden'}}>
      {blurBg}
      <Img src={src} style={{position: 'absolute', width: '100%', height: '100%', objectFit: 'cover',
        transform: `scale(${scale}) translate(${tx + driftX}px, ${ty + driftY}px)`}} />
      {flash > 0 ? <AbsoluteFill style={{backgroundColor: 'white', opacity: flash}} /> : null}
    </AbsoluteFill>
  );
};
