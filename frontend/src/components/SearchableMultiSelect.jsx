import React, { useState, useRef, useEffect } from "react";

export default function SearchableMultiSelect({ label, options, selected, onChange, placeholder = "Search..." }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  useEffect(() => {
    const onDoc = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);
  const filtered = options.filter((o) => o.toLowerCase().includes(query.toLowerCase()) && !selected.includes(o));
  return (
    <div ref={wrapRef} className="relative">
      <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">{label}</label>
      <input value={query} onChange={(e) => { setQuery(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} placeholder={placeholder} className="w-full px-3.5 py-2.5 rounded-xl border text-sm border-surface-container-high focus:border-primary focus:ring-2 focus:ring-primary/10 focus:outline-none transition-all" />
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2" style={{ scrollbarWidth: 'thin' }}>
  {selected.map((s) => (
            <span key={s} className="px-2.5 py-1 rounded-full text-xs font-semibold bg-primary text-white flex items-center gap-1">
              {s}
              <button type="button" onClick={() => onChange(selected.filter(x=>x!==s))} className="text-white/80 hover:text-white">×</button>
            </span>
          ))}
        </div>
      )}
      {open && filtered.length > 0 && (
        <ul className="absolute z-10 w-full mt-1 bg-white border border-surface-container-high rounded-xl shadow-md max-h-48 overflow-y-auto">
          {filtered.slice(0, 20).map((o) => (
            <li key={o} onClick={() => { onChange([...selected, o]); setQuery(""); setOpen(false); }} className="px-3.5 py-2 text-sm cursor-pointer hover:bg-surface-container-low">{o}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
