import { useEffect, useRef } from 'react';
import { type ThreeEvent, useFrame } from '@react-three/fiber';
import { MeshReflectorMaterial, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { AISLE_WAYPOINTS, type ProductHotspot, useStore } from '../store/useStore';
import { playHotspotChime } from '../utils/sound';
import { GloveShowroom } from './GloveShowroom';
import { HotspotOverlay } from './HotspotOverlay';

const DEFAULT_GLB_URL = '/models/virtual_store_optimized.glb';

// Maps 3D mesh/group names inside the Main Arena GLB to product hotspot IDs
const MESH_TO_HOTSPOT: Record<string, string> = {
  RDX_Pro_Fight_Gloves_Mesh: 'rdx-pro-fight-gloves',
  RDX_Stealth_Headgear_Mesh: 'rdx-stealth-headgear',
  RDX_Apex_Training_Gloves_Mesh: 'rdx-apex-training-gloves',
  RDX_Kara_Shin_Guards_Mesh: 'rdx-kara-shin-guards',
  RDX_Apex_Hoodie_Mesh: 'rdx-pro-training-hoodie',
  RDX_Heavy_Bag_Left: 'rdx-heavy-punching-bag',
};

function findHotspotForObject(obj: THREE.Object3D | null): string | null {
  let curr: THREE.Object3D | null = obj;
  while (curr) {
    if (curr.name && MESH_TO_HOTSPOT[curr.name]) {
      return MESH_TO_HOTSPOT[curr.name];
    }
    curr = curr.parent;
  }
  return null;
}

function MainArenaGlb({ url }: { url: string }) {
  const { scene } = useGLTF(url);
  const bagLeftRef = useRef<THREE.Object3D | null>(null);
  const bagRightRef = useRef<THREE.Object3D | null>(null);

  const soundEnabled = useStore((s) => s.soundEnabled);
  const setActiveHotspot = useStore((s) => s.setActiveHotspot);
  const setGuidedTour = useStore((s) => s.setGuidedTour);

  useEffect(() => {
    const discoveredPositions: Record<string, [number, number, number]> = {};
    bagLeftRef.current = null;
    bagRightRef.current = null;

    scene.traverse((child: THREE.Object3D) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
        if (mat && 'envMapIntensity' in mat) {
          mat.envMapIntensity = mat.metalness > 0.4 ? 1.15 : 0.42;
          mat.needsUpdate = true;
        }
      }

      if (child.name === 'RDX_Heavy_Bag_Left') bagLeftRef.current = child;
      if (child.name === 'RDX_Heavy_Bag_Right') bagRightRef.current = child;

      if (child.name.startsWith('HOTSPOT_')) {
        const hotspotId = child.name.replace('HOTSPOT_', '');
        const worldPos = new THREE.Vector3();
        child.getWorldPosition(worldPos);
        discoveredPositions[hotspotId] = [
          Number(worldPos.x.toFixed(3)),
          Number(worldPos.y.toFixed(3)),
          Number(worldPos.z.toFixed(3)),
        ];
      }
    });

    const discoveredKeys = Object.keys(discoveredPositions);
    if (discoveredKeys.length > 0) {
      const { products, setProducts } = useStore.getState();
      const updated: ProductHotspot[] = products.map((p) =>
        p.room !== 'vault' && discoveredPositions[p.id]
          ? { ...p, position: discoveredPositions[p.id] }
          : p
      );
      setProducts(updated);
    }
  }, [scene]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (bagLeftRef.current) {
      bagLeftRef.current.rotation.z = Math.sin(t * 0.9) * 0.016;
      bagLeftRef.current.rotation.x = Math.cos(t * 0.7) * 0.01;
    }
    if (bagRightRef.current) {
      bagRightRef.current.rotation.z = Math.sin(t * 0.8 + 1.3) * 0.014;
    }
  });

  const handlePointerClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return;
    const hotspotId = findHotspotForObject(e.object);
    if (hotspotId) {
      e.stopPropagation();
      setGuidedTour(false);
      setActiveHotspot(hotspotId);
      playHotspotChime(soundEnabled);
    }
  };

  return (
    <primitive
      object={scene}
      onClick={handlePointerClick}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        if (findHotspotForObject(e.object)) {
          document.body.style.cursor = 'pointer';
        }
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    />
  );
}

useGLTF.preload(DEFAULT_GLB_URL);

export function StoreEnvironment() {
  const products = useStore((s) => s.products);
  const customGlbUrl = useStore((s) => s.customGlbUrl);
  const currentWaypointIndex = useStore((s) => s.currentWaypointIndex);
  const activeHotspotId = useStore((s) => s.activeHotspotId);

  const activeProduct = activeHotspotId ? products.find((p) => p.id === activeHotspotId) : null;
  const activeRoom =
    activeProduct?.room || AISLE_WAYPOINTS[currentWaypointIndex]?.room || 'arena';

  const visibleHotspots = customGlbUrl
    ? products
    : products.filter((p) => (p.room || 'arena') === activeRoom);

  if (customGlbUrl) {
    return (
      <group>
        <MainArenaGlb url={customGlbUrl} />
        {visibleHotspots.map((product) => (
          <HotspotOverlay key={product.id} product={product} />
        ))}
      </group>
    );
  }

  return (
    <group>
      {/* Unified Main Arena + Interactive Doorway & Signature Glove Room */}
      <MainArenaGlb url={DEFAULT_GLB_URL} />
      <GloveShowroom />

      {/* Subtle Main Arena concrete floor sheen */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, -0.5]}>
        <planeGeometry args={[10.8, 21]} />
        <MeshReflectorMaterial
          blur={[360, 110]}
          resolution={256}
          mixBlur={0.95}
          mixStrength={12}
          roughness={0.62}
          depthScale={1.0}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.4}
          color="#262b34"
          metalness={0.15}
          mirror={0.18}
          transparent
          opacity={0.14}
        />
      </mesh>

      {visibleHotspots.map((product) => (
        <HotspotOverlay key={product.id} product={product} />
      ))}
    </group>
  );
}
