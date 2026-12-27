// Your Channel made graphics (STYLE_GUIDE 3.8 to 3.13): map, seat chart, bar chart, node diagram, timeline, date card,
// chapter card, running chapter list and the late title card. The camera is still; elements build one at a time in spoken order.
import React from 'react';
import {AbsoluteFill, Img, interpolate, spring, useCurrentFrame, useVideoConfig, Easing, random} from 'remotion';
import {geoMercator, geoPath, geoCentroid, geoContains} from 'd3-geo';
import {feature} from 'topojson-client';
import world from 'world-atlas/countries-50m.json';
import {uSerif, uDisplay, uCond, uType} from './longformFonts';
import {CL, SP, Paper, SourceLine, StageCtx, slam, fitLine, lookOf, starts, src, count, sourceText, Grain, Look, TitleHold} from './Collage';
import {Reveal, REVEAL_STYLES, Backdrop, backdropOf} from './CollageStory';
import {MarkerStroke, PrintThumb} from './PrintThumb';
import {Stamp, markerBg, grow, thud, Draw, wobbly, loop} from './CollageKit';

const countries: any[] = (feature(world as any, (world as any).objects.countries) as any).features;
const ALIAS: Record<string, string> = {usa: 'United States of America', 'united states': 'United States of America', us: 'United States of America', uk: 'United Kingdom', britain: 'United Kingdom',
  'czech republic': 'Czechia', congo: 'Dem. Rep. Congo'};
const byName = (n: string) => { const k = (ALIAS[n.toLowerCase()] || n).toLowerCase(); return countries.find((c: any) => c.properties.name.toLowerCase() === k); };
const mainland = (f: any) => {
  if (!f || f.geometry.type !== 'MultiPolygon') return f;
  const area = (poly: number[][][]) => { const r = poly[0]; let a = 0; for (let i = 0; i < r.length - 1; i++) a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return Math.abs(a); };
  return {...f, geometry: {type: 'Polygon', coordinates: [...f.geometry.coordinates].sort((x: any, y: any) => area(y) - area(x))[0]}};
};
const ICON: Record<string, string> = {plane: '✈', ship: '⛴', train: '🚆', car: '🚗', dot: '●'};

const BoxLabel: React.FC<{text: string; style?: 'dark' | 'yellow'; look: Look; s: number; left: number; top: number; size?: number}> = ({text, style, look, s, left, top, size = 40}) => (
  <div style={{position: 'absolute', left, top, transform: `translate(-50%, -50%) scale(${s})`, background: style === 'yellow' ? look.accent2 : look.dark ? '#2a2927' : '#171412', color: style === 'yellow' ? look.hiText : '#fff',
    fontFamily: uSerif, fontWeight: 700, fontSize: size, lineHeight: 1.2, padding: `${size * 0.1}px ${size * 0.45}px ${size * 0.16}px`, whiteSpace: 'nowrap', boxShadow: '0 6px 14px rgba(40,30,10,0.3)'}}>{text}</div>
);
/** The heading of a made graphic: one line of 64 px condensed capitals that states the point, top left of the grid. */
export const Heading: React.FC<{text?: string; look: Look; year?: string | number; k?: number; plate?: boolean}> = ({text, look, year, k = 1, plate}) => {
  const f = useCurrentFrame();
  if (!text && !year) return null;
  return <div style={{position: 'absolute', left: plate ? 78 : 96, top: 50, display: 'flex', alignItems: 'baseline', gap: 22, opacity: interpolate(f, [0, 6], [0, 1], CL), whiteSpace: 'nowrap', background: plate ? look.bg : undefined, padding: plate ? '6px 18px 0' : undefined, boxShadow: plate ? '0 6px 14px rgba(30,22,8,0.25)' : undefined}}>
    <div style={{fontFamily: uCond, fontSize: 64 * k, lineHeight: 1.1, letterSpacing: 2, color: look.ink, textTransform: 'uppercase'}}>{text}</div>
    {year ? <div style={{fontFamily: uCond, fontSize: 64 * k, lineHeight: 1.1, color: look.accent1}}>{year}</div> : null}
  </div>;
};
/** Source of a made graphic: bottom left of the graphic, 28 px typewriter (rule 8.1.1). */
const Foot: React.FC<{text?: string; look: Look}> = ({text, look}) => <SourceLine text={text} look={look} type style={{left: 96, top: 866}} />;
/** Elements arrive on their cue, but never so late that they cannot be read: all in with `hold` frames to spare (rule 8.3.3). */
const early = (st: number[], len: number, hold = 62, step = 4) => st.map((x, k) => Math.max(0, Math.min(x, len < 60 ? 2 + k * 2 : Math.max(4 + k * step, len - hold - (st.length - 1 - k) * step))));

