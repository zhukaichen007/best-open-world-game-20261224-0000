// world-data.js — the island of Saltmere described as data: named landmarks,
// the road network that links them, bridges, villages, and the people who live
// there. Terrain, map and quest code all read from these tables, so the map
// the player opens always matches the world they walk.

export const ISLAND_NAME = 'Saltmere, the Lantern Coast';

// Landmarks are the tall, named places that pull the player across the island.
// `kind` selects the building painter in landmarks.js; `r` is the discovery
// radius and also the solid footprint the player walks around.
export const LANDMARKS = [
  { id: 'brinehaven', name: 'Brinehaven Village', kind: 'village', x: 1520, y: 3020, r: 300,
    blurb: 'Salt-cured cottages, a well, and the road east. Home.' },
  { id: 'gullwatch', name: 'Gullwatch Lighthouse', kind: 'lighthouse', x: 640, y: 2920, r: 270,
    blurb: 'Its lamp has guided Brinehaven boats for ninety years.' },
  { id: 'windmill', name: 'Aveline Windmill', kind: 'windmill', x: 2380, y: 2480, r: 280,
    blurb: 'Four sails turning over a patchwork of sunwheat fields.' },
  { id: 'cartwright', name: "Cartwright's Rest", kind: 'stable', x: 1830, y: 2280, r: 240,
    blurb: 'Old Tam mends wheels here. His cart is faster than feet.' },
  { id: 'emberpine', name: 'Emberpine Shrine', kind: 'shrine', x: 980, y: 1780, r: 270,
    blurb: 'A stone shrine in a clearing of ember-red pines.' },
  { id: 'ruins', name: 'Ruins of Old Saltmere', kind: 'ruins', x: 2420, y: 1640, r: 300,
    blurb: 'Broken arches of the first town, before the sea took the shore.' },
  { id: 'marsh', name: 'Mirror Marsh', kind: 'marsh', x: 3620, y: 1920, r: 300,
    blurb: 'Still pools that hold the sky. Easy to get lost, easier to get wet.' },
  { id: 'harbor', name: 'Tidebreak Harbor', kind: 'harbor', x: 3960, y: 2920, r: 300,
    blurb: 'Cranes, crates and the ferry boats of the east coast.' },
  { id: 'chapel', name: 'Frostbell Chapel', kind: 'chapel', x: 3880, y: 820, r: 270,
    blurb: 'A white chapel whose bell rings when the north wind turns.' },
  { id: 'lake', name: 'Lake Lumen', kind: 'lake', x: 1060, y: 840, r: 330,
    blurb: 'A mirror lake under the falls. The river starts here.' },
  { id: 'cinderpeak', name: 'Mount Cinderpeak', kind: 'peak', x: 2320, y: 640, r: 340,
    blurb: 'The summit beacon can be seen from every shore of Saltmere.' },
  { id: 'beacon-isle', name: 'Beacon Isle', kind: 'beacon', x: 4450, y: 1500, r: 260,
    blurb: 'A sea-beacon on a rock islet. Only reachable by boat.' },
  { id: 'gull-rock', name: 'Gull Rock', kind: 'beacon', x: 500, y: 1180, r: 220,
    blurb: 'A gull colony and a day-mark for the western channel.' },
];

export const landmarkById = (id) => LANDMARKS.find((l) => l.id === id);

// Roads are polylines between landmarks. They are painted onto the terrain,
// drawn on the map, give a speed bonus on foot and in the cart, and form the
// route the quest marker suggests. Waypoints bend around hills and water.
export const ROADS = [
  { name: 'Lighthouse Path', points: [[1520, 3020], [1180, 3060], [900, 3000], [680, 2940]] },
  { name: 'Sunwheat Road', points: [[1520, 3020], [1760, 2900], [1980, 2720], [2220, 2580], [2380, 2480]] },
  { name: 'Cartwright Lane', points: [[2380, 2480], [2140, 2380], [1960, 2320], [1830, 2280]] },
  { name: 'Emberpine Trail', points: [[1830, 2280], [1560, 2140], [1300, 1980], [1080, 1860], [980, 1780]] },
  { name: 'Ruins Causeway', points: [[2380, 2480], [2400, 2180], [2410, 1900], [2420, 1640]] },
  { name: 'Marsh Boardwalk Road', points: [[2420, 1640], [2820, 1720], [3200, 1820], [3620, 1920]] },
  { name: 'Harbor Road', points: [[3620, 1920], [3800, 2280], [3900, 2620], [3960, 2920]] },
  { name: 'Coast Road', points: [[2380, 2480], [2900, 2620], [3400, 2820], [3960, 2920]] },
  { name: 'Summit Switchbacks', points: [[2420, 1640], [2280, 1360], [2480, 1120], [2240, 880], [2320, 660]] },
  { name: 'Chapel Road', points: [[2420, 1640], [2900, 1300], [3400, 1020], [3880, 840]] },
  { name: 'Lakeside Path', points: [[980, 1780], [940, 1420], [1000, 1120], [1060, 900]] },
  { name: 'Falls Link', points: [[1060, 840], [1500, 760], [1960, 700], [2320, 660]] },
];

