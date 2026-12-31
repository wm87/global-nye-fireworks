/**
 * 3D-Weltkugel (Three.js) mit Zeitzonen-Streifen, Stadt-Pins und Mini-Feuerwerken.
 * Rein imperativ; die React-Komponente steuert sie über das zurückgegebene Handle.
 */
import * as THREE from 'three';
import { CITIES, type City } from '../data/cities';
import { getMidnightLongitude } from '../lib/time';

export interface GlobeOptions {
  /** Basis-URL der Erdtexturen (mit abschließendem Schrägstrich) */
  textureBase: string;
  onPick: (city: City) => void;
  onHover: (city: City | null, clientX: number, clientY: number) => void;
}

export interface GlobeHandle {
  setZonesVisible: (visible: boolean) => void;
  setAutoRotate: (on: boolean) => void;
  /** Rendering anhalten, z. B. solange die Stadtansicht den Globus verdeckt */
  setPaused: (paused: boolean) => void;
  focusMidnight: () => void;
  /** Negativ = heranzoomen, positiv = herauszoomen */
  zoomBy: (delta: number) => void;
  launchGlobalFireworks: () => void;
  dispose: () => void;
}

interface Rocket3D {
  sprite: THREE.Sprite; start: THREE.Vector3; end: THREE.Vector3; normal: THREE.Vector3;
  progress: number; speed: number; color: THREE.Color; palette: string[];
}
interface Burst3D {
  points: THREE.Points; attr: THREE.BufferAttribute; pos: Float32Array; vel: Float32Array;
  normal: THREE.Vector3; age: number; maxAge: number;
}
interface Ring3D { mesh: THREE.Mesh; material: THREE.MeshBasicMaterial; age: number; maxAge: number }

const RADIUS = 1.65;
const TAU = Math.PI * 2;
const MIN_ZOOM = 2.45;
const MAX_ZOOM = 7.5;
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

function latLonToVec3(lat: number, lon: number, r: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta));
}

/** Index der 15°-Zone (UTC+i), in der gerade Mitternacht ist. */
function midnightBandIndex(): number {
  const i = Math.round(getMidnightLongitude() / 15);
  return i >= 12 ? i - 24 : i;
}

function canvas2d(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D-Canvas wird von diesem Browser nicht unterstützt.');
  return [canvas, ctx];
}

