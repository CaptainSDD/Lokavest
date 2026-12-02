import { useEffect, useId, useRef, useState, type KeyboardEvent, type Ref } from 'react';
import './select.css';

export type SelectOption = { value: string; label: string; secondaryLabel?: string };

type Props = {
  id?: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  buttonRef?: Ref<HTMLButtonElement>;
  invalid?: boolean;
  describedBy?: string;
  /** Id of a visible label element, when the label is not a <label htmlFor>. */
  labelledBy?: string;
};

/**
 * A listbox-style dropdown that replaces the native <select>, whose popup cannot be styled.
 * Keyboard: Enter/Space/↓/↑ open, arrows move, Home/End jump, typing a letter jumps to a match,
 * Enter picks, Esc closes, Tab closes and moves on. The panel fades and slides in (reduced motion: no motion).
 */
export function Select({ id, value, options, onChange, placeholder = 'Pilih…', buttonRef, invalid, describedBy, labelledBy }: Props) {
  const uid = useId();
  const listId = `${uid}-list`;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: '', at: 0 });
  const selected = options.findIndex((option) => option.value === value);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  useEffect(() => { if (open) list.current?.children[active]?.scrollIntoView({ block: 'nearest' }); }, [open, active]);

  const show = () => { setActive(Math.max(0, selected)); setOpen(true); };
  const pick = (index: number) => { const option = options[index]; if (option) onChange(option.value); setOpen(false); };

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const { key } = event;
    if (!open) {
      if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Enter' || key === ' ') { event.preventDefault(); show(); }
      return;
    }
    if (key === 'ArrowDown') { event.preventDefault(); setActive((i) => Math.min(options.length - 1, i + 1)); }
    else if (key === 'ArrowUp') { event.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
    else if (key === 'Home') { event.preventDefault(); setActive(0); }
    else if (key === 'End') { event.preventDefault(); setActive(options.length - 1); }
    else if (key === 'Enter' || key === ' ') { event.preventDefault(); pick(active); }
    else if (key === 'Escape') { event.preventDefault(); event.stopPropagation(); setOpen(false); }
    else if (key === 'Tab') setOpen(false);
    else if (key.length === 1 && !event.ctrlKey && !event.metaKey) {
      const now = Date.now();
      typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : '') + key.toLowerCase(), at: now };
      const hit = options.findIndex((option) => option.label.toLowerCase().startsWith(typed.current.text));
      if (hit >= 0) setActive(hit);
    }
  }

  const current = options[selected];
  return <div className={`ui-select ${open ? 'is-open' : ''}`} ref={root}>
    <button ref={buttonRef} id={id} type="button" role="combobox" className="ui-select-button" aria-haspopup="listbox" aria-expanded={open} aria-controls={listId}
      aria-activedescendant={open ? `${uid}-o${active}` : undefined} aria-invalid={invalid || undefined} aria-describedby={describedBy} aria-labelledby={labelledBy}
      onClick={() => (open ? setOpen(false) : show())} onKeyDown={onKeyDown}>
      <span className={current ? current.secondaryLabel ? 'ui-select-label' : undefined : 'is-placeholder'}>
        {current?.label || placeholder}
        {current?.secondaryLabel && <small>{current.secondaryLabel}</small>}
      </span>
      <svg className="ui-select-chevron" width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </button>
    {open && <ul ref={list} id={listId} role="listbox" className="ui-select-list" tabIndex={-1}>
      {options.map((option, index) => <li key={option.value} id={`${uid}-o${index}`} role="option" aria-selected={index === selected}
        className={`ui-select-option ${index === active ? 'is-active' : ''} ${index === selected ? 'is-selected' : ''}`}
        onPointerMove={() => setActive(index)} onPointerDown={(event) => event.preventDefault()} onClick={() => pick(index)}>
        <span className={option.secondaryLabel ? 'ui-select-label' : undefined}>
            {option.label}
            {option.secondaryLabel && <small>{option.secondaryLabel}</small>}
          </span>
        {index === selected && <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m4.5 10.5 3.5 3.5 7.5-8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>}
      </li>)}
    </ul>}
  </div>;
}
