import { useEffect, useMemo, useRef } from 'react';
import { type ThreeEvent, useFrame } from '@react-three/fiber';
import { Html, MeshReflectorMaterial, RoundedBox, useGLTF, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DoorOpen } from 'lucide-react';
import {
  GLOVE_COLORWAYS,
  GLOVE_ROOM_SHELF_X,
  GLOVE_ROOM_WALL_X,
  type GloveColorway,
} from '../data/gloveColorways';
import { useStore } from '../store/useStore';
import { playHotspotChime } from '../utils/sound';
import {
  makeBrandTexture,
  makeConcreteTexture,
  makeLabelTexture,
  makeWoodTexture,
} from './showroomTextures';

const GLOVE_URL = '/models/glove-v2.glb';
const GLOVE_HEIGHT = 0.52;
const SHELF_LENGTH = 4.04;
const DOOR_Z_RANGE: [number, number] = [30, 10];

interface LeatherMaps {
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}

function makeDoorHeaderTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#12100e';
  ctx.fillRect(0, 0, 1024, 256);

  ctx.strokeStyle = 'rgba(216, 178, 108, 0.78)';
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, 996, 228);

  ctx.fillStyle = '#d8b575';
  ctx.font = '800 56px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RDX SIGNATURE GLOVE ROOM', 512, 102);

  ctx.fillStyle = '#d4d4d8';
  ctx.font = '600 28px "Segoe UI", Arial, sans-serif';
  ctx.fillText('5 LIMITED EDITION PRO COLORWAYS  ·  360° STUDIO', 512, 178);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function ensureBoxUVs(geometry: THREE.BufferGeometry, uvScale: number) {
  if (geometry.getAttribute('uv')) return;
  const pos = geometry.getAttribute('position');
  const norm = geometry.getAttribute('normal');
  if (!pos || !norm) return;

  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i) * uvScale;
    const y = pos.getY(i) * uvScale;
    const z = pos.getZ(i) * uvScale;
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));

    if (nx >= ny && nx >= nz) {
      uvs[i * 2] = z;
      uvs[i * 2 + 1] = y;
    } else if (ny >= nx && ny >= nz) {
      uvs[i * 2] = x;
      uvs[i * 2 + 1] = z;
    } else {
      uvs[i * 2] = x;
      uvs[i * 2 + 1] = y;
    }
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

function physicalLeather(
  color: string,
  roughness: number,
  clearcoat: number,
  maps: LeatherMaps,
  normalStrength = 0.65
) {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(color),
    roughness,
    roughnessMap: maps.roughnessMap,
    normalMap: maps.normalMap,
    normalScale: new THREE.Vector2(normalStrength, normalStrength),
    metalness: 0.02,
    clearcoat,
    clearcoatRoughness: 0.48,
    sheen: 0.22,
    sheenRoughness: 0.85,
    sheenColor: new THREE.Color('#fff4df'),
    envMapIntensity: 0.72,
    side: THREE.DoubleSide,
  });
}

function buildVariantMaterials(variant: GloveColorway, maps: LeatherMaps) {
  const shell = physicalLeather(variant.primary, 0.78, 0.22, maps, 0.72);
  const panel = physicalLeather(variant.secondary, 0.82, 0.16, maps, 0.66);
  const trim = physicalLeather(variant.trim, 0.9, 0.06, maps, 0.5);
  const lining = physicalLeather(variant.lining, 0.96, 0.02, maps, 0.32);
  const strap = physicalLeather('#191715', 0.9, 0.04, maps, 0.48);
  const velcro = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#141312'),
    roughness: 0.95,
    metalness: 0.02,
    normalMap: maps.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    side: THREE.DoubleSide,
  });
  const ribbon = new THREE.MeshStandardMaterial({
    color: new THREE.Color(variant.trim),
    roughness: 0.55,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });

  const logo = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(variant.accent),
    roughness: 0.26,
    metalness: 0.58,
    clearcoat: 0.45,
    clearcoatRoughness: 0.3,
    envMapIntensity: 1.25,
    side: THREE.DoubleSide,
  });

  const stitch = new THREE.MeshStandardMaterial({
    color: new THREE.Color(variant.accent),
    roughness: 0.75,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    side: THREE.DoubleSide,
  });

  const darkStitch = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1c1814'),
    roughness: 0.85,
    metalness: 0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    side: THREE.DoubleSide,
  });

  return { shell, panel, trim, lining, strap, velcro, ribbon, logo, stitch, darkStitch };
}

