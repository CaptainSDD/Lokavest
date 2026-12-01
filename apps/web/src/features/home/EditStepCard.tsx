import { Link } from 'react-router-dom';
import './edit-step-card.css';

/** One drawing per step, so the card is recognised before its label is read. */
const STEPS = {
  lokasi: { label: 'Ubah lokasi usaha', art: <><path d="M12 22s8-7.6 8-13a8 8 0 1 0-16 0c0 5.4 8 13 8 13z" /><circle cx="12" cy="9" r="3" /></> },
  penjualan: { label: 'Ubah perkiraan penjualan', art: <><path d="M5 8h14l-1 13H6z" /><path d="M8.5 10V7a3.5 3.5 0 0 1 7 0v3" /><path d="M9 16l2.2-2.2 1.8 1.6L15.5 13" /></> },
  biaya: { label: 'Ubah biaya usaha', art: <><path d="M6 2h12v20l-3-2-3 2-3-2-3 2z" /><path d="M9 7h6M9 11h6M9 15h3.5" /></> },
  modal: { label: 'Ubah modal dan pinjaman', art: <><path d="M4 7h15a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h11v3" /><circle cx="16" cy="13.5" r="1.6" /></> },
} as const;

export type EditStep = keyof typeof STEPS;

/** A button back into one wizard step: a large plain label with a tilted drawing behind it. */
export function EditStepCard({ step, to }: { step: EditStep; to: string }) {
  const { label, art } = STEPS[step];
  return <Link className={`fh-step-card is-${step}`} to={to}>
    <strong>{label}</strong>
    <svg className="fh-step-card-art" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{art}</svg>
  </Link>;
}
