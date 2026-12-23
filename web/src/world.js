import * as THREE from 'three';
import { buildClouds, buildCrab, buildDeveloper, buildGround, buildShip, buildStar, buildSwap, buildTree, cubelet, halo } from './island.js';
import { random } from './voxels.js';

const TAU = Math.PI * 2;
const FOV = 26;

// Where the camera goes for each place: target, yaw, height above target, distance.
// moon moves the moon and the sun aside when they would sit behind something. narrowMoon does it on phones and tablets.
const MOON = [4, 25];
const VIEWS = {
  me: { target: [0.4, 5.6, 0], yaw: 0.2, rise: 16, distance: 64, narrowMoon: [4, 28] },
  work: { target: [19, 3.4, 3], yaw: 0.12, rise: 9, distance: 52 },
  killerport: { target: [2.5, 3, 4], yaw: 0.1, rise: 9, distance: 36, moon: [35, 19] },
  kidneyloop: { target: [8.6, 15.2, -2], yaw: 0.05, rise: 2, distance: 33, moon: [33, 21] },
  shelf: { target: [-7.2, 3.2, 1], yaw: -0.3, rise: 11, distance: 31, moon: [-31, 0] },
  play: { target: [0, 7.5, 3], yaw: 0, rise: 7, distance: 60, moon: [33, 25], narrowMoon: [-3, 25] },
};

const LIGHT = {
  night: { sky: 0x7f9ae0, ground: 0x2a2448, ambient: 1.25, key: 0xc2ccff, keyPower: 1.9, lamp: 32, screen: 18, stars: 1 },
  day: { sky: 0xdff1ff, ground: 0xa89878, ambient: 2, key: 0xfff0cf, keyPower: 3, lamp: 0, screen: 1.5, stars: 0 },
};

const FULL_4K = 3840;
const SHADOW_SIZE = matchMedia('(pointer: coarse)').matches ? 4096 : 6144;

// A spring without bounce. It starts and stops softly, at the same speed on every display.
function glide(value, speed, goal, time, seconds) {
  const rate = 2 / time;
  const x = rate * seconds;
  const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const gap = value - goal;
  const pull = (speed + rate * gap) * seconds;
  return [goal + (gap + pull) * decay, (speed - rate * pull) * decay];
}

