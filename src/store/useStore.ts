import { create } from 'zustand';

export interface ProductHotspot {
  id: string;
  name: string;
  category: string;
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
    label: 'ENTRANCE',
    subtitle: 'Sport Lines Showroom',
    position: [0, 1.7, 8.4],
    target: [0, 1.55, -2.5],
  },
  {
    id: 'boxing',
    label: 'BOXING',
    subtitle: 'Pro Fight Gloves & Apparel',
    position: [0.15, 1.62, 4.85],
    target: [-1.75, 1.48, 3.25],
  },
  {
    id: 'mma',
    label: 'MMA GEAR',
    subtitle: 'Stealth Headgear',
    position: [-0.15, 1.62, 2.4],
    target: [1.75, 1.48, 0.85],
  },
  {
    id: 'training',
    label: 'TRAINING',
    subtitle: 'Apex Training Series',
    position: [0.15, 1.62, -0.35],
    target: [-1.75, 1.48, -1.85],
  },
  {
    id: 'apparel',
    label: 'PROTECTION',
    subtitle: 'Kara Shin Guards',
    position: [-0.15, 1.62, -2.35],
    target: [1.75, 1.42, -3.85],
  },
  {
    id: 'bags',
    label: 'HEAVY BAGS',
    subtitle: 'Bags & Pro Ring',
    position: [0, 1.65, -5.1],
    target: [0, 1.45, -8.6],
  },
];

export const DEFAULT_PRODUCTS: ProductHotspot[] = [
  {
    id: 'rdx-pro-fight-gloves',
    name: 'RDX PRO FIGHT GLOVES',
    category: 'BOXING',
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
    position: [1.55, 1.54, 0.85],
    cameraOffset: [-1.35, 0.05, 0.75],
    waypointIndex: 2,
  },
  {
    id: 'rdx-apex-training-gloves',
    name: 'RDX APEX TRAINING GLOVES',
    category: 'TRAINING',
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
    waypointIndex: 3,
  },
  {
    id: 'rdx-kara-shin-guards',
    name: 'RDX KARA SHIN GUARDS',
    category: 'PROTECTION',
    price: '$59.99',
    numericPrice: 59.99,
    rating: 4.8,
    reviews: 96,
    specs: 'Maya Hide Leather | Supremo-Shock Foam | Dual Strap Security',
    features: [
      'Contoured Anatomically Curved Shell',
      'Supremo-Shock Foam Padding',
      'QD-1 Sweat-Wicking Inner Lining',
    ],
    sizes: ['S', 'M', 'L', 'XL'],
    defaultSize: 'M',
    position: [1.55, 1.42, -3.85],
    cameraOffset: [-1.35, 0.08, 0.75],
    waypointIndex: 4,
  },
  {
    id: 'rdx-pro-training-hoodie',
    name: 'RDX APEX TECH HOODIE',
    category: 'APPAREL',
    price: '$54.99',
    numericPrice: 54.99,
    rating: 4.7,
    reviews: 64,
    specs: '4-Way Stretch Fleece | Moisture-Wicking | Athletic Tapered Cut',
    features: [
      '4-Way Stretch Performance Blend',
      'Breathable Underarm Gussets',
      'Zippered Training Pockets',
    ],
    sizes: ['S', 'M', 'L', 'XL'],
    defaultSize: 'L',
    position: [-3.1, 1.32, 4.75],
    cameraOffset: [1.65, 0.15, 1.15],
    waypointIndex: 1,
  },
  {
    id: 'rdx-heavy-punching-bag',
    name: 'RDX KARA HEAVY BAG 5FT',
    category: 'HEAVY BAGS',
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
    waypointIndex: 5,
  },
];

interface VirtualStoreState {
  products: ProductHotspot[];
  activeHotspotId: string | null;
  hoveredHotspotId: string | null;
  currentWaypointIndex: number;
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
  cart: [],
  isCartOpen: false,
  isGuidedTour: false,
  soundEnabled: true,
  customGlbUrl: null,
  customGlbName: null,
  checkoutSuccess: false,

  setProducts: (products) => set({ products }),
  setActiveHotspot: (id) => set({ activeHotspotId: id }),
  setHoveredHotspot: (id) => set({ hoveredHotspotId: id }),
  setWaypointIndex: (index) =>
    set({
      currentWaypointIndex: index,
      activeHotspotId: null,
    }),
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
