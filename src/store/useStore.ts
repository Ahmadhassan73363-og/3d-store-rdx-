import { create } from 'zustand';

export interface ProductHotspot {
  id: string;
  name: string;
  category: string;
  colorway?: string;
  room?: 'arena' | 'vault';
  price: string;
  numericPrice: number;
  rating: number;
  reviews: number;
  specs: string;
  features: string[];
  sizes: string[];
  defaultSize: string;
  position: [number, number, number];
  cameraOffset?: [number, number, number];
  waypointIndex?: number;
}

export interface AisleWaypoint {
  id: string;
  label: string;
  subtitle: string;
  room: 'arena' | 'vault';
  position: [number, number, number];
  target: [number, number, number];
}

export interface CartItem extends ProductHotspot {
  selectedSize: string;
  quantity: number;
}

export const AISLE_WAYPOINTS: AisleWaypoint[] = [
  {
    id: 'entrance',
    label: 'MAIN ARENA',
    subtitle: 'Sport Lines Flagship Hall',
    room: 'arena',
    position: [0, 1.72, 8.2],
    target: [0.4, 1.55, -2.0],
  },
  {
    id: 'boxing',
    label: 'BOXING AISLE',
    subtitle: 'Pro Fight & Training Gear',
    room: 'arena',
    position: [0.15, 1.62, 4.85],
    target: [-1.75, 1.48, 3.25],
  },
  {
    id: 'mma',
    label: 'MMA & RING',
    subtitle: 'Headgear & Pro Boxing Ring',
    room: 'arena',
    position: [0, 1.68, -4.6],
    target: [0, 1.45, -8.6],
  },
  {
    id: 'vault-door',
    label: 'GLOVE VAULT DOOR',
    subtitle: 'Click Door to Enter Glove Room',
    room: 'arena',
    position: [2.25, 1.65, 0.0],
    target: [5.45, 1.55, 0.0],
  },
  {
    id: 'glove-room',
    label: 'GLOVE ROOM',
    subtitle: 'Signature 5-Glove Boutique',
    room: 'vault',
    position: [7.85, 1.68, 0.0],
    target: [12.95, 1.52, 0.0],
  },
];

