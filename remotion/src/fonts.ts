import {loadFont as loadMontserrat} from '@remotion/google-fonts/Montserrat';
import {loadFont as loadPlayfair} from '@remotion/google-fonts/PlayfairDisplay';
import {loadFont as loadBebas} from '@remotion/google-fonts/BebasNeue';

export const body = loadMontserrat('normal', {weights: ['500', '700', '800'], subsets: ['latin']}).fontFamily;
export const serif = loadPlayfair('normal', {weights: ['700', '900'], subsets: ['latin']}).fontFamily;
export const display = loadBebas('normal', {weights: ['400'], subsets: ['latin']}).fontFamily;
export const GOLD = '#f2c14e';
import {loadFont as loadGrotesk} from '@remotion/google-fonts/SpaceGrotesk';
import {loadFont as loadMono} from '@remotion/google-fonts/JetBrainsMono';
import {loadFont as loadCinzel} from '@remotion/google-fonts/Cinzel';
import {loadFont as loadCormorant} from '@remotion/google-fonts/CormorantGaramond';
export const grotesk = loadGrotesk('normal', {weights: ['500', '700'], subsets: ['latin']}).fontFamily;
export const mono = loadMono('normal', {weights: ['500', '700'], subsets: ['latin']}).fontFamily;
export const cinzel = loadCinzel('normal', {weights: ['600', '800'], subsets: ['latin']}).fontFamily;
export const cormorant = loadCormorant('normal', {weights: ['600', '700'], subsets: ['latin']}).fontFamily;
