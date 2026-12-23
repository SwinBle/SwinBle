import * as THREE from 'three';
import { Voxels, pick, random, shade } from './voxels.js';

const HALF = 0.5;
const SKIN = '#f4c9a0';
const HAIR = shade(['#6b4630', '#5b3a28', '#7a5138']);
const SHIRT = shade(['#f7f7f2', '#ecebe4']);
const WOOD = shade(['#a8683c', '#b37244', '#9c5f36']);
const GRASS = shade(['#6fbf5b', '#7ccb62', '#64b154', '#88d46c']);
const SOIL = shade(['#8a5a3c', '#7a4e34', '#96643f']);
const ROCK = shade(['#5c5f73', '#6b6f85', '#50536a']);
const LEAF = shade(['#3f9b6a', '#49ab74', '#358a5e', '#5bbd83']);
const SHELL = shade(['#f0672f', '#e4572a', '#f67a3c']);

function group(parent, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

const speck = new THREE.BoxGeometry(1, 1, 1);

// A small see-through cube, for steam, sparks, leaves and fireflies.
export function cubelet(parent, color) {
  const mesh = new THREE.Mesh(speck, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false }));
  parent.add(mesh);
  return mesh;
}

// A halo in flat steps, the way an 8-bit screen would draw a glow.
export function halo(parent, color, size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 24;
  const ink = canvas.getContext('2d');
  ink.fillStyle = '#ffffff';
  for (let x = 0; x < 24; x++) {
    for (let y = 0; y < 24; y++) {
      const ring = Math.ceil((1 - Math.hypot(x - 11.5, y - 11.5) / 12) * 4);
      if (ring <= 0) continue;
      ink.globalAlpha = ring * 0.04;
      ink.fillRect(x, y, 1, 1);
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.magFilter = THREE.NearestFilter;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, depthWrite: false }));
  sprite.scale.setScalar(size);
  sprite.raycast = () => {};
  parent.add(sprite);
  return sprite;
}

export function buildGround(parent) {
  const ground = new Voxels();
  const flowers = new Voxels();
  for (let x = -13; x <= 13; x++) {
    for (let z = -10; z <= 10; z++) {
      const edge = Math.hypot(x / 13, z / 10) + (random() - 0.5) * 0.07;
      if (edge > 1) continue;
      ground.set(x, 0, z, GRASS());
      const depth = Math.floor((1 - edge) * 11 + random() * 2) + 1;
      for (let y = 1; y <= depth; y++) ground.set(x, -y, z, y < 3 ? SOIL() : ROCK());
      const clear = Math.abs(x) > 5 && z < 5 && edge < 0.9 && !(x < -4 && z < 1);
      if (clear && random() < 0.2) {
        flowers.set(x * 2, 1, z * 2, '#4f9b45').set(x * 2, 2, z * 2, pick(['#ffd34d', '#ff8fb1', '#ffffff']));
      }
    }
  }
  parent.add(ground.mesh(), flowers.mesh(HALF));
}

// The tree and the four crates under it, one per project on the shelf.
export function buildTree(parent) {
  const root = group(parent, 0, 0, 0);
  root.add(new Voxels().fill([-9, -8], [1, 7], [-5, -4], shade(['#7b4b2d', '#6b4027'])).mesh());
  const crown = group(root, -8.5, 6, -4.5);
  const leaves = new Voxels();
  for (let x = -13; x <= -4; x++)
    for (let y = 6; y <= 13; y++)
      for (let z = -9; z <= 0; z++)
        if (Math.hypot(x + 8.5, (y - 9.5) * 1.15, z + 4.5) + (random() - 0.5) * 0.9 < 4.4) leaves.set(x, y, z, LEAF());
  const foliage = leaves.mesh();
  foliage.position.set(8.5, -6, 4.5);
  crown.add(foliage);

  const crates = ['#7cc4ff', '#ff8fb1', '#ffcf5c', '#ff9a5c'].map((colour, i) => {
    const crate = group(root, -10.2 + i * 2, 0.75, 0.6 + (i % 2) * 1.3);
    crate.add(new Voxels()
      .fill([-1, 1], [0, 2], [-1, 1], WOOD)
      .fill([-1, 1], [1, 1], [-1, 1], colour)
      .fill([0, 0], [0, 2], [1, 1], colour)
      .mesh(HALF));
    return crate;
  });
  return { root, crates, crown };
}

