import { useRef } from 'react';
import { Html } from '@react-three/drei';
import { type ProductHotspot, useStore } from '../store/useStore';
import { playHotspotChime } from '../utils/sound';

interface HotspotOverlayProps {
  product: ProductHotspot;
}

const RETICLE_Z_RANGE: [number, number] = [30, 10];

export function HotspotOverlay({ product }: HotspotOverlayProps) {
  const activeHotspotId = useStore((s) => s.activeHotspotId);
  const hoveredHotspotId = useStore((s) => s.hoveredHotspotId);
  const setActiveHotspot = useStore((s) => s.setActiveHotspot);
  const setHoveredHotspot = useStore((s) => s.setHoveredHotspot);
  const setGuidedTour = useStore((s) => s.setGuidedTour);
  const soundEnabled = useStore((s) => s.soundEnabled);

  const btnHovered = useRef(false);
  const meshHovered = useRef(false);

  const isActive = activeHotspotId === product.id;
  const isHovered = hoveredHotspotId === product.id;
  const isVaultGlove = product.room === 'vault';

  const syncHover = () => {
    if (btnHovered.current || meshHovered.current) {
      setHoveredHotspot(product.id);
    } else if (useStore.getState().hoveredHotspotId === product.id) {
      setHoveredHotspot(null);
    }
  };

  const activateHotspot = () => {
    setGuidedTour(false);
    const next = isActive ? null : product.id;
    setActiveHotspot(next);
    if (next) {
      playHotspotChime(soundEnabled);
    }
  };

  const pos: [number, number, number] = isVaultGlove
    ? [product.position[0] - 0.27, product.position[1] - 0.22, product.position[2] + 0.17]
    : product.position;

  return (
    <group position={pos}>
      <mesh
        onPointerDown={(e) => {
          e.stopPropagation();
        }}
        onClick={(e) => {
          if (e.delta > 6) return;
          e.stopPropagation();
          activateHotspot();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          meshHovered.current = true;
          syncHover();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          meshHovered.current = false;
          syncHover();
          document.body.style.cursor = 'auto';
        }}
      >
        <sphereGeometry args={[0.2, 12, 12]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {!isActive && (
        <Html center zIndexRange={RETICLE_Z_RANGE}>
          <div className="relative h-10 w-10 select-none">
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onPointerUp={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                activateHotspot();
              }}
              onMouseEnter={() => {
                btnHovered.current = true;
                syncHover();
              }}
              onMouseLeave={() => {
                btnHovered.current = false;
                syncHover();
              }}
              aria-label={`Inspect ${product.name}`}
              className="group flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-transparent focus:outline-none"
            >
              <span className="relative flex h-7 w-7 items-center justify-center rounded-full border border-white/80 bg-neutral-950/50 shadow-[0_0_12px_rgba(0,0,0,0.45)] backdrop-blur-md transition-transform duration-200 group-hover:scale-110 group-hover:border-amber-300 group-hover:bg-amber-500/25">
                <span className="pointer-events-none relative h-1.5 w-1.5 rounded-full bg-white/95" />
              </span>
            </button>

            {isHovered && (
              <div className="pointer-events-none absolute top-1/2 left-full z-50 ml-2 -translate-y-1/2 whitespace-nowrap rounded-lg border border-white/20 bg-neutral-950/90 px-3 py-1.5 text-left shadow-xl backdrop-blur-xl">
                <div className="text-[10px] font-bold tracking-widest text-amber-300/90 uppercase">
                  {product.category}
                </div>
                <div className="text-xs font-bold text-white">
                  {product.name} · <span className="text-amber-300">{product.price}</span>
                </div>
              </div>
            )}
          </div>
        </Html>
      )}
    </group>
  );
}
