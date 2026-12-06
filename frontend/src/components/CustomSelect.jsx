import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';

export default function CustomSelect({ value, onChange, options, placeholder = 'Select', error = false, bordered = false, dropUp = false, autoDropUp = true, disabled = false }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [shouldDropUp, setShouldDropUp] = useState(dropUp);
  const [dropdownStyle, setDropdownStyle] = useState({});
  const wrapRef = useRef(null);
  const listRef = useRef(null);
  const isClosingRef = useRef(false);

  const selected = options.find((o) => o.value === value);

  // Calculate dropdown position
  const updateDropdownPosition = () => {
    if (wrapRef.current && open) {
      const rect = wrapRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const needsDropUp = spaceBelow < 220;
      const dropUpFinal = needsDropUp || dropUp;

      setShouldDropUp(dropUpFinal);

      const style = {
        position: 'fixed',
        left: `${rect.left}px`,
        top: dropUpFinal ? `${rect.top - 224}px` : `${rect.bottom + 8}px`,
        width: `${rect.width}px`,
        zIndex: 9999,
        maxHeight: '224px',
        transform: undefined,
      };
      setDropdownStyle(style);
    }
  };

  useEffect(() => {
    const onDoc = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target) && listRef.current && !listRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  useEffect(() => {
    if (open) {
      updateDropdownPosition();
      window.addEventListener('scroll', updateDropdownPosition, true);
      window.addEventListener('resize', updateDropdownPosition);
    }
    return () => {
      window.removeEventListener('scroll', updateDropdownPosition, true);
      window.removeEventListener('resize', updateDropdownPosition);
    };
  }, [open, active]);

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
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
      setActive(-1);
    }
  };

  const dropdownContent = open ? (
    <ul
      ref={listRef}
      role="listbox"
      style={dropdownStyle}
      className={`overflow-y-auto overscroll-contain rounded-2xl border border-surface-container-high bg-surface-container-lowest shadow-[0_12px_32px_-4px_rgba(20,48,34,0.18)] py-1 animate-fadeIn ${shouldDropUp ? 'bottom-full mb-2' : 'mt-2'}`}
    >
      {options.map((opt, idx) => {
        const isSelected = opt.value === value;
        const isActive = idx === active;
        return (
          <li key={opt.value} role="option" aria-selected={isSelected}>
            <button
              type="button"
              onMouseEnter={() => setActive(idx)}
              onClick={() => { onChange(opt.value); setOpen(false); setActive(-1); }}
              className={`w-full text-left px-3 py-2 mx-1 my-0.5 rounded-lg text-xs font-medium transition-colors ${
                isSelected
                  ? 'bg-secondary-container text-on-secondary-fixed font-bold'
                  : isActive
                  ? 'bg-surface-container-low text-primary'
                  : 'text-on-surface hover:bg-surface-container-low'
              }`}
              style={{ width: 'calc(100% - 0.5rem)' }}
            >
              {opt.label}
            </button>
          </li>
        );
      })}
    </ul>
  ) : null;

  return (
    <div ref={wrapRef} className={`relative w-full ${bordered ? 'rounded-xl border text-sm bg-surface-container-low ' + (error ? 'border-rose-500' : 'border-surface-container-high') : ''}`}>
      <button
        type="button"
        onClick={() => !disabled && setOpen((o) => !o)}
        onKeyDown={disabled ? undefined : handleKey}
        disabled={disabled}
        className={`w-full flex items-center justify-between gap-2 bg-transparent text-xs font-medium focus:outline-none ${disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'} ${error ? 'text-rose-600' : 'text-on-surface'} ${bordered ? 'py-2 px-3.5' : 'py-0.5'}`}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className={`truncate ${error ? 'text-rose-600' : ''}`}>{selected ? selected.label : placeholder}</span>
        <span className="material-symbols-outlined text-base text-on-surface-variant transition-transform" style={{ transform: open ? 'rotate(180deg)' : 'none' }}>
          expand_more
        </span>
      </button>
      {createPortal(dropdownContent, document.body)}
    </div>
  );
}