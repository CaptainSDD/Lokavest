import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { MapContainer, Marker, TileLayer, useMap } from 'react-leaflet';
import { estimateCustomers } from '@framing/scoring';
import { Logo } from '../site/Logo';
import { EntryVisual } from '../home/EntryVisual';
import { CATEGORY_OPTIONS } from '../home/finance-plan';
import { pin, Zones, type MapAnalysis } from '../home/LocationMap';
import { LocationScore, LocationTracing } from '../home/LocationScore';
import { NewPlanStepper, PlanStepper, StepActions } from '../home/StepChrome';
import { DockProvider, RingDock, type DockData } from '../home/DockCards';
import { categoryCostDefaults, costKeys, fixedKeys, type CostAssumptions } from '../home/costs';
import type { SalesAssumptions } from '../home/sales';
import type { Coordinate, LocationSignalSnapshot, Plan } from '../home/plans';
import SalesStep from '../home/SalesStep';
import CostsStep from '../home/CostsStep';
import FundingStep from '../home/FundingStep';
import ReviewStep from '../home/ReviewStep';
import '../home/home.css';
import '../home/workspace.css';
import '../home/glass-workspace.css';
import '../home/entry-visual.css';
import '../home/location-step.css';
import '../../components/select.css';
import './auth-demo.css';

/**
 * The sign-in page's right panel: the real "Buat rencana usaha" flow, steps 1 to 6, played by a cursor.
 * Steps 1–2 are drawn with the app's classes; steps 3–6 are the app's own step components, driven through their inputs.
 * Nothing is saved or sent: no submit is ever pressed, so no step navigates or writes. Reduced motion shows one still frame.
 */

/**
 * The stage is a desktop screen, scaled to fit its frame. A tall frame (sign-in panel, phones) gets a 1440 px wide screen as tall
 * as the frame's shape allows; a wide frame (the landing card) gets a 900 px tall screen as wide as its shape allows.
 */
const DESK_W = 1440;
const DESK_H = 900;
function stageFor(width: number, height: number) {
  if (!width || !height) return { k: 0, w: DESK_W, h: 0 };
  if (width / height > DESK_W / DESK_H) { const k = height / DESK_H; return { k, w: width / k, h: DESK_H }; }
  const k = width / DESK_W;
  return { k, w: DESK_W, h: height / k };
}
/** Matches the camera's transition in auth-demo.css. */
const CAMERA_MS = 1100;
const NAME = 'Kedai Kopi Bahagia';
const QUERY = 'Jalan Pandanaran';
const TYPE = CATEGORY_OPTIONS.find((option) => option.label.startsWith('Minuman')) ?? CATEGORY_OPTIONS[0]!;
const START: Coordinate = { lat: -6.9932, lng: 110.4203 };
const PANDANARAN: Coordinate = { lat: -6.98705, lng: 110.4156 };
const RESULTS = ['Jalan Pandanaran, Pekunden, Semarang Tengah, Kota Semarang', 'Jalan Pandanaran II, Mugassari, Semarang Selatan, Kota Semarang'];
const PRICE = '22000';
const DAYS = '28';
const CAPITAL = '60000000';

