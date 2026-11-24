export type Plan = {
  id: string;
  name: string;
  category: string;
  location: string;
  status: 'draft' | 'simulated';
  step: number;
  example?: boolean;
  rent?: number;
  operating?: number;
};

export const examplePlans: Plan[] = [
  { id: 'contoh-kopi', name: 'Kedai Kopi', category: 'Makanan & minuman', location: 'Lowokwaru, Malang', status: 'simulated', step: 6, example: true },
  { id: 'contoh-laundry', name: 'Laundry', category: 'Jasa laundry', location: 'Blimbing, Malang', status: 'draft', step: 4, example: true, rent: 1500000, operating: 2500000 },
];

export function readPlans(key: string): Plan[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is Plan => typeof item === 'object' && item !== null
      && typeof item.id === 'string' && typeof item.name === 'string' && typeof item.category === 'string'
      && typeof item.location === 'string' && item.status === 'draft' && Number.isInteger(item.step)
      && item.step >= 1 && item.step <= 6 && !item.example
      && (item.rent === undefined || (typeof item.rent === 'number' && Number.isFinite(item.rent) && item.rent >= 0))
      && (item.operating === undefined || (typeof item.operating === 'number' && Number.isFinite(item.operating) && item.operating >= 0)));
  } catch { return []; }
}

export function writePlans(key: string, plans: Plan[]): boolean {
  try { localStorage.setItem(key, JSON.stringify(plans)); return true; }
  catch { return false; }
}
