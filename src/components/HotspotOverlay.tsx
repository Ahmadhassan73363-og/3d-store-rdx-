import { useState } from 'react';
import { Html } from '@react-three/drei';
import { Check, ShoppingBag, Star, X } from 'lucide-react';
import { type ProductHotspot, useStore } from '../store/useStore';
import { playCartAddChime, playHotspotChime } from '../utils/sound';

interface HotspotOverlayProps {
  product: ProductHotspot;
}

export function HotspotOverlay({ product }: HotspotOverlayProps) {
  const activeHotspotId = useStore((s) => s.activeHotspotId);
  const hoveredHotspotId = useStore((s) => s.hoveredHotspotId);
  const setActiveHotspot = useStore((s) => s.setActiveHotspot);
  const setHoveredHotspot = useStore((s) => s.setHoveredHotspot);
  const setGuidedTour = useStore((s) => s.setGuidedTour);
  const addToCart = useStore((s) => s.addToCart);
  const soundEnabled = useStore((s) => s.soundEnabled);

  const [selectedSize, setSelectedSize] = useState(
    product.defaultSize || product.sizes[0] || 'Standard'
  );
  const [justAdded, setJustAdded] = useState(false);

  const isActive = activeHotspotId === product.id;
  const isHovered = hoveredHotspotId === product.id;

  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    setGuidedTour(false);
    const next = isActive ? null : product.id;
    setActiveHotspot(next);
    if (next) {
      playHotspotChime(soundEnabled);
    }
  };

  const handleAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    addToCart(product, selectedSize);
    playCartAddChime(soundEnabled);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <group position={product.position}>
      <Html
        center
        distanceFactor={3.4}
        zIndexRange={isActive ? [200, 100] : [50, 0]}
      >
        <div className="relative flex items-center select-none">
          {/* Glowing Pulsing Reticle */}
          <button
            type="button"
            onClick={handleToggle}
            onMouseEnter={() => setHoveredHotspot(product.id)}
            onMouseLeave={() => setHoveredHotspot(null)}
            aria-label={`Inspect ${product.name}`}
            className={`group relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border-2 transition-all duration-300 backdrop-blur-md ${
              isActive
                ? 'scale-110 border-red-500 bg-red-600/35 shadow-[0_0_26px_rgba(239,68,68,0.8)]'
                : 'border-white/95 bg-white/20 shadow-[0_0_22px_rgba(255,255,255,0.55)] hover:scale-125 hover:border-red-400 hover:bg-red-500/25'
            }`}
          >
            <span
              className={`animate-hotspot-pulse absolute inline-flex h-full w-full rounded-full ${
                isActive ? 'bg-red-500/60' : 'bg-white/60'
              }`}
            />
            <span
              className={`relative h-3 w-3 rounded-full transition-colors ${
                isActive ? 'bg-red-400' : 'bg-white'
              }`}
            />
          </button>

          {/* Compact Hover Pill Preview */}
          {!isActive && isHovered && (
            <div className="pointer-events-none ml-3 whitespace-nowrap rounded-xl border border-white/25 bg-neutral-950/80 px-3 py-1.5 text-left shadow-xl backdrop-blur-xl">
              <div className="text-[10px] font-bold tracking-widest text-red-400 uppercase">
                {product.category}
              </div>
              <div className="text-xs font-bold text-white">
                {product.name} · <span className="text-red-400">{product.price}</span>
              </div>
            </div>
          )}

          {/* Frosted Glass Product Card */}
          {isActive && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="ml-4 w-[320px] rounded-2xl border border-white/25 bg-neutral-900/75 p-5 text-left text-white shadow-[0_24px_60px_rgba(0,0,0,0.65)] backdrop-blur-xl transition-all duration-200"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-block rounded-md bg-red-600/25 px-2 py-0.5 text-[10px] font-bold tracking-widest text-red-400 uppercase border border-red-500/30">
                    {product.category}
                  </span>
                  <h3 className="mt-1.5 text-sm font-extrabold tracking-wide uppercase text-white">
                    {product.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveHotspot(null)}
                  className="cursor-pointer rounded-lg p-1.5 text-neutral-400 transition hover:bg-white/10 hover:text-white"
                  aria-label="Close product card"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Price & Rating Row */}
              <div className="mt-2.5 flex items-baseline justify-between">
                <div className="text-2xl font-black tracking-tight text-white">
                  {product.price}
                </div>
                <div className="flex items-center gap-1.5 text-xs">
                  <div className="flex items-center text-amber-400">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <span className="font-semibold text-neutral-200">{product.rating}</span>
                  <span className="text-neutral-400">({product.reviews})</span>
                </div>
              </div>

              {/* Bullet Specs */}
              <ul className="mt-3 space-y-1 border-t border-white/15 pt-3 text-xs text-neutral-200">
                {product.features.map((feat, idx) => (
                  <li key={idx} className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-red-500 shrink-0" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>

              {/* Size / Variant Selector */}
              {product.sizes.length > 0 && (
                <div className="mt-3.5">
                  <div className="mb-1.5 text-[10px] font-semibold tracking-wider text-neutral-400 uppercase">
                    Select Variant
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {product.sizes.map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setSelectedSize(size)}
                        className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                          selectedSize === size
                            ? 'bg-white text-neutral-950 shadow'
                            : 'border border-white/15 bg-white/5 text-neutral-300 hover:bg-white/15 hover:text-white'
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Add to Cart CTA */}
              <button
                type="button"
                onClick={handleAdd}
                className={`mt-4 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold tracking-widest uppercase text-white shadow-lg transition active:scale-[0.98] ${
                  justAdded
                    ? 'bg-emerald-600 shadow-emerald-600/30'
                    : 'bg-red-600 shadow-red-600/35 hover:bg-red-500'
                }`}
              >
                {justAdded ? (
                  <>
                    <Check className="h-4 w-4" />
                    Added to Gear Bag
                  </>
                ) : (
                  <>
                    <ShoppingBag className="h-4 w-4" />
                    Add to Cart
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </Html>
    </group>
  );
}
