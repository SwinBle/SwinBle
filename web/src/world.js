import * as THREE from 'three';
import { buildClouds, buildCrab, buildDeveloper, buildGround, buildPuff, buildShip, buildStar, buildSwap, buildTree } from './island.js';
import { random } from './voxels.js';

const TAU = Math.PI * 2;
const FOV = 26;

// Where the camera goes for each place: target, yaw, height above target, distance.
const VIEWS = {
  me: { target: [0.4, 5.6, 0], yaw: 0.2, rise: 16, distance: 64 },
  work: { target: [17, 3.4, 3], yaw: 0.12, rise: 9, distance: 48 },
  killerport: { target: [2.5, 3, 4], yaw: 0.1, rise: 9, distance: 36 },
  kidneyloop: { target: [8.6, 13.6, -2], yaw: 0.05, rise: 2, distance: 33 },
  shelf: { target: [-7.2, 3.2, 1], yaw: -0.3, rise: 11, distance: 31 },
  play: { target: [0, 7.5, 3], yaw: 0, rise: 7, distance: 60 },
};

const LIGHT = {
  night: { sky: 0x7f9ae0, ground: 0x2a2448, ambient: 1.25, key: 0xa9c1ff, keyPower: 1.9, lamp: 55, screen: 30, stars: 1 },
  day: { sky: 0xdff1ff, ground: 0x7a8a5a, ambient: 1.9, key: 0xfff0cf, keyPower: 3, lamp: 0, screen: 6, stars: 0 },
};

