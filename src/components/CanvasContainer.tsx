import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { Bloom, EffectComposer, N8AO } from '@react-three/postprocessing';
import * as THREE from 'three';
import { useStore } from '../store/useStore';
import { CameraRig } from './CameraRig';
import { StoreEnvironment } from './StoreEnvironment';

export function CanvasContainer() {
  const setActiveHotspot = useStore((s) => s.setActiveHotspot);
  const setGuidedTour = useStore((s) => s.setGuidedTour);

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      gl={{
        antialias: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 0.92,
      }}
      camera={{ position: [0, 1.7, 8.4], fov: 62, near: 0.1, far: 100 }}
      onPointerMissed={() => {
        setActiveHotspot(null);
        setGuidedTour(false);
      }}
    >
      <color attach="background" args={['#1a4978']} />
      <fog attach="fog" args={['#1d4f82', 22, 46]} />

      {/* Calibrated Realistic Retail Lighting (No White Blowout) */}
      <ambientLight intensity={0.42} />
      <hemisphereLight args={['#e2e8f0', '#334155', 0.48]} />
      <directionalLight
        position={[3.5, 9.5, 6.5]}
        intensity={1.15}
        color="#fffaf2"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.0004}
        shadow-camera-near={0.5}
        shadow-camera-far={28}
        shadow-camera-left={-7.5}
        shadow-camera-right={7.5}
        shadow-camera-top={11}
        shadow-camera-bottom={-11}
      />

      {/* Focused Showroom Aisle Pools */}
      <pointLight position={[0, 4.1, 5.5]} intensity={2.4} distance={13} decay={2} color="#fff7ed" />
      <pointLight position={[0, 4.1, 1.5]} intensity={2.4} distance={13} decay={2} color="#fff7ed" />
      <pointLight position={[0, 4.1, -2.5]} intensity={2.4} distance={13} decay={2} color="#fff7ed" />
      <pointLight position={[0, 4.1, -6.8]} intensity={3.0} distance={14} decay={2} color="#f8fafc" />
      <pointLight position={[-3.4, 2.3, 4.4]} intensity={2.0} distance={7} decay={2} color="#fef3c7" />
      <pointLight position={[3.6, 2.3, 4.2]} intensity={2.0} distance={7} decay={2} color="#f8fafc" />

      {/* Controlled Studio Reflection Environment */}
      <Environment resolution={256}>
        <Lightformer
          form="rect"
          intensity={1.15}
          position={[0, 4.5, 0]}
          scale={[3.2, 18, 1]}
          rotation={[Math.PI / 2, 0, 0]}
          color="#f8fafc"
        />
        <Lightformer
          form="rect"
          intensity={0.9}
          color="#2563eb"
          position={[-5.4, 2.4, 0]}
          scale={[2, 18, 1]}
          rotation={[0, Math.PI / 2, 0]}
        />
        <Lightformer
          form="rect"
          intensity={0.9}
          color="#2563eb"
          position={[5.4, 2.4, 0]}
          scale={[2, 18, 1]}
          rotation={[0, -Math.PI / 2, 0]}
        />
      </Environment>

      <Suspense fallback={null}>
        <StoreEnvironment />
      </Suspense>

      <CameraRig />

      {/* Grounding Contact AO + Subtle Controlled Bloom */}
      <EffectComposer multisampling={0}>
        <N8AO aoRadius={0.65} intensity={1.85} distanceFalloff={1.0} quality="medium" />
        <Bloom mipmapBlur luminanceThreshold={1.25} intensity={0.18} />
      </EffectComposer>
    </Canvas>
  );
}
