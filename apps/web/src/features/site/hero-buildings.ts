import scene from './hero-buildings.json';

type Building = {
  roof: Path2D;
  front: Array<[number, number, number, number]>;
  height: number;
  x: number;
  y: number;
  radius: number;
};

/** OSM footprints in the same metre coordinates as the hero road network. */
export function prepareBuildings() {
  const square = new Path2D();
  for (let i = 0; i < scene.square.length; i += 2) {
    const x = scene.square[i]!, y = scene.square[i + 1]!;
    if (i === 0) square.moveTo(x, y); else square.lineTo(x, y);
  }
  square.closePath();
  const buildings = scene.buildings.map(([height, ...points]): Building => {
    const roof = new Path2D();
    const edges: Building['front'] = [];
    let winding = 0;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < points.length; i += 2) {
      const x = points[i]!, y = points[i + 1]!;
      const u = points[(i + 2) % points.length]!, v = points[(i + 3) % points.length]!;
      if (i === 0) roof.moveTo(x, y); else roof.lineTo(x, y);
      winding += x * v - u * y;
      edges.push([x, y, u, v]);
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
    roof.closePath();
    return {
      roof, front: edges.filter(([x, , u]) => (x - u) * winding > 0), height: height!,
      x: (minX + maxX) / 2, y: maxY, radius: Math.max(maxX - minX, maxY - minY),
    };
  }).sort((a, b) => a.y - b.y);
  return { square, buildings };
}

export function drawBuildings(
  ctx: CanvasRenderingContext2D, buildings: Building[], tilt: number, opacity: number,
  bounds: { left: number; right: number; top: number; bottom: number },
) {
  ctx.globalAlpha = opacity;
  const liftScale = Math.tan(tilt);
  for (const { roof, height, front, x, y, radius } of buildings) {
    const lift = height * liftScale;
    if (x + radius < bounds.left || x - radius > bounds.right || y < bounds.top || y - radius - lift > bounds.bottom) continue;
    ctx.fillStyle = '#365370';
    ctx.beginPath();
    for (const [ax, ay, bx, by] of front) {
      ctx.moveTo(ax, ay); ctx.lineTo(bx, by);
      ctx.lineTo(bx, by - lift); ctx.lineTo(ax, ay - lift); ctx.closePath();
    }
    ctx.fill();
    ctx.fillStyle = '#59728B';
    ctx.translate(0, -lift);
    ctx.fill(roof);
    ctx.translate(0, lift);
  }
  ctx.globalAlpha = 1;
}