// Illustrative analysis result, so the later steps have customers to count; it is never sent anywhere.
const SIGNAL: LocationSignalSnapshot = { demandFit: 74, saturationRatio: .8, confidence: 78, score: 72, scoreRange: [66, 78], equivalentCompetitors: 5, facilityCount: 132, headline: 'Peminat ramai, pesaingnya masih wajar.' };
const ESTIMATE = estimateCustomers(TYPE.value, SIGNAL);
const SALES: SalesAssumptions = { price: Number(PRICE), customersLow: ESTIMATE.low, customersHigh: ESTIMATE.high, days: Number(DAYS), source: 'lokasi', rampMonths: ESTIMATE.rampMonths };
const EXAMPLE = categoryCostDefaults(TYPE.value, TYPE.label);
const COSTS: CostAssumptions = { ...EXAMPLE, source: 'example', defaults: Object.fromEntries(costKeys.map((key) => [key, EXAMPLE[key]])) };
const PLAN = { id: 'demo', name: NAME, category: TYPE.label, businessType: TYPE.value, location: RESULTS[0], coordinates: PANDANARAN, locationConfirmed: true, signal: SIGNAL, status: 'draft', step: 2 } as Plan;
/** What each step would have saved before the next one opens. */
const PLANS = {
  penjualan: { ...PLAN, step: 3 },
  biaya: { ...PLAN, sales: SALES, step: 4 },
  modal: { ...PLAN, sales: SALES, costs: COSTS, rent: COSTS.rent, operating: fixedKeys.filter((key) => key !== 'rent').reduce((sum, key) => sum + COSTS[key], 0), step: 5 },
} satisfies Record<string, Plan>;
const REVIEW: Plan = { ...PLANS.modal, funding: { ownCapital: Number(CAPITAL), usesLoan: false }, step: 6 };
const STEPS = { penjualan: SalesStep, biaya: CostsStep, modal: FundingStep, tinjau: ReviewStep };
type Glass = keyof typeof STEPS;
const isGlass = (scene: Scene): scene is Glass => scene in STEPS;

type Scene = 'entry' | 'loc' | Glass;
type Box = { x: number; y: number; w: number; h: number };
type Cursor = { x: number; y: number; kind: 'arrow' | 'text' | 'hand'; ms: number };
type Cam = { x: number; y: number; s: number };
type State = {
  scene: Scene; loop: number; name: string; focus: 'name' | 'search' | null; open: boolean; active: number; type: string;
  query: string; searching: boolean; results: boolean; hover: string; press: string; picked: boolean; target: Coordinate | null; pinned: boolean;
  located: 'no' | 'tracing' | 'done'; fading: boolean;
};
const FIRST: State = { scene: 'entry', loop: 0, name: '', focus: null, open: false, active: -1, type: '', query: '', searching: false, results: false, hover: '', press: '', picked: false, target: null, pinned: false, located: 'no', fading: false };
const LAST: State = { ...FIRST, scene: 'loc', name: NAME, type: TYPE.value, query: QUERY, picked: true, target: PANDANARAN, pinned: true, located: 'done' };

const still = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;