// ---------------------------------------------------------------- map: the region of the story, its countries filled, a flow line
// Rule 8.5. The map is cut to the places it names (never the whole world, never Antarctica) and turned so they sit
// together: Washington to Beijing is shown across the Pacific. Land is a neutral grey that stands 3 to 1 off the paper.
// The country of every pin, and every `regions` entry, is filled in the deep accent when it is named. A flow line with an
// arrowhead grows from the first pin to the others ("flow": [[0, 1], ...] or false; `journey` is the older dotted trail).
// Labels are 40 px boxes; the heading states the point; a slow push keeps a long map shot alive.
export const CMap: React.FC<SP> = ({d, len, at, theme}) => {
  const f = useCurrentFrame(); const {fps, width, height} = useVideoConfig();
  const look = lookOf(theme); const stage = React.useContext(StageCtx); const K = stage.k || 1;
  const regions: any[] = d.regions || d.highlight || [];
  const labels: any[] = (d.labels || d.pins || []).filter((l: any) => l && Array.isArray(l.at));
  const journey = d.journey;
  const flows: number[][] = d.flow === false || journey ? [] : Array.isArray(d.flow) ? (Array.isArray(d.flow[0]) ? d.flow : [d.flow]) : labels.length > 1 ? labels.slice(1).map((_, k) => [0, k + 1]) : [];
  const n = regions.length + labels.length + (journey ? 1 : 0);
  const st = early(starts(at, Math.max(1, n), len, 8), len, 70, 6);
  const focusF = (d.focus || regions.map((r) => r.name)).map(byName).filter(Boolean).map(mainland);
  const key = JSON.stringify([d.focus, regions.map((r) => r.name), labels.map((l) => l.at), d.zoom, d.world]);
  const {proj, pinLand} = React.useMemo(() => {
    const p = geoMercator();
    // every place the map must hold; the globe is turned so they lie together (the largest empty gap of longitude goes behind)
    const pts: [number, number][] = [...labels.map((l) => l.at as [number, number]), ...focusF.map((ft: any) => geoCentroid(ft) as [number, number])];
    if (pts.length && !d.world) {
      const lons = pts.map((q) => ((q[0] % 360) + 360) % 360).sort((a, b) => a - b);
      let gap = 0, after = 0;
      lons.forEach((l, i) => { const nx = i + 1 < lons.length ? lons[i + 1] : lons[0] + 360; if (nx - l > gap) { gap = nx - l; after = nx; } });
      const centre = after + (360 - gap) / 2;
      p.rotate([-centre, 0]);
      const box = [[width * 0.17, 230], [width * 0.83, height - 300]] as [[number, number], [number, number]];
      p.fitExtent(box, {type: 'FeatureCollection', features: [{type: 'Feature', properties: {}, geometry: {type: 'MultiPoint', coordinates: pts}}, ...focusF]} as any);
      const maxS = (width / (2 * Math.PI)) * (regions.length || pts.length > 1 ? 9 : 4);   // one small country or one pin: do not zoom into nothing
      if (p.scale() > maxS) { const c = p.invert!([width / 2, (230 + height - 300) / 2])!; p.scale(maxS); const q = p(c)!; const t = p.translate(); p.translate([t[0] + width / 2 - q[0], t[1] + (230 + height - 300) / 2 - q[1]]); }
    } else p.fitExtent([[60, 150], [width - 60, height - 240]], {type: 'Sphere'} as any);
    if (d.zoom && d.zoom !== 1) { const c = p.invert!([width / 2, (height - 180) / 2])!; p.scale(p.scale() * d.zoom); const q = p(c)!; const t = p.translate(); p.translate([t[0] + width / 2 - q[0], t[1] + (height - 180) / 2 - q[1]]); }
    // the country under each pin is filled when the pin is named (rule 8.5.2)
    const pinLand = d.fill === false ? [] : labels.map((l) => countries.find((c: any) => geoContains(c, l.at)) || null);
    return {proj: p, pinLand};
  }, [key]);
  const path = geoPath(proj);
  const drift = 1 + (f / fps) * 0.01;
  const pts: [number, number][] = journey ? (journey.points || []).map((q: any) => proj(Array.isArray(q) ? q : (geoCentroid(mainland(byName(String(q))) as any) as any)) as [number, number]) : [];
  const jStart = st[regions.length + labels.length] ?? 20;
  const jT = journey ? interpolate(f, [jStart, jStart + Math.min(90, Math.max(40, len - jStart - 20))], [0, 1], {...CL, easing: Easing.inOut(Easing.quad)}) : 0;
  const segLen = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])); const total = segLen.reduce((a, b) => a + b, 0) || 1;
  const posAt = (t: number): [number, number] => { let dd = t * total; for (let i = 0; i < segLen.length; i++) { if (dd <= segLen[i]) { const u = dd / (segLen[i] || 1); return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u]; } dd -= segLen[i]; } return pts[pts.length - 1] || [0, 0]; };
  const land = look.dark ? '#5d584f' : '#857f74', edge = look.dark ? '#0e0d0c' : look.bg;
  const fillOf = (c: any): {k: number; col: string} | null => {
    const k = regions.findIndex((r) => byName(r.name) === c);
    if (k >= 0) return {k, col: regions[k].color === 'accent2' ? look.accent2 : regions[k].color && regions[k].color !== 'accent1' ? regions[k].color : look.accent1};
    const j = pinLand.findIndex((x: any) => x === c);
    return j >= 0 ? {k: regions.length + j, col: look.accent1} : null;
  };
  const P = labels.map((l) => (proj(l.at) || [0, 0]) as [number, number]);
  return (
    <Paper look={look}>
      <AbsoluteFill style={{transform: `scale(${Math.min(drift, 1.08)})`, transformOrigin: '50% 48%'}}>
        <svg width={width} height={height}>
          {countries.map((c: any, i: number) => {
            if (c.properties.name === 'Antarctica') return null;
            const dd = path(c) || ''; if (!dd) return null;
            const fl = fillOf(c);
            if (!fl) return <path key={i} d={dd} fill={land} stroke={edge} strokeWidth={1.2} />;
            const g = interpolate(f, [st[fl.k], st[fl.k] + 16], [0, 1], {...CL, easing: Easing.out(Easing.cubic)});
            const [cx, cy] = path.centroid(mainland(c));
            const id = `rg${i}`;
            return <g key={i}><path d={dd} fill={land} stroke={edge} strokeWidth={1.2} />
              <clipPath id={id}><circle cx={cx} cy={cy} r={g * 1100} /></clipPath>
              <path d={dd} fill={fl.col} fillOpacity={0.78} clipPath={`url(#${id})`} stroke={look.dark ? '#f3eee3' : '#171412'} strokeWidth={2} /></g>;
          })}
          {flows.map(([a, b], j) => {
            if (!P[a] || !P[b]) return null;
            // the flow: a line along the great circle from pin to pin that grows in 20 frames, then its arrowhead
            // (a shallow arc on the map itself: a true great circle leaves a Mercator map over the pole)
            const N = 28; const [ax, ay] = P[a], [bx, by] = P[b]; const dl = Math.hypot(bx - ax, by - ay) || 1;
            let nx = -(by - ay) / dl, ny = (bx - ax) / dl; if (ny > 0) { nx = -nx; ny = -ny; }
            const qx = (ax + bx) / 2 + nx * dl * 0.14, qy = (ay + by) / 2 + ny * dl * 0.14;
            const line = Array.from({length: N + 1}, (_, i) => { const t = i / N; return [(1 - t) * (1 - t) * ax + 2 * t * (1 - t) * qx + t * t * bx, (1 - t) * (1 - t) * ay + 2 * t * (1 - t) * qy + t * t * by] as [number, number]; });
            const cut = line.slice(1, -1);   // stop short of the pins
            const s0 = (st[regions.length + b] ?? 12) + 4;
            const e = cut[cut.length - 1], e0 = cut[cut.length - 3] || cut[0]; const L = Math.hypot(e[0] - e0[0], e[1] - e0[1]) || 1; const ux = (e[0] - e0[0]) / L, uy = (e[1] - e0[1]) / L;
            return <g key={`fl${j}`}>
              <Draw d={`M ${cut.map((q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(' L ')}`} start={s0} frames={20} color={look.dark ? '#f3eee3' : '#171412'} width={7} />
              <Draw d={`M ${e[0] - ux * 26 - uy * 15} ${e[1] - uy * 26 + ux * 15} L ${e[0] + ux * 4} ${e[1] + uy * 4} L ${e[0] - ux * 26 + uy * 15} ${e[1] - uy * 26 - ux * 15}`} start={s0 + 18} frames={5} color={look.dark ? '#f3eee3' : '#171412'} width={7} />
            </g>;
          })}
        </svg>
        {journey && pts.length > 1 ? (() => { // the dotted trail behind the icon
          const dots = Math.floor(total / 22); const [ix, iy] = posAt(jT);
          return <>
            {Array.from({length: dots}, (_, k) => { const t = k / dots; if (t > jT) return null; const [x, y] = posAt(t); return <div key={k} style={{position: 'absolute', left: x - 4, top: y - 4, width: 8, height: 8, borderRadius: 4, background: look.ink}} />; })}
            {f >= jStart ? <div style={{position: 'absolute', left: ix, top: iy, transform: 'translate(-50%, -55%)', fontSize: 54, filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.35))'}}>{ICON[journey.icon || 'plane'] || journey.icon}</div> : null}
          </>;
        })() : null}
        {regions.map((r, k) => {
          if (!r.label) return null; const ft = mainland(byName(r.name)); if (!ft) return null;
          const [x, y] = path.centroid(ft); const s = spring({frame: f - st[k] - 8, fps, config: {damping: 14, stiffness: 170}});
          return <BoxLabel key={`r${k}`} text={r.label} look={look} s={s} left={x} top={y} style={r.label_style} size={40 * K} />;
        })}
        {labels.map((l, k) => {
          const s = spring({frame: f - st[regions.length + k], fps, config: {damping: 14, stiffness: 170}});
          return <React.Fragment key={`l${k}`}><div style={{position: 'absolute', left: P[k][0] - 12, top: P[k][1] - 12, width: 24, height: 24, borderRadius: 12, background: look.accent2, border: '4px solid #171412', transform: `scale(${s})`}} />
            <BoxLabel text={l.text || l.label} look={look} s={s} left={Math.max(170, Math.min(width - 170, P[k][0]))} top={P[k][1] - 30 - 30 * K} style={l.style || 'yellow'} size={40 * K} /></React.Fragment>;
        })}
      </AbsoluteFill>
      <Heading text={d.title} look={look} k={K} plate />
      <div style={{position: 'absolute', left: 80, top: 862, width: 36 + fitLine(d.source || 'Map: Natural Earth', 60).length * 17.2, height: 46, background: look.bg, opacity: stage.short ? 0 : 0.9}} />
      <Foot text={d.source || 'Map: Natural Earth'} look={look} />
    </Paper>
  );
};

