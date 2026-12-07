import React, { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";

export default function SearchableMultiSelect({ label, options, selected, onChange, placeholder = "Search..." }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [dropdownStyle, setDropdownStyle] = useState({});
  const wrapRef = useRef(null);
  const listRef = useRef(null);

  const updatePosition = () => {
    if (!wrapRef.current) return;
    const rect = wrapRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const estimatedHeight = 280;
    const dropUp = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
    setDropdownStyle({
      position: "fixed",
      left: rect.left,
      width: rect.width,
      maxHeight: Math.max(120, Math.min(280, (dropUp ? spaceAbove : spaceBelow) - 12)),
      zIndex: 10050,
      ...(dropUp ? { bottom: window.innerHeight - rect.top + 6 } : { top: rect.bottom + 6 }),
    });
  };

  useEffect(() => {
    const onDoc = (e) => {
      if (wrapRef.current?.contains(e.target) || listRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    updatePosition();
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [open]);

  const filtered = options.filter((o) => o.toLowerCase().includes(query.toLowerCase()) && !selected.includes(o));

  return (
    <div ref={wrapRef} className="relative">
      <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">{label}</label>
      <input
        value={query}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        placeholder={placeholder}
        className="w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high focus:border-primary focus:ring-2 focus:ring-primary/10 focus:outline-none transition-all"
      />
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2" style={{ scrollbarWidth: 'thin' }}>
          {selected.map((s) => (
            <span key={s} className="px-2.5 py-1 rounded-full text-xs font-semibold bg-primary text-white flex items-center gap-1">
              {s}
              <button type="button" onClick={() => onChange(selected.filter(x => x !== s))} className="text-white/80 hover:text-white" aria-label={`Remove ${s}`}>×</button>
            </span>
          ))}
        </div>
      )}
      {open && createPortal(
        <ul
          ref={listRef}
          role="listbox"
          style={dropdownStyle}
          className="overflow-y-auto overscroll-contain bg-surface-container-lowest border border-surface-container-high rounded-2xl shadow-[0_12px_32px_-4px_rgba(20,48,34,0.18)] py-1.5"
        >
          {filtered.length === 0 ? (
            <li className="px-3.5 py-2.5 text-xs text-on-surface-variant">
              {query.trim() ? 'No matching options' : 'Start typing to search...'}
            </li>
          ) : filtered.slice(0, 20).map((o) => (
            <li key={o} role="option" aria-selected={false}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => { onChange([...selected, o]); setQuery(""); setOpen(false); }}
                className="w-full text-left px-3.5 py-2.5 text-xs font-medium text-on-surface hover:bg-surface-container-low transition-colors"
              >
                {o}
              </button>
            </li>
          ))}
        </ul>,
        document.body
      )}
    </div>
  );
}