function createGlowTexture(): THREE.CanvasTexture {
  const [canvas, g] = canvas2d(64, 64);
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,245,200,0.85)');
  grad.addColorStop(0.6, 'rgba(255,180,80,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

/** Platzhalter, bis die echte Erdtextur geladen ist (oder falls sie fehlt). */
function createFallbackEarthTexture(): THREE.CanvasTexture {
  const [canvas, g] = canvas2d(1024, 512);
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#07192f');
  grad.addColorStop(0.5, '#0a2540');
  grad.addColorStop(1, '#07192f');
  g.fillStyle = grad;
  g.fillRect(0, 0, 1024, 512);
  g.strokeStyle = 'rgba(56,189,248,0.12)';
  for (let x = 0; x <= 1024; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); }
  for (let y = 0; y <= 512; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
  return new THREE.CanvasTexture(canvas);
}

export function createGlobe(container: HTMLElement, options: GlobeOptions): GlobeHandle {
  const abort = new AbortController();
  const { signal } = abort;
  const intervals: number[] = [];
  let disposed = false;
  let raf = 0;

  let autoRotate = true;
  let showZones = true;
  let paused = false;
  let inView = true;
  let isDragging = false;
  let dragDist = 0;
  let prevX = 0;
  let prevY = 0;
  let rotVelX = 0;
  let rotVelY = 0;
  let targetRot: { x: number; y: number } | null = null;
  let targetZoom = 4.75;
  let currentZoom = 4.75;
  let lastPinchDist: number | null = null;
  let lastBandIdx: number | null = null;

  const width = () => container.clientWidth || 800;
  const height = () => container.clientHeight || 460;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, width() / height(), 0.1, 100);
  camera.position.set(0, 0.4, currentZoom);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width(), height());
  container.appendChild(renderer.domElement);

  // Dezente Nacht-Beleuchtung
  scene.add(new THREE.AmbientLight(0x88aadd, 0.55));
  const sun = new THREE.DirectionalLight(0xffffff, 0.85);
  sun.position.set(5, 3, 5);
  scene.add(sun);

  const globeGroup = new THREE.Group();
  globeGroup.rotation.set(0.28, -1.75, 0); // Start mit Blick auf Europa/Afrika
  scene.add(globeGroup);

  const glowTexture = createGlowTexture();
  const ringGeometry = new THREE.RingGeometry(0.01, 0.024, 24);

  // Erde
  const earthMaterial = new THREE.MeshPhongMaterial({
    map: createFallbackEarthTexture(),
    color: new THREE.Color(0x64748b),
    specular: new THREE.Color(0x1e3a8a),
    shininess: 14,
  });
  const earthMesh = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 64, 64), earthMaterial);
  globeGroup.add(earthMesh);

  const loader = new THREE.TextureLoader();
  loader.load(`${options.textureBase}earth-blue-marble.jpg`, tex => {
    if (disposed) { tex.dispose(); return; }
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    earthMaterial.map?.dispose();
    earthMaterial.map = tex;
    earthMaterial.color.setHex(0x8aa0be);
    earthMaterial.needsUpdate = true;
  });
  loader.load(`${options.textureBase}earth-topology.png`, tex => {
    if (disposed) { tex.dispose(); return; }
    earthMaterial.bumpMap = tex;
    earthMaterial.bumpScale = 0.04;
    earthMaterial.needsUpdate = true;
  });

  // Blauer Atmosphären-Halo (Fresnel-Shader)
  scene.add(new THREE.Mesh(
    new THREE.SphereGeometry(RADIUS * 1.12, 48, 48),
    new THREE.ShaderMaterial({
      vertexShader: `
        varying vec3 vNormal;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying vec3 vNormal;
        void main() {
          float intensity = pow(max(0.0, 0.68 - dot(vNormal, vec3(0.0, 0.0, 1.0))), 3.2);
          gl_FragColor = vec4(0.18, 0.56, 1.0, 1.0) * intensity * 1.35;
        }`,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      transparent: true,
    }),
  ));

  // Sternenhimmel
  const starPositions = new Float32Array(700 * 3);
  for (let i = 0; i < 700; i++) {
    const r = 14 + Math.random() * 14, theta = Math.random() * TAU, phi = Math.acos(2 * Math.random() - 1);
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    starPositions[i * 3 + 2] = r * Math.cos(phi);
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  scene.add(new THREE.Points(starGeometry, new THREE.PointsMaterial({ color: 0xe2e8f0, size: 0.06, transparent: true, opacity: 0.7 })));

  const tzGroup = new THREE.Group();
  const pinsGroup = new THREE.Group();
  const fxGroup = new THREE.Group();
  globeGroup.add(tzGroup, pinsGroup, fxGroup);

  /* ---------- Zeitzonen-Streifen: je 15°, um den Meridian i·15° zentriert (UTC+i) ---------- */
  type Disposable = THREE.Object3D & {
    geometry?: THREE.BufferGeometry;
    material?: THREE.Material & { map?: THREE.Texture | null };
  };
  function clearGroup(group: THREE.Group): void {
    while (group.children.length > 0) {
      const obj = group.children[0] as Disposable;
      group.remove(obj);
      if (obj.geometry && obj.geometry !== ringGeometry) obj.geometry.dispose();
      if (obj.material) {
        if (obj.material.map && obj.material.map !== glowTexture) obj.material.map.dispose();
        obj.material.dispose();
      }
    }
  }

  function buildTimezoneBands(): void {
    clearGroup(tzGroup);
    const idx = midnightBandIndex();
    lastBandIdx = idx;

    for (let i = -12; i < 12; i++) {
      const lonMid = i * 15, lonStart = lonMid - 7.5;
      let d = Math.abs(i - idx);
      if (d > 12) d = 24 - d;
      const isMidnight = d === 0, isAdjacent = d === 1;

      // Getönte Fläche der Zone
      tzGroup.add(new THREE.Mesh(
        new THREE.SphereGeometry(RADIUS * 1.006, 6, 24, ((lonStart + 180) * Math.PI) / 180, (15 * Math.PI) / 180, 0.12, Math.PI - 0.24),
        new THREE.MeshBasicMaterial({
          color: isMidnight ? 0xfbbf24 : isAdjacent ? 0x38bdf8 : i % 2 === 0 ? 0x0ea5e9 : 0x1e3a8a,
          transparent: true,
          opacity: isMidnight ? 0.24 : isAdjacent ? 0.08 : 0.032,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: isMidnight ? THREE.AdditiveBlending : THREE.NormalBlending,
        }),
      ));

      // Grenzmeridian
      const boundary: THREE.Vector3[] = [];
      for (let lat = -82; lat <= 82; lat += 4) boundary.push(latLonToVec3(lat, lonStart, RADIUS * 1.012));
      tzGroup.add(new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(boundary),
        new THREE.LineBasicMaterial({ color: isMidnight ? 0xfbbf24 : 0x38bdf8, transparent: true, opacity: isMidnight ? 0.95 : isAdjacent ? 0.42 : 0.16 }),
      ));

      // Schwebendes UTC-Label
      if (isMidnight || i % 2 === 0) {
        const sign = i >= 0 ? '+' : '';
        const [labelCanvas, lg] = canvas2d(256, 64);
        lg.font = isMidnight ? 'bold 26px "JetBrains Mono Variable", monospace' : '600 22px "JetBrains Mono Variable", monospace';
        lg.textAlign = 'center';
        lg.textBaseline = 'middle';
        lg.fillStyle = isMidnight ? '#fde047' : 'rgba(186, 230, 253, 0.8)';
        if (isMidnight) { lg.shadowColor = '#fbbf24'; lg.shadowBlur = 12; }
        lg.fillText(isMidnight ? `★ 00:00 (UTC${sign}${i})` : `UTC${sign}${i}`, 128, 32);
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(labelCanvas), transparent: true, depthWrite: false }));
        sprite.position.copy(latLonToVec3(isMidnight ? 6 : 0, lonMid, RADIUS * 1.05));
        sprite.scale.set(isMidnight ? 0.36 : 0.24, isMidnight ? 0.09 : 0.06, 1);
        tzGroup.add(sprite);
      }

      // Goldene Mittellinie der Mitternachtszone
      if (isMidnight) {
        const mid: THREE.Vector3[] = [];
        for (let lat = -82; lat <= 82; lat += 3) mid.push(latLonToVec3(lat, lonMid, RADIUS * 1.016));
        tzGroup.add(new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(mid),
          new THREE.LineBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 1 }),
        ));
      }
    }
    tzGroup.visible = showZones;
  }
  buildTimezoneBands();

  /* ---------- Stadt-Pins: sichtbarer Kern + Glühen, dazu eine größere unsichtbare Trefferfläche ---------- */
  const pinGeometry = new THREE.SphereGeometry(0.026, 12, 12);
  const hitGeometry = new THREE.SphereGeometry(0.07, 8, 8);
  const hitMaterial = new THREE.MeshBasicMaterial({ visible: false });
  const pickTargets: THREE.Object3D[] = [earthMesh];
  for (const city of CITIES) {
    const pos = latLonToVec3(city.lat, city.lon, RADIUS * 1.022);
    const color = new THREE.Color(city.colors[0]);
    const pin = new THREE.Mesh(pinGeometry, new THREE.MeshBasicMaterial({ color }));
    pin.position.copy(pos);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.position.copy(pos);
    halo.scale.set(0.13, 0.13, 1);
    const hit = new THREE.Mesh(hitGeometry, hitMaterial);
    hit.position.copy(pos);
    hit.userData = { city };
    pinsGroup.add(pin, halo, hit);
    pickTargets.push(hit);
  }

  /* ---------- Mini-Feuerwerke auf der Kugel ---------- */
  const rockets: Rocket3D[] = [];
  const bursts: Burst3D[] = [];
  const rings: Ring3D[] = [];

  function spawnFirework(city: City): void {
    if (disposed || rockets.length > 40) return;
    const start = latLonToVec3(city.lat, city.lon, RADIUS * 1.01);
    const normal = start.clone().normalize();
    const end = start.clone().add(normal.clone().multiplyScalar(0.22 + Math.random() * 0.22));
    const color = new THREE.Color(city.colors[Math.floor(Math.random() * city.colors.length)]);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    sprite.position.copy(start);
    sprite.scale.set(0.08, 0.08, 1);
    fxGroup.add(sprite);
    rockets.push({ sprite, start, end, normal, progress: 0, speed: 0.045 + Math.random() * 0.025, color, palette: city.colors });
  }

  const tmpColor = new THREE.Color();
  const tmpDir = new THREE.Vector3();
  function explode(pos: THREE.Vector3, normal: THREE.Vector3, baseColor: THREE.Color, palette: string[]): void {
    // Schockwellen-Ring
    const material = new THREE.MeshBasicMaterial({ color: baseColor, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const mesh = new THREE.Mesh(ringGeometry, material);
    mesh.position.copy(pos);
    mesh.lookAt(pos.clone().add(normal));
    fxGroup.add(mesh);
    rings.push({ mesh, material, age: 0, maxAge: 28 });

    // Funkenwolke
    const count = 90;
    const positions = new Float32Array(count * 3), colors = new Float32Array(count * 3), vel = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = pos.x; positions[i * 3 + 1] = pos.y; positions[i * 3 + 2] = pos.z;
      const c = Math.random() < 0.7 ? baseColor : tmpColor.set(palette[Math.floor(Math.random() * palette.length)]);
      colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
      tmpDir.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(0.008 + Math.random() * 0.018);
      vel[i * 3] = tmpDir.x; vel[i * 3 + 1] = tmpDir.y; vel[i * 3 + 2] = tmpDir.z;
    }
    const geometry = new THREE.BufferGeometry();
    const attr = new THREE.BufferAttribute(positions, 3);
    geometry.setAttribute('position', attr);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const points = new THREE.Points(geometry, new THREE.PointsMaterial({ size: 0.09, map: glowTexture, vertexColors: true, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }));
    fxGroup.add(points);
    bursts.push({ points, attr, pos: positions, vel, normal, age: 0, maxAge: 52 + Math.floor(Math.random() * 20) });
  }

  function launchGlobalFireworks(): void {
    const sample = [...CITIES].sort(() => 0.5 - Math.random()).slice(0, 16);
    // spawnFirework prüft selbst auf "disposed", die Timeouts brauchen daher kein Aufräumen
    sample.forEach((city, i) => window.setTimeout(() => spawnFirework(city), i * 90));
  }

  /* ---------- Interaktion ---------- */
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  /** Stadt unter dem Zeiger; Pins auf der Rückseite werden von der Erde verdeckt. */
  function pickCity(clientX: number, clientY: number): City | null {
    const rect = container.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(pickTargets);
    return hits.length > 0 ? ((hits[0].object.userData as { city?: City }).city ?? null) : null;
  }

  container.addEventListener('pointerdown', e => {
    isDragging = true;
    dragDist = 0;
    targetRot = null;
    prevX = e.clientX;
    prevY = e.clientY;
  }, { signal });
  const endDrag = (): void => { isDragging = false; };
  window.addEventListener('pointerup', endDrag, { signal });
  window.addEventListener('pointercancel', endDrag, { signal });
  window.addEventListener('pointermove', e => {
    if (!isDragging) return;
    const dx = e.clientX - prevX, dy = e.clientY - prevY;
    dragDist += Math.abs(dx) + Math.abs(dy);
    rotVelY = dx * 0.0055;
    rotVelX = dy * 0.0045;
    globeGroup.rotation.y += rotVelY;
    globeGroup.rotation.x = clamp(globeGroup.rotation.x + rotVelX, -1.05, 1.05);
    prevX = e.clientX;
    prevY = e.clientY;
  }, { signal });

  container.addEventListener('pointermove', e => {
    const city = isDragging && dragDist > 6 ? null : pickCity(e.clientX, e.clientY);
    container.style.cursor = city ? 'pointer' : '';
    options.onHover(city, e.clientX, e.clientY);
  }, { signal });
  container.addEventListener('pointerleave', e => options.onHover(null, e.clientX, e.clientY), { signal });
  container.addEventListener('click', e => {
    if (dragDist > 6) return; // Ziehen ist kein Klick
    const city = pickCity(e.clientX, e.clientY);
    if (city) options.onPick(city);
  }, { signal });

  const zoomBy = (delta: number): void => { targetZoom = clamp(targetZoom + delta, MIN_ZOOM, MAX_ZOOM); };
  container.addEventListener('wheel', e => {
    e.preventDefault();
    zoomBy(e.deltaY * 0.0025);
  }, { signal, passive: false });
  const pinchDistance = (e: TouchEvent): number =>
    Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  container.addEventListener('touchstart', e => {
    if (e.touches.length === 2) lastPinchDist = pinchDistance(e);
  }, { signal, passive: true });
  container.addEventListener('touchmove', e => {
    if (e.touches.length !== 2 || lastPinchDist === null) return;
    const dist = pinchDistance(e);
    zoomBy((lastPinchDist - dist) * 0.008);
    lastPinchDist = dist;
  }, { signal, passive: true });
  container.addEventListener('touchend', () => { lastPinchDist = null; }, { signal });

  window.addEventListener('resize', () => {
    camera.aspect = width() / height();
    camera.updateProjectionMatrix();
    renderer.setSize(width(), height());
  }, { signal });

  const observer = 'IntersectionObserver' in window
    ? new IntersectionObserver(entries => { inView = entries[0].isIntersecting; })
    : null;
  observer?.observe(container);

  /* ---------- Animationsschleife ---------- */
  const isIdle = (): boolean => paused || !inView || document.hidden;

  function animate(): void {
    raf = requestAnimationFrame(animate);
    if (isIdle()) return; // nichts rendern, solange der Globus nicht zu sehen ist

    currentZoom += (targetZoom - currentZoom) * 0.1;
    camera.position.z = currentZoom;

    if (targetRot) {
      globeGroup.rotation.y += (targetRot.y - globeGroup.rotation.y) * 0.06;
      globeGroup.rotation.x += (targetRot.x - globeGroup.rotation.x) * 0.06;
      if (Math.abs(targetRot.y - globeGroup.rotation.y) < 0.005) targetRot = null;
    } else if (!isDragging) {
      if (autoRotate) globeGroup.rotation.y += 0.0018;
      globeGroup.rotation.y += rotVelY;
      globeGroup.rotation.x = clamp(globeGroup.rotation.x + rotVelX, -1.05, 1.05);
      rotVelX *= 0.92;
      rotVelY *= 0.92;
    }

    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.progress += r.speed;
      r.sprite.position.lerpVectors(r.start, r.end, Math.min(1, r.progress));
      if (r.progress >= 1) {
        fxGroup.remove(r.sprite);
        r.sprite.material.dispose();
        explode(r.end, r.normal, r.color, r.palette);
        rockets.splice(i, 1);
      }
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const ring = rings[i];
      ring.age++;
      const t = ring.age / ring.maxAge, s = 1 + t * 9.5;
      ring.mesh.scale.set(s, s, 1);
      ring.material.opacity = (1 - t) * 0.85;
      if (ring.age >= ring.maxAge) {
        fxGroup.remove(ring.mesh);
        ring.material.dispose();
        rings.splice(i, 1);
      }
    }
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.age++;
      const { pos, vel, normal } = b;
      for (let j = 0; j < vel.length; j += 3) {
        vel[j] = vel[j] * 0.96 - normal.x * 0.00022;
        vel[j + 1] = vel[j + 1] * 0.96 - normal.y * 0.00022;
        vel[j + 2] = vel[j + 2] * 0.96 - normal.z * 0.00022;
        pos[j] += vel[j];
        pos[j + 1] += vel[j + 1];
        pos[j + 2] += vel[j + 2];
      }
      b.attr.needsUpdate = true;
      const material = b.points.material as THREE.PointsMaterial;
      material.opacity = Math.max(0, 1 - b.age / b.maxAge);
      if (b.age >= b.maxAge) {
        fxGroup.remove(b.points);
        b.points.geometry.dispose();
        material.dispose();
        bursts.splice(i, 1);
      }
    }
    renderer.render(scene, camera);
  }
  animate();

  window.setTimeout(launchGlobalFireworks, 400);
  intervals.push(window.setInterval(() => {
    if (isIdle()) return; // keine Raketen ansammeln, wenn nichts gerendert wird
    const salvo = Math.random() < 0.55 ? 3 : 2;
    for (let s = 0; s < salvo; s++) {
      const city = CITIES[Math.floor(Math.random() * CITIES.length)];
      window.setTimeout(() => spawnFirework(city), s * 140);
    }
  }, 550));
  // Streifen nur neu aufbauen, wenn Mitternacht in die nächste Zone gewandert ist
  intervals.push(window.setInterval(() => {
    if (midnightBandIndex() !== lastBandIdx) buildTimezoneBands();
  }, 30000));

  return {
    setZonesVisible(visible) {
      showZones = visible;
      tzGroup.visible = visible;
    },
    setAutoRotate(on) {
      autoRotate = on;
    },
    setPaused(value) {
      paused = value;
    },
    focusMidnight() {
      const base = -((getMidnightLongitude() + 90) * Math.PI) / 180;
      const current = globeGroup.rotation.y;
      // nächstgelegene Umdrehung wählen, damit der Globus den kürzesten Weg nimmt
      targetRot = { y: base + Math.round((current - base) / TAU) * TAU, x: 0.2 };
      rotVelX = rotVelY = 0;
    },
    zoomBy,
    launchGlobalFireworks,
    dispose() {
      disposed = true;
      abort.abort();
      cancelAnimationFrame(raf);
      observer?.disconnect();
      intervals.forEach(id => clearInterval(id));
      clearGroup(tzGroup);
      clearGroup(fxGroup);
      clearGroup(pinsGroup);
      pinGeometry.dispose();
      hitGeometry.dispose();
      hitMaterial.dispose();
      ringGeometry.dispose();
      starGeometry.dispose();
      earthMesh.geometry.dispose();
      earthMaterial.map?.dispose();
      earthMaterial.bumpMap?.dispose();
      earthMaterial.dispose();
      glowTexture.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
