import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { MapContainer, Marker, TileLayer, useMap } from 'react-leaflet';
import { Logo } from '../site/Logo';
import { EntryVisual } from '../home/EntryVisual';
import { CATEGORY_OPTIONS } from '../home/finance-plan';
import { pin, Zones } from '../home/LocationMap';
import { NewPlanStepper, PlanStepper } from '../home/StepChrome';
import type { Coordinate, Plan } from '../home/plans';
import '../home/home.css';
import '../home/workspace.css';
import '../home/entry-visual.css';
import '../home/location-step.css';
import '../../components/select.css';
import './auth-demo.css';

/**
 * The sign-in page's right panel: the real "Buat rencana usaha" screens, played by a cursor.
 * It names a coffee shop, picks its type, then finds Jalan Pandanaran on the map, and starts over.
 * Same components and classes as the app; nothing here is saved or sent. Reduced motion shows the last frame, still.
 */

/** Design width of the stage; it is scaled to fit the panel, and its height follows the panel's shape. */
const W = 1180;
const NAME = 'Kedai Kopi Bahagia';
const QUERY = 'Jalan Pandanaran';
const TYPE = CATEGORY_OPTIONS.find((option) => option.label.startsWith('Minuman')) ?? CATEGORY_OPTIONS[0]!;
const START: Coordinate = { lat: -6.9932, lng: 110.4203 };
const PANDANARAN: Coordinate = { lat: -6.98705, lng: 110.4156 };
const RESULTS = ['Jalan Pandanaran, Pekunden, Semarang Tengah, Kota Semarang', 'Jalan Pandanaran II, Mugassari, Semarang Selatan, Kota Semarang'];

type Box = { x: number; y: number; w: number; h: number };
type Cursor = { x: number; y: number; kind: 'arrow' | 'text' | 'hand'; ms: number };
type Cam = { x: number; y: number; s: number };
type State = {
  scene: 'entry' | 'loc'; name: string; focus: 'name' | 'search' | null; open: boolean; active: number; type: string;
  query: string; searching: boolean; results: boolean; hover: string; press: string; picked: boolean; target: Coordinate | null; pinned: boolean; fading: boolean;
};
const FIRST: State = { scene: 'entry', name: '', focus: null, open: false, active: -1, type: '', query: '', searching: false, results: false, hover: '', press: '', picked: false, target: null, pinned: false, fading: false };
const LAST: State = { ...FIRST, scene: 'loc', name: NAME, type: TYPE.value, query: QUERY, picked: true, target: PANDANARAN, pinned: true };

const still = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

