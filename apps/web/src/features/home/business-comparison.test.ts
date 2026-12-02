import { describe, expect, it } from 'vitest';
import { COMPARE_SETTINGS, compareRules, compareVerdict, loanBalance, niceTicks, riskText } from './BusinessComparison';

const base = { nameA: 'Kopi A', nameB: 'Laundry B', horizon: 12 };
const plan = (payback: number | null, risk = 0.1, endCash = 50_000_000, investment = 25_000_000) => ({ payback, risk, endCash, investment });

describe('compareVerdict', () => {
    it('names the plan that pays back when the other never does', () => {
        const verdict = compareVerdict({ ...base, a: plan(6), b: plan(null) });
        expect(verdict.title).toBe('Kopi A lebih cepat balik modal');
        expect(verdict.fast).toBe('a');
        expect(verdict.leader).toBe('a');
        expect(verdict.payback).toContain('Laundry B belum balik modal dalam 12 bulan');
        expect(verdict.payback).not.toMatch(/Rencana [AB]/);
    });

    it('breaks a payback tie with clearly more cash at the end', () => {
        const verdict = compareVerdict({ ...base, a: plan(6, 0, 290_000_000), b: plan(5, 0, 350_000_000) });
        expect(verdict.title).toBe('Laundry B menyisakan uang lebih banyak');
        expect(verdict.leader).toBe('b');
        expect(verdict.reason).toBe('cash');
        expect(verdict.fast).toBeNull();
        expect(verdict.payback).toContain('Hampir sama');
    });

    it('calls a true tie when payback and cash are both close', () => {
        const verdict = compareVerdict({ ...base, a: plan(6, 0.1, 100_000_000), b: plan(5, 0.1, 95_000_000) });
        expect(verdict.title).toBe('Kedua rencana hampir setara');
        expect(verdict.leader).toBeNull();
        expect(verdict.cash).toContain('Hampir sama');
    });

    it('does not print null when one plan pays back in the last month and the other never does', () => {
        const verdict = compareVerdict({ ...base, a: plan(12, 0.1, 10_000_000), b: plan(null, 0.1, 10_000_000) });
        expect(verdict.payback).not.toContain('null');
        expect(verdict.payback).toContain('belum dalam 12 bulan');
    });

    it('names no winner when neither plan pays back; cash stays a supporting line', () => {
        const verdict = compareVerdict({ ...base, a: plan(null, 0.2, -5_000_000), b: plan(null, 0.2, 8_000_000) });
        expect(verdict.title).toBe('Belum ada yang balik modal dalam 12 bulan');
        expect(verdict.stuck).toBe(true);
        expect(verdict.leader).toBeNull();
        expect(verdict.richer).toBe('b');
        expect(verdict.cash).toContain('Laundry B menyisakan');
    });

    it('says the cash figure is net of the remaining loan when either plan borrows', () => {
        const verdict = compareVerdict({ ...base, a: { ...plan(6), debt: 10_000_000 }, b: plan(6) });
        expect(verdict.cash).toContain('Sudah dikurangi sisa pinjaman');
        expect(compareVerdict({ ...base, a: plan(6), b: plan(6) }).cash).not.toContain('pinjaman');
    });

    it('does not rank payback without an opening cost', () => {
        const verdict = compareVerdict({ ...base, a: plan(null, 0.1, 50_000_000, 0), b: plan(4, 0.1, 52_000_000) });
        expect(verdict.title).toBe('Balik modal belum bisa dibandingkan');
        expect(verdict.payback).toContain('Kopi A tidak punya biaya sebelum buka');
    });

    it('warns when the leader carries more risk', () => {
        const verdict = compareVerdict({ ...base, a: plan(4, 0.35), b: plan(9, 0.05) });
        expect(verdict.fast).toBe('a');
        expect(verdict.risk).toContain('Laundry B lebih aman');
        expect(verdict.caution).toContain('Kopi A lebih cepat balik modal, tetapi kemungkinan uangnya habis lebih tinggi');
    });

    it('treats two risks under 1% as equal and never prints 0%', () => {
        const verdict = compareVerdict({ ...base, a: plan(4, 0), b: plan(9, 0.004) });
        expect(verdict.safer).toBeNull();
        expect(verdict.risk).toBe('Kemungkinan uang habis keduanya di bawah 1%.');
        expect(riskText(0)).toBe('<1%');
    });
});

describe('niceTicks', () => {
    it('uses round steps and always includes zero', () => {
        const { ticks, lo, hi } = niceTicks(-11_546_288, 361_563_535);
        expect(ticks).toContain(0);
        expect(lo).toBeLessThanOrEqual(-11_546_288);
        expect(hi).toBeGreaterThanOrEqual(361_563_535);
        const step = ticks[1]! - ticks[0]!;
        expect(step % 50_000_000).toBe(0);
    });

    it('does not stretch a small negative dip to a full step', () => {
        const { lo, step } = niceTicks(-11_546_288, 361_563_535);
        expect(lo).toBeGreaterThan(-step);
    });
});

describe('compareRules (shared by verdict and table check marks)', () => {
    it('calls payback within two months a tie', () => {
        expect(compareRules.payback(3, 2, 24)).toBe('tie');
        expect(compareRules.payback(3, null, 24)).toBe('a');
    });

    it('calls money within 10% a tie and respects lower-wins', () => {
        expect(compareRules.money(100, 95)).toBe('tie');
        expect(compareRules.money(100, 50)).toBe('a');
        expect(compareRules.money(100, 50, true)).toBe('b');
    });

    it('treats risks under 1% as equal', () => {
        expect(compareRules.risk(0, 0.004)).toBe('tie');
        expect(compareRules.risk(0, 0.188)).toBe('a');
    });

    it('calls risks within 2 points or 20% of each other a tie', () => {
        expect(compareRules.risk(0.015, 0.017)).toBe('tie');
        expect(compareRules.risk(0.10, 0.12)).toBe('tie');
        expect(compareRules.risk(0.05, 0.35)).toBe('a');
        expect(compareRules.risk(0.30, 0.20)).toBe('b');
        expect(compareRules.risk(1, 0.871)).toBe('b');
    });
});

describe('comparison settings and loan balance', () => {
    it('always compares 12 months with one shared seed, whatever the A/B order', () => {
        expect(COMPARE_SETTINGS.months).toBe(12);
        expect(COMPARE_SETTINGS.salesChange).toBe(0);
    });

    it('returns the remaining principal of an annuity loan', () => {
        const loan = { ownCapital: 0, usesLoan: true as const, principal: 12_000_000, annualRate: 0, months: 24 };
        expect(loanBalance(loan, 12)).toBeCloseTo(6_000_000);
        expect(loanBalance(loan, 24)).toBe(0);
        expect(loanBalance({ ownCapital: 0, usesLoan: false }, 12)).toBe(0);
        const interest = loanBalance({ ...loan, annualRate: 12 }, 12);
        expect(interest).toBeGreaterThan(6_000_000);
        expect(interest).toBeLessThan(12_000_000);
        expect(loanBalance({ ...loan, annualRate: 12 }, 0)).toBeCloseTo(12_000_000);
    });
});
