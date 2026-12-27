// Channel brands: one logo, palette, type, sting, corner bug, trust card and evidence tags per channel.
// The same pieces appear in every long video, Short, thumbnail and the channel art, so viewers know the channel at a glance.
import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig, Easing} from 'remotion';
import {body, mono} from './fonts';
import {Mark, NK, RK, type Opt} from './BrandOptions';

const C = {extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const};
export type BrandT = {name: string; tagline: string; bg: string; panel: string; ink: string; hi: string; accent: string; head: string; headWeight: number; dark: boolean; caps: boolean; spacing: number; opt: Opt};
const mk = (o: Opt, dark: boolean): BrandT => ({name: o.name, tagline: o.tagline, bg: o.bg, panel: o.panel, ink: o.ink, hi: o.hi, accent: o.accent, head: o.font, headWeight: 900, dark, caps: !!o.caps, spacing: o.spacing || 0, opt: o});
export const BRANDS: Record<string, BrandT> = {news: mk(NK, true), sand: mk(RK, false)};
export const brandOf = (theme?: string) => (theme === 'news' || theme === 'noir' || theme === 'space' ? BRANDS.news : BRANDS.sand);

// ---- logo mark: drawn by the chosen option (brandPick.ts); t 0..1 plays its build animation
export const LogoMark: React.FC<{theme?: string; size?: number; t?: number}> = ({theme, size = 200, t = 1}) => <Mark o={brandOf(theme).opt} size={size} t={t} />;
// the channel name set in the brand type, second word in the brand colour
export const Wordmark: React.FC<{theme?: string; size: number; shadow?: boolean}> = ({theme, size, shadow}) => {
  const b = brandOf(theme); const [w1, w2] = b.name.split(' ');
  return <div style={{fontFamily: b.head, fontWeight: b.headWeight, fontSize: size * (b.caps ? 0.86 : 1), color: b.ink, lineHeight: 0.95, letterSpacing: b.spacing * size / 70, textTransform: b.caps ? 'uppercase' : 'none', whiteSpace: 'nowrap',
    textShadow: shadow ? '0 2px 10px rgba(0,0,0,0.85)' : undefined}}>{w1} <span style={{color: b.hi}}>{w2}</span></div>;
};

// ---- 2.4 s sting after the cold open: logo builds, name and tagline slide in. Same every video.
export const Sting: React.FC<{theme?: string}> = ({theme}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const b = brandOf(theme);
  const t = interpolate(f, [0, 36], [0, 1], C);
  const out = interpolate(f, [60, 72], [1, 0], C);
  const s = spring({frame: f - 14, fps, config: {damping: 14}});
  return (
    <AbsoluteFill style={{background: `radial-gradient(circle at 50% 50%, ${b.panel}, ${b.bg} 70%)`, opacity: out, justifyContent: 'center', alignItems: 'center', flexDirection: 'row', gap: 50}}>
      <LogoMark theme={theme} size={260} t={t} />
      <div style={{transform: `translateX(${(1 - s) * 60}px)`, opacity: s}}>
        <Wordmark theme={theme} size={120} />
        <div style={{fontFamily: body, fontWeight: 700, fontSize: 38, color: b.accent, marginTop: 16}}>{b.tagline}</div>
      </div>
    </AbsoluteFill>
  );
};

// ---- small corner bug, always bottom left
export const Bug: React.FC<{theme?: string}> = ({theme}) => (
  <div style={{position: 'absolute', left: 34, bottom: 30, display: 'flex', alignItems: 'center', gap: 12, opacity: 0.9, filter: 'drop-shadow(0 3px 8px rgba(0,0,0,0.6))'}}>
    <LogoMark theme={theme} size={52} />
    <div style={{color: '#fff'}}><Wordmark theme={theme} size={26} shadow /></div>
  </div>
);

