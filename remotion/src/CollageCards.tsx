// Your Channel designed cards (owner, 2026-12-23: the "Part 1, Part 2" cards looked "so simple"; every video should
// end on like / share / subscribe; every video takes its own colour theme).
//   chaptercard  3 variants (photo | document | split): a real picture of the chapter, graded in the theme's two tones,
//                slow push and parallax, a torn band or marker stroke wiping across, the title arriving word by word,
//                the chapter counted in hand-drawn ticks (never "Part 1"), one tease line, a rail of all chapter names
//   turncard     for videos without chapters: one marker-underlined phrase over the running picture, 1.2 s, no number
//   endcard      the closing moment of the long video: channel mark, closing line, like / share / subscribe drawn by hand
//   LikeShareSub the three hand-drawn icons, shared with the Shorts end card (LongformShort.tsx)
// Everything is drawn in code as vector paths: no emoji, no stock icons, no platform logo or interface.
// All colours come from the look (remotion/src/longformThemes.json). Nothing sits in the bottom 200 px.
import React from 'react';
import {AbsoluteFill, Img, OffthreadVideo, interpolate, spring, useCurrentFrame, useVideoConfig, Easing, random} from 'remotion';
import {uSerif, uCond, uType} from './longformFonts';
import {CL, SP, Paper, Grain, SourceLine, Marked, Fit, lookOf, onColor, shade, src, sourceText, Look} from './Collage';
import {MarkerStroke} from './PrintThumb';
import {MarkerMark} from './LongformBrand';
import {Draw, wobbly, loop, torn, Tape} from './CollageKit';

const isVid = (p?: string) => !!p && /\.(mp4|mov|webm|m4v|mkv|ogv)$/i.test(p);
const eo = (f: number, a: number, b: number) => interpolate(f, [a, b], [0, 1], {...CL, easing: Easing.out(Easing.cubic)});

/** A real picture (or a muted clip) graded in two tones of the theme: the dark tone in the shadows, the light in the highlights. */
export const Duotone: React.FC<{p?: string; start?: number; dark: string; light: string; scale?: number; x?: number; y?: number; focus?: string; dim?: number}> = ({p, start = 0, dark, light, scale = 1, x = 0, y = 0, focus, dim = 1}) => {
  const {fps} = useVideoConfig();
  const st: React.CSSProperties = {position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', objectPosition: focus || '50% 30%', filter: `grayscale(1) contrast(1.28) brightness(${1.04 * dim})`,
    transform: `scale(${scale}) translate(${x}px, ${y}px)`};
  return (
    <AbsoluteFill style={{overflow: 'hidden', isolation: 'isolate', background: dark}}>
      {p ? (isVid(p) ? <OffthreadVideo src={src(p)} muted startFrom={Math.round(start * fps)} style={st} /> : <Img src={src(p)} style={st} />) : null}
      <AbsoluteFill style={{background: dark, mixBlendMode: 'lighten'}} />
      <AbsoluteFill style={{background: light, mixBlendMode: 'multiply'}} />
    </AbsoluteFill>
  );
};

/** The chapter counted by hand: m short strokes, the first n drawn in the highlight, the fifth of each group crossing the four. */
const Ticks: React.FC<{n: number; m: number; start: number; on: string; off: string; h?: number; seed?: string}> = ({n, m, start, on, off, h = 54, seed = 'tk'}) => {
  const gap = h * 0.36, group = h * 0.5; let x = 8; const els: React.ReactNode[] = [];
  for (let k = 0; k < m; k++) {
    const fifth = k % 5 === 4; const lit = k < n; const s = start + k * 3;
    if (fifth) { const x0 = x - gap * 4 - 6; els.push(<Draw key={k} d={wobbly(x0, h * 0.86, x - gap + 8, h * 0.2, seed + k, 1.6)} start={lit ? s : -99} frames={6} color={lit ? on : off} width={h * 0.13} />); x += group; }
    else { els.push(<Draw key={k} d={wobbly(x + (random(seed + 'a' + k) - 0.5) * 4, h * 0.1, x + (random(seed + 'b' + k) - 0.5) * 5, h * 0.94, seed + k, 1.4)} start={lit ? s : -99} frames={5} color={lit ? on : off} width={h * 0.13} />); x += gap; }
  }
  return <svg width={x + 10} height={h * 1.06} style={{overflow: 'visible', display: 'block'}}>{els}</svg>;
};

/** The title, one word after another, each rising out of its own line. */
export const Words: React.FC<{text: string; start: number; step?: number; size: number; color: string; maxW: number; lh?: number; center?: boolean}> = ({text, start, step = 4, size, color, maxW, lh = 1.16, center}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const words = String(text || '').split(/\s+/).filter(Boolean);
  return (
    <div style={{display: 'flex', flexWrap: 'wrap', justifyContent: center ? 'center' : undefined, columnGap: size * 0.26, maxWidth: maxW, fontFamily: uCond, fontSize: size, lineHeight: lh, textTransform: 'uppercase', letterSpacing: size * 0.012, color}}>
      {words.map((w, k) => { const s = spring({frame: f - start - k * step, fps, config: {damping: 15, stiffness: 190, mass: 0.7}});
        return <span key={k} style={{display: 'inline-block', overflow: 'hidden', paddingTop: size * 0.06, marginTop: -size * 0.06}}><span style={{display: 'inline-block', transform: `translateY(${(1 - s) * 105}%) rotate(${(1 - s) * 5}deg)`, transformOrigin: '0 100%'}}>{w}</span></span>; })}
    </div>
  );
};
export const fit = (text: string, maxW: number, max: number, min: number) => {
  const words = String(text || '').split(/\s+/); const longest = Math.max(...words.map((w) => w.length), 1); const n = String(text || '').length;
  const one = maxW / (n * 0.5 + 0.4);                 // on one line
  const two = Math.min(maxW / (Math.max(longest, Math.ceil(n / 2) + 2) * 0.5 + 0.4), max * 0.8); // on two
  return Math.round(Math.max(min, Math.min(max, Math.max(one, words.length > 1 ? two : 0))));
};

