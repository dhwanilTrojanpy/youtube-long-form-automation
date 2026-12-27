import {PaperWorldScene, InkDrawScene, IsoCityScene} from './Paper';
import React from 'react';
import {NK, RK} from './BrandOptions';
import {AbsoluteFill, Audio, Sequence, staticFile, useVideoConfig, interpolate, useCurrentFrame, spring} from 'remotion';
import {Props} from './types';
import {Shot} from './Shot';
import {Overlays} from './Overlays';
import {Captions} from './Captions';
import {ChapterCard, KineticCard} from './Titles';
import {GraphicView} from './Graphics';
import {Trailer} from './Trailer';
import {MapScene, CutoutScene, ClippingScene, FootageScene, QuestionScene, CompareScene, EpisodeBadge, SourceTag} from './Doc';
import {Shot as ShotT} from './types';
import {ScaleScene, OrbitScene} from './Space';
import {GlobeScene, GlitchScene, HeadlineWall, NetworkScene, ParallaxScene, CounterScene} from './News';
import {EXPLAIN} from './Explain';
import {Sting, Bug, TrustCard, EvidenceTag} from './Brand';
import {RebuildScene, TabletScene, StoneTimeline, ArtefactScene} from './Ancient';

export const DocShot: React.FC<{s: ShotT; len: number; lead: number; theme?: string}> = ({s, len, lead, theme}) => {
  const frame = useCurrentFrame();
  const total = len + lead * 2;
  const o = Math.min(interpolate(frame, [0, Math.max(1, lead * 2)], [0, 1], {extrapolateRight: 'clamp'}), 1);
  const d = s.data || {};
  let el: React.ReactNode = null;
  if (s.kind === 'footage') el = <FootageScene src={s.img} len={total} bw={d.bw} source={s.source} />;
  else if (s.kind === 'map') el = <MapScene spec={{theme, ...d}} len={total} />;
  else if (s.kind === 'cutout') el = <CutoutScene items={d.items} bg={d.bg} backdrop={d.backdrop} title={d.title} len={total} theme={theme} />;
  else if (s.kind === 'clipping') el = <ClippingScene img={d.img} headline={d.headline} quote={d.quote} source={d.source} date={d.date} len={total} />;
  else if (s.kind === 'question') el = <QuestionScene text={d.text} img={d.img} len={total} color={d.color} />;
  else if (s.kind === 'compare') el = <CompareScene title={d.title} items={d.items} len={total} theme={theme} />;
  else if (s.kind === 'scale') el = <ScaleScene items={d.items} unit={d.unit} title={d.title} len={total} />;
  else if (s.kind === 'orbit') el = <OrbitScene center={d.center} bodies={d.bodies} title={d.title} len={total} />;
  else if (s.kind === 'globe') el = <GlobeScene focus={d.focus} highlight={d.highlight} pins={d.pins} arcs={d.arcs} kicker={d.kicker} title={d.title} len={total} />;
  else if (s.kind === 'glitch') el = <GlitchScene text={d.text} sub={d.sub} len={total} />;
  else if (s.kind === 'headlines') el = <HeadlineWall items={d.items} kicker={d.kicker} len={total} />;
  else if (s.kind === 'network') el = <NetworkScene nodes={d.nodes} links={d.links} kicker={d.kicker} len={total} />;
  else if (s.kind === 'parallax') el = <ParallaxScene bg={d.bg || s.img} fg={d.fg} kicker={d.kicker} title={d.title} tint={d.tint} len={total} />;
  else if (s.kind === 'counter') el = <CounterScene value={d.value} prefix={d.prefix} suffix={d.suffix} label={d.label} series={d.series} kicker={d.kicker} len={total} />;
  else if (s.kind === 'rebuild') el = <RebuildScene model={d.model} title={d.title} sub={d.sub} len={total} />;
  else if (s.kind === 'tablet') el = <TabletScene text={d.text} label={d.label} len={total} />;
  else if (s.kind === 'timeline3') el = <StoneTimeline events={d.events} title={d.title} len={total} />;
  else if (s.kind === 'paperworld') el = <PaperWorldScene world={d.world} title={d.title} sub={d.sub} workers={d.workers} scene={d.scene} len={total} />;
  else if (s.kind === 'inkdraw') el = <InkDrawScene shape={d.shape} label={d.label} note={d.note} len={total} />;
  else if (s.kind === 'isocity') el = <IsoCityScene items={d.items} title={d.title} unit={d.unit} len={total} />;
  else if (s.kind === 'explain') { const E = EXPLAIN[d.what] || EXPLAIN.press; el = <E {...d} theme={d.theme || theme} len={total} at={d.at ? d.at.map((x: number) => x + lead) : undefined} />; }
  else if (s.kind === 'artefact') el = <ArtefactScene img={d.img || s.img} name={d.name} where={d.where} date={d.date} len={total} />;
  return <AbsoluteFill style={{opacity: o}}>{el}{s.kind !== 'footage' ? <SourceTag text={s.source} dark={s.kind !== 'map' && s.kind !== 'compare' && s.kind !== 'explain'} /> : null}</AbsoluteFill>;
};