// ---- evidence tag (Second Channel's trust device; news uses CONFIRMED / NOT YET KNOWN)
const TAGS: Record<string, {label: string; c: string}> = {
  evidence: {label: 'EVIDENCE', c: '#2f8f5b'}, theory: {label: 'THEORY', c: '#c9822b'}, legend: {label: 'LEGEND', c: '#8a5bb5'},
  reconstruction: {label: 'ARTISTIC RECONSTRUCTION', c: '#6b6f75'}, confirmed: {label: 'CONFIRMED', c: '#2f8f5b'},
  unknown: {label: 'NOT YET KNOWN', c: '#c9822b'}, disputed: {label: 'DISPUTED', c: '#c0392b'},
};
export const EvidenceTag: React.FC<{kind: string; note?: string; theme?: string; len: number}> = ({kind, note, theme, len}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const tg = TAGS[kind] || TAGS.evidence;
  const s = spring({frame: f, fps, config: {damping: 12}});
  const out = interpolate(f, [len - 10, len], [1, 0], C);
  const b = brandOf(theme);
  return (
    <div style={{position: 'absolute', left: 60, top: 250, transform: `translateX(${(1 - s) * -400}px)`, opacity: out, display: 'flex', alignItems: 'stretch', boxShadow: '0 10px 30px rgba(0,0,0,0.45)'}}>
      <div style={{background: tg.c, color: '#fff', fontFamily: mono, fontWeight: 700, fontSize: 26, letterSpacing: 3, padding: '10px 18px'}}>{tg.label}</div>
      {note ? <div style={{background: b.panel + 'ee', color: b.ink, fontFamily: body, fontWeight: 700, fontSize: 26, padding: '10px 18px'}}>{note}</div> : null}
    </div>
  );
};

// ---- trust card: the sources behind the video, shown near the end of every video
export const TrustCard: React.FC<{theme?: string; sources: string[]; len: number}> = ({theme, sources, len}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const b = brandOf(theme);
  const hosts = Array.from(new Set(sources.map((u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } }))).slice(0, 8);
  const s = spring({frame: f, fps, config: {damping: 15}});
  const out = interpolate(f, [len - 12, len], [1, 0], C);
  return (
    <div style={{position: 'absolute', right: 60, top: 140, width: 560, transform: `translateX(${(1 - s) * 700}px)`, opacity: out, background: b.panel + 'f5',
      border: `4px solid ${b.hi}`, borderRadius: 22, padding: '26px 30px', boxShadow: '0 20px 50px rgba(0,0,0,0.5)'}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 14}}><LogoMark theme={theme} size={54} />
        <div style={{fontFamily: b.head, fontWeight: b.headWeight, fontSize: 30, color: b.ink}}>WHERE THIS COMES FROM</div></div>
      {hosts.map((h, i) => <div key={h} style={{marginTop: 12, fontFamily: mono, fontSize: 24, color: b.ink, opacity: interpolate(f, [8 + i * 5, 16 + i * 5], [0, 1], C)}}>✓ {h}</div>)}
      <div style={{marginTop: 18, fontFamily: body, fontWeight: 700, fontSize: 22, color: b.accent}}>All links in the description. Mistakes get corrected in a pinned comment.</div>
    </div>
  );
};

// ---- channel art (rendered as stills): profile picture, banner, watermark
export const ChannelArt: React.FC<{theme?: string; kind: 'avatar' | 'banner' | 'watermark'}> = ({theme, kind}) => {
  const b = brandOf(theme);
  const {width, height} = useVideoConfig();
  if (kind !== 'banner') return <AbsoluteFill style={{background: kind === 'watermark' ? 'transparent' : b.bg, justifyContent: 'center', alignItems: 'center'}}><LogoMark theme={theme} size={Math.min(width, height) * (kind === 'watermark' ? 1 : 0.82)} /></AbsoluteFill>;
  return (
    <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 50%, ${b.panel}, ${b.bg} 70%)`}}>
      {/* the safe area for all devices is the centre 1546 x 423 */}
      <div style={{position: 'absolute', left: (width - 1546) / 2, top: (height - 423) / 2, width: 1546, height: 423, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 50}}>
        <LogoMark theme={theme} size={300} />
        <div><Wordmark theme={theme} size={130} />
          <div style={{fontFamily: body, fontWeight: 700, fontSize: 46, color: b.accent, marginTop: 16}}>{b.tagline}</div></div>
      </div>
    </AbsoluteFill>
  );
};