function createGloveRoot(template: THREE.Object3D, variant: GloveColorway, maps: LeatherMaps) {
  const root = template.clone(true);
  const mats = buildVariantMaterials(variant, maps);

  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    const source = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as
      | THREE.Material
      | undefined;
    const name = source?.name ?? '';

    let next: THREE.Material;
    if (name === 'Mat_Logo1') next = mats.logo;
    else if (name === 'Mat_Red_Stitches1') next = mats.stitch;
    else if (name === 'Mat_Black_Stitches1') next = mats.darkStitch;
    else if (name === 'Mat_Skin_Front1') next = mats.lining;
    else if (name === 'Mat_Strap_Inside1') next = mats.strap;
    else if (name === 'Mat_Hard_Velcro1') next = mats.velcro;
    else if (name === 'Mat_Ribbon1') next = mats.ribbon;
    else if (name === 'Mat_PipeFoam1') next = mats.panel;
    else if (name === 'blinn2') next = mats.shell;
    else if (name === 'blinn3' || name === 'blinn1') next = mats.panel;
    else next = mats.trim;

    mesh.material = next;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = true;
  });

  return root;
}

function Glove({ variant, leatherMaps }: { variant: GloveColorway; leatherMaps: LeatherMaps }) {
  const { scene } = useGLTF(GLOVE_URL);
  const spinGroupRef = useRef<THREE.Group>(null);
  const dragState = useRef<{ active: boolean; lastX: number; moved: number }>({
    active: false,
    lastX: 0,
    moved: 0,
  });

  const activeHotspotId = useStore((s) => s.activeHotspotId);
  const setActiveHotspot = useStore((s) => s.setActiveHotspot);
  const setGuidedTour = useStore((s) => s.setGuidedTour);
  const soundEnabled = useStore((s) => s.soundEnabled);

  const isActive = activeHotspotId === variant.id;

  const template = useMemo(() => {
    const preBox = new THREE.Box3().setFromObject(scene);
    const preSize = preBox.getSize(new THREE.Vector3());
    const uvScale = 1.0 / Math.max(preSize.z, 1);

    const clonedScene = scene.clone(true);
    clonedScene.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;

      const source = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as
        | THREE.Material
        | undefined;
      const matName = source?.name ?? '';
      const isStitch = matName === 'Mat_Red_Stitches1' || matName === 'Mat_Black_Stitches1';

      // Weld non-indexed vertices on leather panels so curved surfaces shade butter-smooth
      let geom = mesh.geometry;
      if (!isStitch && !geom.index) {
        geom = mergeVertices(geom, 1e-4);
      } else {
        geom = geom.clone();
      }
      geom.computeVertexNormals();
      ensureBoxUVs(geom, uvScale);
      mesh.geometry = geom;
    });

    const box = new THREE.Box3().setFromObject(clonedScene);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());

    const inner = new THREE.Group();
    clonedScene.position.set(-center.x, -center.y, -center.z);
    inner.add(clonedScene);

    // Rotate 180° around Y after upright X rotation so the sculpted knuckle/logo FRONT faces the shopper!
    const upright = new THREE.Group();
    upright.add(inner);
    upright.scale.setScalar(GLOVE_HEIGHT / size.z);
    upright.rotation.x = Math.PI / 2;

    const frontFacing = new THREE.Group();
    frontFacing.add(upright);
    frontFacing.rotation.y = Math.PI;
    return frontFacing;
  }, [scene]);

  const root = useMemo(
    () => createGloveRoot(template, variant, leatherMaps),
    [template, variant, leatherMaps]
  );

  // Smooth 360° turntable rotation when active (supports both Auto-Spin and interactive drag/slider)
  useFrame((_, delta) => {
    const group = spinGroupRef.current;
    if (!group) return;

    if (isActive) {
      const state = useStore.getState();
      if (state.isAutoSpin) {
        useStore.setState({
          gloveSpinAngle: state.gloveSpinAngle + delta * 0.72,
        });
      }
      const targetRot = variant.rotationY + useStore.getState().gloveSpinAngle;
      group.rotation.y = THREE.MathUtils.lerp(group.rotation.y, targetRot, Math.min(1, delta * 10));
      group.position.y = THREE.MathUtils.lerp(
        group.position.y,
        variant.position[1] + 0.05,
        Math.min(1, delta * 8)
      );
    } else {
      group.rotation.y = THREE.MathUtils.lerp(
        group.rotation.y,
        variant.rotationY,
        Math.min(1, delta * 8)
      );
      group.position.y = THREE.MathUtils.lerp(
        group.position.y,
        variant.position[1],
        Math.min(1, delta * 8)
      );
    }
  });

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (!isActive) return;
    e.stopPropagation();
    dragState.current = { active: true, lastX: e.clientX, moved: 0 };
  };

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!isActive || !dragState.current.active) return;
    e.stopPropagation();
    const dx = e.clientX - dragState.current.lastX;
    dragState.current.lastX = e.clientX;
    dragState.current.moved += Math.abs(dx);
    useStore.getState().addGloveSpinDelta(dx * 0.014);
  };

  const handlePointerUp = () => {
    dragState.current.active = false;
  };

  const onSelect = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 6 || dragState.current.moved > 8) return;
    setGuidedTour(false);
    setActiveHotspot(variant.id);
    playHotspotChime(soundEnabled);
  };

  return (
    <group
      ref={spinGroupRef}
      position={[variant.position[0], variant.position[1], variant.position[2]]}
      rotation={[0, variant.rotationY, 0]}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onClick={onSelect}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = isActive ? 'grab' : 'pointer';
      }}
      onPointerOut={() => {
        dragState.current.active = false;
        document.body.style.cursor = 'auto';
      }}
    >
      <primitive object={root} />
    </group>
  );
}

