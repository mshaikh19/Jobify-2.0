import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

export default function LocationAutocomplete({ value, onChange, placeholder = "Type any city worldwide...", className = "", dropUp = false, autoDropUp = true, error = false }) {
  const [query, setQuery] = useState(value || "");
  const [suggestions, setSuggestions] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [dropdownStyle, setDropdownStyle] = useState({});
  const debounceRef = useRef(null);
  const inputRef = useRef(null);
  const dropdownRef = useRef(null);

  useEffect(() => {
    if (value !== query) {
      setQuery(value || "");
      setActiveIndex(-1);
    }
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!query || query.trim().length < 2) {
      setSuggestions([]);
      setActiveIndex(-1);
      return;
    }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query.trim())}&format=json&limit=15&addressdetails=1`);
        const data = await res.json();
        const names = Array.isArray(data)
          ? data.map((it) => {
              const addr = it?.address;
              if (addr) {
                const city = addr.city || addr.town || addr.village || addr.hamlet || addr.suburb || '';
                const country = addr.country || '';
                return city && country ? `${city}, ${country}` : it?.display_name;
              }
              return it?.display_name;
            }).filter(Boolean)
          : [];
        setSuggestions([...new Set(names)]);
        setActiveIndex(-1);
      } catch {
        setSuggestions([]);
        setActiveIndex(-1);
      }
    }, 300);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [query]);

  const updateDropdownPosition = () => {
    if (!inputRef.current) return;
    const rect = inputRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const estimatedHeight = 280;
    const shouldDropUp = (dropUp && spaceAbove >= estimatedHeight) || (autoDropUp && spaceBelow < estimatedHeight && spaceAbove > spaceBelow);
    const maxHeight = Math.max(120, Math.min(280, (shouldDropUp ? spaceAbove : spaceBelow) - 12));
    setDropdownStyle({
      position: 'fixed',
      left: rect.left,
      width: rect.width,
      maxHeight,
      zIndex: 10050,
      ...(shouldDropUp ? { bottom: window.innerHeight - rect.top + 6 } : { top: rect.bottom + 6 }),
    });
  };

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (inputRef.current?.contains(e.target) || dropdownRef.current?.contains(e.target)) return;
      setIsOpen(false);
      setActiveIndex(-1);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;
    updateDropdownPosition();
    window.addEventListener('scroll', updateDropdownPosition, true);
    window.addEventListener('resize', updateDropdownPosition);
    return () => {
      window.removeEventListener('scroll', updateDropdownPosition, true);
      window.removeEventListener('resize', updateDropdownPosition);
    };
  }, [isOpen, suggestions.length, dropUp, autoDropUp]);

  const selectSuggestion = (suggestion) => {
    setQuery(suggestion);
    setIsOpen(false);
    setActiveIndex(-1);
    if (onChange) onChange(suggestion);
  };

  const handleKeyDown = (e) => {
    if (!isOpen) {
      if ((e.key === 'ArrowDown' || e.key === 'Enter') && query.trim().length >= 2) {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => (i + 1) % Math.max(suggestions.length, 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex >= 0 && suggestions[activeIndex]) selectSuggestion(suggestions[activeIndex]);
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      setActiveIndex(-1);
    }
  };

  const handleInputChange = (e) => {
    const val = e.target.value;
    setQuery(val);
    setIsOpen(true);
    setActiveIndex(-1);
    if (onChange) onChange(val);
  };

  const handleFocus = () => {
    if (query.trim().length >= 2) setIsOpen(true);
  };

  const dropdownContent = isOpen && query.trim().length >= 2 && typeof document !== 'undefined' ? createPortal(
    <div
      ref={dropdownRef}
      id="location-suggestions"
      style={dropdownStyle}
      className="overflow-y-auto overscroll-contain rounded-2xl border border-surface-container-high bg-surface-container-lowest shadow-[0_12px_32px_-4px_rgba(20,48,34,0.18)] py-1.5"
      role="listbox"
    >
      {suggestions.length === 0 ? (
        <div className="px-3.5 py-2.5 text-xs text-on-surface-variant">Searching...</div>
      ) : suggestions.map((suggestion, index) => {
        const isActive = index === activeIndex;
        return (
          <button
            key={`${suggestion}-${index}`}
            type="button"
            role="option"
            aria-selected={isActive}
            onMouseEnter={() => setActiveIndex(index)}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => selectSuggestion(suggestion)}
            className={`w-full px-3.5 py-2.5 text-left text-xs font-medium transition-colors ${
              isActive ? 'bg-surface-container-low text-primary' : 'text-on-surface hover:bg-surface-container-low'
            }`}
          >
            {suggestion}
          </button>
        );
      })}
    </div>,
    document.body
  ) : null;

  return (
    <div className={`relative ${className}`}>
      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={handleInputChange}
        onFocus={handleFocus}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none transition-all ${
          error ? 'border-rose-500 bg-rose-50/50' : 'border-surface-container-high hover:border-primary/30'
        }`}
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={isOpen}
        aria-controls="location-suggestions"
        role="combobox"
      />
      {dropdownContent}
    </div>
  );
}