// ---------------------------------------------------------------- seat chart: half circle of dots, one number largest
export const SeatChart: React.FC<SP> = ({d, len, at, theme}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const look = lookOf(theme);
  const parties: any[] = d.parties || [];
  const total = parties.reduce((a, p) => a + p.seats, 0);
  const st = starts(at, parties.length, len, 14);
  const dots = Math.min(total, 320); const scale = total / dots;
  const rows = dots > 200 ? 8 : dots > 110 ? 6 : dots > 50 ? 5 : 4;
  const R0 = 250, gap = 44, cx = 660, cy = 760;
  // seats per row proportional to the radius, then ordered by angle so each party is a wedge
  const radii = Array.from({length: rows}, (_, r) => R0 + r * gap); const sumR = radii.reduce((a, b) => a + b, 0);
  const seats: {x: number; y: number; a: number}[] = [];
  let left = dots;
  radii.forEach((R, r) => { const nr = r === rows - 1 ? left : Math.round((dots * R) / sumR); left -= nr; for (let k = 0; k < nr; k++) { const a = Math.PI - (Math.PI * (k + 0.5)) / nr; seats.push({x: cx + R * Math.cos(a), y: cy - R * Math.sin(a), a}); } });
  seats.sort((p, q) => q.a - p.a);
  const bounds: number[] = []; let acc = 0; parties.forEach((p) => { acc += p.seats / scale; bounds.push(Math.round(acc)); });
  const point = d.point != null ? d.point : parties.reduce((b, p, i) => (p.seats > parties[b].seats ? i : b), 0);
  const dr = Math.max(9, Math.min(16, 300 / rows / 2.4));
  return (
    <Paper look={look} grid>
      <div style={{position: 'absolute', left: 110, top: 60, fontFamily: uCond, fontSize: 96, color: look.accent1, letterSpacing: 2, lineHeight: 1}}>{d.year}</div>
      {d.title ? <div style={{position: 'absolute', left: 110, top: 164, fontFamily: uSerif, fontWeight: 700, fontSize: 40, color: look.ink}}>{d.title}</div> : null}
      {seats.map((s, i) => {
        const k = bounds.findIndex((b) => i < b); const pk = k < 0 ? parties.length - 1 : k;
        const from = pk ? bounds[pk - 1] : 0; const n = Math.max(1, bounds[pk] - from);
        const t0 = st[pk] + ((i - from) / n) * 24; const on = f >= t0;
        const pop = on ? interpolate(f - t0, [0, 3, 6], [1.5, 0.92, 1], CL) : 1; // each seat is pressed in like a counter on a board
        return <div key={i} style={{position: 'absolute', left: s.x - dr, top: s.y - dr, width: dr * 2, height: dr * 2, borderRadius: dr, background: on ? parties[pk].color || look.chart[pk % look.chart.length] : 'transparent', border: `2px solid ${on ? 'rgba(0,0,0,0.25)' : look.rule}`,
          transform: `scale(${pop})`, boxShadow: on ? '0 2px 2px rgba(30,22,8,0.25)' : undefined}} />;
      })}
      {d.majority ? <div style={{position: 'absolute', left: cx - 200, top: cy + 26, width: 400, textAlign: 'center', fontFamily: uSerif, fontWeight: 600, fontSize: 36, color: look.soft}}>Majority: {d.majority} of {total}</div> : null}
      <div style={{position: 'absolute', left: 1250, top: 210, width: 580}}>
        {parties.map((p, k) => {
          const big = k === point; const o = interpolate(f, [st[k], st[k] + 8], [0, 1], CL);
          return <div key={k} style={{display: 'flex', alignItems: 'center', gap: 20, marginBottom: big ? 26 : 18, opacity: o, transform: `translateX(${(1 - o) * 30}px)`}}>
            <div style={{width: big ? 34 : 26, height: big ? 34 : 26, borderRadius: 20, background: p.color || look.chart[k % look.chart.length], border: '2px solid rgba(0,0,0,0.25)', flexShrink: 0}} />
            <div style={{fontFamily: uSerif, fontWeight: 700, fontSize: big ? 44 : 36, color: look.ink, flex: 1, lineHeight: 1.1}}>{p.name}</div>
            <div style={{fontFamily: uCond, fontSize: big ? 150 : 72, lineHeight: 0.9, color: big ? look.accent1 : look.ink, transform: `scale(${thud(f, st[k] + 28, fps, big ? 0.16 : 0.1)})`, transformOrigin: '100% 60%'}}>{count(f, st[k], p.seats)}</div>
          </div>;
        })}
      </div>
      <Foot text={sourceText(d)} look={look} />
    </Paper>
  );
};