export default function AuthDemo() {
  const frame = useRef<HTMLDivElement>(null);
  const camera = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ k: 0, w: DESK_W, h: 0 });
  const [state, setState] = useState<State>(() => (still() ? LAST : FIRST));
  const [cam, setCam] = useState<Cam>({ x: 0, y: 0, s: 1 });
  const [cursor, setCursor] = useState<Cursor | null>(null);
  const [clicks, setClicks] = useState(0);
  const [dockEl, setDockEl] = useState<HTMLDivElement | null>(null);
  const [dock, setDock] = useState<DockData | null>(null);
  const publish = useCallback((value: DockData | null) => setDock((previous) => JSON.stringify(previous) === JSON.stringify(value) ? previous : value), []);
  const refs = {
    name: useRef<HTMLInputElement>(null), card: useRef<HTMLElement>(null), select: useRef<HTMLDivElement>(null),
    option: useRef<HTMLLIElement>(null), next: useRef<HTMLButtonElement>(null), search: useRef<HTMLInputElement>(null),
    find: useRef<HTMLButtonElement>(null), result: useRef<HTMLButtonElement>(null), confirm: useRef<HTMLButtonElement>(null),
    score: useRef<HTMLDivElement>(null), onward: useRef<HTMLAnchorElement>(null),
  };

  // Fit the stage to its frame (see stageFor).
  useLayoutEffect(() => {
    const el = frame.current;
    if (!el) return;
    const fit = () => setSize(stageFor(el.clientWidth, el.clientHeight));
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    if (!size.k || still()) return;
    const stop = new AbortController();
    const W = size.w, H = size.h;
    const sleep = (ms: number) => new Promise<void>((done, fail) => {
      const timer = window.setTimeout(done, ms);
      stop.signal.addEventListener('abort', () => { window.clearTimeout(timer); fail(stop.signal.reason); }, { once: true });
    });
    const set = (patch: Partial<State>) => setState((now) => ({ ...now, ...patch }));
    type Target = RefObject<HTMLElement | null> | HTMLElement | string | null;
    /** A ref, an element, or a selector inside the stage. */
    const el = (target: Target): HTMLElement => {
      const found = typeof target === 'string' ? camera.current!.querySelector<HTMLElement>(target) : target && 'current' in target ? target.current : target;
      if (!found) throw new Error(`demo: ${String(target)} is missing`);
      return found;
    };
    /** An element's box in stage units, whatever the camera is doing right now. */
    const box = (target: Target): Box => {
      const c = camera.current!.getBoundingClientRect();
      const e = el(target).getBoundingClientRect();
      const k = c.width / W;
      return { x: (e.left - c.left) / k, y: (e.top - c.top) / k, w: e.width / k, h: e.height / k };
    };
    const frameOf = (...items: Box[]): Box => {
      const x = Math.min(...items.map((b) => b.x)), y = Math.min(...items.map((b) => b.y));
      return { x, y, w: Math.max(...items.map((b) => b.x + b.w)) - x, h: Math.max(...items.map((b) => b.y + b.h)) - y };
    };
    // Clicks wait for the camera to stop, so nothing is pressed while the view is still half-cut.
    let settled = 0;
    /** Frame a box at a zoom, kept inside the stage so no empty edge shows. */
    const look = (b: Box | null, s = 1) => {
      settled = Date.now() + CAMERA_MS;
      if (!b) return setCam({ x: 0, y: 0, s: 1 });
      const clamp = (v: number, span: number) => Math.min(0, Math.max(span - span * s, v));
      setCam({ x: clamp(W / 2 - (b.x + b.w / 2) * s, W), y: clamp(H / 2 - (b.y + b.h / 2) * s, H), s });
    };
    const home = () => ({ x: W * .8, y: H * .7 });
    let at = home();
    const move = async (target: Target, kind: Cursor['kind'], dx = .5) => {
      const b = box(target);
      const to = { x: b.x + b.w * dx, y: b.y + b.h / 2 };
      const ms = Math.round(Math.min(1000, Math.max(450, Math.hypot(to.x - at.x, to.y - at.y) * .9)));
      setCursor({ ...to, kind, ms });
      at = to;
      await sleep(ms + 120);
    };
    /** Scrolls the panel that holds a target (never the page) so the target sits in view, as a user would. */
    const reveal = async (target: Target) => {
      const item = el(target);
      const panel = item.closest<HTMLElement>('.fh-work-panel');
      if (!panel || panel.scrollHeight <= panel.clientHeight) return;
      const p = panel.getBoundingClientRect(), r = item.getBoundingClientRect();
      const k = p.height / panel.clientHeight;
      const room = panel.querySelector<HTMLElement>('.fh-step-actions')?.offsetHeight ?? 0;
      if (r.top >= p.top && r.bottom <= p.bottom - room * k) return;
      panel.scrollTo({ top: panel.scrollTop + (r.top - p.top) / k - (panel.clientHeight - room) / 3, behavior: 'smooth' });
      await sleep(650);
    };
    const settle = async () => { if (settled > Date.now()) await sleep(settled - Date.now()); };
    /** Press on our own drawing (by name) or on a real element (by class), never clicking it. */
    const click = async (what: string | HTMLElement) => {
      await settle();
      setClicks((n) => n + 1);
      if (typeof what === 'string') set({ press: what }); else what.classList.add('ad-press');
      await sleep(160);
      if (typeof what === 'string') set({ press: '' }); else what.classList.remove('ad-press');
      await sleep(140);
    };
    const type = async (text: string, key: 'name' | 'query') => {
      for (let i = 1; i <= text.length; i++) {
        set({ [key]: text.slice(0, i) } as Partial<State>);
        await sleep(text[i - 1] === ' ' ? 150 : 70 + ((i * 37) % 60));
      }
    };
    /** Types into a real step's input the way a keyboard would, so its own onChange runs. */
    const typeInto = async (target: Target, text: string) => {
      const input = el(target) as HTMLInputElement;
      input.classList.add('ad-focus');
      for (let i = 1; i <= text.length; i++) {
        setValue.call(input, text.slice(0, i));
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await sleep(85 + ((i * 29) % 50));
      }
      await sleep(250);
      input.classList.remove('ad-focus');
    };
    /** The step's main button: hover, then press. It is a submit button, so it is never actually clicked. */
    const onward = async (scope: string) => {
      const button = el(`${scope} .fh-step-actions .fh-primary`);
      await reveal(button);
      look(box(`${scope} .fh-step-actions`), 1.5);
      await move(button, 'hand', .7);
      button.classList.add('ad-hover'); await sleep(300);
      await click(button);
      button.classList.remove('ad-hover');
    };
    const next = async (scene: Scene) => { look(null); set({ scene }); await sleep(900); };

    async function play() {
      for (let loop = 0; ; loop++) {
        camera.current?.querySelector('.ad-loc .fh-work-panel')?.scrollTo(0, 0);
        setState({ ...FIRST, loop }); look(null); at = home(); setCursor({ ...at, kind: 'arrow', ms: 0 });
        await sleep(900);
        // 1. Identitas: type the name and watch the sign spell it, then pick the coffee shop type.
        look(box(refs.name), 2);
        await move(refs.name, 'text', .12);
        await click('name'); set({ focus: 'name' });
        await type(NAME, 'name');
        await sleep(300);
        look(box(refs.card.current!.querySelector<HTMLElement>('.fh-entry-visual')), 1.6);
        await sleep(1300);
        set({ focus: null });
        look(box(refs.select), 1.9);
        await move(refs.select, 'hand', .8);
        await click('select'); set({ open: true, active: -1 });
        await sleep(60);
        look(frameOf(box(refs.select), box(refs.option)), 1.8);
        await move(refs.option, 'hand', .3); set({ active: 0 });
        await sleep(400);
        await click('option'); set({ type: TYPE.value, open: false, active: -1 });
        look(box(refs.card.current!.querySelector<HTMLElement>('.fh-entry-visual')), 1.3);
        await sleep(1700);
        look(box(refs.card.current!.querySelector<HTMLElement>('.fh-first-plan')), 1.4);
        await move(refs.next, 'hand', .7);
        set({ hover: 'next' }); await sleep(250);
        await click('next'); set({ hover: '' });
        setCursor((c) => c && { ...c, kind: 'arrow' });
        await next('loc');
        // 2. Lokasi: search the street, pick it, confirm, and let the analysis draw its score.
        look(box(refs.search), 2);
        await move(refs.search, 'text', .15);
        await click('search'); set({ focus: 'search' });
        await type(QUERY, 'query');
        await sleep(250);
        await move(refs.find, 'hand');
        await click('find'); set({ searching: true, focus: null });
        await sleep(700);
        set({ searching: false, results: true });
        await sleep(60);
        look(frameOf(box(refs.search), box(refs.result)), 1.7);
        await move(refs.result, 'hand', .35);
        set({ hover: 'result' }); await sleep(400);
        await click('result');
        set({ hover: '', picked: true, target: PANDANARAN });
        look(null); setCursor((c) => c && { ...c, kind: 'arrow' });
        await sleep(1600);
        set({ pinned: true });
        await sleep(900);
        look(box('.ad-loc .fh-work-panel'), 1.5);
        await move(refs.confirm, 'hand', .7);
        await click('confirm'); set({ located: 'tracing' });
        await sleep(2000);
        set({ located: 'done' });
        await sleep(60);
        await reveal(refs.score);
        look(box(refs.score), 1.8);
        await sleep(2400);
        look(box('.ad-loc .fh-work-panel'), 1.5);
        await move(refs.onward, 'hand', .7);
        set({ hover: 'onward' }); await sleep(300);
        await click('onward'); set({ hover: '' });
        setCursor((c) => c && { ...c, kind: 'arrow' });
        await next('penjualan');
        // 3. Penjualan: price and open days; the cashflow card on the left fills in.
        await reveal('#sales-price');
        look(box('#sales-price'), 2);
        await move('#sales-price', 'text', .2);
        await click('field');
        await typeInto('#sales-price', PRICE);
        await reveal('#sales-days');
        look(box('#sales-days'), 2);
        await move('#sales-days', 'text', .2);
        await click('field');
        await typeInto('#sales-days', DAYS);
        look(box('.fh-result-dock'), 1.7);
        await sleep(2000);
        await onward('.ad-glass');
        await next('biaya');
        // 4. Biaya: one press fills in the stand-in costs; the two rings show the month.
        await reveal('.ad-glass .fs-pill');
        look(box('.ad-glass .fs-pill'), 1.8);
        await move('.ad-glass .fs-pill', 'hand', .5);
        await click(el('.ad-glass .fs-pill'));
        el('.ad-glass .fs-pill').click();
        await sleep(500);
        look(box('.ad-glass .fh-work-panel'), 1);
        await sleep(1300);
        look(box('.fh-result-dock'), 1.45);
        await sleep(2200);
        await onward('.ad-glass');
        await next('modal');
        // 5. Modal: the owner's own money, no loan; the left card shows what is left.
        await reveal('#funding-own');
        look(box('#funding-own'), 2);
        await move('#funding-own', 'text', .2);
        await click('field');
        await typeInto('#funding-own', CAPITAL);
        look(box('.fh-result-dock'), 1.45);
        await sleep(2200);
        await onward('.ad-glass');
        await next('tinjau');
        // 6. Tinjau: the location score with its confidence, then tick the statement and reach for the forecast.
        await reveal('.ad-glass .fr-score');
        look(box('.ad-glass .fr-score'), 1.7);
        await sleep(2400);
        await reveal('#review-ack');
        look(box('#review-ack'), 1.9);
        await move('#review-ack', 'hand', .5);
        await click(el('#review-ack'));
        el('#review-ack').click();
        await sleep(600);
        await onward('.ad-glass');
        look(null);
        await sleep(2200);
        set({ fading: true });
        await sleep(700);
      }
    }
    play().catch(() => {});
    return () => stop.abort();
  }, [size.k, size.h]);

  const s = state;
  const pressed = (name: string) => (s.press === name ? ' ad-press' : '');
  const hovered = (name: string) => (s.hover === name ? ' ad-hover' : '');
  const typed = (value: string, input: RefObject<HTMLInputElement | null>, on: boolean) => on && <i className="ad-caret" style={{ left: caretLeft(input.current, value) }} />;
  const stage: CSSProperties = { width: size.w, height: size.h, transform: `scale(${size.k})` };
  const lens: CSSProperties = { transform: `translate(${cam.x}px, ${cam.y}px) scale(${cam.s})` };
  const analysis: MapAnalysis = s.located === 'tracing' ? 'loading' : s.located === 'done' ? 'done' : 'idle';
  const Step = isGlass(s.scene) ? STEPS[s.scene] : null;
  const glassPlan = s.scene === 'tinjau' ? REVIEW : isGlass(s.scene) ? PLANS[s.scene as Exclude<Glass, 'tinjau'>] : null;

  return <DockProvider value={publish}><div className="ad-frame" ref={frame} inert>
    {size.k > 0 && <div className="lokavest-home ad-stage" style={stage}>
      <div ref={camera} className={`ad-camera${s.fading ? ' is-fading' : ''}`} style={lens}>
        <div className={`ad-map${s.scene === 'entry' ? ' is-faint' : ''}`}>
          <DemoMap target={s.target} pinned={s.pinned} analysis={analysis} shift={(size.w - 486) / 2 - size.w / 2} />
        </div>
        <header className="fh-header is-nav ad-nav"><nav className="fh-mapnav"><button type="button" className="fh-mapnav-toggle" aria-expanded="false" tabIndex={-1}><Logo /><span className="fh-mapnav-chevron" /></button></nav></header>

        <div className={`is-entry-workspace ad-scene ad-entry${s.scene === 'entry' ? '' : ' is-gone'}`}>
          <main ref={refs.card} className="fh-detail fh-entry-card">
            <section className="fh-first-plan">
              <NewPlanStepper />
              <div className="fh-first-plan-heading"><h1>Rencana usaha baru</h1></div>
              <div className="fh-form fh-identity-form">
                <div className="fh-identity-field">
                  <label>Nama usaha</label>
                  <span className="ad-field"><input ref={refs.name} className={s.focus === 'name' ? 'ad-focus' : undefined} readOnly tabIndex={-1} value={s.name} placeholder="Misalnya, Kedai Kopi Pagi" />{typed(s.name, refs.name, s.focus === 'name')}</span>
                </div>
                <div className="fh-identity-field">
                  <label>Jenis usaha</label>
                  <div ref={refs.select} className={`ui-select${s.open ? ' is-open' : ''}${pressed('select')}`}>
                    <button className="ui-select-button" type="button" tabIndex={-1}><span className={s.type ? undefined : 'is-placeholder'}>{s.type ? TYPE.label : 'Pilih jenis usaha'}</span>
                      <svg className="ui-select-chevron" width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
                    {s.open && <ul className="ui-select-list">{CATEGORY_OPTIONS.map((option, index) => <li key={option.value} ref={option.value === TYPE.value ? refs.option : undefined}
                      className={`ui-select-option${index === s.active ? ' is-active' : ''}`}><span>{option.label}</span></li>)}</ul>}
                  </div>
                </div>
                <div className="fh-identity-actions">
                  <button ref={refs.next} className={`fh-primary${hovered('next')}${pressed('next')}`} type="button" tabIndex={-1}>Lanjut pilih lokasi<Arrow /></button>
                  <div className="fh-skip-row"><button className="fh-skip" type="button" tabIndex={-1}>Nanti saja</button></div>
                </div>
              </div>
            </section>
            <EntryVisual name={s.name} category={s.type ? TYPE.label : undefined} editing={s.focus === 'name'} />
          </main>
        </div>

        <div className={`is-map-workspace is-location-workspace ad-scene ad-loc${s.scene === 'loc' ? '' : ' is-gone'}`}>
          <main className="fh-work-panel fl-page">
            <section className="fl-location-step">
              <PlanStepper plan={PLAN} current={2} />
              <div className="fh-heading"><h1>Di mana usahamu akan berjalan?</h1>{!s.picked && <p>Cari alamat atau klik langsung lokasi pada peta. Sesuaikan titiknya dengan lokasi usaha yang kamu rencanakan.</p>}</div>
              {!s.picked && <>
                <div className="fl-search">
                  <label>Cari alamat atau nama tempat</label>
                  <div className="fl-search-row"><span className="ad-field"><input ref={refs.search} className={s.focus === 'search' ? 'ad-focus' : undefined} readOnly tabIndex={-1} value={s.query} placeholder="Misalnya, Jalan Pandanaran, Semarang" />{typed(s.query, refs.search, s.focus === 'search')}</span>
                    <button ref={refs.find} className={pressed('find').trim() || undefined} type="button" tabIndex={-1}>{s.searching ? 'Mencari…' : 'Cari'}</button></div>
                </div>
                {s.results && <ul className="fl-search-results">{RESULTS.map((label, index) => <li key={label}><button ref={index === 0 ? refs.result : undefined} className={index === 0 ? hovered('result').trim() || undefined : undefined} type="button" tabIndex={-1}>{label}<span>Pilih lokasi ini</span></button></li>)}</ul>}
                {!s.results && <button className="fh-secondary fl-locate" type="button" tabIndex={-1}><LocateIcon />Gunakan lokasi saat ini</button>}
              </>}
              {s.picked && <div className="fl-workspace ad-picked">
                <section className="fl-selection">
                  <h2>{s.located === 'no' ? 'Lokasi usaha' : 'Lokasi tersimpan'}</h2>
                  {s.located === 'no' ? <>
                    <div className="fl-pick">
                      <p className="fl-group-title">Titik lokasi</p>
                      <p className="fl-group-hint">Geser pin di peta, atau cari alamat lain. Setelah titiknya pas, lengkapi alamat atau patokan di bawah.</p>
                      <button type="button" className="fh-secondary fl-locate fl-research-toggle" tabIndex={-1}><SearchIcon />Cari alamat lain</button>
                    </div>
                    <div className="fl-confirm">
                      <label>Alamat atau patokan usaha</label>
                      <textarea readOnly tabIndex={-1} rows={2} value={RESULTS[0]} />
                    </div>
                  </> : <>
                    <div className="fl-address-row"><PinIcon /><p className="fl-address">{RESULTS[0]}</p><button type="button" className="fl-edit" tabIndex={-1}>Ubah</button></div>
                    <div ref={refs.score} className="fl-saved">{s.located === 'tracing' ? <LocationTracing /> : <LocationScore signal={SIGNAL} />}</div>
                  </>}
                </section>
              </div>}
              {s.picked && <StepActions>{s.located === 'no'
                ? <button ref={refs.confirm} className={`fh-primary${pressed('confirm')}`} type="button" tabIndex={-1}>Konfirmasi lokasi<Arrow /></button>
                : <a ref={refs.onward} className={`fh-primary${hovered('onward')}${pressed('onward')}`} tabIndex={-1}>{s.located === 'tracing' ? 'Lanjut dengan input manual' : 'Lanjut ke penjualan'}<Arrow /></a>}</StepActions>}
            </section>
            <div className="fh-delete-action"><button type="button" className="fh-delete-link" tabIndex={-1}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="m9 9 6 6M15 9l-6 6" /></svg>Batalkan rencana</button></div>
          </main>
        </div>

        {/* Steps 3–6: the app's own step components in the glass workspace, a fresh copy each time round. */}
        {Step && glassPlan && <div key={`${s.loop}:${s.scene}`} className={`is-map-workspace is-glass-workspace is-glass-${s.scene} ad-scene ad-glass`}>
          <div className="fh-map-stack"><div ref={setDockEl} className="fh-result-dock" /></div>
          <main className="fh-work-panel fl-page"><Step plan={glassPlan} onSave={() => true} resultDock={dockEl} /></main>
        </div>}
        {s.scene !== 'penjualan' && isGlass(s.scene) && dockEl && dock && createPortal(<RingDock data={dock} base="/beranda/rencana/demo" />, dockEl)}

        {cursor && <div className={`ad-cursor is-${cursor.kind}`} style={{ transform: `translate(${cursor.x}px, ${cursor.y}px)`, transitionDuration: `${cursor.ms}ms` }}>
          <span key={clicks} className={clicks ? 'ad-click' : undefined} />
          <CursorIcon kind={cursor.kind} />
        </div>}
      </div>
    </div>}
  </div></DockProvider>;
}

