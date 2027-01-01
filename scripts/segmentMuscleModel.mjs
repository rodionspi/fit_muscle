/**
 * Works out which muscle every point of the 3D model belongs to.
 *
 *   npm run segment:model
 *
 * public/models/muscle_man.glb is one single mesh without any named parts, so on its
 * own it cannot tell the chest from the abs. This script writes the missing map to
 * public/models/muscle_man.regions.bin: one byte per vertex holding a muscle id from
 * src/data/muscles.json, or 0 for the head, hands, knees and everything else.
 *
 * The strokes below are painted onto the surface and grow over it until they meet.
 * Crossing a groove is expensive, so they meet in the grooves between the muscles.
 * Run it again after changing the strokes or replacing the model.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const MODEL = resolve(projectRoot, "public/models/muscle_man.glb");
const OUTPUT = resolve(projectRoot, "public/models/muscle_man.regions.bin");
const MUSCLES = resolve(projectRoot, "src/data/muscles.json");

/**
 * How a stroke is projected onto the model. `u` and `v` are the axes its points are
 * written in (0 = x, 1 = y, 2 = z), `depth` is the axis it is projected along and
 * `sign` the side it comes from. `flank` is `side` without the arm hanging in front.
 */
const VIEWS = {
  front: { u: 0, v: 1, depth: 2, sign: 1 },
  back: { u: 0, v: 1, depth: 2, sign: -1 },
  side: { u: 2, v: 1, depth: 0, sign: 1 },
  flank: { u: 2, v: 1, depth: 0, sign: 1, maxDepth: 0.245 },
};

