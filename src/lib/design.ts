// camwithnkob graphics the designer can swap: the background, nkob's expressions (the poses cycled in the live cam),
// the idle covers, the alert (wake-up) cover and where nkob stands for each face-detection state.
// Defaults are the images shipped in public/img; designer uploads live next to the captures and override them.
export type PlaceKey = 'left' | 'right' | 'multi'; // 1 user on the left, 1 user on the right, more than 1 user
export interface Place { x: number; y: number; r: number; s: number } // same units as the debug sliders: x/y in % of nkob's own size, r deg, s scale
export interface Design {
  bg: string;
  poses: string[];
  idle: string[]; // idle covers, cycled; empty = the shipped sleeping nkob
  alert: { img: string; message: string }; // wake-up cover; img '' = shipped images and texts, otherwise message is shown as is ('' = no text)
  captions: string[]; // polaroid messages, one picked at random per photo; empty = the shipped list
  place?: Record<PlaceKey, Place>; // unset = the built-in random tilt, mirrored by side
}

const IMG = '/img/demo/camwithnkob';
export const DEFAULT_DESIGN: Design = {
  bg: `${IMG}/bg.webp`,
  poses: [1, 2, 3, 4, 5].map((n) => `${IMG}/pose${n}.png`),
  idle: [],
  alert: { img: '', message: '' },
  captions: [],
};
export const SHIPPED_IDLE = `${IMG}/sleep_a.svg`;
export const SHIPPED_ALERT = `${IMG}/wakeup_a.svg`;
// starting point in the designer: what the kiosk does today (face on the left puts nkob on the right, tilted)
export const DEFAULT_PLACE: Record<PlaceKey, Place> = {
  left: { x: 100, y: 60, r: -30, s: 1.5 },
  right: { x: -100, y: 60, r: 30, s: 1.5 },
  multi: { x: 0, y: 90, r: 0, s: 1.5 },
};

// the shipped polaroid messages: used when the designer saves none, and shown as the starting text in the designer
export const DEFAULT_CAPTIONS = [
  "Stay weird. Stay wonderful.",
  "Be yourself. That’s your superpower.",
  "Small moments, big smiles.",
  "Don’t forget to enjoy the little things.",
  "You are someone’s favourite human.",
  "Today? Just chill.",
  "Too cool to be serious.",
  "I’m here for the good vibes.",
  "Low battery, high happiness.",
  "Life is weird. Let’s enjoy it.",
];
