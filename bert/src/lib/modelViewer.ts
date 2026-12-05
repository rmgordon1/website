/**
 * Model viewer for the portfolio pop-up: a .glb on a sub monitor.
 *
 * Loaded with import() only when a model is opened, so three.js costs
 * nothing until then. One renderer is made the first time and reused; each
 * open() returns a close function that frees that model and stops drawing.
 *
 * Look: neutral studio light (room environment + a key light) so materials
 * read as they do in Blender, ACES tone mapping like the game, a faint teal
 * rim light from behind, and a soft contact shadow. The screen itself (dark
 * vignette, scanlines, readouts, buttons) is HTML/CSS in MediaDialog.astro.
 */
import {
  ACESFilmicToneMapping,
  Box3,
  CanvasTexture,
  Color,
  DirectionalLight,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  Sphere,
  Vector3,
  WebGLRenderer,
  type Material,
  type Texture,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export interface ViewerHooks {
  /** Download progress, 0–1 (null when the size is unknown). */
  onProgress(fraction: number | null, bytes: number): void;
  /** Model is in: its triangle count. */
  onLoaded(triangles: number): void;
  onError(message: string): void;
  /** Camera's angle round the model, degrees 0–359, while it changes. */
  onAngle(degrees: number): void;
}

export interface ViewerHandle {
  reset(): void;
  /** Toggle (or set) slow turning; returns the new state. */
  autoRotate(on?: boolean): boolean;
  close(): void;
}

const FOV = 35;

let renderer: WebGLRenderer | undefined;
let scene: Scene;
let camera: PerspectiveCamera;
let controls: OrbitControls;
let shadow: Mesh;
let loader: GLTFLoader;

function setup() {
  renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.setClearColor(0x000000, 0); // the CSS vignette shows through

  scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 1.25;
  pmrem.dispose();

  // Key from the front right, a little fill from the left, and a faint teal
  // rim from behind: enough to edge the silhouette, not to tint the model.
  const key = new DirectionalLight(0xfff4e8, 2.2);
  key.position.set(3, 5, 4);
  const fill = new DirectionalLight(0xffffff, 0.6);
  fill.position.set(-4, 2, 2);
  const rim = new DirectionalLight(new Color('#5fd8c8'), 0.9);
  rim.position.set(-3, 2, -4);
  scene.add(key, fill, rim);

  // Soft round shadow under the model: a radial gradient on a plane.
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(0,0,0,0.55)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  shadow = new Mesh(
    new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false }),
  );
  scene.add(shadow);

  camera = new PerspectiveCamera(FOV, 1, 0.01, 1000);
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.autoRotateSpeed = 1.2;

  const draco = new DRACOLoader();
  draco.setDecoderPath(`${import.meta.env.BASE_URL.replace(/\/$/, '')}/draco/`);
  draco.setDecoderConfig({ type: 'wasm' });
  loader = new GLTFLoader().setDRACOLoader(draco);
}

function dispose(root: Object3D) {
  root.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    for (const m of ([] as Material[]).concat(mesh.material)) {
      for (const v of Object.values(m)) if ((v as Texture)?.isTexture) (v as Texture).dispose();
      m.dispose();
    }
  });
}

/** Open `url` in `host` (an empty, positioned element). */
export function open(host: HTMLElement, url: string, hooks: ViewerHooks): ViewerHandle {
  if (!renderer) setup();
  const r = renderer!;
  host.prepend(r.domElement);

  let model: Object3D | undefined;
  let closed = false;
  let frame = 0;
  let home = { position: new Vector3(0, 1, 4), target: new Vector3() };
  let lastAngle = -1;

  shadow.visible = false;
  controls.autoRotate = true;

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    r.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    needsDraw = true;
  };
  let needsDraw = true;
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  // The user taking hold stops the slow turn.
  const stopTurning = () => {
    controls.autoRotate = false;
  };
  controls.addEventListener('start', stopTurning);

  // Draw only when something moved: turning, damping or a resize.
  const tick = () => {
    frame = requestAnimationFrame(tick);
    const moved = controls.update();
    if (!moved && !needsDraw) return;
    needsDraw = false;
    r.render(scene, camera);
    const deg = Math.round((controls.getAzimuthalAngle() * 180) / Math.PI + 360) % 360;
    if (deg !== lastAngle) hooks.onAngle((lastAngle = deg));
  };
  tick();

  loader.load(
    url,
    (gltf) => {
      if (closed) return dispose(gltf.scene);
      model = gltf.scene;

      // Stand it on the floor, centred.
      const box = new Box3().setFromObject(model);
      const centre = box.getCenter(new Vector3());
      model.position.sub(new Vector3(centre.x, box.min.y, centre.z));
      const size = box.getSize(new Vector3());
      const sphere = box.getBoundingSphere(new Sphere());
      const radius = sphere.radius || 1;
      scene.add(model);

      shadow.scale.set(Math.max(size.x, size.z) * 1.5, 1, Math.max(size.x, size.z) * 1.5);
      shadow.visible = true;

      // Frame the whole model, from a little above and to the side.
      const dist = (radius / Math.sin(((FOV / 2) * Math.PI) / 180)) * 1.05;
      const target = new Vector3(0, size.y / 2, 0);
      const dir = new Vector3(0.6, 0.35, 1).normalize();
      home = { position: target.clone().addScaledVector(dir, dist), target };
      camera.near = dist / 100;
      camera.far = dist * 20;
      camera.updateProjectionMatrix();
      controls.minDistance = radius * 0.6;
      controls.maxDistance = dist * 2.5;
      controls.maxPolarAngle = Math.PI * 0.55; // not far below the floor
      reset();

      let tris = 0;
      model.traverse((o) => {
        const g = (o as Mesh).isMesh ? (o as Mesh).geometry : undefined;
        if (g) tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
      });
      hooks.onLoaded(Math.round(tris));
    },
    (e) => {
      if (!closed) hooks.onProgress(e.lengthComputable && e.total ? e.loaded / e.total : null, e.loaded);
    },
    (err) => {
      if (!closed) hooks.onError(err instanceof Error ? err.message : String(err));
    },
  );

  function reset() {
    camera.position.copy(home.position);
    controls.target.copy(home.target);
    controls.update();
    needsDraw = true;
  }

  return {
    reset,
    autoRotate(on) {
      controls.autoRotate = on ?? !controls.autoRotate;
      return controls.autoRotate;
    },
    close() {
      closed = true;
      cancelAnimationFrame(frame);
      ro.disconnect();
      controls.removeEventListener('start', stopTurning);
      if (model) {
        scene.remove(model);
        dispose(model);
      }
      shadow.visible = false;
      r.domElement.remove();
    },
  };
}