/** Polylines in model units, keyed by muscle id. Each one is mirrored to the other half of the body. */
const STROKES = {
  // Neck, briefs, back of the knee, wrist, kneecap and shin
  0: {
    front: [
      [[0, 0.655], [0.03, 0.64]],
      [[0.05, 0.7], [0.045, 0.65], [0.03, 0.61]],
      [[0.065, 0.7], [0.062, 0.65], [0.07, 0.625]],
      [[0.085, 0.618], [0.075, 0.632]],
      [[0, 0.07], [0, -0.03]],
      [[0, 0.08], [0.06, 0.085], [0.11, 0.108], [0.155, 0.126]],
      [[0.03, 0], [0.06, 0.055], [0.1, 0.1]],
      [[0.16, -0.315], [0.15, -0.35], [0.125, -0.385]],
      [[0.175, -0.33], [0.18, -0.38]],
      [[0.08, -0.385], [0.12, -0.42], [0.17, -0.41]],
      [[0.1, -0.43], [0.115, -0.5]],
      [[0.13, -0.45], [0.135, -0.55], [0.14, -0.7]],
      [[0.165, -0.5], [0.165, -0.6]],
      [[0.195, -0.5], [0.195, -0.6], [0.18, -0.7]],
      [[0.565, 0.11], [0.59, 0.06]],
      [[0.58, 0.125], [0.62, 0.115]],
    ],
    back: [
      [[0, 0.115], [0, 0.02]],
      [[0, 0.125], [0.06, 0.128], [0.12, 0.138], [0.155, 0.132]],
      [[0.03, 0.06], [0.06, 0.1], [0.12, 0.128]],
      [[0.012, 0.02], [0.03, 0.07]],
      [[0.57, 0.1], [0.6, 0.05]],
      [[0.113, -0.3], [0.12, -0.352]],
    ],
    flank: [
      [[0.05, 0.128], [-0.05, 0.137], [-0.1, 0.135]],
      [[-0.03, -0.46], [-0.045, -0.55], [-0.055, -0.68]],
    ],
  },
  // Traps
  1: {
    front: [
      [[0.095, 0.68], [0.13, 0.66], [0.175, 0.635]],
      [[0.1, 0.65], [0.15, 0.64]],
    ],
    back: [
      [[0.03, 0.7], [0.08, 0.68], [0.14, 0.65], [0.18, 0.63]],
      [[0.02, 0.66], [0.02, 0.56], [0.015, 0.46], [0.008, 0.39]],
      [[0.05, 0.64], [0.055, 0.56], [0.035, 0.48]],
      [[0.09, 0.63], [0.12, 0.61]],
    ],
  },
  // Shoulders
  2: {
    front: [
      [[0.17, 0.6], [0.2, 0.56], [0.235, 0.51]],
      [[0.22, 0.6], [0.27, 0.55], [0.28, 0.49]],
      [[0.28, 0.59], [0.315, 0.54], [0.325, 0.49]],
    ],
    back: [
      [[0.17, 0.572], [0.23, 0.57], [0.3, 0.55]],
      [[0.2, 0.6], [0.27, 0.59]],
      [[0.23, 0.53], [0.3, 0.52], [0.33, 0.51]],
    ],
    side: [
      [[0.08, 0.55], [0, 0.55], [-0.08, 0.56], [-0.13, 0.55]],
      [[0.05, 0.5], [-0.02, 0.49]],
      [[-0.05, 0.51], [-0.1, 0.52]],
    ],
  },
  // Back muscles: lats, the muscles on the shoulder blade and the spinal erectors
  3: {
    front: [[[0.215, 0.42], [0.215, 0.385], [0.195, 0.345]]],
    back: [
      [[0.01, 0.142], [0.05, 0.15], [0.09, 0.158], [0.125, 0.16]],
      [[0.03, 0.35], [0.05, 0.39], [0.075, 0.45], [0.095, 0.5], [0.112, 0.55]],
      [[0.115, 0.54], [0.15, 0.53], [0.19, 0.515]],
      [[0.12, 0.49], [0.1, 0.46]],
      [[0.15, 0.445], [0.19, 0.465], [0.225, 0.47]],
      [[0.08, 0.4], [0.14, 0.385], [0.21, 0.385]],
      [[0.05, 0.33], [0.12, 0.31], [0.17, 0.33]],
      [[0.06, 0.28], [0.13, 0.28]],
      [[0.02, 0.3], [0.02, 0.16]],
      [[0.05, 0.24], [0.06, 0.17]],
      [[0.1, 0.23], [0.1, 0.17]],
    ],
  },
  // Triceps
  4: {
    back: [
      [[0.33, 0.48], [0.36, 0.44]],
      [[0.27, 0.48], [0.27, 0.4], [0.3, 0.35], [0.34, 0.31]],
      [[0.37, 0.4], [0.38, 0.34]],
      [[0.34, 0.39], [0.35, 0.33]],
    ],
    side: [[[-0.05, 0.48], [-0.07, 0.44], [-0.05, 0.4]]],
  },
  // Glutes
  5: {
    back: [
      [[0.035, 0.03], [0.06, 0.07], [0.1, 0.105], [0.15, 0.118]],
      [[0.05, 0.03], [0.09, 0.08], [0.13, 0.1]],
      [[0.03, -0.02], [0.07, -0.06], [0.12, -0.055]],
      [[0.1, 0.03], [0.14, 0]],
    ],
    flank: [
      [[0.045, 0.112], [-0.02, 0.12], [-0.08, 0.122]],
      [[-0.09, 0.08], [-0.1, 0], [-0.09, -0.04]],
      [[0.02, 0.095], [-0.02, 0.07], [-0.05, 0.02]],
    ],
  },
  // Hamstrings
  6: {
    back: [
      [[0.14, -0.13], [0.15, -0.2], [0.16, -0.28], [0.18, -0.35]],
      [[0.09, -0.13], [0.09, -0.2], [0.085, -0.3], [0.075, -0.38]],
      [[0.04, -0.12], [0.045, -0.2], [0.06, -0.3]],
    ],
    flank: [[[-0.09, -0.18], [-0.065, -0.28], [-0.05, -0.37]]],
  },
  // Calves
  7: {
    front: [[[0.088, -0.5], [0.082, -0.56], [0.095, -0.62]]],
    back: [
      [[0.115, -0.392], [0.135, -0.392]],
      [[0.12, -0.4], [0.16, -0.48], [0.175, -0.56], [0.16, -0.64]],
      [[0.11, -0.42], [0.1, -0.5], [0.095, -0.57], [0.115, -0.65]],
      [[0.14, -0.6], [0.14, -0.74]],
    ],
    flank: [[[-0.11, -0.45], [-0.12, -0.55], [-0.105, -0.63], [-0.1, -0.72]]],
  },
  // Chest
  8: {
    front: [
      [[0.03, 0.43], [0.08, 0.413], [0.13, 0.413], [0.175, 0.44]],
      [[0.02, 0.57], [0.08, 0.585], [0.13, 0.57]],
      [[0.03, 0.52], [0.1, 0.52], [0.17, 0.51], [0.2, 0.485]],
      [[0.02, 0.46], [0.08, 0.43], [0.14, 0.43], [0.18, 0.455]],
    ],
  },
  // Biceps, with the brachialis on the outside of the arm
  9: {
    front: [
      [[0.24, 0.45], [0.27, 0.4], [0.31, 0.33]],
      [[0.3, 0.45], [0.33, 0.38], [0.35, 0.33]],
      [[0.225, 0.43], [0.25, 0.37]],
    ],
    side: [[[0, 0.44], [0.005, 0.41]]],
  },
  // Abs, obliques and serratus
  10: {
    front: [
      [[0.02, 0.106], [0.06, 0.111], [0.11, 0.127], [0.155, 0.146]],
      [[0, 0.4], [0, 0.38]],
      [[0.05, 0.385], [0.05, 0.33], [0.05, 0.26], [0.04, 0.18], [0.03, 0.12]],
      [[0.11, 0.385], [0.13, 0.35], [0.115, 0.32]],
      [[0.16, 0.385], [0.165, 0.345]],
      [[0.17, 0.402], [0.195, 0.398]],
      [[0.12, 0.29], [0.13, 0.23], [0.1, 0.16]],
      [[0.145, 0.27], [0.15, 0.2], [0.13, 0.15]],
      [[0.08, 0.2], [0.075, 0.14]],
    ],
    flank: [
      [[0.07, 0.14], [0.03, 0.146], [-0.03, 0.151]],
      [[0.03, 0.25], [0.02, 0.2], [0.02, 0.16]],
      [[-0.02, 0.22], [-0.02, 0.17]],
    ],
  },
  // Grip: the whole forearm
  11: {
    front: [
      [[0.4, 0.35], [0.44, 0.29], [0.49, 0.21], [0.53, 0.155]],
      [[0.35, 0.26], [0.39, 0.21], [0.45, 0.165], [0.52, 0.13]],
      [[0.39, 0.3], [0.42, 0.24], [0.48, 0.18]],
    ],
    back: [
      [[0.46, 0.3], [0.48, 0.24], [0.53, 0.16]],
      [[0.42, 0.24], [0.45, 0.2], [0.51, 0.14]],
      [[0.35, 0.24], [0.39, 0.2], [0.45, 0.155]],
    ],
    side: [[[0, 0.37], [0.03, 0.33], [0.03, 0.26], [0.02, 0.2]]],
  },
  // Quads: the whole front of the thigh
  12: {
    front: [
      [[0.075, 0.05], [0.105, 0.085], [0.135, 0.105], [0.16, 0.113]],
      [[0.125, 0.05], [0.12, -0.04], [0.14, -0.13], [0.15, -0.2]],
      [[0.09, -0.15], [0.08, -0.24], [0.095, -0.32]],
      [[0.17, 0.05], [0.185, -0.05], [0.195, -0.15], [0.185, -0.26]],
      [[0.08, 0.04], [0.07, -0.04], [0.05, -0.13]],
      [[0.04, -0.04], [0.03, -0.12]],
    ],
    flank: [
      [[0.05, 0], [0.03, -0.1], [0.025, -0.2], [0.03, -0.27]],
      [[-0.02, -0.1], [-0.01, -0.2]],
    ],
  },
};

