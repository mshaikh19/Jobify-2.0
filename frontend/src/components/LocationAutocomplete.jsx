import React, { useState, useEffect, useRef } from 'react';

export default function LocationAutocomplete({ value, onChange, placeholder = "Type any city worldwide...", className = "" }) {
  const [query, setQuery] = useState(value || "");
  const [suggestions, setSuggestions] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const debounceRef = useRef(null);
  const inputRef = useRef(null);
  const dropdownRef = useRef(null);

  // Sync internal query with external value
  useEffect(() => {
    if (value !== query) {
      setQuery(value || "");
    }
  }, [value]);

  // Debounced search
  useEffect(() => {
    if (!query || query.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query.trim())}&format=json&limit=15&addressdetails=1`);
        const data = await res.json();
        const names = Array.isArray(data) ? data.map((it) => it?.display_name).filter(Boolean) : [];
        setSuggestions([...new Set(names)]);
      } catch {
        setSuggestions([]);
      }
    }, 300);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [query]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleInputChange = (e) => {
    const val = e.target.value;
    setQuery(val);
    setIsOpen(true);
    if (onChange) onChange(val);
  };

  const handleSuggestionClick = (suggestion) => {
    setQuery(suggestion);
    setIsOpen(false);
    if (onChange) onChange(suggestion);
  };

  const handleFocus = () => {
    if (query.trim().length >= 2) setIsOpen(true);
  };

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={handleInputChange}
        onFocus={handleFocus}
        placeholder={placeholder}
        className="w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none transition-all border-surface-container-high hover:border-primary/30"
        autoComplete="off"
      />
      {isOpen && query.trim().length >= 2 && (
        <div className="absolute z-50 mt-1 w-full max-h-60 overflow-y-auto rounded-xl border border-surface-container-high bg-surface-container-lowest shadow-[0_12px_32px_-4px_rgba(20,48,34,0.18)] py-1 animate-fadeIn">
          {suggestions.length === 0 && (
            <div className="px-3 py-3 text-center text-[11px] text-on-surface-variant">
              Searching...
            </div>
          )}
          {suggestions.map((suggestion, index) => (
            <button
              key={index}
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setQuery(suggestion);
                setIsOpen(false);
                if (onChange) onChange(suggestion);
              }}
              className="w-full px-3.5 py-2.5 text-left text-sm text-on-surface hover:bg-surface-container transition-colors"
            >
              {suggestion}
            </button>
          ))}
          {suggestions.length === 0 && query.trim().length >= 2 && (
            <div className="px-3 py-3 text-center text-[11px] text-on-surface-variant">
              No results found. Try a different search.
            </div>
          )}
        </div>
      )}
    </div>
  );
}