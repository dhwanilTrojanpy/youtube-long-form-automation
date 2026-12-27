import React from 'react';
import {Composition} from 'remotion';
import {LongVideo} from './LongVideo';
import {Props} from './types';
import {PaperWorldScene, InkDrawScene, IsoCityScene} from './Paper';
import {Thumbnail, ThumbProps} from './Thumbnail';
import {EXPLAIN} from './Explain';
import {RebuildScene} from './Ancient';
import {ChannelArt, Sting} from './Brand';
import {BrandOptions} from './BrandOptions';
import {LongformVideo, CollageTest} from './Longform';
import {LongformBrandCompositions} from './LongformBrand';
import {TrailerTemplate, trailerTemplateFrames} from './TrailerTemplate';

const demo: Props = {
  fps: 24, width: 1920, height: 1080, duration: 6, audio: '', title: 'Demo Title', subtitle: 'A story',
  shots: [], chapters: [], cards: [], graphics: [], captions: [],
};

const thumbDemo: ThumbProps = {look: 'sand', layout: 'right', words: 'How they *really* built it', label: 'REBUILT'};

export const RemotionRoot: React.FC = () => (
  <>
      {LongformBrandCompositions}
  <Composition id="TrailerTemplate" component={TrailerTemplate as any} durationInFrames={300} fps={30} width={1920} height={1080}
    defaultProps={{theme: {job: 'demo', surface: '#131c2b', paper: '#e9e0c9', ink: '#141a24', pencil: '#a63a30'}, scenes: [], title: {text: 'Demo', seconds: 4, pieces: []}}}
    calculateMetadata={({props}: any) => ({durationInFrames: trailerTemplateFrames(props)})} />
  <Composition id="KitTest" component={((p: any) => p.kind === 'rebuild' ? <RebuildScene {...p} len={p.len} /> : p.kind === 'ink' ? <InkDrawScene {...p} len={p.len} /> : p.kind === 'iso' ? <IsoCityScene {...p} len={p.len} /> : <PaperWorldScene {...p} len={p.len} />) as any}
    durationInFrames={240} fps={30} width={1920} height={1080} defaultProps={{kind: 'paper', world: 'egypt', len: 240, items: []}}
    calculateMetadata={({props}: any) => ({durationInFrames: props.len})} />
  <Composition id="ExplainTest" component={((p: any) => { const E = EXPLAIN[p.what] || EXPLAIN.press; return <E {...p} len={p.len || 540} />; }) as any} durationInFrames={540} fps={30} width={1920} height={1080} defaultProps={{what: 'press', theme: 'news', len: 540}} />
  <Composition id="BrandOptions" component={BrandOptions} durationInFrames={1} fps={30} width={2680} height={1120} />
  <Composition id="BrandSting" component={Sting as any} durationInFrames={72} fps={30} width={1920} height={1080} defaultProps={{theme: 'news'}} />
  <Composition id="ArtAvatar" component={((p: any) => <ChannelArt theme={p.theme} kind="avatar" />) as any} durationInFrames={1} fps={30} width={800} height={800} defaultProps={{theme: 'news'}} />
  <Composition id="ArtBanner" component={((p: any) => <ChannelArt theme={p.theme} kind="banner" />) as any} durationInFrames={1} fps={30} width={2560} height={1440} defaultProps={{theme: 'news'}} />
  <Composition id="ArtWatermark" component={((p: any) => <ChannelArt theme={p.theme} kind="watermark" />) as any} durationInFrames={1} fps={30} width={150} height={150} defaultProps={{theme: 'news'}} />
  <Composition id="Thumbnail" component={Thumbnail as any} durationInFrames={1} fps={30} width={1280} height={720} defaultProps={thumbDemo} />
  <Composition id="LongformVideo" component={LongformVideo as any} durationInFrames={90} fps={30} width={1920} height={1080}
    defaultProps={{fps: 30, width: 1920, height: 1080, duration: 3, audio: '', title: 'Demo', shots: [], captions: []}}
    calculateMetadata={({props}: any) => ({durationInFrames: Math.max(1, Math.ceil(props.duration * props.fps)), fps: props.fps, width: props.width, height: props.height})} />
  <Composition id="CollageTest" component={CollageTest as any} durationInFrames={180} fps={30} width={1920} height={1080}
    defaultProps={{kind: 'datecard', data: {big: '1969', small: 'July'}, len: 180}}
    calculateMetadata={({props}: any) => ({durationInFrames: props.len || 180})} />
  <Composition
    id="LongVideo"
    component={LongVideo as any}
    durationInFrames={144}
    fps={24}
    width={1920}
    height={1080}
    defaultProps={demo}
    calculateMetadata={({props}) => {
      const p = props as unknown as Props;
      return {durationInFrames: Math.max(1, Math.ceil(p.duration * p.fps)), fps: p.fps, width: p.width, height: p.height};
    }}
  />
  </>
);
