import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const params = new URLSearchParams(location.search);
const view = params.get('view') || 'persp';
const matMode = params.get('mat') || 'color';
const rotate = params.get('rotate') || '0,0,0';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#181818');

const hemi = new THREE.HemisphereLight('#ffffff', '#333333', 1.4);
scene.add(hemi);
const key = new THREE.DirectionalLight('#ffffff', 3.2);
key.position.set(3, 5, 4);
key.castShadow = true;
scene.add(key);
const fill = new THREE.DirectionalLight('#99bbff', 1.2);
fill.position.set(-4, 2, 2);
scene.add(fill);
const rim = new THREE.DirectionalLight('#ffddaa', 2.2);
rim.position.set(0, 3, -4);
scene.add(rim);

const grid = new THREE.GridHelper(6, 12, '#444444', '#2a2a2a');
grid.position.y = -1.35;
scene.add(grid);
scene.add(new THREE.AxesHelper(1.6));

const loader = new GLTFLoader();
loader.load('/models/glove-v2.glb', (gltf) => {
  const model = gltf.scene;
  let shells = 0;

  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    shells += 1;
    mesh.geometry.computeVertexNormals();
    const source = mesh.material as THREE.MeshStandardMaterial;
    if (matMode === 'normal') {
      mesh.material = new THREE.MeshNormalMaterial({ flatShading: false, side: THREE.DoubleSide });
    } else if (matMode === 'ids') {
      const colors: Record<string, string> = {
        blinn2: '#ff2222',
        blinn3: '#22ff44',
        blinn1: '#2255ff',
        Mat_Skin_Front1: '#ff22ff',
        Mat_Strap_Inside1: '#ffff22',
        Mat_Hard_Velcro1: '#00ffff',
        Mat_Ribbon1: '#ff8800',
        Mat_PipeFoam1: '#8844ff',
        Mat_Logo1: '#ffffff',
        Mat_Red_Stitches1: '#000000',
        Mat_Black_Stitches1: '#777777',
      };
      mesh.material = new THREE.MeshStandardMaterial({
        color: new THREE.Color(colors[source.name] ?? '#333333'),
        roughness: 0.8,
        metalness: 0,
        side: THREE.DoubleSide,
      });
    } else {
      mesh.material = new THREE.MeshStandardMaterial({
        color: source.color ? source.color.clone() : new THREE.Color('#cc2222'),
        roughness: 0.52,
        metalness: 0,
        side: THREE.DoubleSide,
      });
      if (source.name === 'Mat_Logo1' || source.name === 'Mat_Red_Stitches1') {
        (mesh.material as THREE.MeshStandardMaterial).color.set('#ff2a1a');
      }
      if (source.name === 'Mat_Black_Stitches1') {
        (mesh.material as THREE.MeshStandardMaterial).color.set('#111111');
      }
    }
  });

  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z);
  console.log('GLOVE_BOUNDS', size.toArray(), center.toArray(), 'meshes', shells);
  model.position.sub(center);
  const holder = new THREE.Group();
  holder.add(model);
  holder.scale.setScalar(2.2 / maxDim);
  const [rx, ry, rz] = rotate.split(',').map((n) => (Number(n) * Math.PI) / 180);
  holder.rotation.set(rx, ry, rz);
  scene.add(holder);

  const radius = 1.25;
  const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.01, 100);
  const dist = radius / Math.sin((35 * Math.PI) / 360);
  if (view === 'front') camera.position.set(0, 0, dist);
  else if (view === 'front-mirror') camera.position.set(0, 0, -dist);
  else if (view === 'side') camera.position.set(dist, 0, 0);
  else if (view === 'side-mirror') camera.position.set(-dist, 0, 0);
  else if (view === 'top') camera.position.set(0, dist, 0.001);
  else if (view === 'bottom') camera.position.set(0, -dist, 0.001);
  else camera.position.set(dist * 0.62, dist * 0.38, dist * 0.85);
  camera.lookAt(0, 0, 0);

  renderer.setAnimationLoop(() => {
    renderer.render(scene, camera);
  });
}, undefined, (err) => console.log('GLTF_ERROR', err));
