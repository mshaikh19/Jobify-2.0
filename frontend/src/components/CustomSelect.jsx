import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';

export default function CustomSelect({ value, onChange, options, placeholder = 'Select', error = false, bordered = false, dropUp = false, autoDropUp = true, disabled = false, className = '', dense = false }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [dropdownStyle, setDropdownStyle] = useState({});
  const wrapRef = useRef(null);
  const listRef = useRef(null);

  const selected = options.find((o) => o.value === value);
  const optionPad = dense ? 'px-2.5 py-1.5 text-[11px]' : 'px-3.5 py-2.5 text-xs';

  const updateDropdownPosition = () => {
    if (!wrapRef.current) return;
    const rect = wrapRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const estimatedHeight = Math.min(280, Math.max(44, (options.length || 1) * 40 + 8));
    const shouldDropUp = (dropUp && spaceAbove >= estimatedHeight) || (autoDropUp && spaceBelow < estimatedHeight && spaceAbove > spaceBelow);
    const maxHeight = Math.max(120, Math.min(280, (shouldDropUp ? spaceAbove : spaceBelow) - 12));

    setDropdownStyle({
      position: 'fixed',
      left: rect.left,
      width: rect.width,
      maxHeight,
      zIndex: 10050,
      ...(shouldDropUp
        ? { bottom: window.innerHeight - rect.top + 6 }
        : { top: rect.bottom + 6 }),
    });
  };

  useEffect(() => {
    const onDoc = (e) => {
      if (wrapRef.current?.contains(e.target) || listRef.current?.contains(e.target)) return;
      setOpen(false);
      setActive(-1);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    updateDropdownPosition();
    window.addEventListener('scroll', updateDropdownPosition, true);
    window.addEventListener('resize', updateDropdownPosition);
    return () => {
      window.removeEventListener('scroll', updateDropdownPosition, true);
      window.removeEventListener('resize', updateDropdownPosition);
    };
  }, [open, options.length, dropUp, autoDropUp]);

  useEffect(() => {
    if (open && active >= 0 && listRef.current) {
      const el = listRef.current.children[active];
      if (el) el.scrollIntoView({ block: 'nearest' });
    }
  }, [active, open]);

  const handleKey = (e) => {
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setOpen(true);
        setActive(Math.max(0, options.findIndex((o) => o.value === value)));
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => (i + 1) % options.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (i <= 0 ? options.length - 1 : i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (active >= 0 && options[active]) {
        onChange(options[active].value);
        setOpen(false);
        setActive(-1);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      setActive(-1);
    } else if (e.key === 'Tab') {
      setOpen(false);
      setActive(-1);
    }
  };

  const dropdown = open && typeof document !== 'undefined'
    ? createPortal(
      <ul
        ref={listRef}
        role="listbox"
        style={dropdownStyle}
        className="overflow-y-auto overscroll-contain rounded-2xl border border-surface-container-high bg-surface-container-lowest shadow-[0_12px_32px_-4px_rgba(20,48,34,0.18)] py-1.5"
      >
        {options.length === 0 ? (
          <li className="px-3.5 py-2.5 text-xs text-on-surface-variant">No options</li>
        ) : options.map((opt, idx) => {
          const isSelected = opt.value === value;
          const isActive = idx === active;
          return (
            <li key={String(opt.value)} role="option" aria-selected={isSelected}>
              <button
                type="button"
                onMouseEnter={() => setActive(idx)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => { onChange(opt.value); setOpen(false); setActive(-1); }}
                className={`w-full text-left font-medium transition-colors ${optionPad} ${
                  isSelected
                    ? 'bg-secondary-container text-on-secondary-fixed font-bold'
                    : isActive
                    ? 'bg-surface-container-low text-primary'
                    : 'text-on-surface hover:bg-surface-container-low'
                }`}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate">{opt.label}</span>
                  {isSelected && <span className="material-symbols-outlined text-sm shrink-0">check</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>,
      document.body
    )
    : null;

  return (
    <div ref={wrapRef} className={`relative ${className || 'w-full'} ${bordered ? `${dense ? 'rounded-lg' : 'rounded-xl'} border text-sm focus-within:ring-2 focus-within:ring-primary/20 focus-within:outline-none ` + (error ? 'border-rose-500 bg-rose-50/30' : 'border-surface-container-high bg-surface-container-lowest') : ''}`}>
      <button
        type="button"
        onClick={() => { if (!disabled) { setOpen((o) => !o); if (!open) setActive(Math.max(0, options.findIndex((o) => o.value === value))); } }}
        onKeyDown={disabled ? undefined : handleKey}
        disabled={disabled}
        className={`w-full flex items-center justify-between gap-2 font-medium ${dense ? 'text-[11px]' : 'text-xs'} ${disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'} ${error ? 'text-rose-600' : 'text-on-surface'} ${dense ? 'px-2.5 py-1.5 rounded-lg' : bordered ? 'px-3.5 py-2.5 rounded-xl' : 'py-0.5'} bg-transparent`}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className={`truncate ${selected ? (error ? 'text-rose-600' : 'text-on-surface') : 'text-on-surface-variant'}`}>{selected ? selected.label : placeholder}</span>
        <span className="material-symbols-outlined text-base text-on-surface-variant transition-transform shrink-0" style={{ transform: open ? 'rotate(180deg)' : 'none' }}>
          expand_more
        </span>
      </button>
      {dropdown}
    </div>
  );
}