// Loaded only after a click on "Load 3D scene". Renders on demand: no animation loop.
import {
  AmbientLight,
  BoxGeometry,
  Color,
  DirectionalLight,
  EdgesGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
  GridHelper,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

type SceneMeta = { id: string; bytes: number; label: string; room: { w: number; d: number; h: number } };

const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

export async function createViewer(box: HTMLElement, metas: SceneMeta[], say: (m: string) => void) {
  const room = metas[0].room;
  const scene = new Scene();
  scene.background = new Color(css('--paper-2'));

  const camera = new PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(room.w * 0.15, room.h * 1.9, room.d * 0.95);

  const renderer = new WebGLRenderer({ antialias: true });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  box.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', 'Interactive 3D view of the generated room. Drag to orbit.');

  scene.add(new AmbientLight(0xffffff, 1.6));
  const sun = new DirectionalLight(0xffffff, 1.4);
  sun.position.set(room.w, room.h * 2, room.d);
  scene.add(sun);

  const ink = new Color(css('--ink'));
  const roomBox = new LineSegments(
    new EdgesGeometry(new BoxGeometry(room.w, room.h, room.d)),
    new LineBasicMaterial({ color: ink }),
  );
  roomBox.position.y = room.h / 2;
  scene.add(roomBox);
  const grid = new GridHelper(Math.max(room.w, room.d), Math.max(room.w, room.d), new Color(css('--rule')), new Color(css('--rule')));
  scene.add(grid);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0.6, 0);
  controls.enablePan = false;
  controls.minDistance = 3;
  controls.maxDistance = 16;
  controls.minPolarAngle = 0.2;
  controls.maxPolarAngle = Math.PI / 2.05;
  controls.minAzimuthAngle = -Math.PI / 3;
  controls.maxAzimuthAngle = Math.PI / 3;
  controls.update();

  const render = () => renderer.render(scene, camera);
  controls.addEventListener('change', render);

  const resize = () => {
    const { width, height } = box.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    render();
  };
  new ResizeObserver(resize).observe(box);

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const cache = new Map<string, Group>();
  let current: Group | null = null;

  return {
    async show(id: string) {
      let g = cache.get(id);
      if (!g) {
        const meta = metas.find((m) => m.id === id)!;
        say(`Loading the ${meta.label.toLowerCase()} scene (${Math.round(meta.bytes / 1024)} KB)…`);
        const gltf = await loader.loadAsync(`/scenes/${id}.glb`);
        g = gltf.scene;
        cache.set(id, g);
      }
      if (current) scene.remove(current);
      scene.add(g);
      current = g;
      resize();
      const meta = metas.find((m) => m.id === id)!;
      say(`${meta.label} texturing. Drag to orbit, scroll or pinch to zoom.`);
    },
  };
}