function TrackSpotFixture({
  position,
  target,
  color = '#ffd6a5',
  intensity = 8.5,
  castShadow = false,
  angle = 0.34,
}: {
  position: [number, number, number];
  target: [number, number, number];
  color?: string;
  intensity?: number;
  castShadow?: boolean;
  angle?: number;
}) {
  const targetObject = useMemo(() => new THREE.Object3D(), []);
  const aimQuaternion = useMemo(() => {
    const dir = new THREE.Vector3(
      target[0] - position[0],
      target[1] - position[1],
      target[2] - position[2]
    ).normalize();
    return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
  }, [position, target]);

  useEffect(() => {
    targetObject.position.set(...target);
    targetObject.updateMatrixWorld();
  }, [target, targetObject]);

  return (
    <>
      <primitive object={targetObject} position={target} />
      <spotLight
        position={position}
        target={targetObject}
        color={color}
        intensity={intensity}
        distance={10}
        decay={2}
        angle={angle}
        penumbra={0.84}
        castShadow={castShadow}
        shadow-mapSize-width={castShadow ? 1024 : 512}
        shadow-mapSize-height={castShadow ? 1024 : 512}
        shadow-bias={-0.0005}
        shadow-normalBias={0.018}
        shadow-camera-near={0.5}
        shadow-camera-far={10}
      />
      <group position={position} quaternion={aimQuaternion}>
        <mesh position={[0, 0.14, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 0.16, 10]} />
          <meshStandardMaterial color="#181715" roughness={0.45} metalness={0.7} />
        </mesh>
        <mesh>
          <cylinderGeometry args={[0.048, 0.052, 0.15, 16]} />
          <meshStandardMaterial color="#151412" roughness={0.4} metalness={0.75} />
        </mesh>
        <mesh position={[0, -0.076, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.042, 16]} />
          <meshBasicMaterial color={color} />
        </mesh>
      </group>
    </>
  );
}

/**
 * Architectural Glass & Steel Double Doorway bridging Main Arena (X = 5.45)
 * into the Signature Glove Room (X = 5.45 -> 13.8).
 */
