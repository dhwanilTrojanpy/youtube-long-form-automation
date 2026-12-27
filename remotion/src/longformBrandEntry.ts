// A tiny entry that registers only the Your Channel brand options and the print thumbnail,
// so they can be rendered before (or without) the one-line registration in Root.tsx:
//   npx remotion still src/longformBrandEntry.ts UBAvatar out.png --props='{"direction":"folded"}'
import {registerRoot} from 'remotion';
import {LongformBrandCompositions} from './LongformBrand';

registerRoot(() => LongformBrandCompositions);