export function buildDeveloper(parent) {
  const root = group(parent, -1.2, 0.5, -2.2);
  root.rotation.y = 1.12;
  const chair = new Voxels()
    .fill([-4, 4], [4, 4], [-4, 4], '#3d4663').fill([-4, 4], [5, 14], [-5, -5], '#4a5578')
    .fill([0, 0], [1, 3], [0, 0], '#8089a5').fill([-3, 3], [0, 0], [0, 0], '#2b3047').fill([0, 0], [0, 0], [-3, 3], '#2b3047');
  const body = new Voxels()
    .fill([-3, 3], [5, 13], [-2, 1], SHIRT).fill([-1, 1], [14, 14], [-1, 0], SKIN);
  for (const [a, b] of [[-3, -1], [1, 3]]) {
    body.fill([a, b], [5, 7], [0, 6], '#46507a').fill([a, b], [1, 4], [5, 6], '#46507a').fill([a, b], [0, 0], [5, 8], '#e8e4da');
  }
  const desk = new Voxels().fill([-10, 10], [9, 9], [5, 15], WOOD).fill([6, 9], [3, 8], [7, 14], WOOD);
  for (const x of [-10, 10]) for (const z of [5, 15]) desk.fill([x, x], [0, 8], [z, z], WOOD);
  const gear = new Voxels()
    .fill([-5, 5], [10, 10], [7, 9], (x, y, z) => ((x + z) % 2 ? '#cfd6e6' : '#aeb8cf'))
    .fill([-2, 2], [10, 10], [12, 14], '#2f3650').fill([0, 0], [11, 12], [13, 13], '#2f3650').fill([-7, 7], [13, 21], [13, 13], '#3a4260')
    .fill([-8, -7], [10, 12], [7, 8], '#ff7a59').set(-9, 11, 7, '#ff7a59')
    .fill([7, 9], [10, 10], [11, 13], '#ffcf5c').fill([8, 8], [11, 18], [12, 12], '#ffcf5c')
    .fill([8, 8], [18, 18], [8, 11], '#ffcf5c').fill([7, 9], [16, 17], [6, 8], '#ffcf5c');
  for (const part of [chair, body, desk, gear]) root.add(part.mesh(HALF));

  const code = new Voxels().fill([-6, 6], [14, 20], [12, 12], '#12324a');
  for (let y = 20; y >= 14; y -= 2) {
    for (let x = 5; x > -5; x--) {
      const colour = pick(['#4ade9a', '#ff9a5c', '#7cc4ff', '#e6edf3']);
      for (let n = Math.ceil(random() * 4); n > 0 && x > -6; n--, x--) code.set(x, y, 12, colour);
    }
  }
  root.add(code.mesh(HALF, new THREE.MeshBasicMaterial()));
  root.add(new Voxels().set(0, 17, 14, '#8dffd0').mesh(HALF, new THREE.MeshBasicMaterial()));

  const head = group(root, 0, 7.4, 0);
  head.add(new Voxels()
    .fill([-4, 4], [0, 8], [-4, 3], SKIN)
    .fill([-4, 4], [7, 10], [-4, 4], HAIR).fill([-4, 4], [1, 10], [-5, -3], HAIR)
    .fill([-5, -5], [4, 9], [-4, 1], HAIR).fill([5, 5], [4, 9], [-4, 1], HAIR)
    .fill([-4, -2], [6, 6], [4, 4], HAIR).fill([1, 3], [6, 6], [4, 4], HAIR).fill([-1, 1], [11, 11], [-3, 1], HAIR)
    .set(0, 1, 3, '#d98c7a').set(-3, 2, 3, '#f2a893').set(3, 2, 3, '#f2a893')
    .mesh(HALF));
  const eyes = new Voxels().fill([-2, -2], [3, 4], [4, 4], '#2a2030').fill([2, 2], [3, 4], [4, 4], '#2a2030').mesh(HALF);
  head.add(eyes);

  const arms = [-1, 1].map((side) => {
    const arm = group(root, side * 2.1, 6.1, 0);
    arm.add(new Voxels().fill([-1, 0], [-3, 1], [-1, 1], SHIRT).fill([-1, 0], [-2, -1], [2, 7], SKIN).mesh(HALF));
    return arm;
  });

  const lamp = new THREE.PointLight(0xffb45c, 0, 17, 1.7);
  lamp.position.set(3.6, 7, 3.5);
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.2, 1.4), new THREE.MeshBasicMaterial({ color: 0xfff2c4 }));
  bulb.position.set(4, 7.68, 3.5);
  root.add(bulb);
  const screen = new THREE.PointLight(0x6fd8ff, 0, 10, 1.5);
  screen.position.set(-0.5, 8.4, 4.6);
  root.add(lamp, screen);
  const steam = Array.from({ length: 5 }, () => cubelet(root, '#ffffff'));
  return { root, head, eyes, arms, lamp, bulb, screen, steam };
}