function VaultDoorway() {
  const leftDoorRef = useRef<THREE.Group>(null);
  const rightDoorRef = useRef<THREE.Group>(null);

  const isDoorOpen = useStore((s) => s.isDoorOpen);
  const currentWaypointIndex = useStore((s) => s.currentWaypointIndex);
  const enterGloveRoom = useStore((s) => s.enterGloveRoom);
  const exitToMainArena = useStore((s) => s.exitToMainArena);
  const soundEnabled = useStore((s) => s.soundEnabled);

  const headerTex = useMemo(() => makeDoorHeaderTexture(), []);
  const isInsideVault = currentWaypointIndex === 4;

  useFrame((_, delta) => {
    const targetAngle = isDoorOpen ? 1.58 : 0;
    if (leftDoorRef.current) {
      leftDoorRef.current.rotation.y = THREE.MathUtils.lerp(
        leftDoorRef.current.rotation.y,
        -targetAngle,
        Math.min(1, delta * 5.2)
      );
    }
    if (rightDoorRef.current) {
      rightDoorRef.current.rotation.y = THREE.MathUtils.lerp(
        rightDoorRef.current.rotation.y,
        targetAngle,
        Math.min(1, delta * 5.2)
      );
    }
  });

  const handleDoorClick = () => {
    playHotspotChime(soundEnabled);
    if (isInsideVault) {
      exitToMainArena();
    } else {
      enterGloveRoom();
    }
  };

  return (
    <group position={[5.45, 0, 0]}>
      {/* Blackened-steel Architectural Portal Jamb & Threshold */}
      {[-1.46, 1.46].map((zPost) => (
        <mesh key={zPost} position={[0, 1.48, zPost]} castShadow receiveShadow>
          <boxGeometry args={[0.32, 2.96, 0.14]} />
          <meshStandardMaterial color="#181614" roughness={0.4} metalness={0.78} />
        </mesh>
      ))}
      <mesh position={[0, 2.92, 0]} castShadow>
        <boxGeometry args={[0.34, 0.16, 3.06]} />
        <meshStandardMaterial color="#181614" roughness={0.4} metalness={0.78} />
      </mesh>
      {/* Warm Brass Threshold Strip */}
      <mesh position={[0, 0.008, 0]}>
        <boxGeometry args={[0.34, 0.016, 2.86]} />
        <meshStandardMaterial color="#c6a466" roughness={0.32} metalness={0.88} />
      </mesh>

      {/* Overhead Illuminated Sign facing Main Arena (-X) */}
      <group position={[-0.18, 3.35, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh>
          <boxGeometry args={[2.9, 0.72, 0.12]} />
          <meshStandardMaterial color="#12100e" roughness={0.45} metalness={0.6} />
        </mesh>
        <mesh position={[0, 0, 0.065]}>
          <planeGeometry args={[2.78, 0.62]} />
          <meshStandardMaterial
            map={headerTex}
            emissiveMap={headerTex}
            emissive="#ffffff"
            emissiveIntensity={0.28}
            roughness={0.35}
          />
        </mesh>
      </group>

      {/* Hinged Left Double Door (hinge at Z = -1.39) */}
      <group ref={leftDoorRef} position={[0, 0, -1.39]}>
        <group
          position={[0, 1.42, 0.69]}
          onClick={(e) => {
            e.stopPropagation();
            handleDoorClick();
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto';
          }}
        >
          {/* Steel perimeter frame */}
          <mesh castShadow>
            <boxGeometry args={[0.055, 2.82, 1.36]} />
            <meshPhysicalMaterial
              color="#221e1a"
              roughness={0.18}
              metalness={0.15}
              transparent
              opacity={0.42}
              transmission={0.35}
            />
          </mesh>
          {/* Vertical steel stiles & brass pull bar */}
          <mesh position={[0, 0, -0.64]}>
            <boxGeometry args={[0.075, 2.84, 0.08]} />
            <meshStandardMaterial color="#171513" roughness={0.4} metalness={0.8} />
          </mesh>
          <mesh position={[0, 0, 0.64]}>
            <boxGeometry args={[0.075, 2.84, 0.08]} />
            <meshStandardMaterial color="#171513" roughness={0.4} metalness={0.8} />
          </mesh>
          <mesh position={[-0.08, -0.1, 0.52]}>
            <cylinderGeometry args={[0.016, 0.016, 0.85, 12]} />
            <meshStandardMaterial color="#d8b575" roughness={0.28} metalness={0.9} />
          </mesh>
        </group>
      </group>

      {/* Hinged Right Double Door (hinge at Z = +1.39) */}
      <group ref={rightDoorRef} position={[0, 0, 1.39]}>
        <group
          position={[0, 1.42, -0.69]}
          onClick={(e) => {
            e.stopPropagation();
            handleDoorClick();
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto';
          }}
        >
          <mesh castShadow>
            <boxGeometry args={[0.055, 2.82, 1.36]} />
            <meshPhysicalMaterial
              color="#221e1a"
              roughness={0.18}
              metalness={0.15}
              transparent
              opacity={0.42}
              transmission={0.35}
            />
          </mesh>
          <mesh position={[0, 0, 0.64]}>
            <boxGeometry args={[0.075, 2.84, 0.08]} />
            <meshStandardMaterial color="#171513" roughness={0.4} metalness={0.8} />
          </mesh>
          <mesh position={[0, 0, -0.64]}>
            <boxGeometry args={[0.075, 2.84, 0.08]} />
            <meshStandardMaterial color="#171513" roughness={0.4} metalness={0.8} />
          </mesh>
          <mesh position={[-0.08, -0.1, -0.52]}>
            <cylinderGeometry args={[0.016, 0.016, 0.85, 12]} />
            <meshStandardMaterial color="#d8b575" roughness={0.28} metalness={0.9} />
          </mesh>
        </group>
      </group>

      {/* Interactive Click-to-Open Door Prompt */}
      {!isInsideVault && (
        <Html position={[-0.25, 1.55, 0]} center zIndexRange={DOOR_Z_RANGE}>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              handleDoorClick();
            }}
            className="group flex cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-2xl border border-amber-300/60 bg-neutral-950/85 px-4 py-2.5 text-xs font-extrabold tracking-wider uppercase text-white shadow-[0_12px_36px_rgba(0,0,0,0.65)] backdrop-blur-xl transition hover:scale-105 hover:border-amber-300 hover:bg-neutral-900"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-400/20 text-amber-300">
              <DoorOpen className="h-4 w-4" />
            </span>
            <span>Open Door · Signature Glove Room</span>
          </button>
        </Html>
      )}
    </group>
  );
}