export default function AuthDemo() {
  const frame = useRef<HTMLDivElement>(null);
  const camera = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ k: 0, h: 0 });
  const [state, setState] = useState<State>(() => (still() ? LAST : FIRST));
  const [cam, setCam] = useState<Cam>({ x: 0, y: 0, s: 1 });
  const [cursor, setCursor] = useState<Cursor | null>(null);
  const [clicks, setClicks] = useState(0);
  const refs = {
    name: useRef<HTMLInputElement>(null), card: useRef<HTMLElement>(null), select: useRef<HTMLDivElement>(null),
    option: useRef<HTMLLIElement>(null), next: useRef<HTMLButtonElement>(null), search: useRef<HTMLInputElement>(null),
    find: useRef<HTMLButtonElement>(null), result: useRef<HTMLButtonElement>(null), panel: useRef<HTMLElement>(null),
  };

  // Fit the stage to the panel: width to W, height to whatever the panel's shape leaves.
  useLayoutEffect(() => {
    const el = frame.current;
    if (!el) return;
    const fit = () => { const k = el.clientWidth / W; setSize({ k, h: k ? el.clientHeight / k : 0 }); };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    if (!size.k || still()) return;
    const stop = new AbortController();
    const H = size.h;
    const sleep = (ms: number) => new Promise<void>((done, fail) => {
      const timer = window.setTimeout(done, ms);
      stop.signal.addEventListener('abort', () => { window.clearTimeout(timer); fail(stop.signal.reason); }, { once: true });
    });
    const set = (patch: Partial<State>) => setState((now) => ({ ...now, ...patch }));
    /** An element's box in stage units, whatever the camera is doing right now. */
    const box = (ref: RefObject<HTMLElement | null> | HTMLElement | null): Box => {
      const c = camera.current!.getBoundingClientRect();
      const e = (ref && 'current' in ref ? ref.current : ref)!.getBoundingClientRect();
      const k = c.width / W;
      return { x: (e.left - c.left) / k, y: (e.top - c.top) / k, w: e.width / k, h: e.height / k };
    };
    /** Frame a box at a zoom, kept inside the stage so no empty edge shows. */
    const look = (b: Box | null, s = 1) => {
      if (!b) return setCam({ x: 0, y: 0, s: 1 });
      const clamp = (v: number, span: number) => Math.min(0, Math.max(span - span * s, v));
      setCam({ x: clamp(W / 2 - (b.x + b.w / 2) * s, W), y: clamp(H / 2 - (b.y + b.h / 2) * s, H), s });
    };
    const sign = () => refs.card.current!.querySelector<HTMLElement>('.fh-entry-visual');
    let at = { x: W * .82, y: H * .86 };
    const move = async (ref: RefObject<HTMLElement | null>, kind: Cursor['kind'], dx = .5) => {
      const b = box(ref);
      const to = { x: b.x + b.w * dx, y: b.y + b.h / 2 };
      const ms = Math.round(Math.min(1000, Math.max(450, Math.hypot(to.x - at.x, to.y - at.y) * 1.1)));
      setCursor({ ...to, kind, ms });
      at = to;
      await sleep(ms + 120);
    };
    const click = async (name: string) => { set({ press: name }); setClicks((n) => n + 1); await sleep(160); set({ press: '' }); await sleep(140); };
    const type = async (text: string, key: 'name' | 'query') => {
      for (let i = 1; i <= text.length; i++) {
        set({ [key]: text.slice(0, i) } as Partial<State>);
        await sleep(text[i - 1] === ' ' ? 150 : 70 + ((i * 37) % 60));
      }
    };
    const frameOf = (...items: Box[]): Box => {
      const x = Math.min(...items.map((b) => b.x)), y = Math.min(...items.map((b) => b.y));
      return { x, y, w: Math.max(...items.map((b) => b.x + b.w)) - x, h: Math.max(...items.map((b) => b.y + b.h)) - y };
    };

    async function play() {
      for (;;) {
        setState(FIRST); look(null); at = { x: W * .82, y: H * .86 }; setCursor({ ...at, kind: 'arrow', ms: 0 });
        await sleep(1000);
        // Name: zoom in on the field, click, type; then look at the sign that spells it.
        look(box(refs.name), 1.9);
        await move(refs.name, 'text', .12);
        await click('name'); set({ focus: 'name' });
        await type(NAME, 'name');
        await sleep(350);
        look(box(sign()), 1.6);
        await sleep(1500);
        // Type: open the list, hover down to the coffee shop, pick it, then watch the shop change.
        set({ focus: null });
        look(box(refs.select), 1.8);
        await move(refs.select, 'hand', .8);
        await click('select'); set({ open: true, active: -1 });
        await sleep(60);
        look(frameOf(box(refs.select), box(refs.option)), 1.7);
        await move(refs.option, 'hand', .3); set({ active: 0 });
        await sleep(450);
        await click('option'); set({ type: TYPE.value, open: false, active: -1 });
        look(box(sign()), 1.25);
        await sleep(1900);
        // Continue to the map.
        look(box(refs.next), 1.6);
        await move(refs.next, 'hand', .7);
        set({ hover: 'next' }); await sleep(250);
        await click('next'); set({ hover: '' });
        look(null); set({ scene: 'loc' }); setCursor((c) => c && { ...c, kind: 'arrow' });
        await sleep(1300);
        // Search: type the street, press Cari, pick the first result.
        look(box(refs.search), 1.8);
        await move(refs.search, 'text', .15);
        await click('search'); set({ focus: 'search' });
        await type(QUERY, 'query');
        await sleep(300);
        await move(refs.find, 'hand');
        await click('find'); set({ searching: true, focus: null });
        await sleep(800);
        set({ searching: false, results: true });
        await sleep(60);
        look(frameOf(box(refs.search), box(refs.result)), 1.6);
        await move(refs.result, 'hand', .35);
        set({ hover: 'result' }); await sleep(450);
        await click('result');
        // The map flies to the street; the pin and its zones land once it arrives.
        set({ hover: '', picked: true, target: PANDANARAN });
        look(null); setCursor((c) => c && { ...c, kind: 'arrow' });
        await sleep(1700);
        set({ pinned: true });
        await sleep(3200);
        set({ fading: true });
        await sleep(700);
      }
    }
    play().catch(() => {});
    return () => stop.abort();
  }, [size.k, size.h]);

  const s = state;
  const pressed = (name: string) => (s.press === name ? ' ad-press' : '');
  const typed = (value: string, input: RefObject<HTMLInputElement | null>, on: boolean) => on && <i className="ad-caret" style={{ left: caretLeft(input.current, value) }} />;
  const plan = { id: 'demo', name: NAME, category: TYPE.label, businessType: TYPE.value, location: '', status: 'draft', step: 2 } as Plan;
  const stage: CSSProperties = { width: W, height: size.h, transform: `scale(${size.k})` };
  const lens: CSSProperties = { transform: `translate(${cam.x}px, ${cam.y}px) scale(${cam.s})` };

  return <div className="ad-frame" ref={frame} inert>
    {size.k > 0 && <div className="lokavest-home ad-stage" style={stage}>
      <div ref={camera} className={`ad-camera${s.fading ? ' is-fading' : ''}`} style={lens}>
        <div className={`ad-map${s.scene === 'entry' ? ' is-faint' : ''}`}>
          <DemoMap target={s.target} pinned={s.pinned} shift={(W - 470) / 2 - W / 2} />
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
                  <button ref={refs.next} className={`fh-primary${s.hover === 'next' ? ' ad-hover' : ''}${pressed('next')}`} type="button" tabIndex={-1}>Lanjut pilih lokasi<Arrow /></button>
                  <div className="fh-skip-row"><button className="fh-skip" type="button" tabIndex={-1}>Nanti saja</button></div>
                </div>
              </div>
            </section>
            <EntryVisual name={s.name} category={s.type ? TYPE.label : undefined} editing={s.focus === 'name'} />
          </main>
        </div>

        <div className={`is-map-workspace is-location-workspace ad-scene ad-loc${s.scene === 'loc' ? '' : ' is-gone'}`}>
          <main ref={refs.panel} className="fh-work-panel fl-page">
            <section className="fl-location-step">
              <PlanStepper plan={plan} current={2} />
              <div className="fh-heading"><h1>Di mana usahamu akan berjalan?</h1>{!s.picked && <p>Cari alamat atau klik langsung lokasi pada peta. Sesuaikan titiknya dengan lokasi usaha yang kamu rencanakan.</p>}</div>
              {!s.picked && <>
                <div className="fl-search">
                  <label>Cari alamat atau nama tempat</label>
                  <div className="fl-search-row"><span className="ad-field"><input ref={refs.search} className={s.focus === 'search' ? 'ad-focus' : undefined} readOnly tabIndex={-1} value={s.query} placeholder="Misalnya, Jalan Pandanaran, Semarang" />{typed(s.query, refs.search, s.focus === 'search')}</span>
                    <button ref={refs.find} className={pressed('find').trim() || undefined} type="button" tabIndex={-1}>{s.searching ? 'Mencari…' : 'Cari'}</button></div>
                </div>
                {s.results && <ul className="fl-search-results">{RESULTS.map((label, index) => <li key={label}><button ref={index === 0 ? refs.result : undefined} className={index === 0 && s.hover === 'result' ? 'ad-hover' : undefined} type="button" tabIndex={-1}>{label}<span>Pilih lokasi ini</span></button></li>)}</ul>}
                {!s.results && <button className="fh-secondary fl-locate" type="button" tabIndex={-1}><LocateIcon />Gunakan lokasi saat ini</button>}
              </>}
              {s.picked && <div className="fl-workspace ad-picked">
                <section className="fl-selection">
                  <h2>Lokasi usaha</h2>
                  <div className="fl-pick">
                    <p className="fl-group-title">Titik lokasi</p>
                    <p className="fl-group-hint">Geser pin di peta, atau cari alamat lain. Setelah titiknya pas, lengkapi alamat atau patokan di bawah.</p>
                    <button type="button" className="fh-secondary fl-locate fl-research-toggle" tabIndex={-1}><SearchIcon />Cari alamat lain</button>
                  </div>
                  <div className="fl-confirm">
                    <label>Alamat atau patokan usaha</label>
                    <textarea readOnly tabIndex={-1} rows={2} value={RESULTS[0]} />
                  </div>
                </section>
              </div>}
            </section>
            <div className="fh-delete-action"><button type="button" className="fh-delete-link" tabIndex={-1}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="m9 9 6 6M15 9l-6 6" /></svg>Batalkan rencana</button></div>
          </main>
        </div>

        {cursor && <div className={`ad-cursor is-${cursor.kind}`} style={{ transform: `translate(${cursor.x}px, ${cursor.y}px)`, transitionDuration: `${cursor.ms}ms` }}>
          <span key={clicks} className={clicks ? 'ad-click' : undefined} />
          <CursorIcon kind={cursor.kind} />
        </div>}
      </div>
    </div>}
  </div>;
}

/** The map behind both screens: faint behind the form, then full, flying to the chosen street. */
function DemoMap({ target, pinned, shift }: { target: Coordinate | null; pinned: boolean; shift: number }) {
  return <div className="fl-map-frame">
    <MapContainer className="fl-map is-thumbnail" center={START} zoom={13} zoomControl={false} attributionControl={false} dragging={false} keyboard={false}
      scrollWheelZoom={false} doubleClickZoom={false} touchZoom={false} boxZoom={false}>
      <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19} />
      <Fly target={target} shift={shift} />
      {target && pinned && <><Zones point={target} analysis="idle" /><Marker position={target} icon={pin} interactive={false} keyboard={false} /></>}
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