export const DEFAULT_PRODUCTS: ProductHotspot[] = [
  // --- Main Arena Products ---
  {
    id: 'rdx-pro-fight-gloves',
    name: 'RDX PRO FIGHT GLOVES',
    category: 'BOXING',
    room: 'arena',
    price: '$79.99',
    numericPrice: 79.99,
    rating: 4.9,
    reviews: 124,
    specs: 'Premium Cowhide | Multi-Layer Gel Foam | Ergonomic Thumb-Lock',
    features: [
      'Premium Cowhide Leather Shell',
      'Multi-Layer Gel Impact Padding',
      'Quick-EZ Hook & Loop Wrist Lock',
    ],
    sizes: ['10 oz', '12 oz', '14 oz', '16 oz'],
    defaultSize: '14 oz',
    position: [-1.55, 1.52, 3.25],
    cameraOffset: [1.35, 0.05, 0.75],
    waypointIndex: 1,
  },
  {
    id: 'rdx-stealth-headgear',
    name: 'RDX STEALTH HEADGEAR',
    category: 'MMA GEAR',
    room: 'arena',
    price: '$64.99',
    numericPrice: 64.99,
    rating: 4.8,
    reviews: 89,
    specs: 'Matte Finish | Gel Tech Impact Absorption | Reinforced Cheek Guard',
    features: [
      'Matte Maya Hide ConvEX Leather',
      'Gel Tech Shock Dispersion',
      'Quick-EZ Dual Buckle Fit',
    ],
    sizes: ['S', 'M', 'L', 'XL'],
    defaultSize: 'L',
    position: [1.55, 1.54, 1.95],
    cameraOffset: [-1.35, 0.05, 0.75],
    waypointIndex: 1,
  },
  {
    id: 'rdx-apex-training-gloves',
    name: 'RDX APEX TRAINING GLOVES',
    category: 'TRAINING',
    room: 'arena',
    price: '$69.99',
    numericPrice: 69.99,
    rating: 4.9,
    reviews: 152,
    specs: 'High-Density Foam | Breathable Mesh Palm | Hook-and-Loop Strap',
    features: [
      'Quadro-Dome High-Density Foam',
      'Ventilated CoolX Mesh Palm',
      'Dual-Cross Wrist Stabilization',
    ],
    sizes: ['10 oz', '12 oz', '14 oz', '16 oz'],
    defaultSize: '12 oz',
    position: [-1.55, 1.5, -1.85],
    cameraOffset: [1.35, 0.05, 0.75],
    waypointIndex: 2,
  },
  {
    id: 'rdx-heavy-punching-bag',
    name: 'RDX KARA HEAVY BAG 5FT',
    category: 'HEAVY BAGS',
    room: 'arena',
    price: '$149.99',
    numericPrice: 149.99,
    rating: 4.9,
    reviews: 218,
    specs: '5ft Filled Maya Hide | 4-Chain Swivel Mount | Anti-Swing Loop',
    features: [
      'Zero-Tear Maya Hide Leather',
      '4-Strand Heavy Duty Steel Chain',
      'Bottom Tethered D-Ring Anchor',
    ],
    sizes: ['4 ft (25 kg)', '5 ft (35 kg)', '6 ft (45 kg)'],
    defaultSize: '5 ft (35 kg)',
    position: [-2.35, 1.58, -7.2],
    cameraOffset: [1.55, 0.05, 1.45],
    waypointIndex: 2,
  },

  // --- Signature Glove Vault Room (5 High-Detail glove-v2.glb Colorways) ---
  {
    id: 'rdx-crimson-glove',
    name: 'RDX CRIMSON PRO GLOVES',
    colorway: 'Crimson',
    category: 'SIGNATURE GLOVE',
    room: 'vault',
    price: '$89.99',
    numericPrice: 89.99,
    rating: 4.9,
    reviews: 124,
    specs: 'Oxblood Cowhide | Multi-Layer Gel Foam | Gold-Woven Trim',
    features: [
      'Full-grain oxblood leather shell',
      'Multi-layer gel impact padding',
      'Antique-gold woven RDX badge',
    ],
    sizes: ['10 oz', '12 oz', '14 oz', '16 oz'],
    defaultSize: '14 oz',
    position: [12.95, 1.625, 1.34],
    cameraOffset: [-1.18, 0.04, -0.24],
    waypointIndex: 4,
  },
  {
    id: 'rdx-cobalt-glove',
    name: 'RDX COBALT PRO GLOVES',
    colorway: 'Cobalt',
    category: 'SIGNATURE GLOVE',
    room: 'vault',
    price: '$84.99',
    numericPrice: 84.99,
    rating: 4.8,
    reviews: 89,
    specs: 'Navy Cowhide | Ice-Grey Knuckle Panel | Silver Thread',
    features: [
      'Deep navy full-grain leather',
      'Ice-grey contrast knuckle panel',
      'Reinforced hook-and-loop wrist lock',
    ],
    sizes: ['10 oz', '12 oz', '14 oz', '16 oz'],
    defaultSize: '14 oz',
    position: [12.95, 1.625, 0.67],
    cameraOffset: [-1.18, 0.04, -0.24],
    waypointIndex: 4,
  },
  {
    id: 'rdx-ivory-glove',
    name: 'RDX IVORY PRO GLOVES',
    colorway: 'Ivory',
    category: 'SIGNATURE GLOVE',
    room: 'vault',
    price: '$89.99',
    numericPrice: 89.99,
    rating: 4.9,
    reviews: 152,
    specs: 'Bone Cowhide | Black Contrast Panel | Red Stitch Detail',
    features: [
      'Hand-finished bone leather shell',
      'Black contrast knuckle panel',
      'Red double-stitch detailing',
    ],
    sizes: ['10 oz', '12 oz', '14 oz', '16 oz'],
    defaultSize: '12 oz',
    position: [12.95, 1.625, 0],
    cameraOffset: [-1.18, 0.04, -0.24],
    waypointIndex: 4,
  },
  {
    id: 'rdx-olive-glove',
    name: 'RDX OLIVE PRO GLOVES',
    colorway: 'Olive',
    category: 'SIGNATURE GLOVE',
    room: 'vault',
    price: '$84.99',
    numericPrice: 84.99,
    rating: 4.8,
    reviews: 96,
    specs: 'Field-Green Cowhide | Sand Suede Panel | Brass Thread',
    features: [
      'Field-green full-grain leather',
      'Sand suede contrast panel',
      'Brass-tone woven detailing',
    ],
    sizes: ['10 oz', '12 oz', '14 oz', '16 oz'],
    defaultSize: '14 oz',
    position: [12.95, 1.625, -0.67],
    cameraOffset: [-1.18, 0.04, -0.24],
    waypointIndex: 4,
  },
  {
    id: 'rdx-noir-glove',
    name: 'RDX NOIR PRO GLOVES',
    colorway: 'Noir',
    category: 'SIGNATURE GLOVE',
    room: 'vault',
    price: '$94.99',
    numericPrice: 94.99,
    rating: 5.0,
    reviews: 218,
    specs: 'Black Cowhide | Antique-Gold Panel | Limited Edition',
    features: [
      'Black full-grain leather shell',
      'Antique-gold metallic panel',
      'Limited numbered edition',
    ],
    sizes: ['10 oz', '12 oz', '14 oz', '16 oz'],
    defaultSize: '14 oz',
    position: [12.95, 1.625, -1.34],
    cameraOffset: [-1.18, 0.04, -0.24],
    waypointIndex: 4,
  },
];

interface VirtualStoreState {
  products: ProductHotspot[];
  activeHotspotId: string | null;
  hoveredHotspotId: string | null;
  currentWaypointIndex: number;
  isDoorOpen: boolean;
  gloveSpinAngle: number;
  isAutoSpin: boolean;
  cart: CartItem[];
  isCartOpen: boolean;
  isGuidedTour: boolean;
  soundEnabled: boolean;
  customGlbUrl: string | null;
  customGlbName: string | null;
  checkoutSuccess: boolean;

