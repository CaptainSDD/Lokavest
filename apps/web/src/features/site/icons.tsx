/**
 * Line icons on a 24×24 grid, stroke only. The same path strings feed SVG in the DOM
 * and `new Path2D()` on canvas (blueprint background), so each icon is drawn once.
 */
export const ICONS = {
  laundry: 'M5 3h14v18H5z M5 7h14 M8 14a4 4 0 1 0 8 0a4 4 0 1 0-8 0 M8 5h1',
  beverages: 'M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z M16 10h2a2 2 0 0 1 0 4h-2 M8 3v2 M11 3v2',
  food: 'M3 11h18a9 9 0 0 1-18 0z M12 4v4 M8 6v2 M16 6v2',
  stationery: 'M7 9V3h10v6 M5 9h14v8H5z M7 14h10v7H7z',
  minimarket: 'M3 4h2l2 11h11l2-8H6 M8 20a1 1 0 1 0 2 0a1 1 0 1 0-2 0 M16 20a1 1 0 1 0 2 0a1 1 0 1 0-2 0',
  salon: 'M3 6a3 3 0 1 0 6 0a3 3 0 1 0-6 0 M3 18a3 3 0 1 0 6 0a3 3 0 1 0-6 0 M8.5 7.5L20 19 M8.5 16.5L20 5',
  pharmacy: 'M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z',
  store: 'M3 9l2-5h14l2 5 M3 9v11h18V9 M3 9h18 M9 20v-6h6v6',
  coin: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0 M9 16V8h3.5a2.5 2.5 0 0 1 0 5H9 M12.5 13l2.5 3',
  pin: 'M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z M9.5 9a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0',
  calendar: 'M4 6h16v14H4z M4 10h16 M8 3v5 M16 3v5',
  chart: 'M4 20V4 M4 20h16 M7 16l4-5 3 3 5-7',
  person: 'M8 8a4 4 0 1 0 8 0a4 4 0 1 0-8 0 M4 21c1-4 4-6 8-6s7 2 8 6',
  wallet: 'M3 7h16v13H3z M3 7l12-4v4 M15 12h4v4h-4z',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6 M9 12h6',
  scale: 'M12 4v16 M8 20h8 M4 8h16 M4 8l-2 6a3 3 0 0 0 4 0z M20 8l-2 6a3 3 0 0 0 4 0z',
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 18, className }: { name: IconName; size?: number; className?: string }) {
  return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[name]} /></svg>;
}
