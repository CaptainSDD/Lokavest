import denseScene from './hero-buildings.json';
import originalScene from './hero-buildings-original.json';

type Point = [number, number];

// Illustrative materials for the miniature. Coordinates keep the palette stable as it rotates.
const MODEL_MATERIALS = [
  { roof: '#D99B79', shade: '#A65E46', edge: '#E4B291', wall: '#A86D55', side: '#744938', window: '#5B3D34' },
  { roof: '#E9D5AD', shade: '#BBA67E', edge: '#F4E0BB', wall: '#AE9878', side: '#7F6D56', window: '#665744' },
  { roof: '#90BEB7', shade: '#567F7B', edge: '#B1D3CA', wall: '#648F89', side: '#416B68', window: '#2F5558' },
  { roof: '#B1C4D2', shade: '#748DA0', edge: '#CAD7DF', wall: '#788FA1', side: '#4D687C', window: '#3E5568' },
] as const;

function unpackPoints(coords: number[]): Point[] {
  const points: Point[] = [];
  for (let i = 0; i < coords.length; i += 2) points.push([coords[i]!, coords[i + 1]!]);
  return points;
}

/** Illustrative trees inset from the mapped perimeter of the square. */
function parkTrees(square: Point[]): Point[] {
  const trees: Point[] = [];
  let untilNext = 12;
  for (let i = 0; i < square.length; i++) {
    const [x, y] = square[i]!, [u, v] = square[(i + 1) % square.length]!;
    const length = Math.hypot(u - x, v - y);
    for (; untilNext < length; untilNext += 28) {
      const t = untilNext / length;
      trees.push([.85 * (x + (u - x) * t), .85 * (y + (v - y) * t)]);
    }
    untilNext -= length;
  }
  return trees;
}

type Building = {
  roof: Point[];
  winding: number;
  height: number;
  x: number;
  y: number;
  extent: number;
};

export type MapProjection = { point: (x: number, y: number, height?: number) => Point; depth: (x: number, y: number) => number };
export type MapDensity = 'original' | 'medium' | 'dense';

export function modelProjection(x: number, y: number, scale: number, tilt: number, bearing: number): MapProjection {
  const rise = Math.sin(tilt), ground = Math.cos(tilt);
  const sin = Math.sin(bearing), cos = Math.cos(bearing);
  const depth = (east: number, south: number) => east * sin + south * cos;
  return {
    depth,
    point: (east, south, height = 0) => [
      x + (east * cos - south * sin) * scale,
      y + (depth(east, south) * ground - height * rise) * scale,
    ],
  };
}

/** OSM footprints in the same metre coordinates as the hero road network. */
export function prepareBuildings(density: MapDensity) {
  const scene = density === 'original' ? originalScene : denseScene;
  const square = unpackPoints(scene.square);
  const buildings = scene.buildings.map(([height, ...points]): Building => {
    const roof: Building['roof'] = [];
    let winding = 0;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < points.length; i += 2) {
      const x = points[i]!, y = points[i + 1]!;
      const u = points[(i + 2) % points.length]!, v = points[(i + 3) % points.length]!;
      roof.push([x, y]);
      winding += x * v - u * y;
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
    return {
      roof, winding, height: height!,
      x: (minX + maxX) / 2, y: (minY + maxY) / 2,
      extent: Math.max(Math.abs(minX), Math.abs(maxX), Math.abs(minY), Math.abs(maxY)),
    };
  });
  // The source is ranked by proximity and footprint size. Sample throughout that range
  // and keep the larger footprints within each group to retain recognizable buildings.
  const selected: Building[] = [];
  if (density === 'medium') {
    for (let i = 0; i < buildings.length; i += 5) {
      const group = buildings.slice(i, i + 5);
      group.sort((a, b) => Math.abs(b.winding) - Math.abs(a.winding));
      selected.push(...group.slice(0, Math.round(group.length * .6)));
    }
  }
  return {
    square, buildings: density === 'medium' ? selected : buildings,
    trees: parkTrees(square), walkways: scene.walkways.map(unpackPoints),
  };
}

export function projectedPolygon(path: Path2D, points: Building['roof'], project: MapProjection['point'], height = 0) {
  points.forEach(([x, y], i) => {
    const point = project(x, y, height);
    if (i === 0) path.moveTo(...point); else path.lineTo(...point);
  });
  path.closePath();
}