function SlatWall() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const count = 90;
  const wood = useMemo(() => makeWoodTexture(), []);

  useEffect(() => {
    if (!ref.current) return;
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < count; i += 1) {
      const z = -4.05 + i * 0.091;
      matrix.makeTranslation(GLOVE_ROOM_WALL_X, 1.9, z);
      ref.current.setMatrixAt(i, matrix);
    }
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, []);

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} receiveShadow>
      <boxGeometry args={[0.085, 3.84, 0.052]} />
      <meshStandardMaterial
        map={wood}
        color="#b58d66"
        roughness={0.62}
        metalness={0.06}
        envMapIntensity={0.45}
      />
    </instancedMesh>
  );
}

function RoomShell({ leatherMaps }: { leatherMaps: LeatherMaps }) {
  const concrete = useMemo(() => makeConcreteTexture(), []);
  const wood = useMemo(() => makeWoodTexture(), []);
  concrete.repeat.set(4.5, 4.5);
  wood.repeat.set(2.4, 1);

  return (
    <group>
      {/* Spacious Polished Concrete Floor (X = 5.45 to 13.85 = 8.4m deep) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[9.65, 0.002, 0]} receiveShadow>
        <planeGeometry args={[8.5, 9.2]} />
        <MeshReflectorMaterial
          map={concrete}
          color="#7e7970"
          resolution={256}
          blur={[420, 120]}
          mixBlur={0.95}
          mixStrength={2.8}
          roughness={0.56}
          depthScale={0.7}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.35}
          metalness={0.04}
          mirror={0.2}
        />
      </mesh>

      {/* Back, Side & Ceiling Envelope (DoubleSide so interior stays sealed from every angle) */}
      <mesh rotation={[0, -Math.PI / 2, 0]} position={[13.48, 2.0, 0]} receiveShadow>
        <planeGeometry args={[9.2, 4.2]} />
        <meshStandardMaterial map={concrete} color="#3a3530" roughness={0.92} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[9.65, 2.0, -4.5]} receiveShadow>
        <planeGeometry args={[8.6, 4.2]} />
        <meshStandardMaterial map={concrete} color="#403b35" roughness={0.92} side={THREE.DoubleSide} />
      </mesh>
      <mesh rotation={[0, Math.PI, 0]} position={[9.65, 2.0, 4.5]} receiveShadow>
        <planeGeometry args={[8.6, 4.2]} />
        <meshStandardMaterial map={concrete} color="#403b35" roughness={0.92} side={THREE.DoubleSide} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[9.65, 3.95, 0]}>
        <planeGeometry args={[8.6, 9.2]} />
        <meshStandardMaterial color="#181614" roughness={0.95} side={THREE.DoubleSide} />
      </mesh>

      {/* Door-side interior return walls flanking the doorway */}
      <mesh rotation={[0, Math.PI / 2, 0]} position={[5.55, 2.0, -2.98]}>
        <planeGeometry args={[3.04, 4.0]} />
        <meshStandardMaterial map={concrete} color="#3b3631" roughness={0.92} side={THREE.DoubleSide} />
      </mesh>
      <mesh rotation={[0, Math.PI / 2, 0]} position={[5.55, 2.0, 2.98]}>
        <planeGeometry args={[3.04, 4.0]} />
        <meshStandardMaterial map={concrete} color="#3b3631" roughness={0.92} side={THREE.DoubleSide} />
      </mesh>
      <mesh rotation={[0, Math.PI / 2, 0]} position={[5.55, 3.45, 0]}>
        <planeGeometry args={[3.0, 1.1]} />
        <meshStandardMaterial map={concrete} color="#3b3631" roughness={0.92} side={THREE.DoubleSide} />
      </mesh>

      {/* Ceiling Track Rails */}
      <mesh position={[10.55, 3.62, 0]}>
        <boxGeometry args={[0.06, 0.045, 4.8]} />
        <meshStandardMaterial color="#141312" roughness={0.4} metalness={0.8} />
      </mesh>
      <mesh position={[11.1, 3.72, 0]}>
        <boxGeometry args={[0.06, 0.045, 6.4]} />
        <meshStandardMaterial color="#141312" roughness={0.4} metalness={0.8} />
      </mesh>

      <SlatWall />

      {/* Blackened-steel Pilasters & Warm Baseboard */}
      {[-4.18, 4.18].map((zCol) => (
        <mesh key={zCol} position={[GLOVE_ROOM_WALL_X, 1.95, zCol]} castShadow receiveShadow>
          <boxGeometry args={[0.16, 3.95, 0.14]} />
          <meshStandardMaterial color="#171513" roughness={0.45} metalness={0.68} />
        </mesh>
      ))}
      <mesh position={[13.28, 0.05, 0]}>
        <boxGeometry args={[0.08, 0.1, 8.4]} />
        <meshStandardMaterial color="#171513" roughness={0.5} metalness={0.6} />
      </mesh>
      <mesh position={[13.23, 0.014, 0]}>
        <boxGeometry args={[0.02, 0.012, 8.2]} />
        <meshBasicMaterial color="#f6c989" />
      </mesh>

      {/* Floating Walnut Display Shelf (Facing -X toward Doorway) */}
      <RoundedBox
        args={[0.52, 0.07, SHELF_LENGTH]}
        radius={0.012}
        smoothness={4}
        position={[GLOVE_ROOM_SHELF_X, 1.305, 0]}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial
          map={wood}
          color="#c69a72"
          roughness={0.44}
          metalness={0.04}
          clearcoat={0.28}
          clearcoatRoughness={0.55}
          envMapIntensity={0.6}
        />
      </RoundedBox>

      {/* Blackened Steel Shelf Brackets */}
      {[-1.55, 1.55].map((z) => (
        <group key={z}>
          <mesh position={[13.18, 1.092, z]} castShadow>
            <boxGeometry args={[0.34, 0.5, 0.045]} />
            <meshStandardMaterial color="#151312" roughness={0.42} metalness={0.75} />
          </mesh>
          <mesh position={[13.04, 1.26, z]} castShadow>
            <boxGeometry args={[0.44, 0.04, 0.045]} />
            <meshStandardMaterial color="#1b1816" roughness={0.4} metalness={0.7} />
          </mesh>
        </group>
      ))}

      {/* Concealed Warm LED Strip under Shelf Nose */}
      <mesh position={[12.685, 1.266, 0]}>
        <boxGeometry args={[0.018, 0.008, SHELF_LENGTH - 0.2]} />
        <meshBasicMaterial color="#ffd7a0" />
      </mesh>

      {/* Display Puck + Brass Turntable Ring per Glove */}
      {GLOVE_COLORWAYS.map((v) => (
        <group key={v.id} position={[GLOVE_ROOM_SHELF_X, 0, v.position[2]]}>
          <mesh position={[0, 1.353, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.12, 0.142, 0.026, 40]} />
            <meshPhysicalMaterial
              color="#121110"
              roughness={0.34}
              metalness={0.55}
              clearcoat={0.35}
            />
          </mesh>
          <mesh position={[0, 1.368, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.1, 0.0035, 10, 48]} />
            <meshStandardMaterial
              color="#b9955e"
              roughness={0.3}
              metalness={0.9}
              envMapIntensity={1.2}
            />
          </mesh>
        </group>
      ))}

      {/* Boutique Try-On Leather Bench (Left Wing of Glove Room) */}
      <group position={[10.2, 0, -3.1]} rotation={[0, 0.26, 0]}>
        <RoundedBox
          args={[1.35, 0.11, 0.48]}
          radius={0.025}
          smoothness={3}
          position={[0, 0.44, 0]}
          castShadow
          receiveShadow
        >
          <meshPhysicalMaterial
            color="#261b15"
            roughness={0.85}
            roughnessMap={leatherMaps.roughnessMap}
            normalMap={leatherMaps.normalMap}
            normalScale={new THREE.Vector2(0.45, 0.45)}
          />
        </RoundedBox>
        {[-0.56, 0.56].map((lx) => (
          <mesh key={lx} position={[lx, 0.2, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.045, 0.4, 0.42]} />
            <meshStandardMaterial color="#181614" roughness={0.4} metalness={0.75} />
          </mesh>
        ))}
      </group>

      {/* Flanking Heavy Leather Punching Bag Stand (Right Wing of Glove Room) */}
      <group position={[10.8, 0, 3.05]}>
        <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.42, 0.46, 0.08, 32]} />
          <meshStandardMaterial color="#181614" roughness={0.42} metalness={0.7} />
        </mesh>
        <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.055, 0.075, 0.85, 16]} />
          <meshStandardMaterial color="#1c1a18" roughness={0.45} metalness={0.6} />
        </mesh>
        <mesh position={[0, 1.32, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.2, 0.19, 1.05, 28]} />
          <meshPhysicalMaterial
            color="#231f1c"
            roughness={0.82}
            roughnessMap={leatherMaps.roughnessMap}
            normalMap={leatherMaps.normalMap}
            normalScale={new THREE.Vector2(0.55, 0.55)}
          />
        </mesh>
        <mesh position={[0, 1.32, 0]}>
          <cylinderGeometry args={[0.202, 0.202, 0.16, 28]} />
          <meshStandardMaterial color="#8f171f" roughness={0.55} />
        </mesh>
      </group>
    </group>
  );
}

