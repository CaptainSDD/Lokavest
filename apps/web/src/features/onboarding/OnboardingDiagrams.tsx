import type { OnboardingStep } from './progress';

export function OnboardingDiagram({ step }: { step: OnboardingStep }) {
  if (step === 'modal') return <CapitalDiagram />;
  if (step === 'simulasi') return <CashDiagram />;
  return <LocationDiagram />;
}

function LocationDiagram() {
  return (
    <figure className="onboarding-diagram onboarding-diagram-location">
      <svg viewBox="0 0 340 280" role="img" aria-labelledby="location-diagram-title location-diagram-description">
        <title id="location-diagram-title">Kenali lingkungan sekitar usaha</title>
        <desc id="location-diagram-description">Titik usaha di tengah kawasan, dikelilingi fasilitas yang dapat membantu memahami potensi pelanggan dan pesaing. Ini diagram contoh, bukan peta lokasi nyata.</desc>
        <g className="onboarding-map-roads" fill="none" strokeWidth="20">
          <path d="M0 80H340M0 200H340M100 0V280M260 0V280" />
        </g>
        <path className="onboarding-map-lanes" d="M0 80H340M100 0V280" fill="none" strokeDasharray="4 7" />
        <g className="onboarding-map-blocks">
          <rect x="20" y="16" width="56" height="40" rx="9" />
          <rect x="125" y="20" width="100" height="36" rx="9" />
          <rect x="284" y="106" width="40" height="66" rx="9" />
          <rect x="28" y="115" width="48" height="58" rx="9" />
          <rect x="124" y="228" width="100" height="30" rx="9" />
          <rect x="285" y="224" width="39" height="34" rx="9" />
          <rect x="22" y="224" width="54" height="34" rx="9" />
        </g>
        <circle className="onboarding-map-range" cx="180" cy="140" r="58" fill="none" strokeWidth="2" strokeDasharray="5 6" />
        <circle className="onboarding-map-point" cx="180" cy="140" r="27" />
        <circle className="onboarding-map-core" cx="180" cy="140" r="9" />
        <g className="onboarding-map-facilities">
          <circle cx="52" cy="145" r="8" />
          <circle cx="175" cy="38" r="8" />
          <circle cx="305" cy="135" r="8" />
        </g>
      </svg>
      <figcaption>Ilustrasi fasilitas sekitar</figcaption>
    </figure>
  );
}

function CapitalDiagram() {
  return (
    <figure className="onboarding-diagram onboarding-diagram-capital">
      <svg viewBox="0 0 340 280" role="img" aria-labelledby="capital-diagram-title capital-diagram-description">
        <title id="capital-diagram-title">Setiap bagian modal punya peran</title>
        <desc id="capital-diagram-description">Contoh modal 30 juta rupiah: peralatan 18 juta, persiapan 7 juta, dan cadangan kas 5 juta. Semua nilai bisa disesuaikan saat membuat rencana.</desc>
        <circle className="onboarding-capital-track" cx="170" cy="115" r="72" fill="none" strokeWidth="28" />
        <g fill="none" strokeWidth="28" transform="rotate(-90 170 115)">
          <circle className="onboarding-capital-equipment" cx="170" cy="115" r="72" pathLength="100" strokeDasharray="58 42" />
          <circle className="onboarding-capital-preparation" cx="170" cy="115" r="72" pathLength="100" strokeDasharray="21.3 78.7" strokeDashoffset="-60" />
          <circle className="onboarding-capital-reserve" cx="170" cy="115" r="72" pathLength="100" strokeDasharray="14.7 85.3" strokeDashoffset="-83.3" />
        </g>
        <text className="onboarding-diagram-label" x="170" y="106" textAnchor="middle">Modal awal</text>
        <text className="onboarding-capital-total" x="170" y="137" textAnchor="middle">Rp30 jt</text>
        <g className="onboarding-capital-legend">
          <circle className="onboarding-capital-equipment-fill" cx="26" cy="230" r="4" />
          <text x="38" y="234">Peralatan</text>
          <text className="onboarding-legend-value" x="38" y="255">Rp18 jt</text>
          <circle className="onboarding-capital-preparation-fill" cx="137" cy="230" r="4" />
          <text x="149" y="234">Persiapan</text>
          <text className="onboarding-legend-value" x="149" y="255">Rp7 jt</text>
          <circle className="onboarding-capital-reserve-fill" cx="248" cy="230" r="4" />
          <text x="260" y="234">Cadangan</text>
          <text className="onboarding-legend-value" x="260" y="255">Rp5 jt</text>
        </g>
      </svg>
      <figcaption>Contoh pembagian modal, bisa kamu sesuaikan</figcaption>
    </figure>
  );
}

function CashDiagram() {
  return (
    <figure className="onboarding-diagram onboarding-diagram-cash">
      <svg viewBox="0 0 340 280" role="img" aria-labelledby="cash-diagram-title cash-diagram-description">
        <title id="cash-diagram-title">Satu rencana, berbagai kemungkinan</title>
        <desc id="cash-diagram-description">Grafik contoh memperlihatkan rentang kas selama 12 bulan: skenario atas meningkat, garis tengah tumbuh lebih lambat, dan skenario bawah melewati batas nol. Ini bukan hasil simulasi usaha pengguna.</desc>
        <text className="onboarding-diagram-label" x="18" y="23">Saldo kas</text>
        <text className="onboarding-chart-note" x="320" y="23" textAnchor="end">Contoh 12 bulan</text>
        <g className="onboarding-chart-grid" fill="none">
          <path d="M28 64H320M28 124H320M28 184H320M28 244H320" />
        </g>
        <path className="onboarding-chart-band" d="M28 124C75 120 100 92 146 89S240 57 316 45L316 231C250 210 203 180 146 184S76 152 28 124Z" />
        <path className="onboarding-chart-limit" d="M28 184H320" fill="none" strokeDasharray="4 5" />
        <text className="onboarding-chart-note" x="18" y="188" textAnchor="end">0</text>
        <path className="onboarding-chart-top" d="M28 124C75 120 100 92 146 89S240 57 316 45" fill="none" />
        <path className="onboarding-chart-bottom" d="M28 124C76 152 100 185 146 184S250 210 316 231" fill="none" strokeDasharray="5 5" />
        <path className="onboarding-chart-median" d="M28 124C74 131 101 145 146 137S244 103 316 91" fill="none" />
        <circle className="onboarding-chart-start" cx="28" cy="124" r="6" />
        <g className="onboarding-chart-note">
          <text x="28" y="267" textAnchor="middle">Awal</text>
          <text x="174" y="267" textAnchor="middle">6 bulan</text>
          <text x="316" y="267" textAnchor="end">12 bulan</text>
        </g>
      </svg>
      <figcaption>Ilustrasi rentang kas, bukan prediksi pasti</figcaption>
    </figure>
  );
}
