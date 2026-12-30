export const MAX_PLATE_WORKSPACES = 9;
export const DEFAULT_LAYOUT = "dwindle";
export const PLATE_WIDTH_PX = 146;
export const PLATE_HEIGHT_PX = 154;

export interface PlateCell {
  id: number;
  current: boolean;
}

export type PlateSizeClass = 1 | 2 | 4 | 9;

export function gridShape(count: number): {
  rows: number;
  cols: number;
  sizeClass: PlateSizeClass;
} {
  if (count <= 1) return { rows: 1, cols: 1, sizeClass: 1 };
  if (count === 2) return { rows: 1, cols: 2, sizeClass: 2 };
  if (count <= 4) return { rows: 2, cols: 2, sizeClass: 4 };
  return { rows: 3, cols: 3, sizeClass: 9 };
}

export function plateGrid(
  workspaceIds: number[],
  activeId: number | null,
): { sizeClass: PlateSizeClass; rows: (PlateCell | null)[][] } | null {
  const ids = [...workspaceIds]
    .sort((a, b) => a - b)
    .slice(0, MAX_PLATE_WORKSPACES);
  if (ids.length === 0) return null;
  const shape = gridShape(ids.length);
  const rows: (PlateCell | null)[][] = [];
  for (let r = 0; r < shape.rows; r++) {
    const row: (PlateCell | null)[] = [];
    for (let c = 0; c < shape.cols; c++) {
      const id = ids[r * shape.cols + c];
      row.push(id === undefined ? null : { id, current: id === activeId });
    }
    rows.push(row);
  }
  return { sizeClass: shape.sizeClass, rows };
}

export function showsLayoutTag(layout: string | undefined): boolean {
  return Boolean(layout) && layout !== DEFAULT_LAYOUT;
}

export function layoutTagTextKeepingLastShown(
  previouslyShown: string,
  layout: string | undefined,
): string {
  return showsLayoutTag(layout) ? layout! : previouslyShown;
}