export function drawModelDetails(
  ctx: CanvasRenderingContext2D, details: ReturnType<typeof prepareBuildings>, { point }: MapProjection,
  scale: number, orbit: number, opacity: number,
) {
  const walkways = new Path2D();
  for (const path of details.walkways) {
    path.forEach(([x, y], i) => {
      const position = point(x, y);
      if (i === 0) walkways.moveTo(...position); else walkways.lineTo(...position);
    });
  }
  ctx.globalAlpha = opacity;
  ctx.lineWidth = 1.35;
  ctx.strokeStyle = '#D2BF98';
  ctx.stroke(walkways);

  const radius = 5 * scale;
  ctx.globalAlpha = opacity * orbit;
  for (const [x, y] of details.trees) {
    const [groundX, groundY] = point(x, y);
    const [crownX, crownY] = point(x, y, 9);
    ctx.fillStyle = 'rgba(13,34,35,.45)';
    ctx.beginPath(); ctx.ellipse(groundX + radius * .42, groundY + radius * .25, radius * 1.35, radius * .6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4A6756';
    ctx.fillRect(groundX - .65, crownY, 1.3, groundY - crownY);
    ctx.fillStyle = '#315E3D';
    ctx.beginPath(); ctx.ellipse(crownX, crownY, radius, radius * 1.15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8AA85C';
    ctx.beginPath(); ctx.ellipse(crownX - radius * .22, crownY - radius * .35, radius * .68, radius * .63, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawBuildings(
  ctx: CanvasRenderingContext2D, buildings: Building[], { point, depth }: MapProjection, opacity: number,
  half: number,
) {
  const visible = buildings.filter(({ extent }) => extent < half - 12);
  visible.sort((a, b) => depth(a.x, a.y) - depth(b.x, b.y));
  for (const { roof, height, extent, winding, x, y } of visible) {
    const elevation = height * 1.25;
    const material = MODEL_MATERIALS[Math.abs(Math.round(x * 17 + y * 29)) % MODEL_MATERIALS.length]!;
    ctx.globalAlpha = opacity * Math.min(1, (half - extent - 12) / 32);
    const windows = new Path2D();
    for (let i = 0; i < roof.length; i++) {
      const a = roof[i]!, b = roof[(i + 1) % roof.length]!;
      const [ax, ay] = a, [bx, by] = b;
      const floorA = point(...a), floorB = point(...b);
      if ((floorA[0] - floorB[0]) * winding <= 0) continue;
      const wall = new Path2D();
      wall.moveTo(...floorA); wall.lineTo(...floorB);
      wall.lineTo(...point(bx, by, elevation)); wall.lineTo(...point(ax, ay, elevation)); wall.closePath();
      ctx.fillStyle = floorA[1] > floorB[1] ? material.wall : material.side;
      ctx.fill(wall);
      const columns = Math.min(18, Math.floor(Math.hypot(bx - ax, by - ay) / 5));
      const floors = Math.min(12, Math.floor(height / 3.4));
      if (columns === 0) continue;
      for (let floor = 0; floor < floors; floor++) {
        const level = (floor + .55) * elevation / floors;
        for (let col = 0; col < columns; col++) {
          const start = (col + .25) / columns, end = (col + .65) / columns;
          windows.moveTo(...point(ax + (bx - ax) * start, ay + (by - ay) * start, level));
          windows.lineTo(...point(ax + (bx - ax) * end, ay + (by - ay) * end, level));
        }
      }
    }
    ctx.lineWidth = 1;
    ctx.strokeStyle = material.window;
    ctx.stroke(windows);
    const topFace = new Path2D();
    projectedPolygon(topFace, roof, point, elevation);
    const [, centerY] = point(x, y, elevation);
    const roofLight = ctx.createLinearGradient(0, centerY - 8, 0, centerY + 8);
    roofLight.addColorStop(0, material.roof);
    roofLight.addColorStop(1, material.shade);
    ctx.fillStyle = roofLight;
    ctx.fill(topFace);
    ctx.strokeStyle = material.edge;
    ctx.stroke(topFace);
  }
  ctx.globalAlpha = 1;
}
