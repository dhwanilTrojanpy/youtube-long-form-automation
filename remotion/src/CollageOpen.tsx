// Your Channel trailer-opening kinds (trailer_reference/TRAILER_BRIEF.md engines A, C, D, E and the faceless
// "statement" line) plus two hero kinds for the body (bignumber, evidenceboard).
//   answerburst  engine A: 3 to 7 real pictures or muted clip pieces, 0.4 to 0.9 s each, ONE window look, a source pill per picture
//   castcard     engine C: 2 to 4 black-and-white pictures quick-cut, the last held while a marker stroke wipes in the name
//   listword     engine D: one word slams on for about a second, then 3 to 6 real pictures of that word
//   chorus       engine E part 1: 3 or 4 real quotes on black, one after another, the shared verdict word in marker yellow
//   mastmontage  engine E part 3: dated real photos in torn brush masks with two-word labels, no narration
//   statement    a line of narration as bold text over ONE calm real picture (the faceless presenter-to-camera line)
//   bignumber    one hero number that counts and lands with weight, with its comparison and its source
//   evidenceboard  4 to 7 real items placed one at a time on the desk, joined by string drawn live
// Every picture is a real file named by the script; the timing (`times`, `at`) comes from tools/longform.py.
// Nothing sits in the bottom 200 px. Second Channel does not use this file.
import React from 'react';
import {AbsoluteFill, Img, OffthreadVideo, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig, Easing, random} from 'remotion';
import {uSerif, uCond, uType} from './longformFonts';
import {CL, SP, Paper, Grain, SourceLine, Credit, Photo, LabelStrip, StageCtx, fitLine, slam, Marked, Fit, HiMaxCtx, TypedBoxes, lookOf, onColor as onText, starts, src, count, sourceText, Look} from './Collage';
import {MarkerStroke} from './PrintThumb';
import {Stamp, LightLeak, markerBg, usePlace, Tape, PaperClip, torn, wobbly, Draw, thud} from './CollageKit';
import {InNumber, InStatement} from './CollageStory';

type M = {img?: string; video?: string; start?: number; focus?: any; credit?: string; date?: string; label?: string; word?: string; w?: number; h?: number};
const isVid = (p: string) => /\.(mp4|mov|webm|m4v|mkv|ogv)$/i.test(p);
const norm = (x: any): M => (typeof x === 'string' ? (isVid(x) ? {video: x} : {img: x}) : x || {});
const mediaOf = (d: any): M[] => (d.media || d.pictures || []).map(norm);
const spread = (d: any, n: number, len: number): number[] => (d.times && d.times.length === n ? d.times : Array.from({length: n}, (_, k) => Math.round((k * len) / Math.max(1, n))));
const cutAt = (times: number[], f: number, len: number) => { let i = 0; for (let k = 0; k < times.length; k++) if (f >= times[k]) i = k; return {i, local: f - times[i], dur: (i + 1 < times.length ? times[i + 1] : len) - times[i]}; };

/** One real picture or a muted piece of a real clip in its box (W x H). A still gets a slow push (2 to 3% a second) and is
 *  never blown up past its own pixels (Photo); a clip plays. */
