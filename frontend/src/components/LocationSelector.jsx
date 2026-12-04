import React, { useState, useEffect, useRef } from 'react';
import { COUNTRIES, getStates, getCities, formatLocation } from '../utils/locations';
import CustomSelect from './CustomSelect';

export default function LocationSelector({ value, onChange, className = '' }) {
  const [country, setCountry] = useState('');
  const [state, setState] = useState('');
  const [city, setCity] = useState('');
  const initialized = useRef(false);

  // Initialize from existing combined value (e.g. "San Francisco, California, United States")
  useEffect(() => {
    if (initialized.current || !value) return;
    initialized.current = true;
    const parts = value.split(',').map((p) => p.trim());
    if (parts.length >= 3) {
      setCity(parts[0]);
      setState(parts[1]);
      setCountry(parts[2]);
    } else if (parts.length === 2) {
      setCity(parts[0]);
      setCountry(parts[1]);
    } else if (parts.length === 1) {
      setCountry(parts[0]);
    }
  }, [value]);

  const resetCascade = () => {
    setState('');
    setCity('');
  };

  const emit = (c, s, ci) => {
    setCountry(c);
    setState(s);
    setCity(ci);
    if (onChange) {
      onChange(formatLocation(c, s, ci));
    }
  };

  const onCountryChange = (c) => {
    emit(c, '', '');
  };

  const onStateChange = (s) => {
    emit(country, s, '');
  };

  const onCityChange = (ci) => {
    emit(country, state, ci);
  };

  const states = getStates(country);
  const cities = getCities(country, state);

  return (
    <div className={`grid grid-cols-1 md:grid-cols-3 gap-3 ${className}`}>
      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
          Country
        </label>
        <CustomSelect
          value={country}
          onChange={onCountryChange}
          placeholder="Select country"
          options={[
            { value: '', label: 'Select country' },
            ...COUNTRIES.map((c) => ({ value: c, label: c })),
          ]}
        />
      </div>

      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
          State
        </label>
        <CustomSelect
          value={state}
          onChange={onStateChange}
          placeholder="Select state"
          options={[
            { value: '', label: 'Select state' },
            ...states.map((s) => ({ value: s, label: s })),
          ]}
        />
      </div>

      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
          City
        </label>
        <CustomSelect
          value={city}
          onChange={onCityChange}
          placeholder="Select city"
          options={[
            { value: '', label: 'Select city' },
            ...cities.map((c) => ({ value: c, label: c })),
          ]}
        />
      </div>
    </div>
  );
}