/** The map behind every screen: faint behind the first form, then full, flying to the chosen street. */
function DemoMap({ target, pinned, analysis, shift }: { target: Coordinate | null; pinned: boolean; analysis: MapAnalysis; shift: number }) {
  return <div className="fl-map-frame">
    <MapContainer className="fl-map is-thumbnail" center={START} zoom={13} zoomControl={false} attributionControl={false} dragging={false} keyboard={false}
      scrollWheelZoom={false} doubleClickZoom={false} touchZoom={false} boxZoom={false}>
      <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19} />
      <Fly target={target} shift={shift} />
      {target && pinned && <><Zones key={analysis} point={target} analysis={analysis} /><Marker position={target} icon={pin} interactive={false} keyboard={false} /></>}
    </MapContainer>
    <p className="fl-attribution">© OpenStreetMap contributors</p>
  </div>;
}

/** Flies to the target, leaving it `shift` px off centre so it sits in the open map beside the panel. */
function Fly({ target, shift }: { target: Coordinate | null; shift: number }) {
  const map = useMap();
  useEffect(() => {
    if (!target) { map.setView(START, 13, { animate: false }); return; }
    const zoom = 15;
    const centre = map.unproject(map.project(target, zoom).subtract([shift, 0]), zoom);
    if (still()) map.setView(centre, zoom, { animate: false });
    else map.flyTo(centre, zoom, { duration: 1.5 });
  }, [map, target, shift]);
  return null;
}

