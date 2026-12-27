// "Second Channel" look: warm sandstone, golden-hour light, real 3D reconstructions that build themselves
// block by block while the camera orbits, carved-stone text, a scrolling stone timeline, dust in sunbeams.
import React, {useMemo} from 'react';
import {AbsoluteFill, Img, interpolate, random, spring, staticFile, useCurrentFrame, useVideoConfig, Easing} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import * as THREE from 'three';
import {cinzel, cormorant} from './fonts';

export const SAND = {sky1: '#f6c98a', sky2: '#7a4b2a', stone: '#efd9b0', dark: '#2b1d12', gold: '#f2c14e', text: '#fff4e0', ink: '#3a2614'};

type Block = {p: [number, number, number]; s: [number, number, number]; c?: string; cyl?: boolean};

const pyramid = (): Block[] => {
  const out: Block[] = [];
  for (let l = 0; l < 12; l++) { const w = 6 - l * 0.48; out.push({p: [0, l * 0.32 + 0.16, 0], s: [w, 0.32, w]}); }
  return out;
};
const temple = (): Block[] => {
  const out: Block[] = [{p: [0, 0.15, 0], s: [6.4, 0.3, 3.6]}, {p: [0, 0.4, 0], s: [6, 0.2, 3.2]}];
  for (let i = 0; i < 8; i++) for (const z of [-1.3, 1.3]) out.push({p: [-2.6 + i * 0.743, 1.55, z], s: [0.36, 2.1, 0.36], cyl: true});
  for (const x of [-2.6, 2.6]) for (let j = 1; j < 3; j++) out.push({p: [x, 1.55, -1.3 + j * 0.867], s: [0.36, 2.1, 0.36], cyl: true});
  out.push({p: [0, 2.75, 0], s: [6, 0.3, 3.2]});
  out.push({p: [0, 3.1, 0], s: [6, 0.4, 3.2], c: '#cfae7e'});
  return out;
};
const ziggurat = (): Block[] => [0, 1, 2, 3].map((l) => ({p: [0, l * 0.7 + 0.35, 0] as [number, number, number], s: [6 - l * 1.3, 0.7, 4.4 - l * 1.0] as [number, number, number]}))
  .concat([{p: [0, 0.9, 2.6], s: [0.8, 1.6, 1.4]}]);
const wall = (): Block[] => {
  const out: Block[] = [];
  for (let i = -6; i <= 6; i++) { out.push({p: [i * 0.9, 0.7, 0], s: [0.9, 1.4, 0.9]}); if (i % 2 === 0) out.push({p: [i * 0.9, 1.6, 0], s: [0.5, 0.4, 0.9]}); }
  for (const x of [-6, 0, 6]) out.push({p: [x * 0.9, 1.2, 0], s: [1.4, 2.4, 1.4]});
  return out;
};
// Maya stepped pyramid: nine terraces, a front stair, and a small roofed temple on top (artistic reconstruction)
const maya = (): Block[] => {
  const out: Block[] = [];
  for (let l = 0; l < 9; l++) { const w = 5.6 - l * 0.5; out.push({p: [0, l * 0.36 + 0.18, 0], s: [w, 0.36, w]}); }
  for (let l = 0; l < 9; l++) out.push({p: [0, l * 0.36 + 0.2, 2.86 - l * 0.25], s: [1.1, 0.4, 0.5], c: '#d9bd8a'});
  out.push({p: [0, 3.6, 0], s: [1.5, 0.7, 1.2], c: '#b5542f'});
  out.push({p: [0, 4.15, 0], s: [1.7, 0.4, 1.4]});
  out.push({p: [0, 4.75, -0.2], s: [1.2, 0.8, 0.4], c: '#cfae7e'});
  return out;
};
const MODELS: Record<string, () => Block[]> = {pyramid, temple, ziggurat, wall, maya};

