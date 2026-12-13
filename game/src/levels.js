// Five gardens. Each is harder for a stated reason, not merely bigger:
// loops appear, the tide quickens, oil thins, and shrines tempt shortcuts.
export const LEVELS = [
  {
    name: 'I · The Rain Court', short: 'Rain Court', cols: 15, rows: 11, loops: 2,
    tideSeconds: 240, oil: 100, moths: 4, pulses: 3, hammers: 1, shrines: 0,
    lesson: 'Find the Sun Key. Dead ends hide moths.',
    palette: { deep:'#0a2530', floor:'#d9c49a', floorDim:'#274b57', wall:'#173d49', wallTop:'#2e6b6a', moss:'#58a06b', accent:'#f2c14e', water:'#1d7f9e' },
  },
  {
    name: 'II · Fern Galleries', short: 'Fern Galleries', cols: 19, rows: 13, loops: 7,
    tideSeconds: 270, oil: 92, moths: 6, pulses: 3, hammers: 1, shrines: 1,
    lesson: 'Loops lie. A shrine pair swaps your place.',
    palette: { deep:'#0b241d', floor:'#e0cda3', floorDim:'#294d40', wall:'#183b31', wallTop:'#2f7057', moss:'#71b56d', accent:'#ffd166', water:'#218a8a' },
  },
  {
    name: 'III · The Drowned Orangery', short: 'Drowned Orangery', cols: 21, rows: 15, loops: 11,
    tideSeconds: 285, oil: 84, moths: 7, pulses: 2, hammers: 2, shrines: 1,
    lesson: 'The tide is quicker. Spend a hammer wisely.',
    palette: { deep:'#1d1d33', floor:'#e6c9a0', floorDim:'#3a3a5c', wall:'#29294d', wallTop:'#56508a', moss:'#7fb069', accent:'#ffb454', water:'#2a7fbe' },
  },
  {
    name: 'IV · Moth Observatory', short: 'Moth Observatory', cols: 23, rows: 15, loops: 15,
    tideSeconds: 300, oil: 78, moths: 9, pulses: 2, hammers: 2, shrines: 2,
    lesson: 'Two shrines, thin oil, and a key far off-route.',
    palette: { deep:'#17112b', floor:'#dcc7ad', floorDim:'#3b2d57', wall:'#2b1f4d', wallTop:'#5c4390', moss:'#8ac926', accent:'#ffca3a', water:'#4361ee' },
  },
  {
    name: 'V · Heart of the Garden', short: 'Heart of the Garden', cols: 25, rows: 17, loops: 19,
    tideSeconds: 330, oil: 72, moths: 11, pulses: 2, hammers: 3, shrines: 2,
    lesson: 'Everything at once. Bring the lantern home.',
    palette: { deep:'#24131f', floor:'#ecd0a8', floorDim:'#4a2b3d', wall:'#3a1f33', wallTop:'#7a3b5e', moss:'#6a994e', accent:'#ffd60a', water:'#118ab2' },
  },
];