/** Head, feet and hands never belong to a muscle group. */
const isBare = (x, y) => y > 0.75 || y < -0.84 || Math.abs(x) > 0.585;

const STROKE_STEP = 0.008; // distance between two painted points along a stroke
const BRUSH_RADIUS = 0.008; // how far from a point its vertex may be
const GROOVE = 0.03; // concavity at which a step costs twice its length
const CONCAVITY_PASSES = 2; // evens out noise in the sculpt
const BORDER_PASSES = 10; // evens out the borders between the regions

async function loadGeometry() {
  const file = readFileSync(MODEL);
  const buffer = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
  const gltf = await new GLTFLoader().parseAsync(buffer, "");

  const meshes = [];
  gltf.scene.traverse((child) => child.isMesh && meshes.push(child));
  if (meshes.length !== 1) throw new Error(`Expected a model with one mesh, found ${meshes.length}.`);

  const { geometry } = meshes[0];
  geometry.computeVertexNormals();
  return {
    position: geometry.attributes.position.array,
    normal: geometry.attributes.normal.array,
    index: geometry.index.array,
    count: geometry.attributes.position.count,
  };
}

/** The mesh is closed, so following each triangle's edges in order lists every neighbour once. */
function findNeighbours({ index, count }) {
  const neighbours = Array.from({ length: count }, () => []);
  for (let i = 0; i < index.length; i += 3) {
    neighbours[index[i]].push(index[i + 1]);
    neighbours[index[i + 1]].push(index[i + 2]);
    neighbours[index[i + 2]].push(index[i]);
  }
  return neighbours;
}

