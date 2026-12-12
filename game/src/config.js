// Shared numbers and the six vaults. Every level is harder for a stated
// reason (bigger, darker, guarded, cracked, two keys, draining lantern),
// and the HUD prints that reason, so difficulty never feels arbitrary.

export const VIEW = { width: 1280, height: 720, playWidth: 920 };
export const STEP = 1 / 60;
export const BEST_KEY = 'lantern-vault-best-score';

export const LEVELS = [
  {
    name: 'The Flooded Gate', cols: 15, rows: 11, keys: 1, guardians: 0,
    traps: 3, gems: 6, cracked: 0, loops: 2, light: 4.6, drain: 0.55,
    twist: 'Learn the lantern. One brass key opens the golden EXIT.',
    theme: { deep: '#06222b', floor: '#0d3a44', floorAlt: '#0a303a', wall: '#17657a', wallTop: '#2b93a8', trim: '#ffd166', glow: '#ffe9a8' },
  },
  {
    name: 'Spike Gallery', cols: 19, rows: 13, keys: 1, guardians: 0,
    traps: 8, gems: 8, cracked: 2, loops: 3, light: 4.3, drain: 0.7,
    twist: 'Spike plates guard the shortcuts. A wrong turn costs a heart.',
    theme: { deep: '#1d1026', floor: '#2c1a3d', floorAlt: '#251633', wall: '#5b3a7d', wallTop: '#8a5fb5', trim: '#ffb3d9', glow: '#ffd6ec' },
  },
  {
    name: 'Sentinel Halls', cols: 21, rows: 15, keys: 1, guardians: 2,
    traps: 8, gems: 9, cracked: 3, loops: 4, light: 4.0, drain: 0.85,
    twist: 'Stone sentinels patrol — and chase when they see your light.',
    theme: { deep: '#101d12', floor: '#1c3320', floorAlt: '#172a1b', wall: '#3d6b3a', wallTop: '#5f9c57', trim: '#ffe08a', glow: '#fff3c4' },
  },
  {
    name: 'The Cracked Deep', cols: 25, rows: 17, keys: 1, guardians: 2,
    traps: 10, gems: 11, cracked: 7, loops: 5, light: 3.8, drain: 1.0,
    twist: 'Cracked walls hide shortcuts. Bombs change the route.',
    theme: { deep: '#221106', floor: '#3a2010', floorAlt: '#311a0d', wall: '#7a4a22', wallTop: '#b57236', trim: '#ffd166', glow: '#ffe9a8' },
  },
  {
    name: 'Two-Key Dark', cols: 29, rows: 19, keys: 2, guardians: 3,
    traps: 12, gems: 12, cracked: 6, loops: 6, light: 3.4, drain: 1.2,
    twist: 'Two keys, deeper dark. Chalk and flares earn their keep.',
    theme: { deep: '#0a1226', floor: '#16244a', floorAlt: '#121d3d', wall: '#2f4d8f', wallTop: '#4d74c4', trim: '#9be7ff', glow: '#d9f6ff' },
  },
  {
    name: 'The Sunken Crown', cols: 33, rows: 21, keys: 2, guardians: 4,
    traps: 14, gems: 14, cracked: 8, loops: 7, light: 3.2, drain: 1.5,
    twist: 'The lantern drains fast down here. Grab oil, keep moving.',
    theme: { deep: '#1c1607', floor: '#33280f', floorAlt: '#2a210c', wall: '#75601f', wallTop: '#ab8c34', trim: '#ffe27a', glow: '#fff6cf' },
  },
];

export const TOOL_INFO = [
  { id: 'flare', key: '1', label: 'FLARE', hint: 'light bursts wide' },
  { id: 'chalk', key: '2', label: 'CHALK', hint: 'map fills around you' },
  { id: 'bomb', key: '3', label: 'BOMB', hint: 'break a cracked wall' },
];