export function buildCrab(parent) {
  const size = 0.36;
  const root = group(parent, 3, 0.5, 7.1);
  root.add(new Voxels()
    .fill([-4, 4], [2, 5], [-2, 2], SHELL).fill([-3, 3], [6, 6], [-1, 1], SHELL)
    .fill([-2, -2], [6, 8], [2, 2], '#fff').fill([2, 2], [6, 8], [2, 2], '#fff')
    .set(-2, 8, 3, '#1c1720').set(2, 8, 3, '#1c1720').fill([-1, 1], [3, 3], [3, 3], '#1c1720')
    .mesh(size));
  const legs = [0, 1].map((phase) => {
    const set = new Voxels();
    for (const side of [-1, 1])
      for (let i = 0; i < 3; i++)
        if ((i + (side > 0)) % 2 === phase)
          set.fill([side * 5, side * 5], [1, 2], [i * 2 - 2, i * 2 - 2], '#c9441f').fill([side * 6, side * 6], [0, 1], [i * 2 - 2, i * 2 - 2], '#c9441f');
    const mesh = set.mesh(size);
    root.add(mesh);
    return mesh;
  });
  const claws = [-1, 1].map((side) => {
    const claw = group(root, side * 2, 1.6, 0.8);
    const [a, b] = side < 0 ? [-2, 0] : [0, 2];
    claw.add(new Voxels().fill([a, b], [0, 2], [0, 1], SHELL).fill([a, a], [3, 4], [0, 1], SHELL).fill([b, b], [3, 4], [0, 1], SHELL).mesh(size));
    return claw;
  });
  const arrow = new Voxels()
    .fill([-3, 3], [2, 2], [0, 0], '#ffcf5c').fill([-2, 2], [1, 1], [0, 0], '#ffcf5c').fill([-1, 1], [0, 0], [0, 0], '#ffcf5c').fill([0, 0], [-1, -1], [0, 0], '#ffcf5c')
    .mesh(size, new THREE.MeshBasicMaterial());
  root.add(arrow);
  return { root, legs, claws, arrow };
}

export function buildClouds(parent) {
  return [[-18, 12, -10, 1], [19, 1, -13, 0.9], [-19, -3, 2, 0.7]].map(([x, y, z, scale], i) => {
    const cloud = new Voxels();
    for (let a = -5; a <= 5; a++)
      for (let b = 0; b <= 3; b++)
        for (let c = -2; c <= 2; c++)
          if (Math.hypot(a / 5.4, b / 3.6, c / 2.8) + (random() - 0.5) * 0.2 < 1) cloud.set(a, b, c, pick(['#fff', '#f1f5ff', '#e4ecfb']));
    const root = group(parent, x, y, z);
    root.add(cloud.mesh(0.8 * scale));
    return { root, x, y, phase: i / 3 };
  });
}