  setProducts: (products: ProductHotspot[]) => void;
  setActiveHotspot: (id: string | null) => void;
  setHoveredHotspot: (id: string | null) => void;
  setWaypointIndex: (index: number) => void;
  setDoorOpen: (open: boolean) => void;
  enterGloveRoom: () => void;
  exitToMainArena: () => void;
  setGloveSpinAngle: (angle: number) => void;
  addGloveSpinDelta: (delta: number) => void;
  setAutoSpin: (auto: boolean) => void;
  addToCart: (product: ProductHotspot, size?: string) => void;
  updateQuantity: (id: string, selectedSize: string, delta: number) => void;
  removeFromCart: (id: string, selectedSize: string) => void;
  clearCart: () => void;
  toggleCart: (open?: boolean) => void;
  setGuidedTour: (active: boolean) => void;
  toggleSound: () => void;
  setCustomGlb: (url: string | null, name?: string | null) => void;
  setCheckoutSuccess: (done: boolean) => void;
}

export const useStore = create<VirtualStoreState>((set) => ({
  products: DEFAULT_PRODUCTS,
  activeHotspotId: null,
  hoveredHotspotId: null,
  currentWaypointIndex: 0,
  isDoorOpen: false,
  gloveSpinAngle: 0,
  isAutoSpin: false,
  cart: [],
  isCartOpen: false,
  isGuidedTour: false,
  soundEnabled: true,
  customGlbUrl: null,
  customGlbName: null,
  checkoutSuccess: false,

  setProducts: (products) => set({ products }),
  setActiveHotspot: (id) =>
    set((state) => {
      const target = id ? state.products.find((p) => p.id === id) : null;
      return {
        activeHotspotId: id,
        gloveSpinAngle: 0,
        isAutoSpin: Boolean(target?.room === 'vault'),
        isDoorOpen: target?.room === 'vault' ? true : state.isDoorOpen,
      };
    }),
  setHoveredHotspot: (id) => set({ hoveredHotspotId: id }),
  setWaypointIndex: (index) =>
    set((state) => ({
      currentWaypointIndex: index,
      activeHotspotId: null,
      isAutoSpin: false,
      isDoorOpen: AISLE_WAYPOINTS[index]?.room === 'vault' ? true : state.isDoorOpen,
    })),
  setDoorOpen: (open) => set({ isDoorOpen: open }),
  enterGloveRoom: () =>
    set({
      isDoorOpen: true,
      currentWaypointIndex: 4,
      activeHotspotId: null,
      isGuidedTour: false,
    }),
  exitToMainArena: () =>
    set({
      currentWaypointIndex: 0,
      activeHotspotId: null,
      isAutoSpin: false,
      isDoorOpen: false,
    }),
  setGloveSpinAngle: (angle) => set({ gloveSpinAngle: angle, isAutoSpin: false }),
  addGloveSpinDelta: (delta) =>
    set((state) => ({
      gloveSpinAngle: state.gloveSpinAngle + delta,
      isAutoSpin: false,
    })),
  setAutoSpin: (auto) => set({ isAutoSpin: auto }),
  addToCart: (product, size) =>
    set((state) => {
      const selectedSize = size || product.defaultSize || product.sizes[0] || 'Standard';
      const existing = state.cart.find(
        (item) => item.id === product.id && item.selectedSize === selectedSize
      );
      if (existing) {
        return {
          cart: state.cart.map((item) =>
            item.id === product.id && item.selectedSize === selectedSize
              ? { ...item, quantity: item.quantity + 1 }
              : item
          ),
          isCartOpen: true,
          checkoutSuccess: false,
        };
      }
      return {
        cart: [...state.cart, { ...product, selectedSize, quantity: 1 }],
        isCartOpen: true,
        checkoutSuccess: false,
      };
    }),
  updateQuantity: (id, selectedSize, delta) =>
    set((state) => ({
      cart: state.cart
        .map((item) =>
          item.id === id && item.selectedSize === selectedSize
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0),
    })),
  removeFromCart: (id, selectedSize) =>
    set((state) => ({
      cart: state.cart.filter(
        (item) => !(item.id === id && item.selectedSize === selectedSize)
      ),
    })),
  clearCart: () => set({ cart: [] }),
  toggleCart: (open) =>
    set((state) => ({
      isCartOpen: open !== undefined ? open : !state.isCartOpen,
      checkoutSuccess: open === false ? false : state.checkoutSuccess,
    })),
  setGuidedTour: (active) => set({ isGuidedTour: active }),
  toggleSound: () => set((state) => ({ soundEnabled: !state.soundEnabled })),
  setCustomGlb: (url, name = null) =>
    set({
      customGlbUrl: url,
      customGlbName: name,
      activeHotspotId: null,
    }),
  setCheckoutSuccess: (done) => set({ checkoutSuccess: done }),
}));
