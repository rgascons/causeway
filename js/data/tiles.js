// Tilesets: layout, obstacles and colours of each place.

// f = floor pattern, wd = half the path width, bend = how sharply it turns, on = obstacles per corner
export const TILES = {
  causeway: {
    n: 'The causeway', d: 'Open stone with gentle bends', f: 'slab', wd: 195, on: 3, obs: ['column', 'grave'], tall: ['tree', 'tree', 'arch'], pad: ['#4b8060', '#3b6d55', '#0b2324'],
    w: ['#1a4744', '#0e2a2c'], t: ['#97a28d', '#8a9581', '#929d89', '#a0a993', '#87927f'], g: '#8f9a86', s: ['#0a2022', '#3d4b45', '#58665c', '#c5c8b1'], arch: '#4d6660'
  },
  church: {
    n: 'The sunken church', d: 'Rows of columns that stop orbs', f: 'check', wd: 200, on: 1, nave: 1, obs: ['grave'], tall: ['arch', 'arch', 'tree'], pad: ['#3f5f78', '#304c66', '#0c1524'],
    w: ['#26344a', '#121b2b'], t: ['#d2ccbd', '#8b8a88', '#c9c3b5', '#858483', '#d6d0c2'], g: '#77767a', s: ['#0c1320', '#3b3d48', '#575a66', '#e6e0d0'], arch: '#5b6478'
  },
  foundry: {
    n: 'The bell foundry', d: 'Narrow walkways over molten bronze', f: 'plate', wd: 152, on: 2, obs: ['crucible'], tall: ['chimney', 'chimney', 'arch'], pad: ['#ffb84a', '#e8752a', '#7a2a10'],
    w: ['#a8431a', '#5c1d0e'], t: ['#7d8791', '#737d88', '#848e97', '#6d7781'], g: '#4a3f3d', s: ['#3a1208', '#2f3138', '#474b54', '#a9b1b8'], arch: '#3f434c'
  },
  salt: {
    n: 'The salt flats', d: 'Wide and bare, nowhere to hide', f: 'hex', wd: 262, on: 1, obs: ['crystal'], tall: ['crystal'], pad: ['#e9c9cf', '#d9aebb', '#59384f'],
    w: ['#8a5a78', '#4c3150'], t: ['#e2d2cb', '#d9c7c1', '#e8dad3', '#d3c0bc'], g: '#b99fa3', s: ['#34203a', '#8a6a78', '#b3929a', '#fbf1ea'], arch: '#8a6a78'
  },
  orchard: {
    n: 'The red orchard', d: 'A winding path of sharp turns', f: 'leaf', wd: 195, bend: [.92, 1.2], on: 3, obs: ['stump', 'grave'], tall: ['redtree'], pad: ['#b5472f', '#8d3527', '#161a10'],
    w: ['#333c22', '#1b2112'], t: ['#74824c', '#6b7845'], g: '#6f7d49', s: ['#12160b', '#3f3322', '#5a4a30', '#a9b478'], arch: '#5a4a30'
  },
  camp: {
    n: 'A quiet place', f: 'slab', wd: 195, on: 0, obs: [], tall: ['tree', 'tree', 'arch'], pad: ['#4b8060', '#3b6d55', '#0b2324'],
    w: ['#25402f', '#14271f'], t: ['#a08d68', '#97845f', '#a39170', '#9a8762', '#927f5b'], g: '#8d7a57', s: ['#0d1c15', '#4a3d29', '#66553a', '#c9b88c'], arch: '#56604a'
  }
};
export const MAPTILES = Object.keys(TILES).filter(k => k != 'camp');
