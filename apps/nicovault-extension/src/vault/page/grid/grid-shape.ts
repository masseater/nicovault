/** @hime5 extension.grid-shape.tile */
export const TILE = {
  narrowest: 200,
  gap: 16,
  rowGap: 20,
  text: 66,
  answers: 24,
  ratio: 0.5625,
} as const;

/** @hime5 extension.grid-shape.fewest-columns */
const FEWEST_COLUMNS = 1;

/** @hime5 extension.grid-shape.grid-shape */
type GridShape = Readonly<{ columns: number; rowSize: number }>;

export const shapeFor = (width: number, text: number): GridShape => {
  const step = TILE.narrowest + TILE.gap;
  const columns = Math.max(FEWEST_COLUMNS, Math.floor((width + TILE.gap) / step));
  const tile = (width + TILE.gap) / columns - TILE.gap;
  return { columns, rowSize: Math.round(tile * TILE.ratio) + text + TILE.rowGap };
};

export const columnsFor = (width: number): number => shapeFor(width, TILE.text).columns;