const Rebuild: React.FC<{model: string; len: number}> = ({model, len}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const blocks = useMemo(() => (MODELS[model] || temple)(), [model]);
  const buildEnd = Math.min(len * 0.6, fps * 4);
  const a = interpolate(f, [0, len], [0.9, 2.1]);
  const r = interpolate(f, [0, len], [16.5, 14.5]);
  return (
    <>
      <ambientLight intensity={0.45} color="#ffe2b8" />
      <directionalLight position={[8, 10, 5]} intensity={2.2} color="#ffd29a" castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048}
        shadow-camera-left={-10} shadow-camera-right={10} shadow-camera-top={10} shadow-camera-bottom={-10} />
      <hemisphereLight args={['#ffd9a8', '#6b4a2a', 0.5]} />
      <group rotation={[0, a, 0]} position={[0, -1.4, 10 - r]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><circleGeometry args={[30, 64]} /><meshStandardMaterial color="#a8794a" roughness={1} /></mesh>
        {blocks.map((b, i) => {
          const t0 = (i / blocks.length) * buildEnd;
          const k = spring({frame: f - t0, fps, config: {damping: 14, mass: 0.6}});
          const drop = (1 - k) * 3;
          const ghost = f < t0;
          const col = b.c || new THREE.Color(SAND.stone).offsetHSL(0, 0, (random(`b${i}`) - 0.5) * 0.06).getStyle();
          return (
            <mesh key={i} position={[b.p[0], b.p[1] + drop, b.p[2]]} castShadow receiveShadow>
              {b.cyl ? <cylinderGeometry args={[b.s[0] / 2, b.s[0] / 2 * 1.08, b.s[1], 20]} /> : <boxGeometry args={b.s} />}
              {ghost ? <meshBasicMaterial color="#fff2d0" wireframe transparent opacity={0.25} /> :
                <meshStandardMaterial color={col} roughness={0.9} transparent opacity={Math.min(1, k * 1.5)} />}
            </mesh>
          );
        })}
      </group>
      <fog attach="fog" args={['#e8b77a', 22, 60]} />
    </>
  );
};

const Dust: React.FC = () => {
  const f = useCurrentFrame(); const {width, height} = useVideoConfig();
  return <AbsoluteFill style={{pointerEvents: 'none'}}>
    {new Array(70).fill(0).map((_, i) => {
      const x = (random(`dx${i}`) * width + f * (0.3 + random(`dv${i}`))) % width;
      const y = (random(`dy${i}`) * height - f * 0.2 * random(`du${i}`) + height) % height;
      const s = 1 + random(`ds${i}`) * 3;
      return <div key={i} style={{position: 'absolute', left: x, top: y, width: s, height: s, borderRadius: s, background: '#fff3d6', opacity: 0.25 + 0.4 * random(`do${i}`)}} />;
    })}
    <AbsoluteFill style={{background: 'linear-gradient(115deg, rgba(255,230,180,0.28) 0%, transparent 35%, rgba(255,230,180,0.12) 55%, transparent 70%)', mixBlendMode: 'screen'}} />
  </AbsoluteFill>;
};

const Caption: React.FC<{title?: string; sub?: string}> = ({title, sub}) => {
  const f = useCurrentFrame();
  if (!title) return null;
  const o = interpolate(f, [6, 22], [0, 1], {extrapolateRight: 'clamp'});
  return <div style={{position: 'absolute', left: 90, bottom: 110, opacity: o, transform: `translateY(${(1 - o) * 20}px)`}}>
    <div style={{fontFamily: cinzel, fontWeight: 800, fontSize: 72, color: SAND.text, letterSpacing: 6, textShadow: '0 4px 20px rgba(0,0,0,0.6)'}}>{title}</div>
    {sub ? <div style={{fontFamily: cormorant, fontWeight: 700, fontSize: 38, color: SAND.gold, fontStyle: 'italic'}}>{sub}</div> : null}
  </div>;
};

export const RebuildScene: React.FC<{model?: string; title?: string; sub?: string; len: number}> = ({model = 'temple', title, sub, len}) => {
  const {width, height} = useVideoConfig();
  return (
    <AbsoluteFill style={{background: `linear-gradient(180deg, ${SAND.sky1} 0%, #e0a465 55%, ${SAND.sky2} 100%)`}}>
      <ThreeCanvas width={width} height={height} shadows camera={{fov: 35, position: [0, 4.2, 14]}}>
        <Rebuild model={model} len={len} />
      </ThreeCanvas>
      <Dust />
      <AbsoluteFill style={{boxShadow: 'inset 0 0 260px rgba(40,20,5,0.7)'}} />
      <Caption title={title} sub={sub} />
    </AbsoluteFill>
  );
};