function ShelfLabels() {
  const products = useStore((s) => s.products);
  const textures = useMemo(
    () =>
      GLOVE_COLORWAYS.map((v) => {
        const product = products.find((p) => p.id === v.id);
        return makeLabelTexture(v.index, v.colorway, product?.price ?? v.price);
      }),
    [products]
  );

  return (
    <group>
      {GLOVE_COLORWAYS.map((v, i) => (
        <group
          key={v.id}
          position={[12.655, 1.402, v.position[2]]}
          rotation={[0, -Math.PI / 2, 0]}
        >
          <group rotation={[0.32, 0, 0]}>
            <mesh castShadow>
              <boxGeometry args={[0.208, 0.085, 0.005]} />
              <meshStandardMaterial color="#15130f" roughness={0.7} metalness={0.2} />
            </mesh>
            <mesh position={[0, 0, 0.003]}>
              <planeGeometry args={[0.2, 0.078]} />
              <meshStandardMaterial
                map={textures[i]}
                emissiveMap={textures[i]}
                emissive="#ffffff"
                emissiveIntensity={0.08}
                roughness={0.8}
              />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
}

function BrandSign() {
  const brand = useMemo(() => makeBrandTexture(), []);
  return (
    <group position={[13.21, 2.74, 0]} rotation={[0, -Math.PI / 2, 0]}>
      <mesh castShadow>
        <boxGeometry args={[2.06, 1.03, 0.045]} />
        <meshStandardMaterial color="#0d0c0a" roughness={0.4} metalness={0.6} />
      </mesh>
      <mesh position={[0, 0, 0.024]}>
        <planeGeometry args={[2.01, 0.98]} />
        <meshStandardMaterial
          map={brand}
          emissiveMap={brand}
          emissive="#ffffff"
          emissiveIntensity={0.2}
          roughness={0.52}
          metalness={0.28}
          toneMapped
        />
      </mesh>
      <pointLight
        position={[0, 0.2, 0.55]}
        intensity={1.8}
        distance={2.4}
        decay={2}
        color="#e6c48e"
      />
    </group>
  );
}

function VaultLighting() {
  return (
    <group>
      {GLOVE_COLORWAYS.map((v) => (
        <TrackSpotFixture
          key={v.id}
          position={[10.55, 3.42, v.position[2] * 0.94]}
          target={[GLOVE_ROOM_SHELF_X, 1.6, v.position[2]]}
          intensity={v.index === 2 ? 7.2 : 9.5}
          color={v.index % 2 === 0 ? '#ffd7aa' : '#ffe4c7'}
          castShadow={v.index === 0 || v.index === 2 || v.index === 4}
          angle={0.32}
        />
      ))}

      <TrackSpotFixture
        position={[11.1, 3.52, -2.5]}
        target={[11.4, 0.9, -2.9]}
        color="#ffd29d"
        intensity={9}
        angle={0.62}
      />
      <TrackSpotFixture
        position={[11.1, 3.52, 2.5]}
        target={[11.4, 0.9, 2.9]}
        color="#ffd29d"
        intensity={9}
        angle={0.62}
      />
      <pointLight position={[9.4, 2.7, 0]} intensity={4.8} distance={8.5} decay={2} color="#fff1dc" />
      <pointLight position={[12.55, 1.24, 0]} intensity={0.55} distance={2.2} decay={2} color="#ffbe7a" />
      <pointLight position={[6.1, 2.5, 0]} intensity={3.2} distance={5} decay={2} color="#ffe4bd" />
    </group>
  );
}

export function GloveShowroom() {
  const [normalMap, roughnessMap] = useTexture([
    '/textures/leather-normal.png',
    '/textures/leather-roughness.png',
  ]);

  const leatherMaps = useMemo<LeatherMaps>(() => {
    const n = normalMap.clone();
    n.colorSpace = THREE.NoColorSpace;
    n.wrapS = THREE.RepeatWrapping;
    n.wrapT = THREE.RepeatWrapping;
    n.repeat.set(3.4, 3.4);
    n.anisotropy = 8;
    n.needsUpdate = true;

    const r = roughnessMap.clone();
    r.colorSpace = THREE.NoColorSpace;
    r.wrapS = THREE.RepeatWrapping;
    r.wrapT = THREE.RepeatWrapping;
    r.repeat.set(3.4, 3.4);
    r.anisotropy = 8;
    r.needsUpdate = true;

    return { normalMap: n, roughnessMap: r };
  }, [normalMap, roughnessMap]);

  return (
    <group>
      <VaultDoorway />
      <RoomShell leatherMaps={leatherMaps} />
      <BrandSign />
      <ShelfLabels />
      <VaultLighting />
      {GLOVE_COLORWAYS.map((variant) => (
        <Glove key={variant.id} variant={variant} leatherMaps={leatherMaps} />
      ))}
    </group>
  );
}

useGLTF.preload(GLOVE_URL);
useTexture.preload('/textures/leather-normal.png');
useTexture.preload('/textures/leather-roughness.png');
