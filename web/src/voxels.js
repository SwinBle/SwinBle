import * as THREE from 'three';

const cube = new THREE.BoxGeometry(1, 1, 1);
const NEIGHBOURS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

// Seeded, so the island looks the same on every visit.
let seed = 7;
export const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const pick = (list) => list[Math.floor(random() * list.length)];
export const shade = (list) => () => pick(list);

// A sparse grid of colours that becomes one instanced mesh.
export class Voxels {
  cells = new Map();

  set(x, y, z, colour) {
    this.cells.set(`${x},${y},${z}`, [x, y, z, colour]);
    return this;
  }

  fill([x0, x1], [y0, y1], [z0, z1], colour) {
    for (let x = x0; x <= x1; x++)
      for (let y = y0; y <= y1; y++)
        for (let z = z0; z <= z1; z++) this.set(x, y, z, typeof colour === 'function' ? colour(x, y, z) : colour);
    return this;
  }

  mesh(size = 1, material = new THREE.MeshLambertMaterial()) {
    const visible = [...this.cells.values()].filter(([x, y, z]) =>
      NEIGHBOURS.some(([a, b, c]) => !this.cells.has(`${x + a},${y + b},${z + c}`)));
    const mesh = new THREE.InstancedMesh(cube, material, visible.length);
    const matrix = new THREE.Matrix4();
    const colour = new THREE.Color();
    visible.forEach(([x, y, z, c], i) => {
      mesh.setMatrixAt(i, matrix.makeScale(size, size, size).setPosition(x * size, y * size, z * size));
      mesh.setColorAt(i, colour.set(c));
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}