// carved stone tablet: letters chisel in one by one with light/shadow bevel
export const TabletScene: React.FC<{text: string; label?: string; len: number}> = ({text, label, len}) => {
  const f = useCurrentFrame();
  const n = Math.floor(interpolate(f, [8, Math.min(len - 10, 8 + text.length * 1.6)], [0, text.length], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}));
  return (
    <AbsoluteFill style={{background: '#20150c', justifyContent: 'center', alignItems: 'center'}}>
      <div style={{width: 1300, padding: '80px 90px', borderRadius: 18, background: 'radial-gradient(ellipse at 40% 30%, #cdb08a, #9d7f58 80%)',
        boxShadow: 'inset 0 0 80px rgba(60,35,10,0.6), 0 40px 90px rgba(0,0,0,0.7)', transform: `rotateX(8deg) scale(${interpolate(f, [0, len], [1, 1.05])})`}}>
        {label ? <div style={{fontFamily: cinzel, fontWeight: 600, fontSize: 28, color: '#5a3d1e', letterSpacing: 8, marginBottom: 24, textAlign: 'center'}}>{label.toUpperCase()}</div> : null}
        <div style={{fontFamily: cinzel, fontWeight: 800, fontSize: 64, lineHeight: 1.3, textAlign: 'center', color: '#6e4c26',
          textShadow: '-2px -2px 1px rgba(255,240,210,0.55), 2px 2px 2px rgba(40,20,5,0.8)'}}>
          {text.split('').map((ch, i) => <span key={i} style={{opacity: i < n ? 1 : 0}}>{ch}</span>)}
        </div>
      </div>
      <Dust />
    </AbsoluteFill>
  );
};

// stone timeline: the camera slides along a carved strip, each date lights up gold as we pass it
export const StoneTimeline: React.FC<{events: {year: string; label: string}[]; title?: string; len: number}> = ({events, title, len}) => {
  const f = useCurrentFrame(); const {width} = useVideoConfig();
  const gap = 520; const total = (events.length - 1) * gap;
  const x = interpolate(f, [10, len - 10], [width / 2, width / 2 - total], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic)});
  return (
    <AbsoluteFill style={{background: `linear-gradient(180deg, #3a2614, #1a1008)`}}>
      <div style={{position: 'absolute', top: 492, left: x - 200, width: total + 400, height: 26, background: 'linear-gradient(#b08d60, #7a5a36)', borderRadius: 13, boxShadow: '0 10px 30px rgba(0,0,0,0.6)'}} />
      {events.map((e, i) => {
        const ex = x + i * gap; const near = Math.max(0, 1 - Math.abs(ex - width / 2) / 400);
        return <div key={i} style={{position: 'absolute', left: ex - 200, top: 380, width: 400, textAlign: 'center'}}>
          <div style={{fontFamily: cinzel, fontWeight: 800, fontSize: 80, color: near > 0.5 ? SAND.gold : '#b99a70', textShadow: near > 0.5 ? `0 0 ${30 * near}px ${SAND.gold}` : undefined}}>{e.year}</div>
          <div style={{width: 30, height: 30, margin: '36px auto', borderRadius: 15, background: near > 0.5 ? SAND.gold : '#7a5a36', border: '4px solid #2b1d12'}} />
          <div style={{fontFamily: cormorant, fontWeight: 700, fontSize: 40, color: SAND.text, opacity: 0.4 + 0.6 * near}}>{e.label}</div>
        </div>;
      })}
      {title ? <div style={{position: 'absolute', top: 120, width: '100%', textAlign: 'center', fontFamily: cinzel, fontWeight: 800, fontSize: 64, color: SAND.text, letterSpacing: 8}}>{title}</div> : null}
      <Dust />
    </AbsoluteFill>
  );
};

// museum artefact on a turntable: photo cut-out gently rotates in 3D with a spotlight and a label card
export const ArtefactScene: React.FC<{img: string; name: string; where?: string; date?: string; len: number}> = ({img, name, where, date, len}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const k = spring({frame: f, fps, config: {damping: 20}});
  return (
    <AbsoluteFill style={{background: 'radial-gradient(ellipse at 40% 45%, #5a3d22 0%, #140c06 65%)', perspective: 1600}}>
      <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', left: -300}}>
        <Img src={staticFile(img)} style={{height: '70%', objectFit: 'contain', transform: `rotateY(${interpolate(f, [0, len], [-18, 18])}deg) scale(${0.9 + 0.1 * k})`,
          filter: 'drop-shadow(0 40px 50px rgba(0,0,0,0.8))'}} />
      </AbsoluteFill>
      <div style={{position: 'absolute', right: 140, top: '38%', width: 520, padding: '30px 36px', background: 'rgba(255,244,224,0.94)', borderLeft: `8px solid ${SAND.gold}`,
        transform: `translateX(${(1 - k) * 200}px)`, opacity: k}}>
        <div style={{fontFamily: cinzel, fontWeight: 800, fontSize: 40, color: SAND.ink}}>{name}</div>
        {where ? <div style={{fontFamily: cormorant, fontWeight: 700, fontSize: 30, color: '#6b4a2a', marginTop: 8}}>{where}</div> : null}
        {date ? <div style={{fontFamily: cormorant, fontWeight: 700, fontSize: 30, color: '#6b4a2a', fontStyle: 'italic'}}>{date}</div> : null}
      </div>
      <Dust />
    </AbsoluteFill>
  );
};
