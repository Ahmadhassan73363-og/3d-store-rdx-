import { useEffect } from 'react';
import { useProgress } from '@react-three/drei';
import { CanvasContainer } from './components/CanvasContainer';
import { ProductDetailCard } from './components/ProductDetailCard';
import { StoreHUD } from './components/StoreHUD';
import { type ProductHotspot, useStore } from './store/useStore';

function ShowroomLoader() {
  const { active, progress } = useProgress();
  if (!active) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center bg-neutral-950/90 backdrop-blur-md">
      <div className="rounded-xl bg-red-600 px-3 py-1 text-xs font-black tracking-widest uppercase text-white">
        RDX
      </div>
      <p className="mt-3 text-xs font-bold tracking-widest uppercase text-neutral-200">
        Loading 3D Showroom ({Math.round(progress)}%)
      </p>
      <div className="mt-3 h-1.5 w-48 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full bg-red-600 transition-all duration-200"
          style={{ width: `${Math.min(100, Math.max(8, progress))}%` }}
        />
      </div>
    </div>
  );
}

interface HotspotManifestItem {
  id: string;
  name: string;
  category?: string;
  colorway?: string;
  room?: 'arena' | 'vault';
  price: string;
  numericPrice?: number;
  rating?: number;
  reviews?: number;
  specs: string;
  features?: string[];
  sizes?: string[];
  defaultSize?: string;
  threePosition: [number, number, number];
  cameraOffset?: [number, number, number];
  waypointIndex?: number;
}

export default function App() {
  const setProducts = useStore((s) => s.setProducts);

  // Sync product catalog from public/data/hotspots.json
  useEffect(() => {
    fetch('/data/hotspots.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: HotspotManifestItem[] | null) => {
        if (!Array.isArray(data) || data.length === 0) return;
        const normalized: ProductHotspot[] = data.map((item) => ({
          id: item.id,
          name: item.name,
          category: item.category || 'GEAR',
          colorway: item.colorway,
          room: item.room || (item.colorway ? 'vault' : 'arena'),
          price: item.price,
          numericPrice: item.numericPrice ?? (Number(item.price.replace(/[^0-9.]/g, '')) || 0),
          rating: item.rating ?? 4.8,
          reviews: item.reviews ?? 50,
          specs: item.specs,
          features: item.features ?? [item.specs],
          sizes: item.sizes ?? ['Standard'],
          defaultSize: item.defaultSize ?? item.sizes?.[0] ?? 'Standard',
          position: item.threePosition,
          cameraOffset: item.cameraOffset,
          waypointIndex: item.waypointIndex,
        }));
        setProducts(normalized);
      })
      .catch(() => {
        // Fallback to DEFAULT_PRODUCTS already loaded in Zustand
      });
  }, [setProducts]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-neutral-950">
      <CanvasContainer />
      <ProductDetailCard />
      <StoreHUD />
      <ShowroomLoader />
    </main>
  );
}