const DateStamp: React.FC<{text: string; theme?: string}> = ({text, theme}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame, fps, config: {damping: 9, stiffness: 230}});
  const out = interpolate(frame, [55, 66], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const news = theme === 'news';
  return <div style={{position: 'absolute', right: 80, top: 70, transform: `rotate(-6deg) scale(${2.4 - 1.4 * s})`, opacity: Math.min(1, s * 1.5) * out,
    fontFamily: news ? 'Bebas Neue, Impact, sans-serif' : 'Cinzel, serif', fontWeight: 800, fontSize: 88, letterSpacing: 6, color: news ? NK.hi : RK.hi,
    border: `6px solid ${news ? NK.hi : RK.hi}`, padding: '0 26px', background: 'rgba(0,0,0,0.45)', textShadow: '0 4px 18px rgba(0,0,0,0.6)'}}>{text}</div>;
};

const FadeOut: React.FC<{total: number}> = ({total}) => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [total - 20, total], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return <AbsoluteFill style={{backgroundColor: 'black', opacity: o}} />;
};

export const LongVideo: React.FC<Props> = (p) => {
  const {fps, durationInFrames} = useVideoConfig();
  const f = (s: number) => Math.round(s * fps);
  const lead = Math.round(fps * 0.35);
  const storyStart = p.trailer ? p.trailer.end : 0;
  return (
    <AbsoluteFill style={{backgroundColor: 'black'}}>
      {p.shots.map((s, i) => {
        const from = Math.max(0, f(s.start) - lead);
        const len = f(s.end) - f(s.start);
        return (
          <Sequence key={`s${i}`} from={from} durationInFrames={len + lead * 2} premountFor={fps}>
            {s.kind && s.kind !== 'image'
              ? <DocShot s={s} len={len} lead={f(s.start) - from} theme={p.theme} />
              : <><Shot img={s.img} prev={s.prev} style={s.style} seed={s.seed} lenFrames={len} lead={f(s.start) - from} /><SourceTag text={s.source} /></>}
          </Sequence>
        );
      })}
      <Sequence from={f(storyStart)}><Overlays /></Sequence>
      {p.graphics.map((g, i) => (
        <Sequence key={`g${i}`} from={f(g.start)} durationInFrames={Math.max(1, f(g.end) - f(g.start))}>
          <GraphicView g={g} len={Math.max(1, f(g.end) - f(g.start))} />
        </Sequence>
      ))}
      {p.cards.map((c, i) => (
        <Sequence key={`c${i}`} from={f(c.start)} durationInFrames={f(3.2)}><KineticCard text={c.text} len={f(3.2)} /></Sequence>
      ))}
      {p.chapters.map((c, i) => (
        <Sequence key={`ch${i}`} from={f(c.start)} durationInFrames={f(3.4)}><ChapterCard index={c.index} title={c.title} len={f(3.4)} /></Sequence>
      ))}
      {((p as any).stamps || []).map((st: {start: number; text: string}, i: number) => (
        <Sequence key={`st${i}`} from={f(st.start)} durationInFrames={f(2.3)}><DateStamp text={st.text} theme={p.theme} /></Sequence>
      ))}
      {((p as any).tags || []).map((tg: {start: number; kind: string; note?: string}, i: number) => (
        <Sequence key={`tg${i}`} from={f(tg.start)} durationInFrames={f(4.5)}><EvidenceTag kind={tg.kind} note={tg.note} theme={p.theme} len={f(4.5)} /></Sequence>
      ))}
      <Sequence from={f(storyStart)}><Bug theme={p.theme} /></Sequence>
      {(p as any).sources?.length ? (
        <Sequence from={Math.max(0, durationInFrames - f(16))} durationInFrames={f(9)}><TrustCard theme={p.theme} sources={(p as any).sources} len={f(9)} /></Sequence>
      ) : null}
      <Captions chunks={p.captions} hideBefore={storyStart} />
      {p.trailer ? (
        <Sequence from={0} durationInFrames={f(p.trailer.end)}>
          <Trailer theme={p.theme} beats={p.trailer.beats} titleAt={p.trailer.titleAt} end={p.trailer.end} title={p.title}
            subtitle={p.subtitle} channel={p.channel} />
        </Sequence>
      ) : null}
      {p.trailer || (p as any).stingAt == null ? null : <Sequence from={f((p as any).stingAt)} durationInFrames={f(2.4)}><Sting theme={p.theme} /></Sequence>}
      {p.episode && p.trailer ? (  /* series + episode number sit on the title card, clear of the story's own labels */
        <Sequence from={f(p.trailer.titleAt + 2.4)} durationInFrames={Math.max(1, f(p.trailer.end - p.trailer.titleAt - 2.4))}>
          <EpisodeBadge {...p.episode} len={Math.max(1, f(p.trailer.end - p.trailer.titleAt - 2.4))} /></Sequence>
      ) : null}
      <FadeOut total={durationInFrames} />
      {p.audio ? <Audio src={staticFile(p.audio)} /> : null}
    </AbsoluteFill>
  );
};
