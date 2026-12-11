import { Html } from '@react-three/drei';
import { type ProductHotspot, useStore } from '../store/useStore';
import { playHotspotChime } from '../utils/sound';

interface HotspotOverlayProps {
  product: ProductHotspot;
}

export function HotspotOverlay({ product }: HotspotOverlayProps) {
  const activeHotspotId = useStore((s) => s.activeHotspotId);
  const hoveredHotspotId = useStore((s) => s.hoveredHotspotId);
  const setActiveHotspot = useStore((s) => s.setActiveHotspot);
  const setHoveredHotspot = useStore((s) => s.setHoveredHotspot);
  const setGuidedTour = useStore((s) => s.setGuidedTour);
  const soundEnabled = useStore((s) => s.soundEnabled);

  const isActive = activeHotspotId === product.id;
  const isHovered = hoveredHotspotId === product.id;

  const activateHotspot = () => {
    setGuidedTour(false);
    const next = isActive ? null : product.id;
    setActiveHotspot(next);
    if (next) {
      playHotspotChime(soundEnabled);
    }
  };

  return (
    <group position={product.position}>
      {/* Generous invisible 3D raycast hit sphere so clicking directly on the product area always works */}
      <mesh
        onPointerDown={(e) => {
          e.stopPropagation();
        }}
        onClick={(e) => {
          e.stopPropagation();
          activateHotspot();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHoveredHotspot(product.id);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHoveredHotspot(null);
          document.body.style.cursor = 'auto';
        }}
      >
        <sphereGeometry args={[0.34, 12, 12]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Fixed-size screen-space reticle (never shrinks too small or shifts scale during camera glide) */}
      <Html center zIndexRange={[30, 10]}>
        <div
          className="relative flex items-center select-none"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              activateHotspot();
            }}
            onMouseEnter={() => setHoveredHotspot(product.id)}
            onMouseLeave={() => setHoveredHotspot(null)}
            aria-label={`Inspect ${product.name}`}
            className={`group relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-2 transition-all duration-200 backdrop-blur-md ${
              isActive
                ? 'scale-110 border-red-500 bg-red-600/45 shadow-[0_0_26px_rgba(239,68,68,0.9)]'
                : 'border-white/95 bg-neutral-950/35 shadow-[0_0_22px_rgba(255,255,255,0.65)] hover:scale-120 hover:border-red-400 hover:bg-red-600/35'
            }`}
          >
            <span
              className={`animate-hotspot-pulse pointer-events-none absolute inline-flex h-full w-full rounded-full ${
                isActive ? 'bg-red-500/65' : 'bg-white/60'
              }`}
            />
            <span
              className={`pointer-events-none relative h-3 w-3 rounded-full transition-colors ${
                isActive ? 'bg-red-400' : 'bg-white'
              }`}
            />
          </button>

          {/* Compact Hover Pill Preview */}
          {!isActive && isHovered && (
            <div className="pointer-events-none ml-3 whitespace-nowrap rounded-xl border border-white/25 bg-neutral-950/85 px-3 py-1.5 text-left shadow-xl backdrop-blur-xl">
              <div className="text-[10px] font-bold tracking-widest text-red-400 uppercase">
                {product.category}
              </div>
              <div className="text-xs font-bold text-white">
                {product.name} · <span className="text-red-400">{product.price}</span>
              </div>
            </div>
          )}
        </div>
      </Html>
    </group>
  );
}