/** Averages every value with its neighbours, `size` values per vertex. */
function blur(values, neighbours, size, passes) {
  let current = values;
  for (let pass = 0; pass < passes; pass += 1) {
    const next = new Float32Array(current.length);
    neighbours.forEach((around, vertex) => {
      for (let k = 0; k < size; k += 1) {
        let sum = current[vertex * size + k];
        for (const other of around) sum += current[other * size + k];
        next[vertex * size + k] = sum / (around.length + 1);
      }
    });
    current = next;
  }
  return current;
}

const distanceBetween = (position, a, b) =>
  Math.hypot(
    position[a * 3] - position[b * 3],
    position[a * 3 + 1] - position[b * 3 + 1],
    position[a * 3 + 2] - position[b * 3 + 2]
  );

/** Positive in grooves, negative on bulges: how far the neighbours rise above the tangent plane. */
function measureConcavity({ position, normal, count }, neighbours) {
  const concavity = new Float32Array(count);
  neighbours.forEach((around, vertex) => {
    let sum = 0;
    for (const other of around) {
      let rise = 0;
      for (let k = 0; k < 3; k += 1) {
        rise += (position[other * 3 + k] - position[vertex * 3 + k]) * normal[vertex * 3 + k];
      }
      sum += rise / (distanceBetween(position, vertex, other) || 1);
    }
    concavity[vertex] = around.length ? sum / around.length : 0;
  });
  return blur(concavity, neighbours, 1, CONCAVITY_PASSES);
}

const cellOf = (value) => Math.floor(value / BRUSH_RADIUS);

