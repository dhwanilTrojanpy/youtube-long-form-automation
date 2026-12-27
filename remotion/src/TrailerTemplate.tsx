// A scene-based trailer driven by a props file, so a first trailer can be made without writing a component.
// The best trailers are still written by hand for their story (one object that keeps changing, a world of its own);
// start from this file, then copy it to Trailer<YourStory>.tsx and compose the scenes yourself with the kit.
// Method and gates: docs/rules/02_STORYTELLING.md ("Trailer: the approved method"), docs/TRAILER.md, tools/trailer_check.py.
import React from 'react';
import {AbsoluteFill, Audio, staticFile, useCurrentFrame} from 'remotion';
import {Cam, Doc, Grain, Label, OV, Pencil, Print, Scene, Surface, ThemeProvider, TitleWall, TrailerTheme, eio, fr} from './TrailerKit';

type Move = {at?: number; out?: number; rot?: number; from?: [number, number, number]; to?: [number, number, number]; z?: number};
export type TrailerPiece =
  | (Move & {kind: 'print'; src: string; video?: boolean; seconds?: number; start?: number; x: number; y: number; w: number; cap: string})
  | (Move & {kind: 'doc'; src: string; size: [number, number]; x: number; y: number; w: number; cap?: string; mark?: {left: string; top: string; w: number; at: number}})
  | {kind: 'label'; t: string; x: number; y: number; at?: number; out?: number; size?: number; dark?: boolean; rot?: number};
export type TrailerScene = {seconds: number; join?: 'up' | 'left' | 'right'; cam?: {from: [number, number, number, number?]; to: [number, number, number, number?]}; pieces: TrailerPiece[]};
export type TrailerProps = {theme: TrailerTheme; scenes: TrailerScene[]; title: {text: string; seconds: number; pieces: string[]}; audio?: string};

// times inside a props file are seconds; the kit works in frames
const sec = <T extends {at?: number; out?: number}>(p: T): T => ({...p, at: p.at === undefined ? undefined : fr(p.at), out: p.out === undefined ? undefined : fr(p.out)});

const Piece: React.FC<{p: TrailerPiece}> = ({p}) => {
  const f = useCurrentFrame();
  if (p.kind === 'print') return <Print {...sec(p)} />;
  if (p.kind === 'label') return <Label {...sec(p)} />;
  const m = p.mark;
  return <Doc {...sec(p)}>{m ? <Pencil d={`M 4 14 C ${m.w * 0.3} 4, ${m.w * 0.62} 22, ${m.w - 6} 9`} w={m.w} h={26} p={eio(f, fr(m.at), fr(m.at) + 22)} style={{left: m.left, top: m.top}} seed={Math.round(m.w)} /> : null}</Doc>;
};

export const trailerTemplateFrames = (p: TrailerProps) => Math.max(1, (p.scenes || []).reduce((n, s) => n + fr(s.seconds), 0) + fr(p.title?.seconds || 0));

export const TrailerTemplate: React.FC<TrailerProps> = ({theme, scenes, title, audio}) => {
  let t = 0;
  const cuts = scenes.map((s) => { const from = t; t += fr(s.seconds); return {from, to: t}; });
  return <ThemeProvider value={theme}><AbsoluteFill style={{background: theme.surface}}>
    {scenes.map((s, i) => {
      const len = cuts[i].to - cuts[i].from;
      const body = <>{s.pieces.map((p, k) => <Piece key={k} p={p} />)}</>;
      return <Scene key={i} from={cuts[i].from} to={cuts[i].to} dir={s.join || (['up', 'left', 'right'] as const)[i % 3]} z={100 - i}>
        <Surface dx={i * 40} />
        {s.cam ? <Cam len={len + OV} from={s.cam.from} to={s.cam.to}>{body}</Cam> : body}
      </Scene>;
    })}
    <Scene from={t} to={t + fr(title.seconds)} last z={1}><TitleWall pieces={title.pieces} title={title.text} len={fr(title.seconds)} /></Scene>
    <Grain />
    {audio ? <Audio src={staticFile(`jobs/${theme.job}/${audio}`)} /> : null}
  </AbsoluteFill></ThemeProvider>;
};
