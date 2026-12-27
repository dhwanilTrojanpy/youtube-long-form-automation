// Documentary toolkit: animated maps, cut-out portraits, newspaper / document clippings, archival footage,
// big question text, comparison bars, source tags and the episode badge. Every block is a full-screen layer.
import React, {useMemo} from 'react';
import {NK, RK} from './BrandOptions';
import {AbsoluteFill, Img, OffthreadVideo, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing, random} from 'remotion';
import {geoMercator, geoPath, geoCentroid, geoNaturalEarth1, GeoProjection} from 'd3-geo';
import {feature} from 'topojson-client';
import {evolvePath} from '@remotion/paths';
import {noise2D} from '@remotion/noise';
import world from 'world-atlas/countries-50m.json';
import {body, display, serif, GOLD} from './fonts';

export type Theme = {bg: string; land: string; border: string; sea: string; accent: string; accent2: string; text: string};
export const THEMES: Record<string, Theme> = {
  // documentary collage (history / geopolitics)
  doc: {bg: '#e9e4d8', land: '#c9c3b5', border: '#f4f1ea', sea: '#dcd6c8', accent: '#d7263d', accent2: '#1b6ca8', text: '#16161a'},
  // dark cinematic (money / mysteries)
  noir: {bg: '#0d0e12', land: '#2a2c33', border: '#0d0e12', sea: '#121419', accent: GOLD, accent2: '#5aa9e6', text: '#ffffff'},
  news: {bg: NK.bg, land: NK.land, border: NK.hi + '55', sea: NK.panel, accent: NK.accent, accent2: NK.hi, text: NK.ink},
  sand: {bg: '#e9d3a8', land: '#d4b483', border: '#f3e3c3', sea: '#c9a77a', accent: RK.paper!.hi, accent2: RK.paper!.a, text: RK.paper!.ink},
  // retro 1950s educational film (psychology / human behaviour)
  retro: {bg: '#f3e6c8', land: '#d9c7a0', border: '#f3e6c8', sea: '#e8d9b5', accent: '#e4572e', accent2: '#2a9d8f', text: '#26201a'},
  // space / science
  space: {bg: '#05060d', land: '#1b2340', border: '#05060d', sea: '#070a18', accent: '#7cf0ff', accent2: '#b388ff', text: '#ffffff'},
};

const countries: any = (feature(world as any, (world as any).objects.countries) as any).features;
const ALIAS: Record<string, string> = {'usa': 'United States of America', 'united states': 'United States of America', 'us': 'United States of America',
  'uk': 'United Kingdom', 'britain': 'United Kingdom', 'great britain': 'United Kingdom', 'england': 'United Kingdom', 'russia': 'Russia',
  'ussr': 'Russia', 'soviet union': 'Russia', 'czech republic': 'Czechia', 'congo': 'Dem. Rep. Congo', 'south korea': 'South Korea'};
const byName = (n: string) => {
  const k = ALIAS[n.toLowerCase()] || n;
  return countries.find((c: any) => c.properties.name.toLowerCase() === k.toLowerCase());
};
// largest polygon only (so France zooms to France, not France + French Guiana)
const mainland = (f: any) => {
  if (!f || f.geometry.type !== 'MultiPolygon') return f;
  const area = (poly: number[][][]) => {
    const r = poly[0]; let a = 0;
    for (let i = 0; i < r.length - 1; i++) a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1];
    return Math.abs(a);
  };
  const best = [...f.geometry.coordinates].sort((x: any, y: any) => area(y) - area(x))[0];
  return {...f, geometry: {type: 'Polygon', coordinates: best}};
};

export const SourceTag: React.FC<{text?: string; dark?: boolean}> = ({text, dark = true}) =>
  text ? (
    <div style={{position: 'absolute', right: 28, bottom: 22, fontFamily: body, fontSize: 17, fontWeight: 500,
      color: dark ? 'rgba(255,255,255,0.75)' : 'rgba(0,0,0,0.6)', letterSpacing: 0.5}}>{text}</div>
  ) : null;

// ---------------------------------------------------------------- MAP
export type MapSpec = {
  highlight?: {name: string; color?: string; label?: string}[];
  arrows?: {from: [number, number] | string; to: [number, number] | string; label?: string}[];
  pins?: {at: [number, number]; label: string}[];
  focus?: string[]; // countries to zoom to (defaults to highlighted ones)
  title?: string;
  theme?: string;
};