/** Sorts the vertices a view can see into cells the size of the brush, so a point only searches around itself. */
function projectOnto({ position, normal, count }, { u, v, depth, sign, maxDepth = Infinity }, mirror) {
  const cells = new Map();
  for (let vertex = 0; vertex < count; vertex += 1) {
    const point = [position[vertex * 3] * mirror, position[vertex * 3 + 1], position[vertex * 3 + 2]];
    const facing = normal[vertex * 3 + depth] * (depth === 0 ? mirror : 1) * sign;
    if (facing <= 0.05 || point[depth] > maxDepth) continue;

    const key = `${cellOf(point[u])},${cellOf(point[v])}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push({ vertex, u: point[u], v: point[v], height: point[depth] * sign });
  }
  return cells;
}

/** The outermost vertex under a point of a stroke, or -1 if the point misses the model. */
function findVertex(cells, [pu, pv]) {
  let best = -1;
  let bestHeight = -Infinity;
  for (let i = cellOf(pu) - 1; i <= cellOf(pu) + 1; i += 1) {
    for (let j = cellOf(pv) - 1; j <= cellOf(pv) + 1; j += 1) {
      for (const candidate of cells.get(`${i},${j}`) ?? []) {
        const offset = Math.hypot(candidate.u - pu, candidate.v - pv);
        const height = candidate.height - offset;
        if (offset <= BRUSH_RADIUS && height > bestHeight) {
          best = candidate.vertex;
          bestHeight = height;
        }
      }
    }
  }
  return best;
}

/** Points every STROKE_STEP along a polyline. */
function* walk(stroke) {
  for (let i = 0; i + 1 < stroke.length; i += 1) {
    const [[au, av], [bu, bv]] = [stroke[i], stroke[i + 1]];
    const steps = Math.max(1, Math.round(Math.hypot(bu - au, bv - av) / STROKE_STEP));
    for (let step = 0; step <= steps; step += 1) {
      yield [au + ((bu - au) * step) / steps, av + ((bv - av) * step) / steps];
    }
  }
}

function paintStrokes(geometry) {
  const { position, count } = geometry;
  const painted = new Map();
  const projections = Object.fromEntries(
    Object.entries(VIEWS).map(([name, view]) => [name, [1, -1].map((mirror) => projectOnto(geometry, view, mirror))])
  );

  for (const [id, views] of Object.entries(STROKES)) {
    for (const [view, strokes] of Object.entries(views)) {
      for (const point of strokes.flatMap((stroke) => [...walk(stroke)])) {
        for (const cells of projections[view]) {
          const vertex = findVertex(cells, point);
          if (vertex >= 0 && !painted.has(vertex)) painted.set(vertex, Number(id));
        }
      }
    }
  }

  for (let vertex = 0; vertex < count; vertex += 1) {
    if (isBare(position[vertex * 3], position[vertex * 3 + 1])) painted.set(vertex, 0);
  }
  return painted;
}

/** Gives every vertex the stroke that reaches it along the cheapest path over the surface. */
function growRegions({ position, count }, neighbours, concavity, painted) {
  const region = new Uint8Array(count);
  const cost = new Float64Array(count).fill(Infinity);
  painted.forEach((id, vertex) => {
    region[vertex] = id;
    cost[vertex] = 0;
  });

  const penalty = concavity.map((value) => (Math.max(0, value) / GROOVE) ** 2);

  let changed = true;
  while (changed) {
    changed = false;
    for (let vertex = 0; vertex < count; vertex += 1) {
      for (const other of neighbours[vertex]) {
        const step = distanceBetween(position, vertex, other) * (1 + (penalty[vertex] + penalty[other]) / 2);
        if (cost[vertex] + step < cost[other]) {
          cost[other] = cost[vertex] + step;
          region[other] = region[vertex];
          changed = true;
        }
      }
    }
  }
  return region;
}

/** Blurs the regions into each other and keeps the strongest one, which irons out jagged borders. */
function smoothBorders(region, neighbours) {
  const size = Object.keys(STROKES).length;
  const weights = new Float32Array(region.length * size);
  region.forEach((id, vertex) => {
    weights[vertex * size + id] = 1;
  });

  const blurred = blur(weights, neighbours, size, BORDER_PASSES);
  return region.map((_, vertex) => {
    const own = blurred.subarray(vertex * size, (vertex + 1) * size);
    return own.indexOf(Math.max(...own));
  });
}

const geometry = await loadGeometry();
const neighbours = findNeighbours(geometry);
const concavity = measureConcavity(geometry, neighbours);
const regions = smoothBorders(
  growRegions(geometry, neighbours, concavity, paintStrokes(geometry)),
  neighbours
);

console.log(`${geometry.count} vertices`);
for (const { id, n } of JSON.parse(readFileSync(MUSCLES, "utf8"))) {
  const size = regions.filter((region) => region === id).length;
  if (!size) throw new Error(`No part of the model belongs to ${n} (${id}). Add strokes for it to STROKES.`);
  console.log(`  - ${n} (${id}): ${size}`);
}

writeFileSync(OUTPUT, regions);
console.log(`\nWritten to ${OUTPUT}`);