// A cargo ship that floats beside the island and docks when a shipment arrives.
export function buildShip(parent) {
  const root = group(parent, 0, 0, 0);
  const ship = new Voxels()
    .fill([-9, 9], [2, 3], [-3, 3], shade(['#c8432b', '#b93a24'])).fill([-8, 8], [1, 1], [-2, 2], '#8f2d1d').fill([-6, 6], [0, 0], [-1, 1], '#7a2618')
    .fill([-10, -10], [3, 4], [-2, 2], '#c8432b').fill([-9, 9], [4, 4], [-3, 3], '#e6eaff')
    .fill([6, 8], [5, 9], [-2, 2], '#ffffff').fill([5, 5], [8, 8], [-2, 2], '#7cc4ff').fill([7, 7], [10, 12], [0, 0], '#ffcf5c').fill([7, 7], [12, 12], [0, 0], '#171a45');
  const colours = ['#ff9a5c', '#4ade9a', '#7cc4ff', '#ff8fb1', '#ffcf5c', '#8f9cf0'];
  [-8, -4, 0].forEach((x, i) => {
    ship.fill([x, x + 3], [5, 6], [-2, 2], colours[i]);
    if (i < 2) ship.fill([x, x + 3], [7, 8], [-2, 2], colours[i + 3]);
  });
  root.add(ship.mesh(0.62));
  return root;
}

function nameTag(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 48;
  const ink = canvas.getContext('2d');
  ink.fillStyle = '#171a45';
  ink.fillRect(0, 0, 128, 48);
  ink.font = '44px "Jersey 10"';
  ink.textAlign = 'center';
  ink.fillStyle = '#ffffff';
  ink.fillText(text, 64, 38);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false }));
  sprite.scale.set(2.9, 1.09, 1);
  return sprite;
}

// Three patients. An edge lights up when that kidney has been given.
export function buildSwap(parent, swaps) {
  const root = group(parent, 8.6, 15.4, -2);
  const material = { waiting: new THREE.MeshLambertMaterial({ emissive: 0x7a3410 }), served: new THREE.MeshLambertMaterial({ emissive: 0x1f7a48 }) };
  const patients = new Map(swaps.map(({ patient }, i) => {
    const angle = Math.PI / 2 - (i * Math.PI * 2) / 3;
    const node = group(root, Math.cos(angle) * 3.1, Math.sin(angle) * 3.1, 0);
    const ball = (colour, mat) => {
      const v = new Voxels();
      for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) for (let z = -2; z <= 2; z++) if (Math.hypot(x, y, z) < 2.6 && !(x === 2 && y < 2 && y > -2) && !(x === 1 && y === 0)) v.set(x, y, z, colour);
      const mesh = v.mesh(0.4, mat);
      node.add(mesh);
      return mesh;
    };
    const tag = nameTag(patient);
    tag.position.set(0, i === 0 ? 1.75 : -1.75, 0);
    node.add(tag);
    return [patient, { node, tag, waiting: ball('#ff9a5c', material.waiting), served: ball('#4ade9a', material.served) }];
  }));
  const dot = new THREE.BoxGeometry(0.3, 0.3, 0.3);
  const edges = swaps.map(({ from, patient }) => {
    const dots = Array.from({ length: 4 }, () => new THREE.Mesh(dot, new THREE.MeshBasicMaterial({ color: 0xffffff })));
    root.add(...dots);
    return { a: patients.get(from).node.position, b: patients.get(patient).node.position, dots };
  });
  return {
    root,
    edges,
    nameTags(visible) {
      for (const { tag } of patients.values()) tag.visible = visible;
    },
    nodes: swaps.map(({ patient }) => patients.get(patient).node),
    show(done) {
      swaps.forEach(({ patient }, i) => {
        const { waiting, served } = patients.get(patient);
        served.visible = i < done;
        waiting.visible = !served.visible;
        edges[i].dots.forEach((d) => d.material.color.set(i < done ? 0x4ade9a : 0x6f7bc0));
      });
    },
  };
}

export function buildStar(material) {
  return new Voxels()
    .fill([-1, 1], [-4, 4], [-1, -1], '#171a45').fill([-4, 4], [-1, 1], [-1, -1], '#171a45').fill([-2, 2], [-2, 2], [-1, -1], '#171a45')
    .fill([-1, 1], [-1, 1], [0, 0], '#ffe07a').fill([0, 0], [-3, 3], [0, 0], '#fff3c4').fill([-3, 3], [0, 0], [0, 0], '#fff3c4')
    .mesh(0.3, material);
}