const Pic: React.FC<{m: M; from: number; local: number; bw?: boolean; dim?: number; k?: number; rate?: number; W?: number; H?: number}> = ({m, from, local, bw, dim = 1, k = 0, rate = 0.026, W = 1920, H = 1080}) => {
  const {fps} = useVideoConfig();
  const filter = `${bw ? 'grayscale(1) contrast(1.22)' : 'contrast(1.06) saturate(0.9)'} brightness(${(bw ? 0.96 : 1) * dim})`;
  if (m.video) return <Sequence from={from} layout="none"><OffthreadVideo src={src(m.video)} muted startFrom={Math.round((m.start || 0) * fps)} style={{position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', filter}} /></Sequence>;
  if (!m.img) return null;
  return <Photo p={m.img} w={m.w} h={m.h} W={W} H={H} focus={m.focus} filter={filter} z={1.03 + (local / fps) * rate} dx={(k % 2 ? -1 : 1) * local * 0.25} />;
};
/** The credit of a picture shot: ONE line for the whole run (`credit_run`, rule 5.4.5), in the source band. */
const Pill: React.FC<{text?: string; style?: React.CSSProperties}> = ({text}) => <Credit text={text} />;
// "credit_mode": "each" (set by tools/longform.py for a flash run, for any run that holds a clip, and for a run slow enough
// to read): the item on screen shows its OWN source, e.g. "NEWS EXCERPT · NBC News, 12 Nov 2026"; otherwise one line for the run.
export const runCredit = (d: any, i: number, m: M) => (d.credit_mode === 'each' ? (d.credits && d.credits[i]) || m.credit || d.credit_run : d.credit_run || (d.credits && d.credits[i]) || m.credit) || sourceText(d);
const black = (theme: any) => lookOf({...theme, paper: 'black'});

// ---------------------------------------------------------------- engine A: answer burst
export const AnswerBurst: React.FC<SP> = ({d, len, theme}) => {
  const f = useCurrentFrame();
  const look = black(theme);
  const ms = mediaOf(d); const times = spread(d, ms.length, len);
  const {i, local} = cutAt(times, f, len);
  const win = d.window || 'rounded'; const bw = win === 'bw' || d.bw === true;
  const m = ms[i] || {};
  const credit = runCredit(d, i, m);
  const W = 1500, H = 844, top = 116;
  const pic = (
    <AbsoluteFill style={{overflow: 'hidden', background: '#0b0b0c'}}>
      <Pic m={m} from={times[i]} local={local} bw={bw} k={i} W={win === 'rounded' ? W : 1920} H={win === 'rounded' ? H : 1080} />
      <Grain o={win === 'rounded' ? 0.2 : 0.26} />
      <AbsoluteFill style={{boxShadow: `inset 0 0 ${win === 'rounded' ? 110 : 170}px rgba(0,0,0,0.7)`}} />
      {d.leak !== false && i > 0 ? <LightLeak start={times[i]} frames={6} side={i} strength={0.7} /> : null}
    </AbsoluteFill>
  );
  const stampAt = d.stamp_at ?? Math.min(times[ms.length - 1] ?? 0, Math.round(len * 0.45));
  const stamp = d.stamp ? <Stamp text={d.stamp} start={stampAt} color={look.accent2} size={d.stamp.length > 10 ? 96 : 132} rot={-5} onDark style={{left: 150, top: 590}} /> : null;
  const label = d.label ? <LabelStrip text={d.label} look={look} start={2} style={{left: win === 'rounded' ? (1920 - W) / 2 : 96, top: 58}} /> : null;
  if (win !== 'rounded') return (
    <AbsoluteFill style={{background: '#000'}}>{pic}
      {bw ? <div style={{position: 'absolute', left: 0, top: 0, width: 14, height: '100%', background: look.accent1}} /> : null}
      {label}{stamp}<Pill text={credit} style={{right: 60, top: 44}} />
    </AbsoluteFill>
  );
  // the window starts under the source band, so the credit never lies on the picture or on a face (audit A, 0:51 and 1:15)
  return (
    <Paper look={black(theme)}>
      <div style={{position: 'absolute', left: (1920 - W) / 2, top, width: W, height: H, borderRadius: 34, overflow: 'hidden', boxShadow: '0 0 0 1px rgba(255,255,255,0.08)'}}>{pic}</div>
      {label}{stamp}<Pill text={credit} />
    </Paper>
  );
};

// ---------------------------------------------------------------- engine C: cast card (roll call)
export const CastCard: React.FC<SP> = ({d, len, theme}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const look = black(theme);
  const ms = mediaOf(d); const times = spread(d, ms.length, len);
  const {i, local} = cutAt(times, f, len);
  const last = times[ms.length - 1] ?? 0;
  const nameAt = d.name_at ?? last + 5;
  const wipe = interpolate(f, [nameAt, nameAt + 11], [0, 1], {...CL, easing: Easing.out(Easing.cubic)});
  const name: string = d.name || '';
  const size = name.length > 22 ? 104 : name.length > 14 ? 132 : 164;
  const w = Math.min(1500, name.length * size * 0.47 + size * 0.9);
  const m = ms[i] || {};
  return (
    <AbsoluteFill style={{background: '#000', overflow: 'hidden'}}>
      <Pic m={m} from={times[i]} local={local} bw={d.bw !== false} k={i} rate={i === ms.length - 1 ? 0.02 : 0.03} dim={i === ms.length - 1 ? interpolate(f, [nameAt, nameAt + 10], [1, 0.8], CL) : 1} />
      <Grain o={0.28} />
      <AbsoluteFill style={{boxShadow: 'inset 0 0 180px rgba(0,0,0,0.75)'}} />
      {i > 0 && i < ms.length - 1 ? <LightLeak start={times[i]} frames={5} side={i} strength={0.5} /> : null}
      {name ? (
        <div style={{position: 'absolute', left: 130, top: 560 - (d.role ? 30 : 0)}}>
          <MarkerStroke w={w} h={size * 1.02} color={d.color === 'accent1' ? look.accent1 : look.accent2} seed={`cast${name}`} reveal={wipe} style={{left: -size * 0.2, top: size * 0.1, transform: 'rotate(-2deg)', mixBlendMode: 'normal'}} />
          <div style={{position: 'relative', fontFamily: uCond, fontSize: size, lineHeight: 1.18, color: d.color === 'accent1' ? look.on1 : look.hiText, textTransform: 'uppercase', letterSpacing: 2, whiteSpace: 'nowrap', transform: 'rotate(-2deg)', transformOrigin: '0 60%',
            clipPath: `inset(-10% ${100 - wipe * 104}% -10% -5%)`}}>{name}</div>
          {d.role ? <div style={{position: 'relative', display: 'inline-block', marginTop: 10, marginLeft: 6, background: 'rgba(10,10,10,0.88)', color: '#fff', fontFamily: uSerif, fontWeight: 700, fontSize: 40, padding: '6px 20px 10px',
            opacity: interpolate(f, [nameAt + 8, nameAt + 15], [0, 1], CL), transform: `translateY(${interpolate(f, [nameAt + 8, nameAt + 15], [12, 0], CL)}px)`}}>{d.role}</div> : null}
        </div>
      ) : null}
      {d.label ? <LabelStrip text={d.label} look={look} start={3} style={{left: 96, top: 58}} /> : null}
      <Pill text={runCredit(d, i, m)} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- engine D: list word
export const ListWord: React.FC<SP> = ({d, len, theme}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const look = black(theme);
  const ms = mediaOf(d);
  const wordF = d.word_frames ?? Math.round(Math.min(len * 0.5, fps * 1.0));
  const times: number[] = d.times && d.times.length === ms.length ? d.times : ms.map((_, k) => wordF + Math.round((k * (len - wordF)) / Math.max(1, ms.length)));
  const word: string = d.word || d.text || '';
  const size = word.length > 14 ? 200 : word.length > 8 ? 280 : 360;
  const s = spring({frame: f, fps, config: {damping: 11, stiffness: 230, mass: 0.7}});
  const said: string[] = d.said || [];
  const inWord = f < wordF || !ms.length;
  const {i, local} = cutAt(times, Math.max(f, times[0] ?? 0), len);
  const m = ms[i] || {};
  const over = d.over === 'picture' && ms.length;
  const column = said.length ? (
    <div style={{position: 'absolute', right: 96, top: 170, textAlign: 'right'}}>
      {[...said, word].map((w, k) => { const cur = k === said.length;
        return <div key={k} style={{fontFamily: uCond, fontSize: cur ? 54 : 44, lineHeight: 1.22, letterSpacing: 2, textTransform: 'uppercase', color: cur ? look.hiText : 'rgba(255,255,255,0.62)', marginBottom: 6}}>
          <span style={cur ? {backgroundImage: markerBg(look.accent2, w), backgroundSize: '100% 92%', backgroundPosition: '0 60%', backgroundRepeat: 'no-repeat', padding: '0 14px'} : {textShadow: '0 2px 8px rgba(0,0,0,0.8)'}}>{w}</span></div>; })}
    </div>
  ) : null;
  return (
    <AbsoluteFill style={{background: '#000', overflow: 'hidden'}}>
      {inWord && !over ? <Paper look={black(theme)} /> : null}
      {(!inWord || over) && ms.length ? <>
        <Pic m={inWord ? ms[0] : m} from={inWord ? 0 : times[i]} local={inWord ? f : local} bw={d.bw !== false} k={i} dim={inWord ? 0.34 : 1} rate={0.03} />
        <Grain o={0.26} /><AbsoluteFill style={{boxShadow: 'inset 0 0 170px rgba(0,0,0,0.72)'}} />
        {!inWord && i > 0 ? <LightLeak start={times[i]} frames={5} side={i} strength={0.55} /> : null}
      </> : null}
      {inWord ? (
        <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', paddingBottom: 150}}>
          {d.kicker ? <div style={{fontFamily: uSerif, fontStyle: 'italic', fontSize: 42, color: '#cfc9bd', marginBottom: 6}}>{d.kicker}</div> : null}
          <div style={{fontFamily: uCond, fontSize: size, lineHeight: 1.05, color: look.accent2, textTransform: 'uppercase', letterSpacing: size * 0.016, textAlign: 'center', transform: `scale(${interpolate(s, [0, 1], [1.5, 1])})`, opacity: Math.min(1, s * 2.4), textShadow: '0 6px 30px rgba(0,0,0,0.6)'}}>{word}</div>
          <svg width={620} height={30} style={{marginTop: 4, overflow: 'visible'}}><Draw d={wobbly(10, 14, 610, 10, `lw${word}`, 3)} start={5} frames={9} color={look.accent1} width={9} /></svg>
        </AbsoluteFill>
      ) : (
        // the word stays as a small marker label while its pictures run
        <div style={{position: 'absolute', left: 96, top: 54, fontFamily: uCond, fontSize: 64, lineHeight: 1.2, letterSpacing: 2, textTransform: 'uppercase', color: look.hiText, transform: 'rotate(-1.5deg)'}}>
          <span style={{backgroundImage: markerBg(look.accent2, word), backgroundSize: '100% 92%', backgroundPosition: '0 60%', backgroundRepeat: 'no-repeat', padding: '0 20px'}}>{word}</span></div>
      )}
      {inWord ? <AbsoluteFill style={{background: '#fff', opacity: interpolate(f, [0, 4], [0.5, 0], CL)}} /> : null}
      {column}
      {!inWord || over ? <Pill text={runCredit(d, inWord ? 0 : i, m)} /> : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- engine E part 1: chorus of real quotes on black
export const Chorus: React.FC<SP> = ({d, len, at, theme}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const look = black(theme);
  const qs: any[] = d.quotes || [];
  const st = starts(at, qs.length, len, 4);
  const verdict: string[] = d.verdict ? (Array.isArray(d.verdict) ? d.verdict : [d.verdict]) : [];
  const cur = qs.reduce((mx, _, k) => (f >= st[k] ? k : mx), 0);
  const rowH = Math.min(250, 800 / Math.max(1, qs.length));
  const top = 50 + Math.max(0, (800 - rowH * qs.length) / 2);
  const fs = qs.length > 3 ? 44 : 52;
  return (
    <Paper look={look}>
      {qs.map((q, k) => {
        if (f < st[k]) return null;
        const s = spring({frame: f - st[k], fps, config: {damping: 15, stiffness: 170}});
        const dimTo = k < cur ? interpolate(f, [st[cur], st[cur] + 8], [1, 0.5], CL) : 1;
        const marks = [...verdict, ...(q.highlight || [])];
        const text: string = q.text || '';
        return (
          <div key={k} style={{position: 'absolute', left: 150, top: top + k * rowH, width: 1620, height: rowH - 20, display: 'flex', alignItems: 'center', gap: 34, opacity: Math.min(1, s * 1.8) * dimTo, transform: `translateY(${(1 - s) * 26}px)`}}>
            {q.portrait ? <div style={{width: rowH - 60, height: rowH - 60, flexShrink: 0, borderRadius: '50%', overflow: 'hidden', border: `5px solid ${look.accent2}`, background: '#222'}}>
              <Img src={src(q.portrait)} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 18%', filter: 'grayscale(1) contrast(1.15)'}} /></div>
              : <div style={{width: 10, alignSelf: 'stretch', background: look.accent1, flexShrink: 0, margin: '14px 0'}} />}
            <div style={{flex: 1}}>
              <div style={{fontFamily: uSerif, fontWeight: 700, fontSize: text.length > 110 ? fs - 8 : fs, lineHeight: 1.26, color: '#f3eee3', textWrap: 'balance' as any}}>
                <Marked text={text.replace(/^[\u201c"]+|[\u201d"]+$/g, '')} marks={marks} at={marks.map((_, j) => st[k] + 8 + j * 6)} color={look.accent2} block ink={look.hiText} open={'\u201c'} close={'\u201d'} />
              </div>
              <div style={{fontFamily: uType, fontSize: 28, color: '#b9b3a7', marginTop: 10, letterSpacing: 0.5}}>
                <span style={{color: '#fff'}}>{q.speaker}</span>{q.role ? `, ${q.role}` : ''} · {[q.source, q.date || q.year].filter(Boolean).join(', ')}
              </div>
            </div>
          </div>
        );
      })}
      {d.as_reported ? <Stamp text="As reported" start={10} color="#ffffff" size={36} rot={-4} onDark style={{right: 110, top: 62}} /> : null}
    </Paper>
  );
};

// ---------------------------------------------------------------- engine E part 3: masthead montage (no narration)
const brushMask = (seed: string) => {
  // stacked brush passes: each band starts and ends at its own ragged place
  const bands = 9; const L: string[] = [], R: string[] = [];
  for (let k = 0; k < bands; k++) {
    const y0 = (k / bands) * 100, y1 = ((k + 1) / bands) * 100;
    const l = random(seed + 'l' + k) * 7, r = 100 - random(seed + 'r' + k) * 8;
    const jag = (v: number, s: string) => (v + (random(seed + s + k) - 0.5) * 1.6).toFixed(2);
    R.push(`${jag(r, 'a')}% ${y0.toFixed(2)}%`, `${jag(r, 'b')}% ${((y0 + y1) / 2).toFixed(2)}%`, `${jag(r, 'c')}% ${y1.toFixed(2)}%`);
    L.unshift(`${jag(l, 'd')}% ${y1.toFixed(2)}%`, `${jag(l, 'e')}% ${((y0 + y1) / 2).toFixed(2)}%`, `${jag(l, 'f')}% ${y0.toFixed(2)}%`);
  }
  return `polygon(${[...R, ...L].join(', ')})`;
};
export const MastMontage: React.FC<SP> = ({d, len, theme}) => {
  const f = useCurrentFrame();
  const look = black(theme);
  const items: M[] = (d.media || d.items || []).map(norm);
  const times = spread(d, items.length, len);
  const {i, local, dur} = cutAt(times, f, len);
  const it = items[i] || {};
  const wipe = interpolate(local, [0, 9], [0, 1], {...CL, easing: Easing.out(Easing.cubic)});
  const W = 1300, H = 716, left = (1920 - W) / 2 + (i % 2 ? 70 : -70), top = 116;
  const label: string = it.label || '';
  return (
    <Paper look={black(theme)}>
      <div style={{position: 'absolute', left, top, width: W, height: H, clipPath: `inset(0 ${(1 - wipe) * 100}% 0 0)`}}>
        <div style={{position: 'absolute', inset: 0, clipPath: brushMask(`mm${i}`), overflow: 'hidden', background: '#111'}}>
          <Pic m={it} from={times[i]} local={local} bw={d.bw !== false} k={i} rate={0.022} W={W} H={H} />
          <Grain o={0.26} />
        </div>
      </div>
      {it.date ? <div style={{position: 'absolute', left: i % 2 ? undefined : left + 40, right: i % 2 ? 1920 - left - W + 40 : undefined, top: top + 26, fontFamily: uType, fontSize: 34, letterSpacing: 3, color: '#111', background: '#f3eee3', padding: '9px 16px 4px',
        opacity: interpolate(local, [6, 11], [0, 1], CL)}}>{it.date}</div> : null}
      {label ? <Stamp key={i} text={label} start={times[i] + 9} color={look.accent1} size={label.length > 16 ? 84 : 112} rot={i % 2 ? 3 : -4} onDark style={i % 2 ? {right: 150, top: 610} : {left: 150, top: 610}} /> : null}
      <Pill text={runCredit(d, i, it)} />
      <div style={{position: 'absolute', left: 0, right: 0, top: 856, display: 'flex', justifyContent: 'center', gap: 12}}>
        {items.map((_, k) => <div key={k} style={{width: 46, height: 6, background: k <= i ? look.accent2 : 'rgba(255,255,255,0.25)'}} />)}
      </div>
    </Paper>
  );
};

// ---------------------------------------------------------------- statement: the line as bold text beside one calm real picture
// Rule 5.2.2: the words never lie on a face. The picture fills the right part of the frame behind a torn edge (its
// subject lands in the right 45%); the words stand on the dark ground in columns 1 to 6. With no picture the words
// take the width of the dark card. "layout": "over" keeps the old full-frame picture under the words (for a picture
// with no face in its left half); "side": "left" puts the picture on the left when the person looks right.
export const Statement: React.FC<SP> = ({d, len, at, theme}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const look = black(theme);
  const text: string = d.text || '';
  const marks: string[] = d.highlight || [];
  const mat = starts(at, Math.max(1, marks.length), len, 14).slice(0, Math.max(1, marks.length));
  const m: M = norm(d.media || d.img || d.video || '');
  const has = !!(m.img || m.video);
  const over = d.layout === 'over' || !has;
  const flip = d.side === 'left';
  const lines0: string[] = (d.parts && d.parts.length > 1 ? d.parts : text.split(/\n|(?<=[.?!])\s+(?=[A-Z“"])/)).filter(Boolean);
  const size = has && !over ? (text.length > 110 ? 56 : text.length > 44 || lines0.some((l) => l.length > 16) ? 64 : 84) : text.length > 110 ? 64 : text.length > 70 ? 78 : 96;
  const parts: string[] | null = d.parts && d.parts.length > 1 ? d.parts : null; // a long line arrives in halves, each on its cue
  const lines = parts || text.split(/\n|(?<=[.?!])\s+(?=[A-Z“"])/).filter(Boolean);
  const all = starts(at, marks.length + (parts ? parts.length - 1 : 0), len, 14);
  const PX = 860, PW = 1920 - PX;   // the picture panel: x 860 to 1920, its centre at x 1390 (the right 45% starts at 1056)
  const bar = interpolate(f, [2, 14], [0, 1], {...CL, easing: Easing.out(Easing.cubic)});
  const colL = over ? 200 : flip ? 1920 - 96 - 674 : 146, colW = over ? 1500 : 674;
  // "style": "inpicture": the line set into a dimmed full-frame picture, no panel and no highlight block (CollageStory.tsx)
  if (d.style === 'inpicture') return <InStatement d={d} len={len} at={at} theme={theme} />;
  return (
    <AbsoluteFill style={{background: '#000', overflow: 'hidden'}}>
      <Paper look={black(theme)} />
      {has && over ? <><Pic m={m} from={0} local={f} bw={d.bw !== false} dim={d.dim ?? 0.34} rate={0.016} /><Grain o={0.24} /></> : null}
      {has && !over ? (
        <div style={{position: 'absolute', left: flip ? 0 : PX, top: 0, width: PW, height: 1080, overflow: 'hidden', background: '#0b0b0c', clipPath: torn(`st${text.slice(0, 12)}`, flip ? 'r' : 'l', 2.4, 34)}}>
          <Pic m={m} from={0} local={f} bw={d.bw !== false} dim={d.dim != null ? Math.max(d.dim, 0.7) : 0.86} rate={0.016} W={PW} H={1080} />
          <Grain o={0.24} />
          <AbsoluteFill style={{boxShadow: 'inset 0 0 160px rgba(0,0,0,0.6)'}} />
        </div>
      ) : null}
      {over ? <AbsoluteFill style={{boxShadow: 'inset 0 0 220px rgba(0,0,0,0.85)'}} /> : null}
      <div style={{position: 'absolute', left: colL - 50, top: 190, width: 12, height: bar * 520, background: look.accent2}} />
      <div style={{position: 'absolute', left: colL, top: 150, width: colW, height: 600, display: 'flex', flexDirection: 'column', justifyContent: 'center'}}>
        {/* the words shrink to the column (never past it, never cut); a highlight longer than one line of the column wraps with its text */}
        <HiMaxCtx.Provider value={Math.max(8, Math.floor(colW / (size * 0.54)))}><Fit w={colW} maxH={600} min={0.55}>
        {d.kicker ? <div style={{fontFamily: uType, fontSize: 32, letterSpacing: 5, color: '#d8d2c6', textTransform: 'uppercase', marginBottom: 18, opacity: interpolate(f, [2, 8], [0, 1], CL)}}>{d.kicker}</div> : null}
        {lines.map((ln, k) => { const s0 = parts && k > 0 ? (all[marks.length + k - 1] ?? 4 + k * 30) : 4 + k * 7;
          // 6 to 8 frames per line (rule 9.3): a line is either not there or fully there, never grey over the picture
          return <div key={k} style={{fontFamily: uSerif, fontWeight: 900, fontSize: size, lineHeight: 1.2, textWrap: 'balance' as any, color: '#fff', textShadow: over ? '0 3px 22px rgba(0,0,0,0.75)' : undefined, opacity: interpolate(f, [s0, s0 + 6], [0, 1], CL), transform: `translateY(${interpolate(f, [s0, s0 + 7], [16, 0], {...CL, easing: Easing.out(Easing.cubic)})}px)`}}>
            <Marked text={ln} marks={marks} at={mat} color={look.accent2} block ink={look.hiText} /></div>; })}
        </Fit></HiMaxCtx.Provider>
      </div>
      {has ? <Credit text={d.credit || sourceText(d)} side={flip ? 'left' : 'right'} /> : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- big hero number
// Rule 8.3: label strip, the number (200 to 320 px), one comparison line (48 px, wrapped inside the grid), the source.
// The group is centred on y 500 and left aligned at x 96. The number never counts: its true value is cut in with a
// slam (115% to 100% in 8 frames), so no frame ever shows "$4 trillion" on the way to 5. Everything is in early enough
// to be read: the number in the first 30% of the shot, the comparison by the middle.
export const BigNumber: React.FC<SP> = ({d, len, at, theme}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const look = lookOf(theme); const stage = React.useContext(StageCtx); const tall = !!stage.short;
  const st = starts(at, 2, len, 8); // cue 0 = the number, cue 1 = the comparison line
  const n = Number(d.number) || 0;
  const early = len < 60 ? 2 : Math.max(4, Math.min(24, Math.round(len * 0.3)));
  const numAt = Math.min(st[0], early);
  const cmpAt = Math.max(numAt + 8, Math.min(st[1], Math.max(numAt + 8, Math.round(len * 0.5))));
  const isNum = Number.isFinite(Number(d.number)) && d.number !== '' && d.number != null;
  const full = isNum ? `${d.prefix || ''}${d.decimals != null ? n.toFixed(d.decimals) : Number.isInteger(n) ? Math.round(n).toLocaleString('en-US') : String(n)}${d.suffix || ''}` : String(d.number ?? '');
  const size = tall ? (full.length > 9 ? 330 : full.length > 6 ? 420 : 520) : full.length > 12 ? 200 : full.length > 8 ? 260 : 320;
  const label: string = d.label || d.title || '';
  const cmp: string = d.compare || '';
  const W = tall ? 1728 : 1728;
  const fs = tall ? {label: 92, unit: 92, cmp: 84} : {label: 64, unit: Math.min(84, size * 0.26), cmp: 48};
  // "style": "inpicture": the number over a dimmed full-frame photo, no marker label and no paper (CollageStory.tsx)
  if (d.style === 'inpicture' && !tall) return <InNumber d={d} len={len} at={at} theme={theme} />;
  return (
    <Paper look={look} grid={!tall}>
      <div style={{position: 'absolute', left: 96, top: tall ? 40 : 110, width: W, height: tall ? 1000 : 740, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'flex-start'}}>
        {/* the heading is one line that shrinks to the frame's width: it is never cut and never wraps under the number */}
        {label ? <div style={{transform: 'rotate(-1deg)', transformOrigin: '0 50%', marginBottom: 8, clipPath: `inset(-10% ${100 - interpolate(f, [0, 8], [0, 104], CL)}% -10% -3%)`}}>
          <Fit w={tall ? 1600 : 1640} nowrap min={0.5}><div style={{fontFamily: uCond, fontSize: fs.label, lineHeight: 1.2, letterSpacing: 2, textTransform: 'uppercase', color: look.hiText, whiteSpace: 'nowrap'}}>
            <span style={{backgroundImage: markerBg(look.accent2, label), backgroundSize: '100% 92%', backgroundPosition: '0 60%', backgroundRepeat: 'no-repeat', padding: '0 22px', display: 'inline-block'}}>{label}</span></div></Fit></div> : null}
        <div style={{display: 'flex', alignItems: 'baseline', gap: 30, flexWrap: tall ? 'wrap' : 'nowrap', opacity: f >= numAt ? 1 : 0, transform: `scale(${slam(f, numAt)})`, transformOrigin: '12% 60%'}}>
          <div style={{fontFamily: uCond, fontSize: size, lineHeight: 1.08, color: look.accent1, letterSpacing: size * 0.008, whiteSpace: 'nowrap'}}>{full}</div>
          {d.unit ? <div style={{fontFamily: uSerif, fontWeight: 900, fontSize: fs.unit, lineHeight: 1.1, color: look.ink, maxWidth: 560}}>{d.unit}</div> : null}
        </div>
        {cmp ? <div style={{display: 'flex', alignItems: 'flex-start', gap: 22, marginTop: 14, opacity: interpolate(f, [cmpAt, cmpAt + 7], [0, 1], CL), transform: `translateX(${interpolate(f, [cmpAt, cmpAt + 8], [-24, 0], {...CL, easing: Easing.out(Easing.cubic)})}px)`}}>
          <svg width={96} height={fs.cmp * 1.3} style={{overflow: 'visible', flexShrink: 0}}><Draw d={wobbly(4, fs.cmp * 0.72, 82, fs.cmp * 0.66, 'bn', 3)} start={cmpAt} frames={7} color={look.ink} width={6} /><Draw d={`M 62 ${fs.cmp * 0.36} L 86 ${fs.cmp * 0.66} L 64 ${fs.cmp * 0.98}`} start={cmpAt + 6} frames={4} color={look.ink} width={6} /></svg>
          {/* 45 characters a line: it wraps inside the grid and never reaches the source line (rule 8.3.4) */}
          <div style={{fontFamily: uSerif, fontWeight: 700, fontSize: fs.cmp, lineHeight: 1.3, color: look.ink, maxWidth: tall ? 1560 : 1180, textWrap: 'balance' as any}}>{cmp}</div>
        </div> : null}
      </div>
      <SourceLine text={sourceText(d)} look={look} type style={{left: 96, top: 866}} />
    </Paper>
  );
};

// ---------------------------------------------------------------- evidence board: real items placed one at a time, joined by string
// Rule 8.6.3 to 8.6.5: 6 items at most on a loose 3 x 2 grid (7 or 8 on 4 x 2), every item wholly inside x 96 to 1824,
// y 120 to 900, turned 3 degrees at most, captions 32 px; the heading has its own band (y 54 to 110) with nothing under
// it; the first item lies on the desk within 20 frames. `x`, `y` of older scripts still place an item, pulled inside.
export const EvidenceBoard: React.FC<SP> = ({d, len, at, theme}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const look = lookOf(theme);
  const items: any[] = d.items || []; const links: any[] = d.links || [];
  const n = items.length;
  const st = starts(at, n, len, 6).map((x, k) => (k === 0 ? Math.min(x, 12) : x));
  const cols = n <= 4 ? 2 : n <= 6 ? 3 : 4; const rows = Math.max(1, Math.ceil(n / cols));
  const AX = 108, AY = 124, AW = 1704, AH = 770; const cw = AW / cols, ch = AH / rows;
  const geo = items.map((it, k) => {
    const type = it.type || (it.img || it.video ? 'photo' : it.headline ? 'headline' : 'label');
    const maxW = cw - 56;
    // a photo's caption is never cut: the print is sized so the whole caption fits under it in 1 to 3 lines
    const capT = String(it.caption || it.label || ''); let capLines = capT ? 1 : 0;
    const photoW = (n: number) => Math.min(maxW, 460, (ch - 56 - n * 40 - 24) / 0.56);
    while (capT && capLines < 3 && Math.ceil(capT.length / Math.max(6, Math.floor(photoW(capLines) / 19.6))) > capLines) capLines++;
    let w = type === 'photo' ? photoW(capLines) : type === 'doc' ? Math.min(maxW, 280, (ch - 150) / 0.9) : type === 'headline' ? Math.min(maxW, 470) : 0;
    if (it.w) w = Math.min(it.w * 1920, maxW);
    const h = type === 'photo' ? w * 0.56 : type === 'doc' ? w * 0.9 : 0;
    const halfW = (type === 'photo' ? w + 20 : type === 'label' || type === 'note' ? 420 : w) / 2, halfH = (type === 'photo' ? h + 20 + capLines * 40 : type === 'doc' ? h + 44 : 150) / 2;
    const row = Math.floor(k / cols), col = k % cols; const inRow = row === rows - 1 ? n - row * cols : cols;
    const gx = AX + (AW - inRow * cw) / 2 + (col + 0.5) * cw + (k % 2 ? 10 : -10), gy = AY + (row + 0.5) * ch + (col % 2 ? 12 : -8);
    const x = it.x != null ? Math.max(108 + halfW, Math.min(1812 - halfW, it.x * 1920)) : gx, y = it.y != null ? Math.max(130 + halfH, Math.min(892 - halfH, it.y * 880)) : gy;
    const rot = Math.max(-3, Math.min(3, it.rot ?? [-2, 1.5, -1, 2.5, 1.5, -2, 1, -1.5][k % 8]));
    return {type, x, y: type === 'photo' ? y - capLines * 20 : y, rot, w, h};
  });
  const idx = (id: any) => (typeof id === 'number' ? id : items.findIndex((it) => it.id === id || it.label === id || it.name === id));
  const pin = (k: number): [number, number] => { const g = geo[k]; const top = g.type === 'photo' || g.type === 'doc' ? g.y - g.h / 2 - 2 : g.y - (g.type === 'headline' ? 74 : 40); return [g.x, top]; };
  return (
    <Paper look={look}>
      {items.map((it, k) => <BoardItem key={k} it={it} g={geo[k]} start={st[k]} look={look} k={k} />)}
      <svg width={1920} height={1080} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', filter: 'drop-shadow(0 3px 2px rgba(30,22,8,0.28))'}}>
        {links.slice(0, 6).map((l, j) => { const a = idx(l.from), b = idx(l.to); if (a < 0 || b < 0 || !geo[a] || !geo[b]) return null;
          const s = Math.max(st[a], st[b]) + 9; const [x1, y1] = pin(a), [x2, y2] = pin(b);
          return <Draw key={j} d={wobbly(x1, y1, x2, y2, `ln${j}`, 2, 16)} start={s} frames={13} color={l.color === 'ink' ? look.ink : look.accent1} width={4.5} />; })}
      </svg>
      {items.map((_, k) => { if (f < st[k] + 6) return null; const [x, y] = pin(k); const s = spring({frame: f - st[k] - 6, fps, config: {damping: 10, stiffness: 240}});
        return <div key={`p${k}`} style={{position: 'absolute', left: x - 11, top: y - 11, width: 22, height: 22, borderRadius: 11, background: look.accent1, border: '2px solid rgba(0,0,0,0.35)', boxShadow: '2px 4px 4px rgba(30,22,8,0.4), inset -3px -3px 0 rgba(0,0,0,0.18)', transform: `scale(${s})`}} />; })}
      {links.slice(0, 6).map((l, j) => { const a = idx(l.from), b = idx(l.to); if (!l.label || a < 0 || b < 0) return null;
        const s = Math.max(st[a], st[b]) + 20; const [x1, y1] = pin(a), [x2, y2] = pin(b);
        return <div key={`t${j}`} style={{position: 'absolute', left: (x1 + x2) / 2, top: (y1 + y2) / 2 + 12, transform: `translate(-50%, -50%) rotate(-2deg) scale(${spring({frame: f - s, fps, config: {damping: 13, stiffness: 180}})})`, background: '#111', color: '#fff', fontFamily: uType, fontSize: 28, padding: '7px 12px 3px', whiteSpace: 'nowrap'}}>{l.label}</div>; })}
      {d.title ? <div style={{position: 'absolute', left: 96, top: 50, height: 60, fontFamily: uCond, fontSize: 52, lineHeight: '62px', letterSpacing: 2, textTransform: 'uppercase', color: look.hiText, whiteSpace: 'nowrap', opacity: interpolate(f, [0, 6], [0, 1], CL)}}>
        <span style={{backgroundImage: markerBg(look.accent2, d.title), backgroundSize: '100% 92%', backgroundPosition: '0 60%', backgroundRepeat: 'no-repeat', padding: '0 18px'}}>{d.title}</span></div> : null}
      <SourceLine text={sourceText(d)} look={look} type style={{right: 96, top: 60}} />
    </Paper>
  );
};
const BoardItem: React.FC<{it: any; g: {type: string; x: number; y: number; rot: number; w: number; h: number}; start: number; look: Look; k: number}> = ({it, g, start, look, k}) => {
  const pl = usePlace(start, g.rot, {from: k % 2 ? -5 : 5, lift: 60});
  const f = useCurrentFrame();
  if (!pl.on) return null;
  const base: React.CSSProperties = {position: 'absolute', transform: `translate(-50%, -50%) ${pl.transform}`, opacity: pl.opacity, left: g.x, top: g.y};
  if (g.type === 'photo') return (
    <div style={{...base, width: g.w + 20, background: '#fdfcf8', padding: '10px 10px 0', boxShadow: pl.shadow, boxSizing: 'border-box'}}>
      <div style={{width: g.w, height: g.h, overflow: 'hidden', background: '#111', position: 'relative'}}>
        {it.video ? <Sequence from={start} layout="none"><OffthreadVideo src={src(it.video)} muted startFrom={Math.round((it.start || 0) * 30)} style={{width: '100%', height: '100%', objectFit: 'cover'}} /></Sequence>
          : <Img src={src(it.img)} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: it.focus || '50% 25%', filter: it.bw === false ? 'contrast(1.05) saturate(0.9)' : 'grayscale(1) contrast(1.15)'}} />}
      </div>
      <div style={{fontFamily: uType, fontSize: 32, color: '#26221d', padding: '8px 2px 6px', lineHeight: '38px', minHeight: 10}}>{it.caption || it.label || ''}</div>
    </div>
  );
  if (g.type === 'doc') return (
    <div style={{...base, width: g.w, height: g.h, filter: `drop-shadow(0 ${4 + (1 - pl.land) * 30}px ${6 + (1 - pl.land) * 30}px rgba(30,22,8,0.3))`}}>
      <div style={{position: 'absolute', inset: 0, clipPath: torn(`doc${k}`, 'b', 3.2), background: '#fff', overflow: 'hidden'}}>
        <Img src={src(it.img)} style={{width: '100%', display: 'block', objectFit: 'cover', objectPosition: '50% 0%'}} /></div>
      <PaperClip x={g.w * 0.12} y={0} start={start + 8} size={0.8} />
      {it.caption ? <div style={{position: 'absolute', left: '50%', bottom: -40, transform: 'translateX(-50%)', fontFamily: uType, fontSize: 32, lineHeight: '40px', color: '#26221d', background: look.card, padding: '2px 10px 0', whiteSpace: 'nowrap'}}>{fitLine(it.caption, 28)}</div> : null}
    </div>
  );
  if (g.type === 'headline') return (
    <div style={{...base, width: g.w, filter: `drop-shadow(0 ${4 + (1 - pl.land) * 30}px ${6 + (1 - pl.land) * 30}px rgba(30,22,8,0.3))`}}>
      <div style={{background: look.card, clipPath: torn(`hd${k}`, 'rb', 2.6), padding: '14px 24px 24px 20px'}}>
        <div style={{fontFamily: uType, fontSize: 28, letterSpacing: 1, textTransform: 'uppercase', color: '#5d564b', borderBottom: '2px solid #171412', paddingBottom: 4, marginBottom: 8, whiteSpace: 'nowrap', overflow: 'hidden'}}>{fitLine([it.outlet, it.date].filter(Boolean).join(' · '), 24)}</div>
        <div style={{fontFamily: uSerif, fontWeight: 900, fontSize: (it.headline || it.text || '').length > 50 ? 34 : 40, lineHeight: 1.14, color: '#171412'}}>{it.headline || it.text}</div>
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, top: 0}}><Tape x="50%" y={0} rot={-3} start={start + 7} seed={`bt${k}`} w={120} h={34} /></div>
    </div>
  );
  // a name label or a typed note
  return (
    <div style={{...base, whiteSpace: 'nowrap'}}>
      {g.type === 'note' ? <div style={{background: look.card, boxShadow: pl.shadow, fontFamily: uType, fontSize: 32, color: '#171412', padding: '14px 18px 8px', maxWidth: 420, whiteSpace: 'normal', lineHeight: 1.25}}>{it.text || it.label}</div>
        : <div style={{fontFamily: uCond, fontSize: 60, lineHeight: 1.2, letterSpacing: 2, textTransform: 'uppercase', color: look.hiText}}>
          <span style={{backgroundImage: markerBg(look.accent2, String(it.label || it.text)), backgroundSize: `${interpolate(f, [start + 2, start + 12], [0, 100], CL)}% 92%`, backgroundPosition: '0 60%', backgroundRepeat: 'no-repeat', padding: '0 18px'}}>{it.label || it.text}</span></div>}
    </div>
  );
};

// ---------------------------------------------------------------- flash run: the "coming up" run of a trailer
// 5 to 7 fast flashes, each a real picture or a muted piece of a real clip for 0.9 to 1.6 s with ONE big word and a hit.
// data: {items | media: [{file | clip, word, seconds, start, focus, credit}], transition: "flash" | "cut", window: "full" | "rounded",
//        label ("Coming up"), bw, source}. `times` (the start frame of each flash) comes from tools/longform.py.
export const FlashRun: React.FC<SP> = ({d, len, theme}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const look = black(theme);
  const ms: (M & {word?: string})[] = (d.media || d.items || []).map(norm);
  const times = spread(d, ms.length, len);
  const {i, local} = cutAt(times, f, len);
  const m = ms[i] || {};
  const word: string = m.word || '';
  const size = Math.min(380, Math.max(150, Math.round(1460 / (Math.max(3, word.length) * 0.5 + 0.6))));
  const s = spring({frame: local - 1, fps, config: {damping: 11, stiffness: 240, mass: 0.6}});
  const right = i % 2 === 1; const rot = right ? 1.6 : -2;
  const wipe = interpolate(local, [1, 8], [0, 1], {...CL, easing: Easing.out(Easing.cubic)});
  const rounded = d.window === 'rounded';
  const pic = (
    <AbsoluteFill style={{overflow: 'hidden', background: '#000'}}>
      <Pic m={m} from={times[i]} local={local} bw={d.bw === true} k={i} rate={0.05} dim={0.86} />
      <Grain o={0.24} />
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(0,0,0,0.1) 40%, rgba(0,0,0,0.6) 100%)'}} />
      <AbsoluteFill style={{boxShadow: 'inset 0 0 170px rgba(0,0,0,0.7)'}} />
    </AbsoluteFill>
  );
  const W = 1500, H = 844;
  return (
    <AbsoluteFill style={{background: '#000', overflow: 'hidden'}}>
      {rounded ? <Paper look={look}><div style={{position: 'absolute', left: (1920 - W) / 2, top: 28, width: W, height: H, borderRadius: 34, overflow: 'hidden'}}>{pic}</div></Paper> : pic}
      {word ? (
        <div key={i} style={{position: 'absolute', left: right ? undefined : 190, right: right ? 190 : undefined, top: 800 - size * 1.3, transform: `rotate(${rot}deg) scale(${interpolate(s, [0, 1], [1.25, 1])})`, transformOrigin: right ? '100% 70%' : '0 70%', opacity: Math.min(1, s * 3)}}>
          {/* the stroke takes its width from the word itself, so it fits wide and narrow letters alike */}
          <div style={{position: 'absolute', left: -size * 0.16, right: -size * 0.16, top: size * 0.13, height: size * 0.98, background: look.accent2, clipPath: `polygon(0.8% 7%, ${wipe * 99.4}% 0%, ${wipe * 100}% 93%, 0% 100%)`, boxShadow: '0 12px 24px rgba(0,0,0,0.4)'}}>
            <div style={{position: 'absolute', left: 0, right: 0, top: '47%', height: '9%', background: look.accent2Dark, opacity: 0.45}} />
          </div>
          <div style={{position: 'relative', fontFamily: uCond, fontSize: size, lineHeight: 1.18, color: look.hiText, textTransform: 'uppercase', letterSpacing: size * 0.012, whiteSpace: 'nowrap'}}>{word}</div>
        </div>
      ) : null}
      <div style={{position: 'absolute', left: 96, top: 58, display: 'flex', alignItems: 'center', gap: 22}}>
        {d.label ? <div style={{fontFamily: uType, fontSize: 30, letterSpacing: 3, textTransform: 'uppercase', color: onText(look.accent1), background: look.accent1, padding: '9px 16px 3px'}}>{d.label}</div> : null}
        <div style={{display: 'flex', gap: 9}}>{ms.map((_, k) => <div key={k} style={{width: 40, height: 7, background: k <= i ? look.accent2 : 'rgba(255,255,255,0.3)'}} />)}</div>
      </div>
      <Pill text={runCredit(d, i, m)} />
      {d.transition === 'cut' ? null : <AbsoluteFill style={{background: '#fff', opacity: interpolate(local, [0, 4], [i === 0 ? 0.5 : 0.85, 0], CL), pointerEvents: 'none'}} />}
    </AbsoluteFill>
  );
};
