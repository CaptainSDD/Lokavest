import type { ReactNode } from 'react';

const ICONS = {
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14a6.5 6.5 0 0 1 3.5 6',
  alert: 'M12 4 2.5 20h19zM12 10v4M12 17h.01',
  wallet: 'M4 7h15a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a2 2 0 0 1 2-2h11M16 13.5h.01',
  chart: 'M4 4v16h16M7 15l4-4 3 2 5-6',
  check: 'M4 12.5 9 17.5 20 6.5',
  trend: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  pie: 'M12 3a9 9 0 1 0 9 9h-9zM15.5 3.700A9 9 0 0 1 20.300 8.500h-4.800z',
  shield: 'M12 3l8 3v6c0 4.500-3.200 7.700-8 9-4.800-1.300-8-4.500-8-9V6zM8.500 12l2.500 2.500 4.500-4.500',
};

/** One line icon, drawn the same way on every result card. */
export function CardIcon({ name }: { name: keyof typeof ICONS }) {
  return <span className="rc-icon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[name]} /></svg></span>;
}

/** The report's one card shape, taken from the landing page: icon, title, one sentence, then one picture. */
export default function ReportCard({ icon, title, line, wide = false, chip, heading: Heading = 'h2', children }: { icon: keyof typeof ICONS; title: string; line: ReactNode; wide?: boolean; chip?: ReactNode; heading?: 'h2' | 'h3'; children: ReactNode }) {
  return <section className={`rc${wide ? ' is-wide' : ''}`}>
    <header>
      <CardIcon name={icon} />
      <div><Heading>{title}</Heading><p>{line}</p></div>
      {chip}
    </header>
    <div className="rc-panel">{children}</div>
  </section>;
}
