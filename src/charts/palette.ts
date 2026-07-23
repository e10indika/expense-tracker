// Cohesive categorical palette for series that don't carry their own color.
// Tuned to read clearly on both the light (#F4F6FB) and dark (#0B1020) backgrounds.
export const CHART_PALETTE: readonly string[] = [
  '#6366F1', // indigo
  '#0EA5E9', // sky
  '#10B981', // emerald
  '#F59E0B', // amber
  '#EC4899', // pink
  '#8B5CF6', // violet
  '#14B8A6', // teal
  '#F97316', // orange
  '#3B82F6', // blue
  '#A3E635', // lime
  '#EF4444', // red
  '#22D3EE', // cyan
];

export const seriesColor = (index: number): string =>
  CHART_PALETTE[((index % CHART_PALETTE.length) + CHART_PALETTE.length) % CHART_PALETTE.length];
