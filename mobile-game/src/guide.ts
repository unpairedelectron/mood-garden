// The field guide: a page for everything in the forest worth photographing.

export interface Page { id: string; group: 'Animals' | 'Trees' | 'Sky'; name: string; hint: string; about: string }
export const GUIDE: Page[] = [
  { id: 'deer', group: 'Animals', name: 'Spotted deer', hint: 'Grazes near a forest of eight grown trees', about: 'Chital keep their spots all their lives. They often feed near langurs, whose alarm calls warn them of danger.' },
  { id: 'stag', group: 'Animals', name: 'The stag', hint: 'Comes to fourteen grown trees, three of them conifers', about: 'Red deer grow a new set of antlers every year. In summer, new antler can lengthen by more than a centimetre a day.' },
  { id: 'fox', group: 'Animals', name: 'Red fox', hint: 'Out from dusk to dawn', about: 'A fox hears so well that it can pounce on a mouse it cannot see.' },
  { id: 'songbirds', group: 'Animals', name: 'Robin', hint: 'Hops among the leaves by day', about: 'Robins sing all year round, and sometimes at night under a bright light.' },
  { id: 'butterflies', group: 'Animals', name: 'Butterfly', hint: 'Look low, round the flowers', about: 'Butterflies taste with their feet: landing on a leaf tells them whether to lay eggs there.' },
  { id: 'dragonflies', group: 'Animals', name: 'Dragonfly', hint: 'Over the pond, once two trees grow beside it', about: 'Dragonflies move each of their four wings on its own, so they can hover and even fly backward.' },
  { id: 'fireflies', group: 'Animals', name: 'Fireflies', hint: 'Rise after dark', about: 'Firefly light gives off almost no heat. Each species flashes its own pattern to find a mate.' },
  { id: 'flock', group: 'Animals', name: 'Passing flock', hint: 'High overhead, by day', about: 'Birds in a V save effort by flying in the rising air from the wingtips ahead of them.' },
  { id: 'joy', group: 'Trees', name: 'Golden oak', hint: 'A full-grown tree of joy', about: 'An old oak can shelter hundreds of kinds of insects, birds and lichens.' },
  { id: 'calm', group: 'Trees', name: 'Shade tree', hint: 'A full-grown tree of calm', about: 'On a hot day, the air under broad leaves is cooler because the tree is breathing out water.' },
  { id: 'love', group: 'Trees', name: 'Jacaranda', hint: 'A full-grown tree of love', about: 'Jacarandas come from South America, and turn whole streets violet when they flower.' },
  { id: 'hope', group: 'Trees', name: 'Fir', hint: 'A full-grown tree of hope', about: 'Fir cones stand upright on the branch and fall apart there, so you rarely find a whole one on the ground.' },
  { id: 'courage', group: 'Trees', name: 'Tall pine', hint: 'A full-grown tree of courage', about: 'Some pine cones stay shut for years, and open only after the heat of a fire.' },
  { id: 'sorrow', group: 'Trees', name: 'Old olive', hint: 'A full-grown tree of sorrow', about: 'Olive trees can live for well over a thousand years, and sprout again from the root when cut down.' },
  { id: 'rainbow', group: 'Sky', name: 'Rainbow', hint: 'As rain clears, with the sun behind you', about: 'Everyone sees their own rainbow. It is always centred on the point exactly opposite the sun from your eyes.' },
  { id: 'star', group: 'Sky', name: 'Shooting star', hint: 'Watch a clear night sky', about: 'Most shooting stars are grains no bigger than sand, burning up about 80 to 100 kilometres above you.' },
  { id: 'aurora', group: 'Sky', name: 'Northern lights', hint: 'Some clear nights only', about: 'The green comes from oxygen about 100 kilometres up, struck by particles from the sun.' },
];
export const PAGE = Object.fromEntries(GUIDE.map((p) => [p.id, p])) as Record<string, Page>;
