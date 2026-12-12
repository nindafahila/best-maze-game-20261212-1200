// Inkbound Atlas — shared constants: canvas layout, level table, palettes.
export const VIEW = { w: 1280, h: 720 };
export const PLAY = { x: 16, y: 84, w: 832, h: 620 };
export const PANEL = { x: 864, y: 84, w: 400, h: 620 };
export const CELL = 54; // world pixels per maze cell in the main view

export const LEVELS = [
  { name: 'Moss Garden', cols: 21, rows: 15, shards: 3, sentinels: 1, snares: 5, braid: 0.10, par: 95 },
  { name: 'Ember Court', cols: 25, rows: 17, shards: 3, sentinels: 2, snares: 8, braid: 0.09, par: 125 },
  { name: 'Tidal Archive', cols: 29, rows: 19, shards: 4, sentinels: 2, snares: 11, braid: 0.08, par: 160 },
  { name: 'Violet Observatory', cols: 33, rows: 21, shards: 4, sentinels: 3, snares: 14, braid: 0.07, par: 200 },
  { name: 'The Gilded Hollow', cols: 37, rows: 23, shards: 5, sentinels: 4, snares: 18, braid: 0.06, par: 250 },
];

// One palette per garden: floor pair, wall body/top/edge, ink, accent, glow.
export const THEMES = [
  { floorA: '#e9dfc3', floorB: '#dfd2ae', wall: '#3f6b3a', wallTop: '#5d9450', wallEdge: '#2c4d29',
    ink: '#22301f', accent: '#e8a33d', glow: '#ffd97a', sky: '#16241a', decor: '#7fae5f' },
  { floorA: '#f0ddc0', floorB: '#e6cba4', wall: '#8a4a33', wallTop: '#b06a45', wallEdge: '#5f3120',
    ink: '#38221a', accent: '#ffb03a', glow: '#ffe08a', sky: '#2a1810', decor: '#c98a5a' },
  { floorA: '#d8e6dd', floorB: '#c4dacd', wall: '#2e5f63', wallTop: '#458a8c', wallEdge: '#1d4043',
    ink: '#173033', accent: '#ffc857', glow: '#ffe9a3', sky: '#102226', decor: '#6fae9f' },
  { name: 'violet', floorA: '#e2d9ec', floorB: '#d2c4e2', wall: '#4c3a6e', wallTop: '#6d559a', wallEdge: '#33254d',
    ink: '#241a38', accent: '#ffb84d', glow: '#ffe6a1', sky: '#1a1229', decor: '#9380bd' },
  { floorA: '#efe3bd', floorB: '#e3d09c', wall: '#6e5a26', wallTop: '#97803c', wallEdge: '#4a3d18',
    ink: '#332a12', accent: '#ffcf4d', glow: '#fff0ae', sky: '#241d0c', decor: '#b3a05e' },
];

export const SCORE = { start: 5000, shard: 750, pulse: -250, snare: -120, caught: -600, perSecond: -4, perStep: -2 };
export const PLAYER = { radius: 0.30, walk: 3.6, sprint: 5.6 }; // cells per second
