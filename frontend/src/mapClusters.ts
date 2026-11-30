export type MapPoint = { id: string; x: number; y: number };
/** Grid clusters have fixed centres so adjacent markers cannot overlap. No station is omitted. */
export function clusterPoints<T extends MapPoint>(points: T[], width = 104, height = 56): { x: number; y: number; points: T[] }[] {
  const cells = new Map<string, { x: number; y: number; points: T[] }>();
  for (const point of points) {
    const col = Math.floor(point.x / width), row = Math.floor(point.y / height), key = `${col}:${row}`;
    const cell = cells.get(key) ?? { x: (col + .5) * width, y: (row + .5) * height, points: [] };
    cell.points.push(point); cells.set(key, cell);
  }
  // Singleton markers keep their exact coordinates; merge neighbouring cells whose icons collide.
  const groups = [...cells.values()].map(c => c.points.length === 1 ? { ...c, x: c.points[0].x, y: c.points[0].y } : c);
  let changed = true;
  while (changed) {
    changed = false;
    for (let a = 0; a < groups.length; a++) {
      for (let b = a + 1; b < groups.length; b++) {
        if (Math.abs(groups[a].x - groups[b].x) >= width || Math.abs(groups[a].y - groups[b].y) >= height) continue;
        const first = groups[a], second = groups[b], count = first.points.length + second.points.length;
        first.x = (first.x * first.points.length + second.x * second.points.length) / count;
        first.y = (first.y * first.points.length + second.y * second.points.length) / count;
        first.points.push(...second.points); groups.splice(b, 1); changed = true; break;
      }
      if (changed) break;
    }
  }
  return groups;
}