// The river runs from Lake Lumen to the south coast. Two bridges carry roads
// over it; everywhere else the water stops a walker (but not a boat).
export const RIVER = [[1060, 1080], [1180, 1420], [1280, 1780], [1360, 2160], [1420, 2520], [1400, 2900], [1380, 3300]];
export const BRIDGES = [
  { x: 1290, y: 1860, angle: -0.35, len: 210, name: 'Emberpine Bridge' },
  { x: 1415, y: 2620, angle: 0.5, len: 220, name: 'Sunwheat Bridge' },
];

// People of Saltmere. `home` is where they stand; `wander` lets villagers
// stroll around it. Quest givers are marked so quests.js can find them.
export const NPCS = [
  { id: 'maren', name: 'Elder Maren', role: 'Village elder', x: 1560, y: 2960, cloak: '#8a4b6e', hat: 'bun', wander: 60 },
  { id: 'pip', name: 'Pip', role: 'Fisher kid', x: 1610, y: 3130, cloak: '#e0a33c', hat: 'cap', wander: 110 },
  { id: 'sella', name: 'Sella', role: 'Net mender', x: 1640, y: 3080, cloak: '#4a7d9b', hat: 'scarf', wander: 70 },
  { id: 'odo', name: 'Keeper Odo', role: 'Lighthouse keeper', x: 700, y: 2980, cloak: '#5a4a7d', hat: 'cap', wander: 40 },
  { id: 'avel', name: 'Miller Avel', role: 'Windmill keeper', x: 2440, y: 2540, cloak: '#b5523c', hat: 'wide', wander: 80 },
  { id: 'tam', name: 'Old Tam', role: 'Cartwright', x: 1880, y: 2220, cloak: '#7a5230', hat: 'wide', wander: 50 },
  { id: 'wren', name: 'Wren', role: 'Shrine tender', x: 1020, y: 1840, cloak: '#2f6b46', hat: 'hood', wander: 90 },
  { id: 'bram', name: 'Bram', role: 'Stranded fisher', x: 3680, y: 1980, cloak: '#c46a2d', hat: 'cap', wander: 0 },
  { id: 'harbormaster', name: 'Harbormaster Ilya', role: 'Tidebreak Harbor', x: 3900, y: 2860, cloak: '#274b63', hat: 'wide', wander: 70 },
  { id: 'sister', name: 'Sister Fen', role: 'Frostbell Chapel', x: 3920, y: 880, cloak: '#e8e2d4', hat: 'hood', wander: 60 },
  { id: 'joss', name: 'Joss', role: 'Dockhand', x: 4040, y: 3000, cloak: '#6b7d4a', hat: 'cap', wander: 120 },
  { id: 'mira', name: 'Mira', role: 'Ruins sketcher', x: 2480, y: 1700, cloak: '#9b4a5a', hat: 'scarf', wander: 100 },
];

// Sunwheat sheaves for the miller's errand, standing in the fields.
export const SUNWHEAT = [
  { x: 2180, y: 2620 }, { x: 2620, y: 2380 }, { x: 2260, y: 2300 },
  { x: 2560, y: 2680 }, { x: 2060, y: 2480 },
];

// Docks: where boats wait, and where a sailor can step ashore.
export const DOCKS = [
  { id: 'brinehaven-dock', name: 'Brinehaven Dock', x: 1330, y: 3220 },
  { id: 'tidebreak-dock', name: 'Tidebreak Dock', x: 4430, y: 3090 },
  { id: 'beacon-dock', name: 'Beacon Isle Landing', x: 4320, y: 1580 },
];

// Biome anchor points used by terrain.js to tint regions of the island.
export const ZONES = {
  forestWest: { x: 1000, y: 1700, r: 760 },
  forestNorthEast: { x: 3600, y: 900, r: 700 },
  fields: { x: 2380, y: 2500, r: 620 },
  marsh: { x: 3620, y: 1920, r: 560 },
  peak: { x: 2320, y: 640, r: 620 },
};

// Flavor lines villagers say when they have no quest business with you.
export const SMALL_TALK = {
  maren: ['The lanterns remember every hand that lit them, child.',
          'Walk the roads first. The island opens up after that.'],
  pip: ['I caught a fish THIS big. It got away. Obviously.',
        'Glow-shells wash up all along the coast. I have eleven!'],
  sella: ['Mind the marsh pools — they look shallow and lie about it.',
          'A cart on the Coast Road beats sore feet every time.'],
  odo: ['Ninety years this lamp has burned. Mind it burns ninety more.',
        'Gulls stole my lunch again. The sea provides, the gulls take.'],
  avel: ['Sails turn, wheat grows, bread happens. A good arrangement.',
         'Sunwheat only ripens where the windmill shadow falls.'],
  tam: ['Wheels, axles, patience. That is the whole trade.',
        'Take the cart when you need it. Bring her back in one piece.'],
  wren: ['The emberpines hum when the wind is right. Listen.',
         'Leave a shell at the shrine and the forest leaves you be.'],
  bram: ['My boat, my nets, my dignity — all in the marsh. In that order.'],
  harbormaster: ['Tide waits for nobody. Neither do I, usually.',
                 'Beacon Isle lamp is dark. Ships notice things like that.'],
  sister: ['The bell rings itself when the north wind turns. Mostly.',
           'Climb Cinderpeak at dusk. You will thank me.'],
  joss: ['Crates up, crates down. Harbor poetry.',
         'Sail wide of Gull Rock, the channel there is all teeth.'],
  mira: ['Old Saltmere had a harbor where the ruins stand. Imagine that.',
         'I sketch the arches before the ivy finishes eating them.'],
};