export const MapScene: React.FC<{spec: MapSpec; len: number}> = ({spec, len}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const th = THEMES[spec.theme || 'doc'] || THEMES.doc;
  const hi = spec.highlight || [];
  const focusFeats = (spec.focus || hi.map((h) => h.name)).map(byName).filter(Boolean).map(mainland);
  const zoom = interpolate(frame, [0, Math.min(len * 0.4, fps * 1.8)], [0, 1], {extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic)});
  const drift = interpolate(frame, [0, len], [1, 1.05]);
  const proj: GeoProjection = useMemo(() => geoNaturalEarth1(), []);
  // world view -> focus view
  const worldP = geoNaturalEarth1().fitExtent([[60, 60], [width - 60, height - 60]], {type: 'Sphere'} as any);
  const target = focusFeats.length
    ? geoMercator().fitExtent([[width * 0.25, height * 0.22], [width * 0.75, height * 0.82]], {type: 'FeatureCollection', features: focusFeats} as any)
    : worldP;
  const p = focusFeats.length ? geoMercator() : geoNaturalEarth1();
  const s0 = focusFeats.length ? worldP.scale() * 1.0 : worldP.scale();
  const s1 = target.scale();
  const c0 = [0, 20];
  const c1 = focusFeats.length ? geoCentroid({type: 'FeatureCollection', features: focusFeats} as any) : [0, 20];
  const sc = Math.exp(interpolate(zoom, [0, 1], [Math.log(s0 * 0.85), Math.log(s1)])) * drift;
  const cen: [number, number] = [interpolate(zoom, [0, 1], [c0[0], c1[0]]), interpolate(zoom, [0, 1], [c0[1], c1[1]])];
  p.scale(sc).center(cen).translate([width / 2, height / 2]);
  const path = geoPath(p);
  void proj;
  const colorOf = (n: string) => hi.find((h) => h.name.toLowerCase() === n.toLowerCase());
  return (
    <AbsoluteFill style={{background: th.sea}}>
      <svg width={width} height={height}>
        {countries.map((c: any, i: number) => {
          const h = colorOf(c.properties.name);
          const k = h ? spring({frame: frame - Math.round(len * 0.2) - hi.indexOf(h) * 6, fps, config: {damping: 200}}) : 0;
          const hc = h?.color === 'red' ? th.accent : h?.color === 'blue' ? th.accent2 : h?.color; const fill = h ? (k > 0.01 ? hc || th.accent : th.land) : th.land;
          return <path key={i} d={path(c) || ''} fill={fill} fillOpacity={h ? 0.35 + 0.65 * k : 1} stroke={th.border} strokeWidth={1.2} />;
        })}
        {(spec.arrows || []).map((a, i) => {
          const ll = (v: any): [number, number] => {
            if (Array.isArray(v)) return v as [number, number];
            const f = mainland(byName(String(v)));
            return f ? (geoCentroid(f as any) as [number, number]) : [0, 0];
          };
          const A = p(ll(a.from)) || [0, 0], B = p(ll(a.to)) || [0, 0];
          const mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2 - Math.hypot(B[0] - A[0], B[1] - A[1]) * 0.25;
          const d = `M ${A[0]} ${A[1]} Q ${mx} ${my} ${B[0]} ${B[1]}`;
          const prog = interpolate(frame, [len * 0.35 + i * 10, len * 0.35 + i * 10 + fps * 1.2], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
          const ev = evolvePath(prog, d);
          return (
            <g key={i}>
              <path d={d} stroke={th.accent} strokeWidth={8} fill="none" strokeLinecap="round" strokeDasharray={ev.strokeDasharray} strokeDashoffset={ev.strokeDashoffset} />
              {prog > 0.98 ? <circle cx={B[0]} cy={B[1]} r={12} fill={th.accent} /> : null}
              {a.label && prog > 0.5 ? <text x={mx} y={my - 14} textAnchor="middle" fontFamily={body} fontWeight={800} fontSize={30} fill={th.text} stroke={th.bg} strokeWidth={6} paintOrder="stroke">{a.label}</text> : null}
            </g>
          );
        })}
      </svg>
      {hi.filter((h) => h.label).map((h, i) => {
        const f = mainland(byName(h.name)); if (!f) return null;
        const [x, y] = path.centroid(f);
        const k = spring({frame: frame - Math.round(len * 0.3) - i * 6, fps, config: {damping: 14, stiffness: 160}});
        return (
          <div key={i} style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) scale(${k})`,
            background: '#16161a', color: '#fff', fontFamily: body, fontWeight: 800, fontSize: 30, padding: '6px 16px', borderRadius: 6,
            letterSpacing: 1, whiteSpace: 'nowrap', boxShadow: '0 6px 18px rgba(0,0,0,0.35)'}}>{h.label.toUpperCase()}</div>
        );
      })}
      {(spec.pins || []).map((pn, i) => {
        const P = p(pn.at) || [0, 0];
        const k = spring({frame: frame - Math.round(len * 0.4) - i * 8, fps, config: {damping: 12}});
        return (
          <div key={i} style={{position: 'absolute', left: P[0], top: P[1], transform: `translate(-50%, -100%) scale(${k})`, textAlign: 'center'}}>
            <div style={{fontFamily: body, fontWeight: 800, fontSize: 26, color: '#fff', background: th.accent2, padding: '4px 12px', borderRadius: 6}}>{pn.label}</div>
            <div style={{width: 4, height: 26, background: th.accent2, margin: '0 auto'}} />
          </div>
        );
      })}
      {spec.title ? <div style={{position: 'absolute', top: 50, left: 70, fontFamily: display, fontSize: 72, color: th.text, letterSpacing: 3}}>{spec.title.toUpperCase()}</div> : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- CUT-OUT PORTRAIT(S) on coloured backdrop
export const CutoutScene: React.FC<{items: {img: string; label?: string}[]; bg?: string; backdrop?: string; title?: string; len: number; theme?: string}> = (
  {items, bg, backdrop, title, len, theme}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const th = THEMES[theme || 'doc'] || THEMES.doc;
  const n = items.length;
  return (
    <AbsoluteFill style={{background: bg || th.accent, overflow: 'hidden'}}>
      {backdrop ? <Img src={staticFile(backdrop)} style={{position: 'absolute', width: '100%', height: '100%', objectFit: 'cover',
        filter: 'grayscale(1) contrast(1.1) brightness(0.9)', mixBlendMode: 'multiply', opacity: 0.55,
        transform: `scale(${1.1 + frame / len * 0.06})`}} /> : null}
      {/* halftone rays */}
      <AbsoluteFill style={{background: `repeating-conic-gradient(from ${frame * 0.15}deg at 50% 110%, rgba(255,255,255,0.07) 0deg 6deg, rgba(0,0,0,0) 6deg 12deg)`}} />
      {items.map((it, i) => {
        const k = spring({frame: frame - i * 6, fps, config: {damping: 16, stiffness: 120}});
        const slotW = width / n;
        const x = slotW * i + slotW / 2;
        const from = (i % 2 ? 1 : -1) * 300;
        return (
          <div key={i} style={{position: 'absolute', left: x, bottom: 0, transform: `translateX(-50%) translateX(${(1 - k) * from}px) scale(${1 + frame / len * 0.04})`,
            transformOrigin: 'bottom center', opacity: k, textAlign: 'center'}}>
            <Img src={staticFile(it.img)} style={{maxHeight: height * (n > 1 ? 0.82 : 0.9), maxWidth: slotW * 0.95,
              filter: 'drop-shadow(0 20px 40px rgba(0,0,0,0.45)) contrast(1.05)'}} />
            {it.label ? <div style={{position: 'absolute', bottom: 40, left: '50%', transform: 'translateX(-50%)', background: '#16161a', color: '#fff',
              fontFamily: body, fontWeight: 800, fontSize: 34, padding: '8px 20px', whiteSpace: 'nowrap', letterSpacing: 1}}>{it.label.toUpperCase()}</div> : null}
          </div>
        );
      })}
      {n === 2 ? <div style={{position: 'absolute', left: '50%', top: '42%', transform: `translate(-50%,-50%) scale(${spring({frame: frame - 10, fps, config: {damping: 10}})})`,
        fontFamily: display, fontSize: 150, color: '#fff', textShadow: '0 8px 30px rgba(0,0,0,0.5)'}}>VS</div> : null}
      {title ? <div style={{position: 'absolute', top: 60, width: '100%', textAlign: 'center', fontFamily: display, fontSize: 96, color: '#fff',
        textShadow: '0 8px 30px rgba(0,0,0,0.5)', opacity: interpolate(frame, [4, 12], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>{title.toUpperCase()}</div> : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- CLIPPING: real scan + headline card + highlighter
export const ClippingScene: React.FC<{img?: string; headline?: string; quote?: string; source?: string; date?: string; len: number}> = (
  {img, headline, quote, source, date, len}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const seed = (headline || quote || 'x').length;
  const tilt = (random(`t${seed}`) - 0.5) * 5;
  const k = spring({frame, fps, config: {damping: 15, stiffness: 110}});
  const card = spring({frame: frame - 10, fps, config: {damping: 16, stiffness: 120}});
  const hl = interpolate(frame, [22, 22 + fps * 1.2], [0, 100], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  // torn edge polygon
  const pts = new Array(40).fill(0).map((_, i) => `${(i / 39) * 100}% ${random(`e${seed}${i}`) * 3}%`).join(',');
  const pts2 = new Array(40).fill(0).map((_, i) => `${100 - (i / 39) * 100}% ${97 + random(`f${seed}${i}`) * 3}%`).join(',');
  return (
    <AbsoluteFill style={{background: 'radial-gradient(circle at 50% 40%, #3a3733, #121110)', overflow: 'hidden'}}>
      {img ? (
        <div style={{position: 'absolute', left: width * 0.07, top: height * 0.08, width: width * (headline || quote ? 0.5 : 0.86), height: height * 0.84,
          transform: `translateY(${(1 - k) * 200}px) rotate(${tilt}deg) scale(${1.02 + frame / len * 0.05})`, opacity: k,
          clipPath: `polygon(${pts},${pts2})`, background: '#efe7d6', boxShadow: '0 30px 80px rgba(0,0,0,0.6)'}}>
          <Img src={staticFile(img)} style={{width: '100%', height: '100%', objectFit: 'cover', filter: 'sepia(0.35) contrast(1.15) grayscale(0.4)'}} />
        </div>
      ) : null}
      {headline || quote ? (
        <div style={{position: 'absolute', right: width * 0.06, top: height * 0.2, width: width * (img ? 0.4 : 0.7), left: img ? undefined : width * 0.15,
          background: '#f6f1e6', padding: '44px 50px', transform: `translateX(${(1 - card) * 500}px) rotate(${-tilt * 0.6}deg)`, opacity: card,
          boxShadow: '0 30px 70px rgba(0,0,0,0.55)'}}>
          {source ? <div style={{fontFamily: serif, fontWeight: 900, fontSize: 30, color: '#16161a', borderBottom: '3px double #16161a', paddingBottom: 10,
            textTransform: 'uppercase', letterSpacing: 2}}>{source}{date ? <span style={{float: 'right', fontFamily: body, fontSize: 20, fontWeight: 600}}>{date}</span> : null}</div> : null}
          {headline ? <div style={{fontFamily: serif, fontWeight: 900, fontSize: 56, lineHeight: 1.05, color: '#16161a', marginTop: 18}}>{headline}</div> : null}
          {quote ? (
            <div style={{fontFamily: serif, fontSize: 32, lineHeight: 1.4, color: '#222', marginTop: 20}}>
              <span style={{backgroundImage: `linear-gradient(transparent 55%, rgba(255,214,0,0.85) 55%)`, backgroundSize: `${hl}% 100%`,
                backgroundRepeat: 'no-repeat'}}>{quote}</span>
            </div>
          ) : null}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- FOOTAGE: real archival / NASA / stock clip
export const FootageScene: React.FC<{src: string; len: number; bw?: boolean; source?: string}> = ({src, len, bw, source}) => {
  const frame = useCurrentFrame();
  const sc = interpolate(frame, [0, len], [1.04, 1.12]);
  const jitter = noise2D('fj', frame / 2, 0) * 1.2;
  return (
    <AbsoluteFill style={{background: 'black', overflow: 'hidden'}}>
      <OffthreadVideo src={staticFile(src)} muted style={{width: '100%', height: '100%', objectFit: 'cover',
        transform: `scale(${sc}) translateY(${jitter}px)`, filter: bw ? 'grayscale(1) contrast(1.15)' : 'contrast(1.06) saturate(0.95)'}} />
      <SourceTag text={source} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- QUESTION / PUNCH TEXT over a darkened picture
export const QuestionScene: React.FC<{text: string; img?: string; len: number; color?: string}> = ({text, img, len, color}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const words = text.toUpperCase().split(' ');
  return (
    <AbsoluteFill style={{background: '#101014', justifyContent: 'center', alignItems: 'center', overflow: 'hidden'}}>
      {img ? <Img src={staticFile(img)} style={{position: 'absolute', width: '100%', height: '100%', objectFit: 'cover',
        filter: 'grayscale(1) brightness(0.35) blur(2px)', transform: `scale(${1.1 + frame / len * 0.08})`}} /> : null}
      <div style={{fontFamily: display, fontSize: 170, lineHeight: 0.95, textAlign: 'center', maxWidth: 1600, color: '#fff'}}>
        {words.map((w, i) => {
          const k = spring({frame: frame - i * 3, fps, config: {damping: 11, stiffness: 180}});
          const last = i === words.length - 1;
          return <span key={i} style={{display: 'inline-block', marginRight: 26, transform: `scale(${interpolate(k, [0, 1], [2.2, 1])})`, opacity: k,
            color: last ? color || '#ff3b3b' : '#fff', textShadow: '0 10px 40px rgba(0,0,0,0.7)'}}>{w}</span>;
        })}
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- COMPARE bars
export const CompareScene: React.FC<{title?: string; items: {label: string; value: number; display?: string; color?: string}[]; len: number; theme?: string}> = (
  {title, items, len, theme}) => {
  const frame = useCurrentFrame();
  const {fps, width} = useVideoConfig();
  const th = THEMES[theme || 'doc'] || THEMES.doc;
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <AbsoluteFill style={{background: th.bg, padding: '110px 140px'}}>
      {title ? <div style={{fontFamily: display, fontSize: 84, color: th.text, marginBottom: 50, letterSpacing: 2}}>{title.toUpperCase()}</div> : null}
      {items.map((it, i) => {
        const k = interpolate(frame, [10 + i * 8, 10 + i * 8 + fps * 1.1], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
        const w = (width - 600) * (it.value / max) * k;
        return (
          <div key={i} style={{display: 'flex', alignItems: 'center', marginBottom: 34}}>
            <div style={{width: 300, fontFamily: body, fontWeight: 800, fontSize: 34, color: th.text}}>{it.label}</div>
            <div style={{height: 70, width: w, background: it.color || (i ? th.accent2 : th.accent), borderRadius: 4}} />
            <div style={{marginLeft: 20, fontFamily: display, fontSize: 64, color: th.text, opacity: k}}>{k > 0.95 ? it.display || it.value.toLocaleString('en-US') : ''}</div>
          </div>
        );
      })}
      <div style={{display: 'none'}}>{len}</div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- EPISODE badge (after the trailer)
export const EpisodeBadge: React.FC<{series?: string; episode?: number; part?: string; len: number}> = ({series, episode, part, len}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const k = spring({frame, fps, config: {damping: 15, stiffness: 140}});
  const out = interpolate(frame, [len - 10, len], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{justifyContent: 'flex-start', alignItems: 'flex-start', padding: 60, opacity: out}}>
      <div style={{display: 'flex', alignItems: 'stretch', transform: `translateX(${(1 - k) * -500}px)`, boxShadow: '0 12px 30px rgba(0,0,0,0.5)'}}>
        <div style={{background: GOLD, color: '#111', fontFamily: display, fontSize: 64, padding: '6px 24px', display: 'flex', alignItems: 'center'}}>
          {episode != null ? `EP ${String(episode).padStart(2, '0')}` : 'NEW'}
        </div>
        <div style={{background: 'rgba(12,12,16,0.88)', padding: '10px 26px'}}>
          <div style={{fontFamily: body, fontWeight: 700, fontSize: 22, color: GOLD, letterSpacing: 4}}>{(series || '').toUpperCase()}</div>
          {part ? <div style={{fontFamily: body, fontWeight: 800, fontSize: 32, color: '#fff'}}>{part}</div> : null}
        </div>
      </div>
    </AbsoluteFill>
  );
};
