import { type ComponentRef, useEffect, useRef } from 'react';
import { CameraControls } from '@react-three/drei';
import { AISLE_WAYPOINTS, useStore } from '../store/useStore';
import { playHotspotChime } from '../utils/sound';

export function CameraRig() {
  const controlsRef = useRef<ComponentRef<typeof CameraControls>>(null);
  const hasMounted = useRef(false);

  const currentWaypointIndex = useStore((s) => s.currentWaypointIndex);
  const activeHotspotId = useStore((s) => s.activeHotspotId);
  const products = useStore((s) => s.products);
  const isGuidedTour = useStore((s) => s.isGuidedTour);
  const soundEnabled = useStore((s) => s.soundEnabled);
  const setWaypointIndex = useStore((s) => s.setWaypointIndex);
  const setActiveHotspot = useStore((s) => s.setActiveHotspot);
  const setGuidedTour = useStore((s) => s.setGuidedTour);

  // Smoothly glide along aisle waypoints
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    const wp = AISLE_WAYPOINTS[currentWaypointIndex];
    if (!wp) return;

    const animate = hasMounted.current;
    hasMounted.current = true;

    controls.setLookAt(
      wp.position[0],
      wp.position[1],
      wp.position[2],
      wp.target[0],
      wp.target[1],
      wp.target[2],
      animate
    );
  }, [currentWaypointIndex]);

  // Focus camera gently toward selected product hotspot
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls || !activeHotspotId) return;

    const product = products.find((p) => p.id === activeHotspotId);
    if (!product) return;

    const [px, py, pz] = product.position;
    const offset = product.cameraOffset || [0, 0.05, 1.35];

    controls.setLookAt(
      px + offset[0],
      py + offset[1],
      pz + offset[2],
      px,
      py,
      pz,
      true
    );
  }, [activeHotspotId, products]);

  // Keyboard navigation (ArrowLeft/Right, A/D, 1-6, Escape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.key === 'Escape') {
        setActiveHotspot(null);
        setGuidedTour(false);
        return;
      }

      if (e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        setGuidedTour(false);
        setWaypointIndex((currentWaypointIndex + 1) % AISLE_WAYPOINTS.length);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        setGuidedTour(false);
        setWaypointIndex(
          (currentWaypointIndex - 1 + AISLE_WAYPOINTS.length) % AISLE_WAYPOINTS.length
        );
      } else if (/^[1-6]$/.test(e.key)) {
        const idx = Number(e.key) - 1;
        if (AISLE_WAYPOINTS[idx]) {
          setGuidedTour(false);
          setWaypointIndex(idx);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentWaypointIndex, setActiveHotspot, setGuidedTour, setWaypointIndex]);

  // Guided Tour mode: automatically walks through aisles & highlights featured gear
  useEffect(() => {
    if (!isGuidedTour) return;

    const tourStops: Array<{ waypoint: number; hotspotId: string | null }> = [
      { waypoint: 0, hotspotId: null },
      { waypoint: 1, hotspotId: 'rdx-pro-fight-gloves' },
      { waypoint: 2, hotspotId: 'rdx-stealth-headgear' },
      { waypoint: 3, hotspotId: 'rdx-apex-training-gloves' },
      { waypoint: 4, hotspotId: 'rdx-kara-shin-guards' },
      { waypoint: 5, hotspotId: 'rdx-heavy-punching-bag' },
    ];

    let step = 0;
    const runStep = () => {
      const current = tourStops[step % tourStops.length];
      setWaypointIndex(current.waypoint);
      if (current.hotspotId) {
        setTimeout(() => {
          if (useStore.getState().isGuidedTour) {
            setActiveHotspot(current.hotspotId);
            playHotspotChime(soundEnabled);
          }
        }, 700);
      }
      step += 1;
    };

    runStep();
    const timer = window.setInterval(runStep, 4200);
    return () => window.clearInterval(timer);
  }, [isGuidedTour, soundEnabled, setActiveHotspot, setWaypointIndex]);

  return (
    <CameraControls
      ref={controlsRef}
      makeDefault
      smoothTime={0.65}
      minDistance={0.6}
      maxDistance={12}
      maxPolarAngle={Math.PI * 0.56}
      minPolarAngle={Math.PI * 0.24}
      dollySpeed={0.35}
      truckSpeed={0}
    />
  );
}
