import { useState } from 'react';
import { Check, ShoppingBag, Star, X } from 'lucide-react';
import { type ProductHotspot, useStore } from '../store/useStore';
import { playCartAddChime } from '../utils/sound';

function ProductCardContent({ product }: { product: ProductHotspot }) {
  const setActiveHotspot = useStore((s) => s.setActiveHotspot);
  const addToCart = useStore((s) => s.addToCart);
  const soundEnabled = useStore((s) => s.soundEnabled);

  const [selectedSize, setSelectedSize] = useState(
    product.defaultSize || product.sizes[0] || 'Standard'
  );
  const [justAdded, setJustAdded] = useState(false);

  const handleAdd = () => {
    addToCart(product, selectedSize);
    playCartAddChime(soundEnabled);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <div className="pointer-events-none fixed inset-x-4 bottom-24 z-40 flex justify-center md:inset-x-auto md:right-8 md:top-1/2 md:bottom-auto md:-translate-y-1/2 md:justify-end">
      <div
        role="dialog"
        aria-label={product.name}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="pointer-events-auto w-full max-w-[350px] rounded-2xl border border-white/25 bg-neutral-950/80 p-5 text-left text-white shadow-[0_24px_60px_rgba(0,0,0,0.65)] backdrop-blur-2xl"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="inline-block rounded-md border border-red-500/35 bg-red-600/25 px-2 py-0.5 text-[10px] font-bold tracking-widest text-red-400 uppercase">
              {product.category}
            </span>
            <h3 className="mt-1.5 text-base font-extrabold tracking-wide uppercase text-white">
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
        <div className="mt-3 flex items-baseline justify-between">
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
        <ul className="mt-3 space-y-1.5 border-t border-white/15 pt-3 text-xs text-neutral-200">
          {product.features.map((feat, idx) => (
            <li key={idx} className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" />
              <span>{feat}</span>
            </li>
          ))}
        </ul>

        {/* Size / Variant Selector */}
        {product.sizes.length > 0 && (
          <div className="mt-4">
            <div className="mb-1.5 text-[10px] font-semibold tracking-wider text-neutral-400 uppercase">
              Select Variant
            </div>
            <div className="flex flex-wrap gap-1.5">
              {product.sizes.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setSelectedSize(size)}
                  className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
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
          className={`mt-4 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl py-3 text-xs font-bold tracking-widest uppercase text-white shadow-lg transition active:scale-[0.98] ${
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
    </div>
  );
}

export function ProductDetailCard() {
  const activeHotspotId = useStore((s) => s.activeHotspotId);
  const products = useStore((s) => s.products);
  const product = products.find((p) => p.id === activeHotspotId) || null;

  if (!product) return null;
  return <ProductCardContent key={product.id} product={product} />;
}
