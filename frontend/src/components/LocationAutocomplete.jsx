import React, { useState, useEffect, useRef, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';

export default function LocationAutocomplete({ value, onChange, placeholder = "Type any city worldwide...", className = "", dropUp = false, autoDropUp = true }) {
  const [query, setQuery] = useState(value || "");
  const [suggestions, setSuggestions] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [shouldDropUp, setShouldDropUp] = useState(dropUp);
  const [dropdownStyle, setDropdownStyle] = useState({});
  const debounceRef = useRef(null);
  const inputRef = useRef(null);
  const dropdownRef = useRef(null);

  // Sync internal query with external value
  useEffect(() => {
    if (value !== query) {
      setQuery(value || "");
      setActiveIndex(-1);
    }
  }, [value]);

  // Debounced search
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
        // Deduplicate
        const unique = [...new Set(names)];
        setSuggestions(unique);
        setActiveIndex(-1);
      } catch {
        setSuggestions([]);
        setActiveIndex(-1);
      }
    }, 300);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [query]);

  // Calculate dropdown position
  const updateDropdownPosition = () => {
    if (inputRef.current && isOpen) {
      const rect = inputRef.current.getBoundingClientRect();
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
      };
      setDropdownStyle(style);
    }
  };

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (inputRef.current && !inputRef.current.contains(e.target) && dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Update position on scroll/resize
  useEffect(() => {
    if (isOpen) {
      updateDropdownPosition();
      window.addEventListener('scroll', updateDropdownPosition, true);
      window.addEventListener('resize', updateDropdownPosition);
    }
    return () => {
      window.removeEventListener('scroll', updateDropdownPosition, true);
      window.removeEventListener('resize', updateDropdownPosition);
    };
  }, [isOpen]);

  const handleKeyDown = (e) => {
    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (query.trim().length >= 2) setIsOpen(true);
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => (i + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex >= 0 && suggestions[activeIndex]) {
        setQuery(suggestions[activeIndex]);
        setIsOpen(false);
        setActiveIndex(-1);
        if (onChange) onChange(suggestions[activeIndex]);
      }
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

  const handleSuggestionClick = (suggestion) => {
    setQuery(suggestion);
    setIsOpen(false);
    setActiveIndex(-1);
    if (onChange) onChange(suggestion);
  };

  const handleFocus = () => {
    if (query.trim().length >= 2) setIsOpen(true);
  };

  const dropdownContent = isOpen && query.trim().length >= 2 ? (
    <div
      ref={dropdownRef}
      id="location-suggestions"
      style={dropdownStyle}
      className={`overflow-y-auto rounded-xl border border-surface-container-high bg-surface-container-lowest shadow-[0_12px_32px_-4px_rgba(20,48,34,0.18)] py-1 animate-fadeIn ${shouldDropUp ? 'bottom-full mb-2' : 'mt-2'}`}
      role="listbox"
    >
      {suggestions.length === 0 && (
        <div className="px-3 py-3 text-center text-[11px] text-on-surface-variant">
          Searching...
        </div>
      )}
      {suggestions.map((suggestion, index) => (
        <button
          key={index}
          type="button"
          role="option"
          aria-selected={index === activeIndex}
          onMouseEnter={() => setActiveIndex(index)}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setQuery(suggestion);
            setIsOpen(false);
            setActiveIndex(-1);
            if (onChange) onChange(suggestion);
          }}
          className={`w-full px-3.5 py-2.5 text-left text-sm transition-colors ${
            index === activeIndex
              ? 'bg-primary text-on-primary'
              : 'text-on-surface hover:bg-surface-container'
          }`}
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
        className="w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none transition-all border-surface-container-high hover:border-primary/30"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={isOpen}
        aria-controls="location-suggestions"
        role="combobox"
      />
      {createPortal(dropdownContent, document.body)}
    </div>
  );
}