/** The rail: every chapter of the video by name, the current one lit, the line filling up to it. */
const Rail: React.FC<{chapters: string[]; n: number; start: number; look: Look; text: string; dim: string; left?: number; top?: number; width?: number}> = ({chapters, n, start, look, text, dim, left = 120, top = 768, width = 1680}) => {
  const f = useCurrentFrame();
  const m = chapters.length; if (m < 2) return null;
  const cw = width / m; const cur = Math.max(0, Math.min(m - 1, n - 1));
  const chars = chapters.reduce((a, c) => a + c.length, 0);
  const fs = Math.max(17, Math.min(27, Math.round((width / Math.max(40, chars + m * 3)) * 1.75)));
  const x = (k: number) => cw * (k + 0.5);
  const line = eo(f, start, start + 12);
  const fill = interpolate(f, [start + 8, start + 24], [cur > 0 ? x(cur - 1) : 0, x(cur)], {...CL, easing: Easing.inOut(Easing.cubic)});
  return (
    <div style={{position: 'absolute', left, top, width, height: 110}}>
      <div style={{position: 'absolute', left: 0, top: 10, width: width * line, height: 3, background: dim}} />
      <div style={{position: 'absolute', left: 0, top: 8, width: f >= start + 8 ? fill : 0, height: 7, background: look.accent2}} />
      {chapters.map((c, k) => { const on = k === cur; const done = k < cur; const o = eo(f, start + 4 + k * 2, start + 12 + k * 2);
        const lit = on ? interpolate(f, [start + 20, start + 26], [0, 1], CL) : 0;
        return <React.Fragment key={k}>
          <div style={{position: 'absolute', left: x(k) - (on ? 10 : 6), top: on ? 1 : 5, width: on ? 20 : 12, height: on ? 20 : 12, borderRadius: 12, background: on ? (lit > 0.5 ? look.accent2 : dim) : done ? look.accent2 : dim,
            transform: `scale(${o * (1 + lit * 0.15)})`, boxShadow: on && lit > 0.5 ? `0 0 0 4px ${text}` : undefined}} />
          <div style={{position: 'absolute', left: cw * k + 4, width: cw - 8, top: 36, textAlign: 'center', fontFamily: uType, fontSize: fs, lineHeight: 1.16, letterSpacing: 0.6, textTransform: 'uppercase', opacity: o * (on ? 1 : done ? 0.86 : 0.55), color: text}}>
            <span style={on ? {background: `linear-gradient(${look.accent2}, ${look.accent2}) no-repeat 0 50% / ${lit * 100}% 100%`, color: lit > 0.5 ? look.hiText : text, padding: '5px 8px 1px', boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone'} as React.CSSProperties : undefined}>{c.length > 24 ? c.slice(0, 22) + '…' : c}</span>
          </div>
        </React.Fragment>; })}
    </div>
  );
};

// ---------------------------------------------------------------- chapter card
// data: {title, n, m, chapters[], image (a real photo, document or clip of the chapter; else the next shot's picture), variant:
//        "photo" | "document" | "split", tease, focus, credit | source, start (s into a clip)}
export const ChapterCard: React.FC<SP> = ({d, len, theme}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const look = lookOf(theme);
  const chapters: string[] = d.chapters || [];
  const m = Math.max(1, d.m || chapters.length || d.n || 1); const n = Math.max(1, Math.min(m, d.n || 1));
  const title: string = d.title || chapters[n - 1] || '';
  const pic: string | undefined = d.video || d.image;
  const variant: string = d.variant || (d.style === 'pill' ? 'document' : look.v.chapters[(n - 1) % look.v.chapters.length] || 'photo');
  const q = Math.min(1, Math.max(0.55, len / 84)); const at = (x: number) => Math.round(x * q); // a short card runs the same moves faster
  const sec = f / fps;
  const dark = look.duo[0], light = shade(look.accent2, 0.38);
  const credit = d.credit || sourceText(d);
  const blackLook = lookOf({...theme, paper: 'black'});
  const flash = <AbsoluteFill style={{background: look.accent2, opacity: interpolate(f, [0, 2, 6], [0.5, 0.3, 0], CL), mixBlendMode: 'screen', pointerEvents: 'none'}} />;
  const counter = (on: string, off: string, col: string, size = 54) => (
    <div style={{display: 'flex', alignItems: 'flex-end', gap: 20}}>
      <Ticks n={n} m={m} start={at(12)} on={on} off={off} h={size} seed={`tk${title}`} />
      <div style={{fontFamily: uType, fontSize: size * 0.5, letterSpacing: 2, color: col, opacity: interpolate(f, [at(16), at(24)], [0, 0.85], CL), paddingBottom: 2}}>{n} / {m}</div>
    </div>
  );
  const tease = (color: string, bar: string, w = 1100) => d.tease ? (
    <div style={{display: 'flex', alignItems: 'stretch', gap: 20, marginTop: 30, maxWidth: w, opacity: interpolate(f, [at(34), at(44)], [0, 1], CL), transform: `translateX(${interpolate(f, [at(34), at(46)], [-26, 0], {...CL, easing: Easing.out(Easing.cubic)})}px)`}}>
      <div style={{width: 8, background: bar, flexShrink: 0}} />
      <div style={{fontFamily: uSerif, fontStyle: 'italic', fontWeight: 600, fontSize: 46, lineHeight: 1.22, color}}>{d.tease}</div>
    </div>
  ) : null;

  if (variant === 'document') {
    // the chapter's page or print lies tilted on the desk; a marker stroke runs under the title beside it
    const size = fit(title, 820, 180, 92);
    const inP = spring({frame: f - 1, fps, config: {damping: 16, stiffness: 120, mass: 0.9}});
    const wipe = eo(f, at(8), at(22));
    const W = 760, H = 900;
    return (
      <Paper look={look}>
        <AbsoluteFill style={{perspective: 2200}}>
          <div style={{position: 'absolute', left: 1050 + sec * 5, top: 40 - sec * 7, width: W, height: H, transformOrigin: '50% 50%',
            transform: `translateY(${(1 - inP) * -90}px) rotateX(${9 - sec * 0.5}deg) rotateY(${-13 + sec * 0.9}deg) rotateZ(${4 + (1 - inP) * 5}deg) scale(${1 + sec * 0.012})`, opacity: Math.min(1, inP * 3),
            boxShadow: `0 ${30 + (1 - inP) * 40}px ${60 + (1 - inP) * 40}px rgba(20,14,4,0.38), 0 0 0 1px rgba(0,0,0,0.1)`, background: '#fdfcf8', padding: 16, boxSizing: 'border-box'}}>
            <div style={{position: 'relative', width: '100%', height: '100%', overflow: 'hidden', background: look.dark ? '#1a1917' : '#e9e5dc'}}>
              {pic ? <Duotone p={pic} start={d.start} dark={dark} light={shade(look.accent2, 0.62)} scale={1.04 + sec * 0.014} focus={d.focus || '50% 12%'} /> : null}
              <Grain o={0.18} />
            </div>
            <div style={{position: 'absolute', left: 0, right: 0, top: 0}}><Tape x="18%" y={2} rot={-7} start={at(9)} seed="cda" w={170} /><Tape x="84%" y={4} rot={6} start={at(11)} seed="cdb" w={150} /></div>
          </div>
        </AbsoluteFill>
        <div style={{position: 'absolute', left: 130 - sec * 3, top: d.tease ? 190 : 250}}>
          {counter(look.accent1, look.rule, look.soft)}
          <div style={{position: 'relative', marginTop: 34}}>
            <MarkerStroke w={Math.min(860, title.length * size * 0.474 + size * 0.4)} h={size * 0.62} color={look.accent2} seed={`cd${title}`} reveal={wipe} style={{left: -size * 0.16, bottom: size * 0.1, transform: 'rotate(-1.6deg)', mixBlendMode: look.dark ? 'normal' : 'multiply', opacity: look.dark ? 0.9 : 1}} />
            <div style={{position: 'relative'}}><Words text={title} start={at(10)} size={size} color={look.dark ? '#ffffff' : look.ink} maxW={840} /></div>
          </div>
          {tease(look.ink, look.accent1, 800)}
        </div>
        <Rail chapters={chapters} n={n} start={at(28)} look={look} text={look.ink} dim={look.rule} left={130} width={880} top={790} />
        <SourceLine text={credit} look={look} type style={{left: 130, top: 58}} start={at(20)} />
        {flash}
      </Paper>
    );
  }

  if (variant === 'split') {
    // a block of the theme's deep colour on the left, the graded picture on the right behind a torn paper edge
    const LW = 880; const size = fit(title, LW - 250, 176, 92);
    const edge = eo(f, at(2), at(16));
    const block = look.dark ? shade(look.accent1, -0.1) : look.accent1; const on = onColor(block);
    return (
      <AbsoluteFill style={{background: dark, overflow: 'hidden'}}>
        <div style={{position: 'absolute', left: LW - 130, top: 0, right: 0, bottom: 0}}>
          <Duotone p={pic} start={d.start} dark={dark} light={light} scale={1.07 + sec * 0.02} x={-sec * 5} focus={d.focus} />
          <Grain o={0.24} />
          <AbsoluteFill style={{boxShadow: 'inset 0 0 220px rgba(0,0,0,0.55)'}} />
        </div>
        <div style={{position: 'absolute', left: 0, top: -20, width: LW + 60, height: 1120, transform: `translateX(${(1 - edge) * -(LW + 80)}px)`, filter: 'drop-shadow(14px 0 22px rgba(0,0,0,0.45))'}}>
          <div style={{position: 'absolute', inset: 0, clipPath: torn(`sp${title}`, 'r', 3.4, 34), background: block}}>
            <svg width="100%" height="100%" style={{position: 'absolute', opacity: 0.22, mixBlendMode: 'multiply'}}><filter id="ccsp"><feTurbulence type="fractalNoise" baseFrequency="0.9 0.4" numOctaves={3} seed={5} /><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.9 -0.25" /></filter><rect width="100%" height="100%" filter="url(#ccsp)" /></svg>
          </div>
        </div>
        <div style={{position: 'absolute', left: 120 + sec * 2.5, top: d.tease ? 96 : 190, width: LW - 210}}>
          {counter(look.accent2, on === '#ffffff' ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.25)', on)}
          <div style={{marginTop: 30}}><Words text={title} start={at(12)} size={size} color={on} maxW={LW - 230} /></div>
          <svg width={LW - 260} height={34} style={{overflow: 'visible', display: 'block', marginTop: 4}}><Draw d={wobbly(4, 16, Math.min(LW - 280, title.length * size * 0.3 + 120), 10, `spu${title}`, 3)} start={at(24)} frames={10} color={look.accent2} width={13} /></svg>
          <div style={{marginTop: -10}}>{tease(on, look.accent2, LW - 240)}</div>
        </div>
        <div style={{position: 'absolute', left: 0, right: 0, top: 742, height: 150, background: 'linear-gradient(180deg, rgba(0,0,0,0), rgba(0,0,0,0.62) 26%, rgba(0,0,0,0.62) 80%, rgba(0,0,0,0))', opacity: eo(f, at(24), at(34))}} />
        <Rail chapters={chapters} n={n} start={at(28)} look={look} text="#ffffff" dim="rgba(255,255,255,0.34)" />
        <SourceLine text={credit} look={blackLook} pill style={{right: 96, top: 54, height: 48, boxSizing: 'border-box', padding: '0 16px', lineHeight: '50px'}} start={at(16)} />
        {flash}
      </AbsoluteFill>
    );
  }

  // photo: the picture fills the frame in two tones; a torn band of the highlight colour wipes across and carries the title
  const size = fit(title, 1500, 236, 110);
  const twoLines = title.length * size * 0.5 > 1540;
  const bandH = size * (twoLines ? 2.42 : 1.3) + 26; const bandTop = 500 - bandH / 2 - (d.tease ? 30 : 0);
  const wipe = interpolate(f, [at(3), at(15)], [0, 1], {...CL, easing: Easing.inOut(Easing.cubic)});
  return (
    <AbsoluteFill style={{background: dark, overflow: 'hidden'}}>
      <Duotone p={pic} start={d.start} dark={dark} light={light} scale={1.06 + sec * 0.022} x={sec * 6} focus={d.focus} dim={0.86} />
      {pic ? null : <Paper look={blackLook} />}
      <Grain o={0.26} />
      <AbsoluteFill style={{background: 'linear-gradient(90deg, rgba(0,0,0,0.62), rgba(0,0,0,0.12) 58%, rgba(0,0,0,0.3))'}} />
      <AbsoluteFill style={{boxShadow: 'inset 0 0 240px rgba(0,0,0,0.8)'}} />
      <div style={{position: 'absolute', left: 130 - sec * 4, top: bandTop - 104}}>{counter(look.accent2, 'rgba(255,255,255,0.34)', '#ffffff')}</div>
      {/* the band: torn paper in the highlight colour, a little off level, with the shadow of a strip lying on the print */}
      <div style={{position: 'absolute', left: -40, top: bandTop, width: 2000, height: bandH, transform: 'rotate(-1.6deg)', transformOrigin: '30% 50%', clipPath: `inset(-30% ${(1 - wipe) * 100}% -30% 0)`, filter: 'drop-shadow(0 16px 18px rgba(0,0,0,0.5))'}}>
        <div style={{position: 'absolute', inset: 0, background: look.accent2, clipPath: torn(`cb${title}`, 'tb', 7, 44)}} />
        <div style={{position: 'absolute', left: 0, right: 0, top: '46%', height: '9%', background: look.accent2Dark, opacity: 0.5, clipPath: torn(`cc${title}`, 'tb', 30, 30)}} />
      </div>
      <div style={{position: 'absolute', left: 150 - sec * 7, top: bandTop + 10, transform: 'rotate(-1.6deg)', transformOrigin: '0 50%'}}>
        <Words text={title} start={at(9)} size={size} color={look.hiText} maxW={1560} lh={1.2} />
      </div>
      <div style={{position: 'absolute', left: 150 - sec * 4, top: bandTop + bandH + 6}}>{tease('#ffffff', look.accent2, 1300)}</div>
      <div style={{position: 'absolute', left: 0, right: 0, top: 742, height: 150, background: 'linear-gradient(180deg, rgba(0,0,0,0), rgba(0,0,0,0.6) 26%, rgba(0,0,0,0.6) 80%, rgba(0,0,0,0))', opacity: eo(f, at(24), at(34))}} />
      <Rail chapters={chapters} n={n} start={at(28)} look={look} text="#ffffff" dim="rgba(255,255,255,0.34)" />
      <SourceLine text={credit} look={blackLook} pill style={{right: 96, top: 54, height: 48, boxSizing: 'border-box', padding: '0 16px', lineHeight: '50px'}} start={at(16)} />
      {flash}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- turn card (videos without chapters)
// data: {text, image (else the next shot's picture), focus, credit | source, start}
export const TurnCard: React.FC<SP> = ({d, len, theme}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const look = lookOf({...theme, paper: 'black'});
  const text: string = d.text || d.title || '';
  const pic: string | undefined = d.video || d.image;
  const size = fit(text, 1500, 190, 84);
  const s = spring({frame: f - 1, fps, config: {damping: 14, stiffness: 210, mass: 0.7}});
  const w = Math.min(1560, text.length * size * 0.5 + size * 0.4);
  const st: React.CSSProperties = {position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', objectPosition: d.focus || '50% 30%', filter: 'contrast(1.06) saturate(0.85) brightness(0.5)', transform: `scale(${1.05 + (f / fps) * 0.03})`};
  return (
    <AbsoluteFill style={{background: '#0b0b0c', overflow: 'hidden'}}>
      {pic ? (isVid(pic) ? <OffthreadVideo src={src(pic)} muted startFrom={Math.round((d.start || 0) * fps)} style={st} /> : <Img src={src(pic)} style={st} />) : <Paper look={look} />}
      <Grain o={0.22} />
      <AbsoluteFill style={{boxShadow: 'inset 0 0 220px rgba(0,0,0,0.8)'}} />
      <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', paddingBottom: 170}}>
        <div style={{position: 'relative', transform: `rotate(-1.4deg) scale(${interpolate(s, [0, 1], [1.18, 1])})`, opacity: Math.min(1, s * 2.2)}}>
          <div style={{fontFamily: uCond, fontSize: size, lineHeight: 1.16, textTransform: 'uppercase', letterSpacing: size * 0.012, color: '#ffffff', whiteSpace: 'nowrap', textShadow: '0 6px 30px rgba(0,0,0,0.7)'}}>{text}</div>
          <svg width={w} height={size * 0.3} style={{position: 'absolute', left: '50%', marginLeft: -w / 2, top: size * 1.1, overflow: 'visible'}}>
            <Draw d={wobbly(6, size * 0.1, w - 6, size * 0.04, `tc${text}`, 3)} start={4} frames={9} color={look.accent2} width={size * 0.13} />
            <Draw d={wobbly(w * 0.1, size * 0.22, w * 0.84, size * 0.17, `td${text}`, 3)} start={10} frames={7} color={look.accent2} width={size * 0.07} opacity={0.85} />
          </svg>
        </div>
      </AbsoluteFill>
      <SourceLine text={d.credit || sourceText(d)} look={look} pill style={{right: 96, top: 54, height: 48, boxSizing: 'border-box', padding: '0 16px', lineHeight: '50px'}} start={6} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- like / share / subscribe, drawn by hand
// Each icon is a few marker strokes in a 200 x 200 box, drawn on in order. Generic shapes: a thumb, a curved arrow, a bell.
const ICONS: Record<string, string[]> = {
  like: ['M 34 98 L 64 98 L 64 176 L 34 176 Z',
    'M 64 104 C 84 96 98 70 100 44 C 102 24 126 24 128 48 C 129 62 122 78 118 92 L 158 92 C 178 92 180 114 164 118 C 178 124 174 144 160 146 C 170 154 164 170 150 170 C 156 180 148 190 136 188 L 92 188 C 78 188 72 180 64 176'],
  share: ['M 34 172 C 34 108 84 76 152 76', 'M 112 34 L 160 76 L 112 118'],
  subscribe: ['M 52 150 C 68 134 66 112 68 92 C 70 58 86 42 100 42 C 114 42 130 58 132 92 C 134 112 132 134 148 150 Z', 'M 86 162 C 88 178 112 178 114 162', 'M 100 42 L 100 28',
    'M 34 62 C 26 78 26 96 32 110', 'M 166 62 C 174 78 174 96 168 110'],
};
const Icon: React.FC<{kind: 'like' | 'share' | 'subscribe'; size: number; start: number; ink: string; hi: string; flat?: boolean}> = ({kind, size, start, ink, hi, flat}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const t = f - start;
  const blob = eo(f, start, start + 9);
  const done = start + 8 + ICONS[kind].length * 5;
  const pop = spring({frame: f - done, fps, config: {damping: 8, stiffness: 220, mass: 0.6}});
  // each one keeps a small life of its own once drawn: the thumb nods, the arrow leans forward, the bell swings
  const idle = t > 0 ? Math.sin((t / fps) * (kind === 'subscribe' ? 7 : 3.2)) * Math.max(0.25, Math.exp(-Math.max(0, f - done) / 40)) : 0;
  const move = kind === 'like' ? `translateY(${-pop * 6 + idle * 5}px) rotate(${-(pop > 0 ? 1 : 0) * 5 + idle * 2}deg)` : kind === 'share' ? `translate(${idle * 7}px, ${-idle * 3}px)` : `rotate(${idle * 9}deg)`;
  return (
    <div style={{position: 'relative', width: size, height: size}}>
      <MarkerStroke w={size * 0.92} h={size * 0.56} color={hi} seed={`ic${kind}`} reveal={blob} style={{left: size * 0.06, top: size * 0.3, transform: 'rotate(-5deg)', ...(flat ? {mixBlendMode: 'normal'} : {})}} />
      <svg width={size} height={size} viewBox="0 0 200 200" style={{position: 'absolute', inset: 0, overflow: 'visible', transform: `${move} scale(${1 + (pop > 0 ? (1 - Math.min(1, pop)) * 0.12 : 0)})`, transformOrigin: kind === 'subscribe' ? '50% 16%' : '50% 80%'}}>
        {ICONS[kind].map((p, k) => <Draw key={k} d={p} start={start + 4 + k * 5} frames={k === 0 || kind === 'like' ? 11 : 7} color={ink} width={11} />)}
      </svg>
    </div>
  );
};

/** Like, share, subscribe in a row: each icon is drawn in turn with its word; a marker loop closes around "Subscribe". */
export const LikeShareSub: React.FC<{start?: number; step?: number; width: number; icon?: number; word?: number; ink: string; onHi?: string; hi: string; circle: string; flat?: boolean; words?: [string, string, string]}> = ({start = 0, step = 26, width, icon = 210, word = 78, ink, onHi, hi, circle, flat, words}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const kinds: ('like' | 'share' | 'subscribe')[] = ['like', 'share', 'subscribe'];
  const ws = words && words.length === 3 ? words : ['Like', 'Share', 'Subscribe'];
  // the columns are as wide as their words need, so the long word "Subscribe" never crowds its neighbour
  const need = ws.map((w) => Math.max(icon, w.length * word * 0.5 + word * 0.9)); const free = Math.max(0, width - need.reduce((a, b) => a + b, 0)); const gap = free / 3;
  let x = gap / 2;
  return (
    <div style={{position: 'relative', width, height: icon + word * 1.5}}>
      {kinds.map((k, i) => { const s = start + i * step; const cw = need[i]; const left = x; x += cw + gap;
        const wp = spring({frame: f - s - 12, fps, config: {damping: 12, stiffness: 200}});
        const ww = ws[i].length * word * 0.5 + word * 0.3;
        return (
          <div key={k} style={{position: 'absolute', left, top: 0, width: cw, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
            <Icon kind={k} size={icon} start={s} ink={flat ? onHi || ink : ink} hi={hi} flat={flat} />
            <div style={{position: 'relative', marginTop: word * 0.1, fontFamily: uCond, fontSize: word, lineHeight: 1.2, textTransform: 'uppercase', letterSpacing: word * 0.02, color: ink, whiteSpace: 'nowrap', transform: `scale(${0.6 + 0.4 * wp})`, opacity: Math.min(1, wp * 2)}}>
              {ws[i]}
              {i === 2 ? <svg width={ww + 80} height={word * 2} style={{position: 'absolute', left: '50%', marginLeft: -(ww + 80) / 2, top: -word * 0.38, overflow: 'visible'}}>
                <Draw d={loop((ww + 80) / 2, word, ww / 2 + 22, word * 0.72, 'sub')} start={start + 3 * step + 6} frames={16} color={circle} width={Math.max(6, word * 0.1)} />
              </svg> : null}
            </div>
          </div>
        ); })}
    </div>
  );
};

/** The ask as three paper tags (docs/rules/04_DESIGN.md 12.4.1): LIKE, SHARE, SUBSCRIBE in the condensed face, theme
 *  colours, each arriving on its word (`at`, frames). No buttons, no bell, no arrow, no ring round a word.
 *  Shared by the long end card and the reel's ending. */
export const AskTags: React.FC<{look: Look; at: number[]; size?: number; gap?: number; words?: string[]; center?: boolean}> = ({look, at, size = 48, gap = 26, words, center}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const ws = words && words.length === 3 ? words : ['Like', 'Share', 'Subscribe'];
  const ink = look.dark ? '#f3eee3' : '#161412', paper = look.dark ? '#161412' : look.card;
  const skin = [{bg: paper, fg: ink, edge: ink}, {bg: ink, fg: paper, edge: ink}, {bg: look.accent2, fg: look.hiText, edge: look.accent2}];
  return <div style={{display: 'flex', gap, alignItems: 'center', justifyContent: center ? 'center' : 'flex-start'}}>
    {ws.map((w, i) => { const e = spring({frame: f - (at[i] ?? 30 + i * 14), fps, config: {damping: 13, stiffness: 210}});
      return <div key={i} style={{height: Math.round(size * 1.25), boxSizing: 'border-box', fontFamily: uCond, fontSize: size, lineHeight: `${Math.round(size * 1.36)}px`, letterSpacing: size * 0.05, textTransform: 'uppercase', whiteSpace: 'nowrap',
        padding: `0 ${Math.round(size * 0.5)}px`, color: skin[i].fg, background: skin[i].bg, boxShadow: `inset 0 0 0 3px ${skin[i].edge}, 0 8px 14px rgba(20,14,4,0.22)`,
        transform: `rotate(${[-1.2, 0.8, -0.6][i]}deg) translateY(${(1 - Math.min(1, e)) * 26}px) scale(${interpolate(e, [0, 1], [0.86, 1])})`, opacity: f >= (at[i] ?? 30 + i * 14) ? Math.min(1, e * 3) : 0}}>{w}</div>; })}
  </div>;
};

// ---------------------------------------------------------------- end card (long video, 8 to 15 s)
// data: {line, highlight[], words: [like, share, subscribe], tagline, layout}. The default layout ("row") is the end
// screen of docs/rules/04_DESIGN.md 12.5.1: an empty 16:9 slot for YouTube's watch-next video (x 96 to 864, y 250 to 682)
// and an empty round slot for its subscribe button (300 px, centre 1380, 420), both drawn and still by frame 30 with
// nothing inside them; the channel mark and tagline under the round slot (y 640 to 760); the three ask tags along y 820 to 880.
// No bell, no red circle, no arrow. "stack" and "center" are the older layouts (data.layout or look.variant.endcard).
export const EndCard: React.FC<SP> = ({d, len, theme, at: cues}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const look = lookOf(theme);
  const line: string = d.line || d.text || '';
  const marks: string[] = d.highlight || [];
  const size = line.length > 110 ? 50 : line.length > 70 ? 60 : line.length > 40 ? 72 : 88;
  const lineIn = spring({frame: f - 12, fps, config: {damping: 200}, durationInFrames: 14});
  const q = Math.min(1, Math.max(0.7, len / 170)); const at = (x: number) => Math.round(x * q);
  const rowStart = at(40), step = at(28);
  const nextAt = rowStart + 3 * step + at(26);
  const nx = spring({frame: f - nextAt, fps, config: {damping: 15, stiffness: 150}});
  const next: string = d.next === false ? '' : d.next || 'Next story soon';
  const ink = look.ink;
  const layout: string = d.layout || look.v.endcard || 'row';
  const mark = (size: number) => <MarkerMark size={size} reveal={eo(f, 2, 15)} seed="endm" flat={look.dark} />;
  const pop = interpolate(spring({frame: f, fps, config: {damping: 13, stiffness: 160}}), [0, 1], [0.7, 1]);
  const lineEl = (fs: number, align: 'left' | 'center' = 'left') => (
    <div style={{fontFamily: uSerif, fontWeight: 900, fontSize: fs, lineHeight: 1.18, color: ink, textAlign: align, textWrap: 'balance' as any, opacity: lineIn, transform: `translateY(${(1 - lineIn) * 22}px)`}}>
      <Marked text={line} marks={marks} at={marks.map((_, k) => 24 + k * 8)} color={look.accent2} />
    </div>
  );
  const strip = (style: React.CSSProperties, from = 520) => next ? (
    <div style={{position: 'absolute', ...style, transform: `translateX(${(1 - nx) * from}px) rotate(-1.6deg)`, opacity: Math.min(1, nx * 2), filter: 'drop-shadow(0 8px 10px rgba(0,0,0,0.25))'}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 18, background: look.dark ? look.card : '#161412', color: look.dark ? '#161412' : '#f6f3ec', fontFamily: uType, fontSize: 36, letterSpacing: 3, textTransform: 'uppercase', padding: '14px 30px 8px', clipPath: torn('nx', 'lr', 2.6, 8), whiteSpace: 'nowrap'}}>
        <span>{next}</span>
        <svg width={64} height={30} style={{overflow: 'visible', marginTop: -6}}><Draw d="M 2 16 L 54 16" start={nextAt + 8} frames={6} color={look.dark ? look.accent1 : look.accent2} width={6} /><Draw d="M 38 3 L 56 16 L 38 29" start={nextAt + 13} frames={5} color={look.dark ? look.accent1 : look.accent2} width={6} /></svg>
      </div>
    </div>
  ) : null;
  const tag = (style: React.CSSProperties) => <div style={{position: 'absolute', fontFamily: uSerif, fontStyle: 'italic', fontWeight: 600, fontSize: 34, color: look.soft, opacity: interpolate(f, [nextAt + 4, nextAt + 14], [0, 1], CL), ...style}}>{d.tagline || 'The story behind the story.'}</div>;
  const lss = (width: number, icon: number, word: number) => <LikeShareSub start={rowStart} step={step} width={width} icon={icon} word={word} ink={ink} onHi={look.hiText} hi={look.accent2} circle={look.accent1} flat={look.dark} words={d.words} />;
  if (layout === 'stack') {
    // the closing line large on the left under the mark; the three asks on a taped sheet on the right
    const sheetIn = spring({frame: f - at(26), fps, config: {damping: 14, stiffness: 130}});
    return (
      <Paper look={look}>
        <div style={{position: 'absolute', left: 110, top: 50, transform: `rotate(-3deg) scale(${pop})`}}>{mark(210)}</div>
        <div style={{position: 'absolute', left: 130, top: 290, width: 800, height: 440, display: 'flex', alignItems: 'center'}}>{lineEl(Math.min(96, size * 1.12))}</div>
        <div style={{position: 'absolute', left: 130, top: 300 - 26, width: interpolate(f, [16, 34], [0, 420], {...CL, easing: Easing.out(Easing.cubic)}), height: 6, background: look.accent1}} />
        <div style={{position: 'absolute', left: 1000, top: 110, width: 820, height: 660, transform: `translateY(${(1 - sheetIn) * -70}px) rotate(${1.4 + (1 - sheetIn) * 5}deg)`, opacity: Math.min(1, sheetIn * 3), background: look.card, boxShadow: '0 22px 44px rgba(20,14,4,0.32), 0 0 0 1px rgba(0,0,0,0.07)'}}>
          <div style={{position: 'absolute', left: 0, right: 0, top: 0}}><Tape x="50%" y={2} rot={-3} start={at(34)} seed="ecs" w={210} /></div>
          <div style={{position: 'absolute', left: 10, top: 160}}>
            <LikeShareSub start={rowStart} step={step} width={720} icon={190} word={64} ink="#161412" onHi={look.hiText} hi={look.accent2} circle={look.accent1} words={d.words} />
          </div>
          <div style={{position: 'absolute', left: 60, top: 66, fontFamily: uType, fontSize: 30, letterSpacing: 4, textTransform: 'uppercase', color: '#5d564b'}}>{d.ask || 'If this story stayed with you'}</div>
          <div style={{position: 'absolute', left: 60, right: 60, top: 116, height: 3, background: '#161412', opacity: 0.8}} />
          <div style={{position: 'absolute', left: 60, top: 560, right: 60, fontFamily: uSerif, fontStyle: 'italic', fontWeight: 600, fontSize: 34, color: '#5d564b', opacity: interpolate(f, [nextAt + 4, nextAt + 14], [0, 1], CL)}}>{d.tagline || 'The story behind the story.'}</div>
        </div>
        {strip({left: 130, top: 770}, -520)}
      </Paper>
    );
  }
  if (layout === 'center') {
    // everything on the centre line: mark, line, a band of the deep colour carrying the three asks
    const band = eo(f, at(24), at(40)); const on = look.on1;
    return (
      <Paper look={look}>
        <div style={{position: 'absolute', left: 960 - 95, top: 22, transform: `rotate(-3deg) scale(${pop})`}}>{mark(190)}</div>
        <div style={{position: 'absolute', left: 260, top: 196, width: 1400, height: 150, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>{lineEl(Math.min(70, size), 'center')}</div>
        <div style={{position: 'absolute', left: -20, top: 372, width: 1960, height: 400, transform: 'rotate(-1.2deg)', clipPath: `inset(0 ${(1 - band) * 100}% 0 0)`, filter: 'drop-shadow(0 14px 16px rgba(0,0,0,0.3))'}}>
          <div style={{position: 'absolute', inset: 0, background: look.accent1, clipPath: torn('ecb', 'tb', 4, 44)}} />
        </div>
        <div style={{position: 'absolute', left: 180, top: 392, transform: 'rotate(-1.2deg)'}}>
          <LikeShareSub start={rowStart} step={step} width={1560} icon={224} word={84} ink={on} onHi={look.hiText} hi={look.accent2} circle={look.accent2} flat words={d.words} />
        </div>
        {strip({left: 960 - 270, top: 794}, 0)}
      </Paper>
    );
  }
  // ---- "row": the end screen with its two slots left clear
  const draw = interpolate(f, [3, 24], [0, 1], {...CL, easing: Easing.out(Easing.cubic)});
  const lab = interpolate(f, [10, 20], [0, 1], CL);
  const SX0 = 96, SY0 = 250, SWd = 768, SHt = 432; const CX = 1380, CY = 420, R = 150;
  const paperIn = look.dark ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.42)';
  const tagAt = (cues && cues.length >= 3 ? cues.slice(0, 3) : [36, 50, 64]).map((x: number) => Math.max(32, x));
  const circ = 2 * Math.PI * R;
  const tg = interpolate(f, [20, 30], [0, 1], CL);
  if (d.watch_next !== true) {
    // No video of ours exists to point to yet: no empty slots. The closing line, the mark and the ask fill the frame.
    return (
      <Paper look={look}>
        <div style={{position: 'absolute', left: 160, top: 150, width: 1600, height: 190, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center'}}>
          <Fit w={1600} maxH={190} min={0.5}>{lineEl(Math.min(92, size * 1.4), 'center')}</Fit>
        </div>
        <div style={{position: 'absolute', left: 660, top: 372, width: 600 * draw, height: 4, background: ink, opacity: 0.5}} />
        <div style={{position: 'absolute', left: 0, top: 410, width: 1920, height: 220, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'}}>
          <div style={{display: 'flex', alignItems: 'center', gap: 22, height: 140}}>
            <div style={{marginTop: -34, marginLeft: -8, transform: `scale(${pop})`}}><MarkerMark size={184} reveal={eo(f, 4, 16)} seed="endm" flat={look.dark} /></div>
            <div style={{fontFamily: uCond, fontSize: 96, lineHeight: 1, letterSpacing: 5, textTransform: 'uppercase', color: ink, whiteSpace: 'nowrap', paddingTop: 12, opacity: interpolate(f, [10, 20], [0, 1], CL)}}>Your Channel</div>
          </div>
          <div style={{fontFamily: uSerif, fontStyle: 'italic', fontWeight: 600, fontSize: 44, lineHeight: '56px', color: look.soft, whiteSpace: 'nowrap', opacity: tg}}>{d.tagline || 'The story behind the story.'}</div>
        </div>
        <div style={{position: 'absolute', left: 0, top: 730, width: 1920, height: 120, display: 'flex', justifyContent: 'center'}}>
          <div style={{transform: 'scale(1.6)', transformOrigin: 'top center'}}><AskTags look={look} at={tagAt} words={d.words} /></div>
        </div>
      </Paper>
    );
  }
  return (
    <Paper look={look}>
      {/* the closing line, top left */}
      <div style={{position: 'absolute', left: SX0, top: 64, width: 1500, height: 130, display: 'flex', alignItems: 'center'}}>
        <Fit w={1500} maxH={130} min={0.5}>{lineEl(Math.min(64, size))}</Fit>
      </div>
      {/* watch next: an empty paper frame, taped at two corners */}
      <div style={{position: 'absolute', left: SX0, top: 206, height: 36, fontFamily: uType, fontSize: 30, lineHeight: '38px', letterSpacing: 6, textTransform: 'uppercase', color: ink, opacity: lab, whiteSpace: 'nowrap'}}>Watch next</div>
      <div style={{position: 'absolute', left: SX0 + 196, top: 223, width: (SWd - 196) * draw, height: 3, background: ink, opacity: 0.55}} />
      <div style={{position: 'absolute', left: SX0, top: SY0, width: SWd, height: SHt, boxSizing: 'border-box', background: paperIn, boxShadow: `inset 0 0 0 4px ${ink}, 0 18px 34px rgba(20,14,4,0.2)`, clipPath: `inset(0 ${(1 - draw) * 100}% 0 0)`}} />
      {/* "next_link": the slot stays plain, a clean target for YouTube's end-screen video element (the only clickable thing);
          the title under it is set like a link, a marker arrow points in, and the frame pulses every 2 s */}
      {d.next_link ? <div style={{position: 'absolute', left: SX0, top: SY0, width: SWd, height: SHt, boxSizing: 'border-box', border: `5px solid ${look.accent2}`, pointerEvents: 'none',
        opacity: f > 30 ? interpolate((f - 30) % 60, [0, 26], [0.9, 0], CL) : 0, transform: `scale(${1 + interpolate((f - 30) % 60, [0, 26], [0, 0.045], CL)})`}} /> : null}
      {d.next_link ? <svg width={1920} height={1080} style={{position: 'absolute', left: 0, top: 0, pointerEvents: 'none'}}>
        <Draw d={wobbly(SX0 + SWd + 140, SY0 + SHt - 150, SX0 + SWd + 26, SY0 + SHt - 70, 'nlk', 2.5, 22)} start={30} frames={12} color={look.accent2} width={11} />
        <Draw d={`M ${SX0 + SWd + 50} ${SY0 + SHt - 118} L ${SX0 + SWd + 24} ${SY0 + SHt - 68} L ${SX0 + SWd + 80} ${SY0 + SHt - 62}`} start={41} frames={6} color={look.accent2} width={11} />
      </svg> : null}
      {d.next_link && d.next_title ? <div style={{position: 'absolute', left: SX0, top: SY0 + SHt + 14, width: SWd + 60, display: 'flex', alignItems: 'baseline', gap: 14, fontFamily: uSerif, fontWeight: 700, fontSize: String(d.next_title).length > 44 ? 30 : 36, lineHeight: '46px', color: look.accent1, opacity: lab}}>
        <span style={{textDecoration: 'underline', textDecorationThickness: 3, textUnderlineOffset: 7, whiteSpace: 'nowrap'}}>{d.next_title}</span>
        <svg width={34} height={26} style={{overflow: 'visible', flexShrink: 0}}><path d="M 2 14 L 28 14 M 17 3 L 29 14 L 17 25" fill="none" stroke={look.accent1} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" /></svg>
      </div> : null}
      {d.next_image && !d.next_link ? <Img src={src(d.next_image)} style={{position: 'absolute', left: SX0 + 4, top: SY0 + 4, width: SWd - 8, height: SHt - 8, objectFit: 'cover', clipPath: `inset(0 ${(1 - draw) * 100}% 0 0)`}} /> : null}
      {d.next_title && !d.next_link ? <div style={{position: 'absolute', left: SX0, top: SY0 + SHt + 14, width: SWd, fontFamily: uSerif, fontWeight: 600, fontSize: 34, lineHeight: '42px', color: ink, opacity: lab}}>{d.next_title}</div> : null}
      {/* subscribe: an empty round slot drawn in ink (never red, nothing inside it) */}
      <svg width={2 * R + 24} height={2 * R + 24} style={{position: 'absolute', left: CX - R - 12, top: CY - R - 12, overflow: 'visible'}}>
        <circle cx={R + 12} cy={R + 12} r={R - 2} fill={paperIn} stroke="none" opacity={draw} />
        <circle cx={R + 12} cy={R + 12} r={R - 2} fill="none" stroke={ink} strokeWidth={4} strokeLinecap="round" strokeDasharray={`${circ} ${circ}`} strokeDashoffset={circ * (1 - draw)} transform={`rotate(-100 ${R + 12} ${R + 12})`} />
      </svg>
      {/* the channel mark and the tagline under the round slot: y 640 to 760, centred on x 1380 */}
      <div style={{position: 'absolute', left: CX - 330, top: 640, width: 660, height: 120, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 14, height: 80}}>
          <div style={{marginTop: -22, marginLeft: -8, transform: `scale(${pop})`}}><MarkerMark size={112} reveal={eo(f, 4, 16)} seed="endm" flat={look.dark} /></div>
          <div style={{fontFamily: uCond, fontSize: 54, lineHeight: 1, letterSpacing: 3, textTransform: 'uppercase', color: ink, whiteSpace: 'nowrap', paddingTop: 8, opacity: interpolate(f, [10, 20], [0, 1], CL)}}>Your Channel</div>
        </div>
        <div style={{fontFamily: uSerif, fontStyle: 'italic', fontWeight: 600, fontSize: 32, lineHeight: '40px', color: look.soft, whiteSpace: 'nowrap', opacity: tg}}>{d.tagline || 'The story behind the story.'}</div>
      </div>
      {/* the ask: three paper tags along y 820 to 880, each on its word */}
      <div style={{position: 'absolute', left: SX0, top: 796, width: (1824 - SX0) * draw, height: 3, background: ink, opacity: 0.2}} />
      <div style={{position: 'absolute', left: SX0, top: 820, height: 60}}><AskTags look={look} at={tagAt} words={d.words} /></div>
    </Paper>
  );
};
