/** Squarified treemap: rectangles whose area follows `value`, kept close to square. */
export type Tile<T> = { item: T; x: number; y: number; w: number; h: number };
type Box = { x: number; y: number; w: number; h: number };
type Sized<T> = { item: T; area: number };

const total = <T>(row: Sized<T>[]) => row.reduce((sum, r) => sum + r.area, 0);

/** Worst aspect ratio in a row laid along a side of this length. */
function worstRatio<T>(row: Sized<T>[], side: number): number {
  const sum = total(row);
  const largest = row[0].area;
  const smallest = row[row.length - 1].area;
  return Math.max((side * side * largest) / (sum * sum), (sum * sum) / (side * side * smallest));
}

export function treemap<T>(items: T[], value: (item: T) => number, box: Box): Tile<T>[] {
  const positive = items.filter((i) => value(i) > 0).sort((a, b) => value(b) - value(a));
  const sum = positive.reduce((acc, i) => acc + value(i), 0);
  if (!sum || box.w <= 0 || box.h <= 0) return [];
  const scale = (box.w * box.h) / sum;
  const queue: Sized<T>[] = positive.map((item) => ({ item, area: value(item) * scale }));

  const tiles: Tile<T>[] = [];
  let { x, y, w, h } = box;
  while (queue.length) {
    const side = Math.min(w, h);
    const row = [queue.shift()!];
    while (queue.length && worstRatio([...row, queue[0]], side) <= worstRatio(row, side)) {
      row.push(queue.shift()!);
    }
    const thickness = total(row) / side;
    let offset = 0;
    for (const { item, area } of row) {
      const length = area / thickness;
      tiles.push(
        w >= h
          ? { item, x, y: y + offset, w: thickness, h: length }
          : { item, x: x + offset, y, w: length, h: thickness },
      );
      offset += length;
    }
    if (w >= h) {
      x += thickness;
      w -= thickness;
    } else {
      y += thickness;
      h -= thickness;
    }
  }
  return tiles;
}
