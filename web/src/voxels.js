import * as THREE from 'three';

// Each face of a cube: its normal, and the two directions that span it (u x v = normal).
const FACES = [
  { n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1] }, { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  { n: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0] }, { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] }, { n: [0, 0, -1], u: [0, 1, 0], v: [1, 0, 0] },
];
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
// Brightness of a corner by how many of its three neighbours block the light.
const OCCLUSION = [1, 0.76, 0.58, 0.44];

// Seeded, so the island looks the same on every visit.
let seed = 7;
export const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const pick = (list) => list[Math.floor(random() * list.length)];
export const shade = (list) => () => pick(list);

// A sparse grid of colours that becomes one mesh, with soft shade baked into its corners.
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

  has(x, y, z) {
    return this.cells.has(`${x},${y},${z}`);
  }

  mesh(size = 1, material = new THREE.MeshLambertMaterial()) {
    const positions = [];
    const normals = [];
    const colours = [];
    const index = [];
    const colour = new THREE.Color();
    for (const [x, y, z, c] of this.cells.values()) {
      colour.set(c);
      for (const { n, u, v } of FACES) {
        const [ox, oy, oz] = [x + n[0], y + n[1], z + n[2]];
        if (this.has(ox, oy, oz)) continue;
        const first = positions.length / 3;
        const light = CORNERS.map(([i, j]) => {
          const sideU = this.has(ox + i * u[0], oy + i * u[1], oz + i * u[2]);
          const sideV = this.has(ox + j * v[0], oy + j * v[1], oz + j * v[2]);
          const corner = this.has(ox + i * u[0] + j * v[0], oy + i * u[1] + j * v[1], oz + i * u[2] + j * v[2]);
          return OCCLUSION[sideU && sideV ? 3 : sideU + sideV + corner];
        });
        CORNERS.forEach(([i, j], k) => {
          for (let axis = 0; axis < 3; axis++) positions.push(([x, y, z][axis] + (n[axis] + i * u[axis] + j * v[axis]) / 2) * size);
          normals.push(...n);
          colours.push(colour.r * light[k], colour.g * light[k], colour.b * light[k]);
        });
        // Split the square along its brighter diagonal, so the shade stays smooth.
        const order = light[0] + light[2] > light[1] + light[3] ? [0, 1, 2, 0, 2, 3] : [1, 2, 3, 1, 3, 0];
        index.push(...order.map((k) => first + k));
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
    geometry.setIndex(index);
    material.vertexColors = true;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}
