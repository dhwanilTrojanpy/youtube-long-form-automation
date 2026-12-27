export type Word = {w: string; s: number; e: number};
export type Chunk = {s: number; e: number; words: Word[]};
export type Shot = {start: number; end: number; img: string; prev?: string; style: string; seed: number;
  kind?: string; source?: string; data?: any};
export type Beat = {start: number; end: number; img: string; text: string};
export type Graphic = {start: number; end: number; type: 'counter' | 'chart' | 'timeline' | 'quote'; [k: string]: any};
export type Props = {
  fps: number; width: number; height: number; duration: number;
  audio: string; title: string; subtitle?: string; channel?: string;
  trailer?: {start: number; end: number; titleAt: number; beats: Beat[]};
  shots: Shot[];
  chapters: {start: number; index: number; title: string}[];
  cards: {start: number; text: string}[];
  graphics: Graphic[];
  captions: Chunk[];
  episode?: {series?: string; episode?: number; part?: string};
  theme?: string;
};
