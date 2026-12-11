export interface GloveColorway {
  id: string;
  index: number;
  colorway: string;
  /** Main leather shell. */
  primary: string;
  /** Contrasting knuckle / upper panel. */
  secondary: string;
  /** Velcro, piping and wrist trim. */
  trim: string;
  /** Woven label and stitch thread. */
  accent: string;
  /** Soft internal lining. */
  lining: string;
  position: [number, number, number];
  rotationY: number;
  price: string;
}

export const GLOVE_ROOM_WALL_X = 13.35;
export const GLOVE_ROOM_SHELF_X = 12.95;
export const SHELF_TOP_Y = 1.34;

export const GLOVE_COLORWAYS: GloveColorway[] = [
  {
    id: 'rdx-crimson-glove',
    index: 0,
    colorway: 'Crimson',
    primary: '#8f131e',
    secondary: '#b2202c',
    trim: '#181513',
    accent: '#d8b26c',
    lining: '#d8c8ad',
    position: [GLOVE_ROOM_SHELF_X, 1.625, 1.34],
    rotationY: -Math.PI / 2 - 0.22,
    price: '$89.99',
  },
  {
    id: 'rdx-cobalt-glove',
    index: 1,
    colorway: 'Cobalt',
    primary: '#193e78',
    secondary: '#4b76ad',
    trim: '#111b2b',
    accent: '#e0e7ee',
    lining: '#d7cbb8',
    position: [GLOVE_ROOM_SHELF_X, 1.625, 0.67],
    rotationY: -Math.PI / 2 - 0.12,
    price: '$84.99',
  },
  {
    id: 'rdx-ivory-glove',
    index: 2,
    colorway: 'Ivory',
    primary: '#c2b8a6',
    secondary: '#d6cebe',
    trim: '#26201b',
    accent: '#9d2a24',
    lining: '#bfb39e',
    position: [GLOVE_ROOM_SHELF_X, 1.625, 0],
    rotationY: -Math.PI / 2,
    price: '$89.99',
  },
  {
    id: 'rdx-olive-glove',
    index: 3,
    colorway: 'Olive',
    primary: '#495536',
    secondary: '#76805a',
    trim: '#24271b',
    accent: '#d8b26c',
    lining: '#cfc0a4',
    position: [GLOVE_ROOM_SHELF_X, 1.625, -0.67],
    rotationY: -Math.PI / 2 + 0.12,
    price: '$84.99',
  },
  {
    id: 'rdx-noir-glove',
    index: 4,
    colorway: 'Noir',
    primary: '#161514',
    secondary: '#302c27',
    trim: '#0c0b0a',
    accent: '#e3c994',
    lining: '#c4b59e',
    position: [GLOVE_ROOM_SHELF_X, 1.625, -1.34],
    rotationY: -Math.PI / 2 + 0.22,
    price: '$94.99',
  },
];
