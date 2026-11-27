import './logo.css';

export function Logo({ size = 28 }: { size?: number }) {
  return <span className="lv-logo"><svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="4" fill="#1B3769" /><path d="M9 7v18h14" fill="none" stroke="#F6F8FB" strokeWidth="3.4" strokeLinecap="square" /><rect x="15" y="11" width="3" height="3" fill="#E3A13B" /><rect x="20" y="15" width="3" height="3" fill="#D7E3F0" /></svg><span>Lokavest</span></span>;
}