/** Where the caret sits after `text` in an input, from the input's own font and padding. */
function caretLeft(input: HTMLInputElement | null, text: string) {
  if (!input) return 0;
  const style = getComputedStyle(input);
  const ctx = (caretLeft.canvas ??= document.createElement('canvas')).getContext('2d');
  if (!ctx) return 0;
  ctx.font = style.font;
  return parseFloat(style.paddingLeft) + parseFloat(style.borderLeftWidth) + ctx.measureText(text).width;
}
caretLeft.canvas = undefined as HTMLCanvasElement | undefined;

function CursorIcon({ kind }: { kind: Cursor['kind'] }) {
  if (kind === 'text') return <svg width="16" height="26" viewBox="0 0 16 26" aria-hidden="true"><path d="M4 2h3l1 1 1-1h3M8 3v20M4 24h3l1-1 1 1h3" fill="none" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" /><path d="M4 2h3l1 1 1-1h3M8 3v20M4 24h3l1-1 1 1h3" fill="none" stroke="#142033" strokeWidth="1.6" strokeLinecap="round" /></svg>;
  if (kind === 'hand') return <svg width="24" height="28" viewBox="0 0 24 28" aria-hidden="true"><path d="M9 13V3.8a1.8 1.8 0 0 1 3.6 0V11l.2-1.2a1.8 1.8 0 0 1 3.5.4l-.1 1.6.3-.8a1.8 1.8 0 0 1 3.4 1l-.1 1.2a1.7 1.7 0 0 1 2.8 1.4c0 4-.6 6.6-2.2 9-1.2 1.8-3 2.6-5.6 2.6h-2.6c-2.6 0-4.2-1.2-5.6-3.4L3 17.6a1.8 1.8 0 0 1 2.9-2.2Z" fill="#FFFFFF" stroke="#142033" strokeWidth="1.5" strokeLinejoin="round" /></svg>;
  return <svg width="22" height="28" viewBox="0 0 22 28" aria-hidden="true"><path d="M2 2v21l5.4-5.2 3.6 8 3.6-1.6-3.6-7.8H18Z" fill="#142033" stroke="#FFFFFF" strokeWidth="1.8" strokeLinejoin="round" /></svg>;
}
function Arrow() { return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6" /></svg>; }
function SearchIcon() { return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>; }
function LocateIcon() { return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="2" /><path d="M12 1v4m0 14v4M1 12h4m14 0h4" /></svg>; }
function PinIcon() { return <svg className="fl-address-pin" width="20" height="24" viewBox="0 0 40 48" aria-hidden="true"><path d="M20 45S4 28 4 19a16 16 0 1 1 32 0c0 9-16 26-16 26Z" fill="#E3A13B" stroke="#F6F8FB" strokeWidth="3" /><circle cx="20" cy="19" r="5" fill="#F6F8FB" /></svg>; }
