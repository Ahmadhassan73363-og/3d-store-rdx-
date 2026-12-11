import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { Bloom, EffectComposer, N8AO, Vignette } from '@react-three/postprocessing';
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
        toneMappingExposure: 0.94,
      }}
      camera={{ position: [0, 1.72, 8.2], fov: 56, near: 0.05, far: 80 }}
      onPointerMissed={() => {
        setActiveHotspot(null);
        setGuidedTour(false);
      }}
    >
      <color attach="background" args={['#142942']} />
      <fog attach="fog" args={['#162a42', 18, 42]} />

      {/* Main Arena + Unified Studio Lighting */}
      <ambientLight intensity={0.44} color="#dcd6cc" />
      <hemisphereLight args={['#e2e8f0', '#2c251e', 0.56]} />
      <directionalLight
        position={[3.5, 9.5, 6.5]}
        intensity={1.1}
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

      {/* Main Arena Semi-Circle Vault Studio Lighting */}
      <pointLight position={[0, 5.4, 6.0]} intensity={4.2} distance={16} decay={1.8} color="#fff9f0" />
      <pointLight position={[0, 5.4, 2.0]} intensity={4.2} distance={16} decay={1.8} color="#fff9f0" />
      <pointLight position={[0, 5.4, -2.0]} intensity={4.2} distance={16} decay={1.8} color="#fff9f0" />
      <pointLight position={[0, 5.4, -6.4]} intensity={4.8} distance={16} decay={1.8} color="#f8fafc" />

      {/* Soft Studio Reflections for Leather & Brushed Metal */}
      <Environment resolution={256}>
        <Lightformer
          form="rect"
          intensity={1.5}
          position={[0, 4.2, 0]}
          scale={[4.5, 16, 1]}
          rotation={[Math.PI / 2, 0, 0]}
          color="#fff4e2"
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          position={[9.5, 3.8, 0]}
          scale={[6, 6, 1]}
          rotation={[Math.PI / 2, 0, 0]}
          color="#fff3de"
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          position={[-4.5, 2.2, 0]}
          scale={[1.8, 12, 1]}
          rotation={[0, Math.PI / 2, 0]}
          color="#ffd8a8"
        />
        <Lightformer
          form="rect"
          intensity={1.2}
          position={[13.6, 2.2, 0]}
          scale={[1.8, 8, 1]}
          rotation={[0, -Math.PI / 2, 0]}
          color="#bcd3f2"
        />
      </Environment>

      <Suspense fallback={null}>
        <StoreEnvironment />
      </Suspense>

      <CameraRig />

      <EffectComposer multisampling={0}>
        <N8AO aoRadius={0.5} intensity={1.65} distanceFalloff={0.95} quality="medium" />
        <Bloom mipmapBlur luminanceThreshold={1.45} intensity={0.14} />
        <Vignette eskil={false} offset={0.16} darkness={0.42} />
      </EffectComposer>
    </Canvas>
  );
}