export function createWorld(canvas, { swaps, onPick }) {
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
  key.shadow.mapSize.set(SHADOW_SIZE, SHADOW_SIZE);
  Object.assign(key.shadow.camera, { left: -25, right: 30, top: 26, bottom: -18, far: 120 });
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
    const mesh = new THREE.Mesh(point, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false }));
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

  const disc = (radius, colours, bite) => {
    const root = new THREE.Group();
    for (let x = -radius; x <= radius; x++) {
      for (let y = -radius; y <= radius; y++) {
        if (Math.hypot(x, y) > radius + 0.4 || (bite && Math.hypot(x + 3, y - 2) < radius)) continue;
        const dot = new THREE.Mesh(point, new THREE.MeshBasicMaterial({ color: colours[Math.floor(random() * colours.length)] }));
        dot.position.set(x, y, 0);
        root.add(dot);
      }
    }
    sky.add(root);
    return root;
  };
  const moon = disc(5, [0xfff3cf, 0xffeab5, 0xf7dfa0], true);
  const moonGlow = halo(moon, 0xfff0c0, 34);
  const sun = disc(5, [0xffe07a, 0xffd75e, 0xffe894], false);
  halo(sun, 0xfff6c8, 30);

  const lampGlow = halo(developer.root, 0xffc46b, 7);
  lampGlow.position.set(4, 7.4, 3.5);
  const fireflies = Array.from({ length: 16 }, () => ({
    mesh: cubelet(island, '#ffe98a'), x: (random() * 2 - 1) * 11, y: 2 + random() * 5, z: (random() * 2 - 1) * 8, phase: random(),
  }));
  const leaves = Array.from({ length: 7 }, (_, i) => ({ mesh: cubelet(island, i % 2 ? '#5bbd83' : '#88d46c'), x: -11.5 + random() * 6, z: -7 + random() * 6, phase: i / 7 }));
  const smoke = Array.from({ length: 5 }, () => cubelet(ship, '#e6eaff'));
  const sparks = Array.from({ length: 30 }, () => ({ mesh: cubelet(island, '#ffffff'), life: 0, x: 0, y: 0, vx: 0, vy: 0 }));
  let nextSpark = 0;
  function burst(x, y, count, color, power) {
    for (let i = 0; i < count; i++) {
      const spark = sparks[nextSpark++ % sparks.length];
      const angle = Math.PI * ((i + 0.5) / count) + (random() - 0.5) * 0.5;
      const push = power * (0.55 + 0.6 * random());
      Object.assign(spark, { life: 1, x, y, vx: Math.cos(angle) * push, vy: Math.sin(angle) * push });
      spark.mesh.material.color.set(color);
    }
  }

  const starMesh = buildStar(new THREE.MeshBasicMaterial());
  starMesh.castShadow = false;
  const falling = new Map();

  let view = VIEWS.me;
  let light = LIGHT.night;
  let round = null;
  let crate = -1;
  let voyage = 0;
  let sailed = 0;
  let snap = 0;
  let lean = 0;
  let stride = 0;
  let served = 0;
  const pops = swaps.map(() => 0);
  const lifts = tree.crates.map(() => 0);
  const gaze = { x: 0, y: 0, goalX: 0, goalY: 0 };
  let quality = 1;
  let density = 0;
  let posedRound = null;
  let shift = 0;
  let clock = 0;
  let spin = 0;
  let offset = 0;
  let fit = 1;
  let narrow = false;
  let dirty = true;
  let still = false;
  let drag = null;
  const eye = { x: 0, y: 0, z: 0, yaw: 0.9, rise: 34, distance: 96, moonX: MOON[0], moonY: MOON[1] };
  const speed = { x: 0, y: 0, z: 0, yaw: 0, rise: 0, distance: 0, moonX: 0, moonY: 0 };
  const aim = new THREE.Vector3();
  const tint = new THREE.Color();
  const now = { ...light, sky: new THREE.Color(light.sky), ground: new THREE.Color(light.ground), key: new THREE.Color(light.key) };

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    density = devicePixelRatio;
    // Draw every pixel of the display, up to 4K.
    renderer.setPixelRatio(Math.min(devicePixelRatio, FULL_4K / Math.max(width, height)) * quality);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const panel = parseFloat(getComputedStyle(canvas).getPropertyValue('--panel-space')) || 0;
    offset = panel / 2;
    narrow = panel === 0;
    fit = Math.max(1, 1.18 / ((width - panel) / height));
    const top = parseFloat(getComputedStyle(canvas).getPropertyValue('--top-space')) || 0;
    // The camera backs away in narrow windows, so the sky moves back and grows with it.
    sky.position.z = -170 * fit;
    sky.scale.setScalar(fit);
    camera.far = 400 * fit;
    camera.setViewOffset(width, height, -offset, -top / 2, width, height);
    dirty = true;
  }

  function approach(seconds) {
    const [x, y, z] = view.target;
    const [moonX, moonY] = (narrow && view.narrowMoon) || view.moon || MOON;
    const goal = { x, y, z, moonX, moonY, yaw: view.yaw + spin, rise: view.rise, distance: view.distance * fit };
    for (const name of Object.keys(goal)) {
      if (still) eye[name] = goal[name];
      else [eye[name], speed[name]] = glide(eye[name], speed[name], goal[name], drag && name === 'yaw' ? 0.12 : 0.55, seconds);
    }
    const k = still ? 1 : 1 - Math.exp(-seconds * 3.6);
    sailed += (voyage - sailed) * k;
    gaze.x += (gaze.goalX - gaze.x) * k;
    gaze.y += (gaze.goalY - gaze.y) * k;
    lifts.forEach((lift, i) => { lifts[i] += ((i === crate && view === VIEWS.shelf ? 1 : 0) - lift) * k; });
    for (const name of ['sky', 'ground', 'key']) now[name].lerp(tint.set(light[name]), k);
    for (const name of ['ambient', 'keyPower', 'lamp', 'screen', 'stars']) now[name] += (light[name] - now[name]) * k;
  }

  function pose(t) {
    const wave = (speed, phase = 0) => Math.sin(TAU * (t * speed + phase));
    const yaw = eye.yaw + 0.07 * wave(0.08);
    camera.position.set(
      eye.x + Math.sin(yaw) * eye.distance,
      eye.y + eye.rise,
      eye.z + Math.cos(yaw) * eye.distance,
    );
    camera.lookAt(aim.set(eye.x, eye.y, eye.z));

    ambient.color.copy(now.sky);
    ambient.groundColor.copy(now.ground);
    ambient.intensity = now.ambient;
    key.color.copy(now.key);
    key.intensity = now.keyPower;
    developer.lamp.intensity = now.lamp;
    developer.bulb.material.color.set(0x8a7a55).lerp(tint.set(0xfff2c4), now.stars);
    lampGlow.material.opacity = now.stars * (0.9 + 0.1 * wave(0.7));
    moon.position.set(eye.moonX, eye.moonY - 100 * (1 - now.stars) ** 2, 0);
    moonGlow.material.opacity = 0.8 + 0.2 * wave(0.1);
    sun.position.set(eye.moonX, eye.moonY - 100 * now.stars ** 2, 0);
    developer.screen.intensity = now.screen * (1 + 0.12 * wave(0.8));

    island.position.y = 0.3 * wave(0.16);
    developer.head.rotation.set(0.06 - 0.16 * Math.max(0, wave(0.16, 0.5)) + 0.16 * gaze.y, -0.12 + 0.1 * wave(0.16, 0.3) + 0.4 * gaze.x, 0.03 * wave(0.16, 0.1));
    const blink = t % 3.4 > 3.25;
    developer.eyes.scale.y = blink ? 0.12 : 1;
    developer.eyes.position.y = blink ? 1.6 : 0;
    // Types in bursts, with short breaks to think.
    const typing = Math.min(1, Math.max(0, 2.5 * wave(0.13) + 1.6));
    developer.arms.forEach((arm, i) => { arm.rotation.x = 0.1 * typing * wave(2.6, i / 2); });
    developer.steam.forEach((puff, i) => {
      const rise = (t * 0.3 + i / 5) % 1;
      puff.position.set(-3.75 + 0.35 * Math.sin(TAU * (rise * 0.9 + i / 5)), 6.4 + 1.6 * rise, 3.75);
      puff.scale.setScalar(0.45 - 0.25 * rise);
      puff.material.opacity = 0.5 * Math.min(1, rise * 5) * (1 - rise);
    });
    tree.crown.rotation.set(0.012 * wave(0.17, 0.2), 0, 0.02 * wave(0.21));

    const goal = round ? round.x : 3.2 + 2.6 * wave(0.12);
    if (round !== posedRound) {
      shift = crab.root.position.x - goal;
      posedRound = round;
    }
    shift *= still ? 0 : 0.85;
    const x = goal + shift;
    const walked = x - crab.root.position.x;
    stride += ((Math.abs(walked) > 0.001 ? 1 : 0) - stride) * 0.15;
    lean += (Math.max(-0.16, Math.min(0.16, -walked)) - lean) * 0.15;
    crab.root.rotation.z = lean;
    crab.root.position.x = x;
    crab.root.position.y = 0.5 + stride * 0.14 * Math.abs(wave(1.4));
    crab.legs.forEach((leg, i) => { leg.position.y = stride * 0.2 * Math.max(0, wave(1.4, i / 2)); });
    crab.claws.forEach((claw, i) => { claw.rotation.z = (i ? -1 : 1) * (0.12 + 0.2 * Math.max(0, wave(0.5, i * 0.15)) + 0.6 * snap); });

    crab.arrow.visible = Boolean(round);
    crab.arrow.position.y = 4.6 + 0.3 * wave(1.2);
    sparks.forEach(({ mesh, life, x: sx, y }) => {
      mesh.visible = life > 0;
      mesh.position.set(sx, y, 7.4);
      mesh.rotation.z = life * 5;
      mesh.scale.setScalar(0.15 + 0.4 * life);
      mesh.material.opacity = Math.min(1, life * 2);
    });
    fireflies.forEach(({ mesh, x: fx, y, z, phase }) => {
      mesh.position.set(fx + 1.4 * wave(0.07, phase), y + 0.9 * wave(0.11, phase * 3), z + 1.4 * wave(0.05, phase * 2));
      mesh.scale.setScalar(0.22);
      mesh.material.opacity = now.stars * Math.max(0, wave(0.24, phase));
    });
    leaves.forEach(({ mesh, x: lx, z, phase }) => {
      const fall = (t * 0.09 + phase) % 1;
      mesh.position.set(lx + 1.6 * Math.sin(TAU * fall * 1.5) + 2 * fall, 8 - 7.3 * fall, z + 3 * fall);
      mesh.rotation.set(fall * 9, fall * 7, 0);
      mesh.scale.set(0.42, 0.12, 0.42);
      mesh.material.opacity = Math.min(1, fall * 8, (1 - fall) * 8);
    });
    smoke.forEach((puff, i) => {
      const rise = (t * 0.22 + i / 5) % 1;
      puff.position.set(4.4 + 2.6 * rise * rise, 7.7 + 3.6 * rise, 0);
      puff.scale.setScalar(0.5 + 0.7 * rise);
      puff.material.opacity = 0.55 * Math.min(1, rise * 5) * (1 - rise);
    });
    swap.nodes.forEach((node, i) => node.scale.setScalar(1 + 0.45 * Math.sin(Math.PI * pops[i]) * pops[i]));

    clouds.forEach(({ root, x: cx, y, phase }) => root.position.set(cx + 1.6 * wave(0.1, phase), y + 0.4 * wave(0.13, phase), root.position.z));
    ship.position.set(27 - 6.5 * sailed, -1.6 + 0.3 * wave(0.14, 0.2), 4);
    ship.rotation.z = 0.02 * wave(0.11);
    swap.root.rotation.y = 0.3 * wave(0.1);
    swap.edges.forEach(({ a, b, dots }) => dots.forEach((dot, i) => {
      const along = (i / dots.length + t * 0.35) % 1;
      dot.position.lerpVectors(a, b, 0.28 + 0.46 * along);
      dot.scale.setScalar(Math.min(1, 6 * along, 6 * (1 - along)));
    }));
    tree.crates.forEach((box, i) => { box.position.y = 0.75 + lifts[i] * (1.1 + 0.25 * wave(0.4)); box.rotation.y = lifts[i] * 0.35 * wave(0.2); });

    stars.forEach(({ mesh, phase }) => { mesh.material.opacity = now.stars * (0.55 + 0.4 * wave(0.2, phase)); });
    meteors.forEach(({ x: mx, y, start, trail }) => trail.forEach((dot, i) => {
      const travel = ((t / 9 + 1 - start) % 1) * 8 - i * 0.034;
      dot.visible = !still && travel > 0 && travel < 1;
      dot.position.set(mx - 30 * travel, y - 16 * travel, 0);
      dot.material.opacity = now.stars * (1 - i / 16) * Math.min(1, (1 - travel) * 4);
    }));
    drawRound(t);
  }

  function drawRound(t) {
    const live = new Set(round?.stars.map((star) => star.id));
    for (const [id, mesh] of falling) {
      if (live.has(id)) continue;
      island.remove(mesh);
      falling.delete(id);
    }
    for (const star of round?.stars ?? []) {
      if (!falling.has(star.id)) {
        const mesh = starMesh.clone();
        falling.set(star.id, mesh);
        island.add(mesh);
      }
      const mesh = falling.get(star.id);
      mesh.position.set(star.x, star.y, 7.1);
      mesh.rotation.y = 0.6 * Math.sin(t * 5 + star.id);
    }
  }

  // Lowers the resolution while the display cannot keep up. A step that does not help is undone,
  // because then the display itself is slow, for example a 30 Hz screen or a power saver.
  // After a long fast stretch it tries one step up. A step up that turns out slow doubles the wait.
  const watch = { frames: 0, seconds: 0, slow: 0, fast: 0, patience: 10, before: 0, raised: false, settled: false };
  function keepSmooth(seconds) {
    watch.frames += 1;
    watch.seconds += seconds;
    if (watch.seconds < 1.5) return;
    const rate = watch.frames / watch.seconds;
    watch.frames = 0;
    watch.seconds = 0;
    // Once the display is fast again, a later slowdown deserves a new try.
    if (rate > 50) watch.settled = false;
    if (watch.settled) return;
    if (watch.raised && rate < 50) {
      watch.raised = false;
      watch.patience *= 2;
      quality *= 0.8;
      resize();
      return;
    }
    watch.raised = false;
    if (watch.before && rate < watch.before * 1.1) {
      quality /= 0.8;
      watch.settled = true;
      resize();
      return;
    }
    watch.before = 0;
    watch.fast = rate > 50 ? watch.fast + 1 : 0;
    if (quality < 1 && watch.fast >= watch.patience) {
      watch.fast = 0;
      watch.raised = true;
      quality = Math.min(1, quality / 0.8);
      resize();
      return;
    }
    watch.slow = rate < 40 ? watch.slow + 1 : 0;
    if (watch.slow < 2 || quality < 0.5) return;
    watch.before = rate;
    quality *= 0.8;
    resize();
  }

  function draw() {
    pose(clock);
    renderer.render(scene, camera);
  }

  let last = 0;
  renderer.setAnimationLoop((time) => {
    const elapsed = (time - last) / 1000;
    const seconds = Math.min(0.05, elapsed);
    last = time;
    if (devicePixelRatio !== density) resize();
    if (still && !dirty && !round) return;
    if (!still && elapsed < 1) keepSmooth(elapsed);
    if (!still) clock += seconds;
    snap = Math.max(0, snap - seconds * 3);
    pops.forEach((pop, i) => { pops[i] = Math.max(0, pop - seconds * 2); });
    for (const spark of sparks) {
      if (spark.life === 0) continue;
      spark.life = Math.max(0, spark.life - seconds * 1.6);
      spark.vy -= 22 * seconds;
      spark.x += spark.vx * seconds;
      spark.y += spark.vy * seconds;
    }
    approach(seconds);
    draw();
    dirty = snap > 0 || pops.some(Boolean) || sparks.some(({ life }) => life > 0) || Math.abs(shift) > 0.01;
  });

  const ray = new THREE.Raycaster();
  function placeAt(event) {
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2), camera);
    const hit = ray.intersectObjects([...places.keys()], true).find(({ object }) => object.visible);
    for (let node = hit?.object; node; node = node.parent) if (places.has(node)) return places.get(node);
    return null;
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || drag) return;
    drag = { id: event.pointerId, x: event.clientX, spin, moved: false };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (round) return;
    if (drag && !event.buttons) drag = null;
    if (!drag) {
      canvas.style.cursor = placeAt(event) ? 'pointer' : 'grab';
      return;
    }
    if (event.pointerId !== drag.id) return;
    const distance = event.clientX - drag.x;
    drag.moved ||= Math.abs(distance) > 6;
    spin = Math.max(-1.1, Math.min(1.1, drag.spin - distance * 0.006));
    dirty = true;
  });
  canvas.addEventListener('pointerup', (event) => {
    if (event.pointerId !== drag?.id) return;
    const place = !round && !drag.moved && placeAt(event);
    drag = null;
    if (place) onPick(place);
  });
  canvas.addEventListener('pointercancel', (event) => { if (event.pointerId === drag?.id) drag = null; });

  addEventListener('pointermove', (event) => {
    if (still) return;
    gaze.goalX = (event.clientX / innerWidth) * 2 - 1;
    gaze.goalY = (event.clientY / innerHeight) * 2 - 1;
  });

  canvas.addEventListener('webglcontextrestored', () => { dirty = true; });

  // Resizing clears the canvas, so draw again before the browser shows it.
  new ResizeObserver(() => {
    resize();
    draw();
  }).observe(canvas);
  resize();

  const change = (apply) => (value) => { apply(value); dirty = true; };
  return {
    go: change((name) => {
      view = VIEWS[name];
      spin = 0;
      swap.nameTags(name === 'kidneyloop');
    }),
    setStill: change((next) => { still = next; }),
    setTime: change((name) => { light = LIGHT[name]; }),
    showSwap: change((done) => {
      swap.show(done);
      if (done > served) pops[done - 1] = 1;
      served = done;
    }),
    liftCrate: change((index) => { crate = index; }),
    sailTo: change((progress) => { voyage = progress; }),
    setRound: change((next) => {
      round = next;
      drag = null;
      if (round) spin = 0;
    }),
    snapClaws: change(() => { snap = 1; }),
    land: change(({ kind, x }) => {
      if (kind === 'caught') {
        snap = 1;
        burst(x, 3.4, 9, '#ffcf5c', 11);
      } else {
        burst(x, 1, 5, '#ffffff', 5);
      }
    }),
    // Screen position to crab position, along the front edge of the island.
    crabXAt(clientX) {
      const box = canvas.getBoundingClientRect();
      const halfWidth = Math.tan((FOV * Math.PI) / 360) * eye.distance * camera.aspect;
      return (((clientX - box.left - offset) / box.width) * 2 - 1) * halfWidth;
    },
  };
}