// ---------------------------------------------------------------- bar chart: thick bars from zero, the true value on each, centred
// Rule 8.2: bars are 72 to 120 px thick and start at zero, the chart is centred between the heading and the source,
// row labels 40 px right aligned to the bar start, values 64 px and 112 px for the point. A bar grows in 16 frames; its
// value is the true number from its first frame (no count-up). A value too small to draw (under 8 px) gets an 8 px
// stub and the note "smallest bar widened to be visible". All bars are in with two seconds left to read them.
export const BarChart: React.FC<SP> = ({d, len, at, theme}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const look = lookOf(theme);
  const bars: any[] = d.bars || [];
  const st = early(starts(at, bars.length, len, 10), len, 70, 5);
  const max = Math.max(d.max || 0, d.majority || 0, ...bars.map((b) => b.value)) * 1.04 || 1;
  const nb = Math.max(1, bars.length);
  const thick = Math.max(72, Math.min(120, Math.floor(600 / nb) - 36)); const rowH = thick + (nb > 4 ? 30 : 48);
  const X0 = 560, XW = 880;   // the value label of the longest bar ends inside x 1824
  const top = 150 + Math.max(0, (700 - rowH * nb + (rowH - thick)) / 2);
  const point = d.point != null ? d.point : bars.reduce((b, p, i) => (p.value > bars[b].value ? i : b), 0);
  const fmt = (b: any) => `${b.prefix || d.prefix || ''}${count(0, 0, b.value)}${b.suffix || d.suffix || ''}`;
  const tiny = bars.some((b) => (b.value / max) * XW < 8);
  return (
    <Paper look={look} grid>
      <Heading text={d.title} look={look} year={d.year} />
      {d.sub ? <div style={{position: 'absolute', left: 98, top: 124, fontFamily: uSerif, fontWeight: 600, fontSize: 36, color: look.soft}}>{d.sub}</div> : null}
      <div style={{position: 'absolute', left: X0 - 3, top: top - 14, width: 3, height: rowH * nb - (rowH - thick) + 28, background: look.ink, opacity: 0.7}} />
      {bars.map((b, k) => {
        const g = interpolate(f, [st[k], st[k] + 16], [0, 1], {...CL, easing: Easing.out(Easing.cubic)});
        const full = Math.max(8, (b.value / max) * XW); const w = full * g; const big = k === point; const y = top + k * rowH;
        return <React.Fragment key={k}>
          <div style={{position: 'absolute', left: 96, top: y, width: X0 - 96 - 20, height: thick, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', textAlign: 'right', fontFamily: uSerif, fontWeight: 700, fontSize: 40, lineHeight: 1.12, color: look.ink, opacity: interpolate(f, [st[k] - 4, st[k] + 4], [0, 1], CL)}}>{b.label}</div>
          <div style={{position: 'absolute', left: X0, top: y, width: w, height: thick, background: b.color || (big ? look.accent1 : look.chart[1]), boxShadow: '0 5px 0 rgba(0,0,0,0.18), 0 12px 16px rgba(30,22,8,0.18)'}} />
          <div style={{position: 'absolute', left: X0 + full + 20, top: y + thick / 2, transform: `translateY(-50%) scale(${slam(f, st[k] + 10)})`, transformOrigin: '0 50%', fontFamily: uCond, fontSize: big ? 112 : 64, lineHeight: 1, color: big ? look.accent1 : look.ink, opacity: f >= st[k] + 10 ? 1 : 0, whiteSpace: 'nowrap'}}>{fmt(b)}</div>
        </React.Fragment>;
      })}
      {d.majority ? <>
        <div style={{position: 'absolute', left: X0 + (d.majority / max) * XW, top: top - 26, height: nb * rowH + 6, borderLeft: `4px dashed ${look.ink}`, opacity: interpolate(f, [6, 16], [0, 0.75], CL)}} />
        <div style={{position: 'absolute', left: X0 + (d.majority / max) * XW + 12, top: top - 58, fontFamily: uType, fontSize: 28, color: look.ink, opacity: interpolate(f, [6, 16], [0, 1], CL)}}>{d.majority_label || 'MAJORITY'} {d.majority}</div>
      </> : null}
      {tiny ? <div style={{position: 'absolute', right: 96, top: 866, fontFamily: uType, fontSize: 28, color: look.soft}}>smallest bar widened to be visible</div> : null}
      <Foot text={sourceText(d)} look={look} />
    </Paper>
  );
};

// ---------------------------------------------------------------- node diagram: name tiles and photos on a grid, links drawn on
// Rule 8.6.2: every node is a 200 px photo print or a typeset name tile (never a circle with one letter), names 40 px,
// the diagram centred. The node most linked to is the hub at the bottom centre, the others stand in a row above it;
// without links all stand in one row. `x`, `y` (fractions) still place a node by hand. An `amount` is printed large
// under its node as the true value (no count-up). The first node is on screen within 20 frames.
export const Nodes: React.FC<SP> = ({d, len, at, theme}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const look = lookOf(theme);
  const nodes: any[] = d.nodes || []; const links: any[] = d.links || [];
  const st = early(starts(at, nodes.length, len, 6), len, 60, 5).map((x, k) => (k === 0 ? Math.min(x, 14) : x));
  const idx = (id: any) => (typeof id === 'number' ? id : nodes.findIndex((nd) => nd.id === id || nd.label === id));
  const deg = nodes.map((_, k) => links.filter((l) => idx(l.from) === k || idx(l.to) === k).length);
  const hub = links.length && nodes.length > 2 ? deg.indexOf(Math.max(...deg)) : -1;
  const others = nodes.map((_, k) => k).filter((k) => k !== hub);
  const hasAmt = nodes.some((nd) => nd.amount != null);
  const TW = others.length > 4 ? 250 : 300;   // tile width
  const gapX = Math.min(520, (1728 - TW - 90) / Math.max(1, others.length - 1));
  const rowY = hub >= 0 ? 250 : 470;
  const pos = nodes.map((nd, k) => {
    if (nd.x != null) return [Math.max(96 + TW / 2, Math.min(1824 - TW / 2, nd.x * 1920)), Math.max(230, Math.min(740, nd.y * 880))];
    if (k === hub) return [960, 625];
    const i = others.indexOf(k);
    return [960 + (i - (others.length - 1) / 2) * gapX, rowY];
  });
  const amt = (nd: any) => `${nd.prefix || ''}${count(0, 0, nd.amount)}${nd.suffix || ''}`;
  return (
    <Paper look={look}>
      <Heading text={d.title} look={look} />
      <svg width={1920} height={1080} style={{position: 'absolute'}}>
        {links.map((l, k) => {
          const a = idx(l.from), b = idx(l.to); if (a < 0 || b < 0) return null;
          const s = Math.max(st[a], st[b]) + 4; const p = interpolate(f, [s, s + 14], [0, 1], {...CL, easing: Easing.out(Easing.quad)});
          const [x1, y1] = pos[a], [x2, y2] = pos[b];
          // from the foot of one tile (under its name) to the head of the other
          const down = y2 > y1 + 40, up = y1 > y2 + 40;
          const sx = x1 + (down || up ? 0 : Math.sign(x2 - x1) * (TW / 2 + 10)), sy = y1 + (down ? 190 : up ? -116 : 0);
          const ex = x2 + (down || up ? (x1 - x2) * 0.12 : -Math.sign(x2 - x1) * (TW / 2 + 22)), ey = y2 + (down ? -122 : up ? 196 : 0);
          const L = Math.hypot(ex - sx, ey - sy) || 1; const ux = (ex - sx) / L, uy = (ey - sy) / L;
          const hx = sx + (ex - sx) * p, hy = sy + (ey - sy) * p;
          return <g key={k} opacity={p > 0 ? 1 : 0}><line x1={sx} y1={sy} x2={hx} y2={hy} stroke={look.ink} strokeWidth={4} strokeDasharray={l.dashed ? '10 10' : undefined} />
            {p > 0.95 && l.arrow !== false ? <polygon points={`${ex + ux * 16},${ey + uy * 16} ${ex - uy * 11},${ey + ux * 11} ${ex + uy * 11},${ey - ux * 11}`} fill={look.ink} /> : null}</g>;
        })}
      </svg>
      {links.map((l, k) => {
        const a = idx(l.from), b = idx(l.to); if (a < 0 || b < 0 || (l.amount == null && !l.label)) return null;
        const s = Math.max(st[a], st[b]) + 14; const o = spring({frame: f - s, fps, config: {damping: 13, stiffness: 180}});
        const mx = pos[a][0] + (pos[b][0] - pos[a][0]) * 0.5, my = (pos[a][1] + pos[b][1]) / 2 + 36;
        return <div key={`t${k}`} style={{position: 'absolute', left: mx, top: my, transform: `translate(-50%, -50%) scale(${o})`, background: l.amount != null ? look.accent1 : look.card, color: l.amount != null ? look.on1 : '#171412', boxShadow: l.amount != null ? undefined : 'inset 0 0 0 2px #171412',
          fontFamily: l.amount != null ? uCond : uSerif, fontWeight: 700, fontSize: l.amount != null ? 48 : 30, padding: l.amount != null ? '2px 16px 4px' : '4px 12px', whiteSpace: 'nowrap', letterSpacing: l.amount != null ? 1 : 0}}>
          {l.amount != null ? `${l.prefix || ''}${count(0, 0, l.amount)}${l.suffix || ''}` : l.label}</div>;
      })}
      {nodes.map((nd, k) => {
        const s = spring({frame: f - st[k], fps, config: {damping: 15, stiffness: 160}});
        if (f < st[k]) return null;
        const [x, y] = pos[k]; const main = k === hub || nd.main;
        const name: string = String(nd.label || '');
        return <div key={k} style={{position: 'absolute', left: x - TW / 2 - 40, top: y - 110, width: TW + 80, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', opacity: Math.min(1, s * 2), transform: `translateY(${(1 - s) * 30}px) rotate(${k % 2 ? 0.8 : -0.8}deg)`}}>
          {nd.img ? (
            // a real photo, as a print
            <div style={{width: 200, height: 200, padding: 8, background: '#fdfcf8', boxShadow: '0 8px 24px rgba(30,22,8,0.25)', boxSizing: 'content-box'}}>
              <Img src={src(nd.img)} style={{width: 200, height: 200, objectFit: 'cover', objectPosition: nd.focus || '50% 20%', filter: 'grayscale(1) contrast(1.15)', display: 'block'}} />
            </div>
          ) : (
            // no usable photo: a typeset name tile (rule 5.3.3)
            <div style={{width: TW, height: 200, boxSizing: 'border-box', background: nd.color || look.card, borderTop: `14px solid ${main ? look.accent1 : look.ink}`, boxShadow: '0 8px 24px rgba(30,22,8,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 16px'}}>
              <div style={{fontFamily: uCond, fontSize: name.length > 16 ? 46 : 56, lineHeight: 1.06, letterSpacing: 1.5, textTransform: 'uppercase', color: '#171412'}}>{nd.mark && String(nd.mark).length > 1 ? nd.mark : name}</div>
            </div>
          )}
          {nd.img ? <div style={{marginTop: 12, display: 'inline-block', background: main ? '#171412' : 'transparent', color: main ? '#fff' : look.ink, fontFamily: uSerif, fontWeight: 700, fontSize: 40, lineHeight: 1.1, padding: main ? '4px 16px 8px' : 0}}>{name}</div> : null}
          {nd.sub ? <div style={{fontFamily: uSerif, fontWeight: 600, fontSize: 36, lineHeight: 1.15, color: look.soft, marginTop: nd.img ? 6 : 14}}>{nd.sub}</div> : null}
          {nd.amount != null ? <div style={{marginTop: 4, color: look.accent1, fontFamily: uCond, fontSize: 112, lineHeight: 1, transform: `scale(${slam(f, st[k] + 8)})`, opacity: f >= st[k] + 8 ? 1 : 0}}>{amt(nd)}</div> : null}
        </div>;
      })}
      <Foot text={sourceText(d)} look={look} />
    </Paper>
  );
};

// ---------------------------------------------------------------- timeline: the line at mid height, dates above, text below
// Rule 8.4: the line runs x 192 to 1728 at y 540; every date (64 px) sits above it and every event text (36 px, three
// lines at most) below it; the current event is in the deep accent, earlier ones stay at 60%, and a tick is not drawn
// before its event is reached.
export const Timeline2: React.FC<SP> = ({d, len, at, theme}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const look = lookOf(theme);
  const ev: any[] = d.events || [];
  const dh = d.duration_highlight;
  const st = starts(at, ev.length + (dh ? 1 : 0), len, 12).map((x, k) => (k === 0 ? Math.min(x, 14) : x));
  const X0 = ev.length > 4 ? 250 : 300, X1 = 1920 - X0, Y = 540;
  const x = (k: number) => (ev.length > 1 ? X0 + ((X1 - X0) * k) / (ev.length - 1) : 960);
  const last = ev.reduce((m, _, k) => (f >= st[k] ? k : m), 0);
  const axis = interpolate(f, [2, 14], [0, 1], {...CL, easing: Easing.out(Easing.cubic)});
  const reach = Math.max(interpolate(f, [st[last], st[last] + 12], [x(Math.max(0, last - 1)), x(last)], CL), X0);
  const colW = Math.min(400, ev.length > 1 ? (X1 - X0) / (ev.length - 1) - 24 : 600);
  return (
    <Paper look={look}>
      <Heading text={d.title} look={look} />
      <div style={{position: 'absolute', left: 192, top: Y - 2, width: 1536 * axis, height: 4, background: look.rule}} />
      <div style={{position: 'absolute', left: X0, top: Y - 4, width: Math.max(0, reach - X0), height: 8, background: look.accent1}} />
      {ev.map((e, k) => {
        if (f < st[k]) return null;
        const s = spring({frame: f - st[k], fps, config: {damping: 15, stiffness: 170}}); const cur = k === last; const o = cur ? 1 : 0.6;
        return <React.Fragment key={k}>
          <div style={{position: 'absolute', left: x(k) - colW / 2, width: colW, top: Y - 300, height: 270, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', transform: `scale(${s})`, transformOrigin: '50% 100%', textAlign: 'center', opacity: o}}>
            {e.img ? <div style={{width: 150, height: 150, padding: 6, background: '#fdfcf8', boxShadow: '0 8px 24px rgba(30,22,8,0.25)', marginBottom: 12, flexShrink: 0}}><Img src={src(e.img)} style={{width: 150, height: 150, objectFit: 'cover', objectPosition: e.focus || '50% 20%', filter: 'grayscale(1) contrast(1.15)', display: 'block'}} /></div> : null}
            <div style={{fontFamily: uCond, fontSize: 64, lineHeight: 1, color: cur ? look.accent1 : look.ink, whiteSpace: 'nowrap'}}>{e.date}</div>
          </div>
          <div style={{position: 'absolute', left: x(k) - colW / 2, width: colW, top: Y + 34, textAlign: 'center', fontFamily: uSerif, fontWeight: 700, fontSize: 36, lineHeight: 1.18, color: look.ink, opacity: o * Math.min(1, s * 2), textWrap: 'balance' as any}}>{e.label}</div>
          <div style={{position: 'absolute', left: x(k) - 14, top: Y - 14, width: 28, height: 28, borderRadius: 14, background: cur ? look.accent1 : look.card, border: `4px solid ${look.dark ? '#f3eee3' : '#171412'}`, boxSizing: 'border-box', transform: `scale(${s})`}} />
        </React.Fragment>;
      })}
      {dh ? (() => {
        const s = st[ev.length]; const a = x(dh.from ?? 0), b = x(dh.to ?? ev.length - 1); const p = interpolate(f, [s, s + 14], [0, 1], {...CL, easing: Easing.out(Easing.cubic)});
        return <>
          <div style={{position: 'absolute', left: a, top: Y + 250, width: (b - a) * p, height: 16, opacity: p > 0 ? 1 : 0, borderLeft: `4px solid ${look.ink}`, borderRight: `4px solid ${look.ink}`, borderBottom: `4px solid ${look.ink}`, boxSizing: 'border-box'}} />
          <div style={{position: 'absolute', left: (a + b) / 2, top: Y + 272, transform: `translateX(-50%) scale(${spring({frame: f - s - 8, fps, config: {damping: 13}})})`, background: look.accent2, fontFamily: uSerif, fontWeight: 900, fontSize: 44, color: look.hiText, padding: '4px 22px 8px', whiteSpace: 'nowrap'}}>{dh.text}</div>
        </>;
      })() : null}
      <Foot text={sourceText(d)} look={look} />
    </Paper>
  );
};

export const DateCard: React.FC<SP> = ({d, len, theme}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const look = lookOf(theme);
  const s = spring({frame: f, fps, config: {damping: 13, stiffness: 190}});
  const big = String(d.big || ''); const size = big.length > 9 ? 250 : big.length > 5 ? 360 : 480;
  const mw = big.length * size * 0.47 + size * 0.5;
  // the date sits on the brand's highlighter stroke, drawn live; the small line is stamped on
  return (
    <Paper look={look}>
      <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', paddingBottom: 150}}>
        <div style={{position: 'relative', marginTop: d.small ? 80 : 0}}>
          <MarkerStroke w={mw} h={size * 0.62} color={look.accent2} seed={`dc${big}`} reveal={interpolate(f, [5, 19], [0, 1], {...CL, easing: Easing.inOut(Easing.cubic)})}
            style={{left: `calc(50% - ${mw / 2}px)`, top: size * 0.46, transform: 'rotate(-1.5deg)', mixBlendMode: look.dark ? 'normal' : 'multiply'}} />
          <div style={{position: 'relative', fontFamily: uCond, fontSize: size, lineHeight: 1.1, color: look.dark ? (f > 12 ? look.hiText : look.ink) : look.hiText === '#ffffff' && f > 12 ? '#ffffff' : look.ink, transform: `scale(${interpolate(s, [0, 1], [1.25, 1])})`, opacity: Math.min(1, s * 2), letterSpacing: size * 0.012, whiteSpace: 'nowrap'}}>{big}</div>
          {d.small ? <Stamp text={d.small} start={12} color={look.accent1} size={46} rot={-3} onDark={look.dark} style={{left: '50%', top: -74, transform: 'translateX(-50%)'}} /> : null}
        </div>
      </AbsoluteFill>
    </Paper>
  );
};

// ---------------------------------------------------------------- the running list (the chapter card itself is in CollageCards.tsx)
// Rule 8.6.1: serif 48 px, the numbers in the deep accent, rows 96 px apart, the block centred between the heading and the
// caption band. The first item is there within 20 frames of the heading; the others arrive on their spoken words.
export const ChapterList: React.FC<SP> = ({d, len, at, theme}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const look = lookOf(theme);
  const items: string[] = (d.items || []).map((x: string) => String(x).replace(/^\s*\d{1,2}[.)]\s+/, ''));   // the list numbers its own rows
  const st = starts(at, items.length, len, 10).map((x, k) => (k === 0 ? Math.min(x, 16) : x));
  const cur = d.current != null ? d.current : items.reduce((m, _, k) => (f >= st[k] ? k : m), 0);
  const row = items.length > 6 ? 84 : 96; const blockH = items.length * row;
  const top = 150 + Math.max(0, (720 - blockH) / 2);
  const longest = Math.max(1, ...items.map((x) => x.length));
  const left = Math.max(96, Math.round((1920 - Math.min(1560, longest * 25 + 130)) / 2));
  return (
    <Paper look={look}>
      <Heading text={d.title || 'In this story'} look={look} />
      {items.map((it, k) => {
        if (f < st[k]) return null;
        const e = spring({frame: f - st[k], fps, config: {damping: 200}, durationInFrames: 8});
        return <div key={k} style={{position: 'absolute', left, top: top + k * row, height: row, display: 'flex', alignItems: 'center', gap: 28, opacity: e, transform: `translateY(${(1 - e) * 16}px)`}}>
          <div style={{fontFamily: uCond, fontSize: 64, lineHeight: 1, color: look.accent1, width: 90, textAlign: 'right'}}>{String(k + 1).padStart(2, '0')}</div>
          <div style={{fontFamily: uSerif, fontWeight: 700, fontSize: 48, lineHeight: 1.15, color: k === cur ? look.hiText : look.ink, maxWidth: 1824 - left - 130, whiteSpace: it.length > 56 ? 'normal' : 'nowrap'}}>
            <span style={k === cur ? {backgroundImage: markerBg(look.accent2, it), backgroundSize: '100% 92%', backgroundPosition: '0 60%', backgroundRepeat: 'no-repeat', padding: '0 14px', margin: '0 -14px', boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone'} as React.CSSProperties : undefined}>{it}</span></div>
        </div>;
      })}
    </Paper>
  );
};

// ---------------------------------------------------------------- late title: the thumbnail artwork, animated; the sound drop after it is made in the mix
export const LateTitle: React.FC<SP & {title?: string}> = ({d, len, theme, title}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const look = lookOf(theme);
  const hold = Math.round((d.hold || 5) * fps);
  // a reveal style (depth, press, redact, board, split) in place of the thumbnail card; the silence after it is held the same way
  if (REVEAL_STYLES.includes(d.style)) return <AbsoluteFill><Reveal d={d} len={Math.min(len, hold)} theme={theme} title={title} />{f >= hold && d.then !== 'drop' ? <TitleHold from={hold} text={d.text || d.title || title} kicker={d.sub || d.kicker} look={look} /> : null}</AbsoluteFill>;
  const black = f >= hold && d.then !== 'drop'; // "silence": the title is held on the theme's paper while the sound stops (never black)
  // THE title moment: the thumbnail is put together live (paper, the accent sheet, the cut-out, the words slamming on,
  // the highlighter stroke drawn under the key word, the proof scrap dropped last), held, then cut to black for the silence.
  if (d.thumb && d.thumb.words) {
    const push = 1 + (f / fps) * 0.007;
    return (
      <AbsoluteFill style={{background: '#000'}}>
        <AbsoluteFill style={{transform: `scale(${push})`}}>
          <div style={{position: 'absolute', left: 0, top: 0, width: 1280, height: 720, transform: 'scale(1.5)', transformOrigin: '0 0'}}><PrintThumb {...d.thumb} anim={f} /></div>
        </AbsoluteFill>
        <AbsoluteFill style={{background: '#fff', opacity: interpolate(f, [0, 5], [0.55, 0], CL)}} />
        {black ? <TitleHold from={hold} text={d.title || title} kicker={d.kicker} look={look} /> : null}
      </AbsoluteFill>
    );
  }
  if (d.art) {
    const N = 5;
    return (
      <AbsoluteFill style={{background: '#000'}}>
        {Array.from({length: N}, (_, k) => {
          const s = spring({frame: f - k * 3, fps, config: {damping: 17, stiffness: 140}});
          return <div key={k} style={{position: 'absolute', left: `${(k * 100) / N}%`, top: 0, width: `${100 / N + 0.1}%`, height: '100%', overflow: 'hidden', transform: `translateY(${(1 - s) * (k % 2 ? 100 : -100)}%)`}}>
            <Img src={src(d.art)} style={{position: 'absolute', left: `${-k * 100}%`, top: 0, width: `${N * 100}%`, height: '100%', objectFit: 'cover', transform: `scale(${1 + (f / fps) * 0.008})`}} />
          </div>;
        })}
        <AbsoluteFill style={{background: '#fff', opacity: interpolate(f, [14, 20], [0.5, 0], CL) * (f >= 14 ? 1 : 0)}} />
        {black ? <TitleHold from={hold} text={d.title || title} kicker={d.kicker} look={look} /> : null}
      </AbsoluteFill>
    );
  }
  const words = String(d.title || title || '').split(/\s+/);
  return (
    <Paper look={look}>
      <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', paddingBottom: 140}}>
        {d.kicker ? <div style={{fontFamily: uSerif, fontStyle: 'italic', fontSize: 44, color: look.soft, marginBottom: 12}}>{d.kicker}</div> : null}
        <div style={{display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '6px 34px', maxWidth: 1640}}>
          {words.map((w, k) => { const s = spring({frame: f - 4 - k * 4, fps, config: {damping: 12, stiffness: 190}}); const last = k === words.length - 1;
            return <span key={k} style={{fontFamily: uCond, fontSize: words.join(' ').length > 30 ? 170 : 230, lineHeight: 1, textTransform: 'uppercase', letterSpacing: 3, color: last ? look.accent1 : look.ink, transform: `scale(${interpolate(s, [0, 1], [1.5, 1])})`, opacity: Math.min(1, s * 2), display: 'inline-block'}}>{w}</span>; })}
        </div>
        <div style={{width: interpolate(f, [10, 26], [0, 620], CL), height: 12, background: look.accent2, marginTop: 20}} />
      </AbsoluteFill>
      {black ? <TitleHold from={hold} text={d.title || title} kicker={d.kicker} look={look} /> : null}
    </Paper>
  );
};


// ---------------------------------------------------------------- calendar: dates and date ranges (owner, 2026-12-24)
// "For the date range put a calendar or something." One or two month pages of a paper calendar: the days before the first
// mark are crossed off one after another (days passing), each marked day gets a hand-drawn ring and a paper tab with its
// label on a thin leader line, the `range` is swept with the highlighter, a `strong` mark is a filled ring that pulses.
// tools/longform.py sends `grids` (the weekday of each month's first day, checked against Python's calendar module) and the
// marks in date order; `at` holds one frame per mark (the visual's cues, else 1 s in and 0.5 s apart).
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const Calendar: React.FC<SP> = ({d, len, at, theme}) => {
  const f = useCurrentFrame(); const {fps} = useVideoConfig();
  const look = lookOf(theme);
  const pl = look.dark ? lookOf({...theme, paper: 'cream'}) : look;   // the pages are light paper on a dark desk too
  const months: string[] = (Array.isArray(d.months) && d.months.length ? d.months : d.month ? [d.month] : []).slice(0, 2).map(String);
  const sun = String(d.week_start || 'sun').toLowerCase() !== 'mon';
  const grids = months.map((ym, i) => { const g = (d.grids || [])[i] || {}; const [y, m] = ym.split('-').map(Number);
    const days: number = g.days ?? new Date(Date.UTC(y, m, 0)).getUTCDate();
    const firstMon: number = g.first ?? (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;   // 0 = Monday
    return {ym, y, m, days, col0: sun ? (firstMon + 1) % 7 : firstMon}; });
  const letters = sun ? ['S', 'M', 'T', 'W', 'T', 'F', 'S'] : ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const marks: any[] = (d.marks || []).filter((m: any) => m && m.date);
  const n = Math.max(1, grids.length); const side = marks.length > 0 || !!d.count;
  const areaR = side ? 1330 : 1824; const PW = n === 2 ? 596 : 760; const gap = 42; const pad = 24;
  const x0 = 96 + Math.max(0, (areaR - 96 - (n * PW + (n - 1) * gap)) / 2); const Y0 = 190;
  const cw = (PW - pad * 2) / 7; const ch = n === 2 ? 78 : 86; const head = 98; const wk = 50;
  const rows = Math.max(5, ...grids.map((g) => Math.ceil((g.col0 + g.days) / 7)));
  const PH = head + wk + rows * ch + pad;
  const tilt = (i: number) => (n === 1 ? -1.1 : i === 0 ? -1.3 : 1.1);
  const px = (i: number) => x0 + i * (PW + gap);
  type Pos = {gi: number; day: number; cx: number; cy: number; X: number; Y: number; r: number; c: number};
  const pos = (date: string): Pos | null => { const ym = String(date).slice(0, 7); const gi = grids.findIndex((g) => g.ym === ym); if (gi < 0) return null;
    const day = Number(String(date).slice(8, 10)); const g = grids[gi]; if (!(day >= 1 && day <= g.days)) return null;
    const k = g.col0 + day - 1; const r = Math.floor(k / 7), c = k % 7; const cx = pad + (c + 0.5) * cw, cy = head + wk + (r + 0.5) * ch;
    const a = tilt(gi) * Math.PI / 180; const dx = cx - PW / 2, dy = cy - PH / 2;
    return {gi, day, cx, cy, r, c, X: px(gi) + PW / 2 + dx * Math.cos(a) - dy * Math.sin(a), Y: Y0 + PH / 2 + dx * Math.sin(a) + dy * Math.cos(a)}; };
  const st = marks.map((_, k) => (at && at[k] != null ? at[k] : 30 + k * 15));
  const first = marks.length ? String(marks[0].date) : '';
  // the days that have passed before the first mark, in order
  const gone: {gi: number; day: number}[] = [];
  if (first) grids.forEach((g, gi) => { for (let day = 1; day <= g.days; day++) if (`${g.ym}-${String(day).padStart(2, '0')}` < first) gone.push({gi, day}); });
  const goneEnd = Math.max(16, (st[0] ?? 30) - 4);
  const goneAt = (j: number) => 5 + (j * (goneEnd - 5)) / Math.max(1, gone.length);
  // the range, as one highlighter stroke per week row
  const rg: [string, string] | null = Array.isArray(d.range) && d.range.length === 2 ? [String(d.range[0]), String(d.range[1])] : null;
  const segs: {gi: number; r: number; c0: number; c1: number}[] = [];
  if (rg) grids.forEach((g, gi) => { for (let day = 1; day <= g.days; day++) { const ds = `${g.ym}-${String(day).padStart(2, '0')}`; if (ds < rg[0] || ds > rg[1]) continue;
    const k = g.col0 + day - 1; const r = Math.floor(k / 7), c = k % 7; const last = segs[segs.length - 1];
    if (last && last.gi === gi && last.r === r) last.c1 = c; else segs.push({gi, r, c0: c, c1: c}); } });
  const rgK = rg ? marks.findIndex((m) => String(m.date) >= rg[0]) : -1;
  const rgAt = (rgK >= 0 ? st[rgK] : st[0] ?? 24) + 8;
  const strongAt: Record<string, number> = {}; marks.forEach((m, k) => { if (m.strong) strongAt[String(m.date)] = st[k]; });
  const TX = 1392, TW = 432, slot = marks.length > 5 ? 88 : 106; const tabY = (k: number) => 206 + k * slot;
  const bd = backdropOf(d.backdrop);
  const fmt = (date: string) => { const m = Number(String(date).slice(5, 7)); return `${MONTHS[m - 1]?.slice(0, 3) || ''} ${Number(String(date).slice(8, 10))}`; };
  const countAt = (st[st.length - 1] ?? 20) + 14;
  return (
    <Paper look={look}>
      {bd ? <Backdrop bd={bd} look={look} dark={look.dark} len={len} kind="calendar" /> : null}
      <Heading text={d.title} look={look} />
      {grids.map((g, gi) => {
        const e = spring({frame: f - gi * 5, fps, config: {damping: 16, stiffness: 150}});
        return (
          <div key={g.ym} style={{position: 'absolute', zIndex: 2, left: px(gi), top: Y0, width: PW, height: PH, background: pl.card, borderRadius: 4, boxShadow: '0 2px 3px rgba(0,0,0,0.22), 0 18px 36px rgba(20,14,4,0.30)',
            transform: `translateY(${(1 - e) * 46}px) rotate(${tilt(gi) + (1 - e) * 2.4}deg)`, opacity: Math.min(1, e * 3), overflow: 'hidden'}}>
            <div style={{position: 'absolute', left: 0, top: 0, width: PW, height: head, background: pl.accent1, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: `10px ${pad + 4}px 0`, boxSizing: 'border-box'}}>
              <div style={{fontFamily: uCond, fontSize: 60, lineHeight: 1, letterSpacing: 3, textTransform: 'uppercase', color: pl.on1}}>{MONTHS[g.m - 1]}</div>
              <div style={{fontFamily: uType, fontSize: 34, lineHeight: 1, letterSpacing: 2, color: pl.on1, opacity: 0.92}}>{g.y}</div>
            </div>
            {[0.22, 0.78].map((u) => <div key={u} style={{position: 'absolute', left: PW * u - 9, top: 7, width: 18, height: 18, borderRadius: 9, background: 'rgba(0,0,0,0.34)', boxShadow: 'inset 0 2px 3px rgba(0,0,0,0.5)'}} />)}
            {letters.map((L, c) => <div key={c} style={{position: 'absolute', left: pad + c * cw, top: head + 8, width: cw, height: wk - 12, textAlign: 'center', fontFamily: uType, fontSize: 28, lineHeight: `${wk - 12}px`, color: pl.soft}}>{L}</div>)}
            <div style={{position: 'absolute', left: pad, top: head + wk - 3, width: PW - pad * 2, height: 2, background: pl.ink, opacity: 0.25}} />
            {segs.filter((s) => s.gi === gi).map((s, j) => { const all = segs.indexOf(s); const p = interpolate(f, [rgAt + all * 7, rgAt + all * 7 + 9], [0, 1], {...CL, easing: Easing.inOut(Easing.cubic)});
              return <div key={`s${j}`} style={{position: 'absolute', left: pad + s.c0 * cw + 4, top: head + wk + s.r * ch + ch * 0.2, width: ((s.c1 - s.c0 + 1) * cw - 8) * p, height: ch * 0.6, backgroundImage: markerBg(pl.accent2, `cal${gi}${s.r}`), backgroundSize: '100% 100%', opacity: 0.9, transform: `rotate(${j % 2 ? 0.5 : -0.6}deg)`}} />; })}
            {Array.from({length: g.days}, (_, k) => { const day = k + 1; const q = g.col0 + k; const r = Math.floor(q / 7), c = q % 7; const ds = `${g.ym}-${String(day).padStart(2, '0')}`;
              const sA = strongAt[ds]; const on = sA != null && f >= sA + 3; const gi_ = gone.findIndex((x) => x.gi === gi && x.day === day); const crossed = gi_ >= 0 && f >= goneAt(gi_) + 2;
              return <div key={day} style={{position: 'absolute', left: pad + c * cw, top: head + wk + r * ch, width: cw, height: ch, textAlign: 'center', fontFamily: uSerif, fontWeight: on ? 900 : 600, fontSize: n === 2 ? 34 : 40, lineHeight: `${ch}px`,
                color: on ? pl.on1 : pl.ink, opacity: crossed ? 0.5 : 1, zIndex: 2}}>{day}</div>; })}
            {marks.map((m, k) => { const p = pos(String(m.date)); if (!p || p.gi !== gi || !m.strong || f < st[k]) return null;
              const e2 = spring({frame: f - st[k], fps, config: {damping: 10, stiffness: 200}}); const pulse = 1 + 0.07 * Math.max(0, Math.sin(((f - st[k] - 12) / 30) * Math.PI)) * (f > st[k] + 12 ? 1 : 0);
              const R = Math.min(cw, ch) * 0.44;
              return <div key={`f${k}`} style={{position: 'absolute', left: p.cx - R, top: p.cy - R, width: R * 2, height: R * 2, borderRadius: R, background: pl.accent1, transform: `scale(${e2 * pulse})`, boxShadow: `0 0 0 ${6 * (pulse - 1) * 14}px ${pl.accent1}33`, zIndex: 1}} />; })}
            <svg width={PW} height={PH} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', zIndex: 3}}>
              {gone.map((x, j) => { if (x.gi !== gi) return null; const q = g.col0 + x.day - 1; const r = Math.floor(q / 7), c = q % 7; const cx = pad + (c + 0.5) * cw, cy = head + wk + (r + 0.5) * ch;
                return <Draw key={`x${j}`} d={wobbly(cx - cw * 0.26, cy + ch * 0.24, cx + cw * 0.26, cy - ch * 0.24, `cx${gi}${x.day}`, 2)} start={goneAt(j)} frames={3} color={pl.ink} width={3.5} opacity={0.62} />; })}
              {marks.map((m, k) => { const p = pos(String(m.date)); if (!p || p.gi !== gi) return null;
                return <Draw key={`r${k}`} d={loop(p.cx, p.cy, cw * 0.43, ch * 0.43, `cr${k}`)} start={st[k]} frames={9} color={m.strong ? pl.ink : pl.accent1} width={m.strong ? 4 : 5.5} />; })}
            </svg>
          </div>
        );
      })}
      {/* the leader lines and the label tabs, right of the pages */}
      <svg width={1920} height={1080} style={{position: 'absolute', left: 0, top: 0, zIndex: 3, pointerEvents: 'none'}}>
        {marks.map((m, k) => { const p = pos(String(m.date)); if (!p) return null;
          // the leader leaves the ring downward and runs in the gap between two week rows, so it never strikes through a day
          const yb = p.Y + ch * 0.5 + (p.X - (px(p.gi) + PW / 2)) * Math.sin(tilt(p.gi) * Math.PI / 180) * 0 + 1; const xr = px(n - 1) + PW + 14;
          return <Draw key={k} d={`M ${(p.X + cw * 0.2).toFixed(1)} ${(p.Y + ch * 0.4).toFixed(1)} L ${(p.X + cw * 0.5).toFixed(1)} ${yb.toFixed(1)} L ${xr.toFixed(1)} ${(yb + (random(`cl${k}`) - 0.5) * 6).toFixed(1)} L ${TX - 4} ${tabY(k) + 44}`} start={st[k] + 5} frames={10} color={look.ink} width={2.5} opacity={0.5} />; })}
      </svg>
      {marks.map((m, k) => { const e = interpolate(f, [st[k] + 9, st[k] + 17], [0, 1], {...CL, easing: Easing.out(Easing.cubic)}); const lb = String(m.label || '');
        return <div key={k} style={{position: 'absolute', zIndex: 4, left: TX, top: tabY(k), width: TW, minHeight: 88, boxSizing: 'border-box', background: pl.card, borderLeft: `8px solid ${m.strong ? pl.accent1 : pl.ink}`, padding: '8px 18px 8px 16px',
          boxShadow: '0 1px 2px rgba(0,0,0,0.25), 0 8px 16px rgba(20,14,4,0.24)', opacity: e, transform: `translateX(${(1 - e) * 26}px) rotate(${k % 2 ? 0.5 : -0.5}deg)`}}>
          <div style={{fontFamily: uType, fontSize: 28, lineHeight: '32px', letterSpacing: 2, textTransform: 'uppercase', color: pl.accent1}}>{fmt(String(m.date))}</div>
          <div style={{fontFamily: uSerif, fontWeight: 700, fontSize: lb.length > 24 ? 28 : 34, lineHeight: '38px', color: pl.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{lb}</div>
        </div>; })}
      {d.count ? <div style={{position: 'absolute', zIndex: 4, left: TX, top: tabY(marks.length) + 18, width: TW, fontFamily: uCond, fontSize: Math.round(Math.min(120, (TW - 8) / (Math.max(4, String(d.count).length) * 0.5))), lineHeight: 1.05, letterSpacing: 2, textTransform: 'uppercase', color: look.accent1,
        opacity: f >= countAt ? 1 : 0, transform: `scale(${thud(f, countAt, fps, 0.1)})`, transformOrigin: '0 50%', whiteSpace: 'nowrap'}}>{d.count}</div> : null}
      <Foot text={sourceText(d)} look={look} />
    </Paper>
  );
};