export function createWorld(canvas, { swaps, reducedMotion, onPick }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 400);
  scene.add(camera);

  const ambient = new THREE.HemisphereLight();
  const key = new THREE.DirectionalLight();
  key.position.set(-20, 36, 24);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, far: 120 });
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.04;
  const rim = new THREE.DirectionalLight(0x6a5cff, 0.9);
  rim.position.set(20, 10, -24);
  scene.add(ambient, key, rim);

  const island = new THREE.Group();
  scene.add(island);
  buildGround(island);
  const tree = buildTree(island);
  const developer = buildDeveloper(island);
  const crab = buildCrab(island);
  const puff = buildPuff(island);
  const swap = buildSwap(island, swaps);
  const ship = buildShip(scene);
  const clouds = buildClouds(scene);
  swap.show(0);
  swap.nameTags(false);

  const places = new Map([[developer.root, 'me'], [ship, 'work'], [crab.root, 'killerport'], [swap.root, 'kidneyloop'], [tree.root, 'shelf']]);

  // Stars and meteors hang off the camera, so they stay put while it moves.
  const point = new THREE.BoxGeometry(1, 1, 1);
  const sky = new THREE.Group();
  sky.position.z = -170;
  camera.add(sky);
  const skyDot = (x, y, size, color) => {
    const mesh = new THREE.Mesh(point, new THREE.MeshBasicMaterial({ color, transparent: true }));
    mesh.position.set(x, y, 0);
    mesh.scale.setScalar(size);
    sky.add(mesh);
    return mesh;
  };
  const stars = Array.from({ length: 110 }, () => ({
    mesh: skyDot((random() - 0.5) * 190, (random() - 0.5) * 84, 0.3 + random() * 0.35, [0xffffff, 0x9fc2ff, 0xffd9a0][Math.floor(random() * 3)]),
    phase: random(),
  }));
  const meteors = [[52, 36, 0.05], [-14, 38, 0.38], [70, 22, 0.7]].map(([x, y, start]) => ({
    x, y, start,
    trail: Array.from({ length: 16 }, (_, i) => skyDot(x, y, 1.15 * (1 - i / 20), i < 2 ? 0xffffff : i < 7 ? 0xbfe6ff : 0x6fa8ff)),
  }));

  const starMaterial = new THREE.MeshBasicMaterial();
  const falling = new Map();

  let view = VIEWS.me;
  let light = LIGHT.night;
  let round = null;
  let crate = -1;
  let voyage = 0;
  let sailed = 0;
  let snap = 0;
  let dust = 0;
  let clock = 0;
  let spin = 0;
  let offset = 0;
  let fit = 1;
  let dirty = true;
  const eye = { target: new THREE.Vector3(0, 0, 0), yaw: 0.9, rise: 34, distance: 96 };
  const now = { ...light, sky: new THREE.Color(light.sky), ground: new THREE.Color(light.ground), key: new THREE.Color(light.key) };

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const panel = parseFloat(getComputedStyle(canvas).getPropertyValue('--panel-space')) || 0;
    offset = panel / 2;
    fit = Math.max(1, 1.18 / ((width - panel) / height));
    const top = parseFloat(getComputedStyle(canvas).getPropertyValue('--top-space')) || 0;
    camera.setViewOffset(width, height, -offset, -top / 2, width, height);
    dirty = true;
  }

  function approach(k) {
    sailed += (voyage - sailed) * k;
    eye.target.lerp(new THREE.Vector3(...view.target), k);
    eye.yaw += (view.yaw + spin - eye.yaw) * k;
    eye.rise += (view.rise - eye.rise) * k;
    eye.distance += (view.distance * fit - eye.distance) * k;
    for (const name of ['sky', 'ground', 'key']) now[name].lerp(new THREE.Color(light[name]), k);
    for (const name of ['ambient', 'keyPower', 'lamp', 'screen', 'stars']) now[name] += (light[name] - now[name]) * k;
  }

  function pose(t) {
    const wave = (speed, phase = 0) => Math.sin(TAU * (t * speed + phase));
    const yaw = eye.yaw + 0.07 * wave(0.08);
    camera.position.set(
      eye.target.x + Math.sin(yaw) * eye.distance,
      eye.target.y + eye.rise,
      eye.target.z + Math.cos(yaw) * eye.distance,
    );
    camera.lookAt(eye.target);

    ambient.color.copy(now.sky);
    ambient.groundColor.copy(now.ground);
    ambient.intensity = now.ambient;
    key.color.copy(now.key);
    key.intensity = now.keyPower;
    developer.lamp.intensity = now.lamp;
    developer.screen.intensity = now.screen * (1 + 0.12 * wave(0.8));

    island.position.y = 0.3 * wave(0.16);
    developer.head.rotation.set(0.06 - 0.25 * Math.max(0, wave(0.16, 0.5)), -0.12 + 0.14 * wave(0.16, 0.3), 0);
    const blink = t % 3.4 > 3.25;
    developer.eyes.scale.y = blink ? 0.12 : 1;
    developer.eyes.position.y = blink ? 1.6 : 0;
    developer.arms.forEach((arm, i) => { arm.rotation.x = 0.09 * wave(2, i / 2); });

    const x = round ? round.x : 3.2 + 2.6 * wave(0.12);
    const walking = Math.abs(x - crab.root.position.x) > 0.001;
    crab.root.position.x = x;
    crab.root.position.y = 0.5 + (walking ? 0.14 * Math.abs(wave(1.4)) : 0);
    crab.legs.forEach((leg, i) => { leg.position.y = walking ? 0.2 * Math.max(0, wave(1.4, i / 2)) : 0; });
    crab.claws.forEach((claw, i) => { claw.rotation.z = (i ? -1 : 1) * (0.12 + 0.2 * Math.max(0, wave(0.5, i * 0.15)) + 0.6 * snap); });

    crab.arrow.visible = Boolean(round);
    crab.arrow.position.y = 4.6 + 0.3 * wave(1.2);
    puff.visible = dust > 0;
    puff.scale.set(1 + 2 * (1 - dust), dust, 1);

    clouds.forEach(({ root, x: cx, y, phase }) => root.position.set(cx + 1.6 * wave(0.1, phase), y + 0.4 * wave(0.13, phase), root.position.z));
    ship.position.set(27 - 6.5 * sailed, -1.6 + 0.3 * wave(0.14, 0.2), 4);
    ship.rotation.z = 0.02 * wave(0.11);
    swap.root.rotation.y = 0.3 * wave(0.1);
    swap.edges.forEach(({ a, b, dots }) => dots.forEach((dot, i) => dot.position.lerpVectors(a, b, 0.28 + 0.46 * ((i / 6 + t * 0.35) % 1))));
    tree.crates.forEach((box, i) => { box.position.y = 0.75 + (i === crate && view === VIEWS.shelf ? 1.1 + 0.25 * wave(0.6) : 0); });

    stars.forEach(({ mesh, phase }) => { mesh.material.opacity = now.stars * (0.55 + 0.4 * wave(0.2, phase)); });
    meteors.forEach(({ x: mx, y, start, trail }) => trail.forEach((dot, i) => {
      const travel = ((t / 9 + 1 - start) % 1) * 8 - i * 0.034;
      dot.visible = !reducedMotion && travel > 0 && travel < 1;
      dot.position.set(mx - 30 * travel, y - 16 * travel, 0);
      dot.material.opacity = now.stars * (1 - i / 16) * Math.min(1, (1 - travel) * 4);
    }));
    drawRound(t);
  }

  function drawRound(t) {
    const live = new Set(round?.stars.map((star) => star.id));
    for (const [id, mesh] of falling) {
      if (live.has(id)) continue;
      if (round) {
        puff.position.x = mesh.position.x;
        dust = 1;
      }
      island.remove(mesh);
      mesh.dispose();
      falling.delete(id);
    }
    for (const star of round?.stars ?? []) {
      if (!falling.has(star.id)) {
        const mesh = buildStar(starMaterial);
        falling.set(star.id, mesh);
        island.add(mesh);
      }
      const mesh = falling.get(star.id);
      mesh.position.set(star.x, star.y, 7.1);
      mesh.rotation.y = 0.6 * Math.sin(t * 5 + star.id);
    }
  }

  let last = 0;
  renderer.setAnimationLoop((time) => {
    const seconds = Math.min(0.05, (time - last) / 1000);
    last = time;
    if (reducedMotion && !dirty && !round) return;
    if (!reducedMotion) clock += seconds;
    snap = Math.max(0, snap - seconds * 3);
    dust = Math.max(0, dust - seconds * 3);
    approach(reducedMotion ? 1 : 1 - Math.exp(-seconds * 3.6));
    pose(clock);
    renderer.render(scene, camera);
    dirty = snap > 0 || dust > 0;
  });

  const ray = new THREE.Raycaster();
  function placeAt(event) {
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2), camera);
    const hit = ray.intersectObjects([...places.keys()], true).find(({ object }) => object.visible);
    for (let node = hit?.object; node; node = node.parent) if (places.has(node)) return places.get(node);
    return null;
  }

  let drag = null;
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    drag = { x: event.clientX, spin, moved: false };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (round) return;
    if (!drag) {
      canvas.style.cursor = placeAt(event) ? 'pointer' : 'grab';
      return;
    }
    const distance = event.clientX - drag.x;
    drag.moved ||= Math.abs(distance) > 6;
    spin = Math.max(-1.1, Math.min(1.1, drag.spin - distance * 0.006));
    dirty = true;
  });
  canvas.addEventListener('pointerup', (event) => {
    const place = !round && drag && !drag.moved && placeAt(event);
    drag = null;
    if (place) onPick(place);
  });
  canvas.addEventListener('pointercancel', () => { drag = null; });

  new ResizeObserver(resize).observe(canvas);
  resize();

  const change = (apply) => (value) => { apply(value); dirty = true; };
  return {
    go: change((name) => {
      view = VIEWS[name];
      spin = 0;
      swap.nameTags(name === 'kidneyloop');
    }),
    setTime: change((name) => { light = LIGHT[name]; }),
    showSwap: change((done) => swap.show(done)),
    liftCrate: change((index) => { crate = index; }),
    sailTo: change((progress) => { voyage = progress; }),
    setRound: change((next) => {
      round = next;
      if (round) spin = 0;
    }),
    snapClaws: change(() => { snap = 1; }),
    // Screen position to crab position, along the front edge of the island.
    crabXAt(clientX) {
      const box = canvas.getBoundingClientRect();
      const halfWidth = Math.tan((FOV * Math.PI) / 360) * eye.distance * camera.aspect;
      return (((clientX - box.left - offset) / box.width) * 2 - 1) * halfWidth;
    },
  };
}
