import React, { useState } from 'react';
import { applicationsAPI } from '../../../services/api';
import CustomSelect from '../../CustomSelect';

export default function InterviewForm({ app, onSaved }) {
  const [open, setOpen] = useState(false);
  const [when, setWhen] = useState('');
  const [mode, setMode] = useState('video');
  const [location, setLocation] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await applicationsAPI.scheduleInterview(app.id, {
        scheduled_at: when ? new Date(when).toISOString() : null,
        duration_minutes: 45,
        mode,
        location: location.trim() || null,
        note: note.trim() || null,
      });
      onSaved?.(response.data);
      setWhen('');
      setLocation('');
      setNote('');
      setOpen(false);
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not schedule the interview.');
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 font-bold text-primary hover:underline"
      >
        <span className="material-symbols-outlined text-xs">event</span>
        Schedule interview
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-2 p-2 rounded-lg border border-surface-container-high bg-surface-container-lowest">
      <div className="flex items-center justify-between">
        <p className="font-bold text-primary">Schedule / request availability</p>
        <button type="button" onClick={() => setOpen(false)} className="text-on-surface-variant hover:text-primary">
          <span className="material-symbols-outlined text-sm">close</span>
        </button>
      </div>
      <input
        type="datetime-local"
        value={when}
        onChange={(event) => setWhen(event.target.value)}
        className="w-full px-2 py-1.5 rounded-lg border border-surface-container-high bg-surface-container-lowest"
      />
      <p className="text-[9px] text-on-surface-variant">
        Leave the time blank to ask the candidate for their availability.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <CustomSelect
          value={mode}
          onChange={(next) => setMode(next)}
          options={[
            { value: 'video', label: 'Video' },
            { value: 'phone', label: 'Phone' },
            { value: 'onsite', label: 'On-site' },
          ]}
          placeholder="Mode"
          bordered
          dense
        />
        <input
          value={location}
          onChange={(event) => setLocation(event.target.value)}
          placeholder="Meeting link or address"
          className="px-2 py-1.5 rounded-lg border border-surface-container-high bg-surface-container-lowest"
        />
      </div>
      <textarea
        rows={2}
        value={note}
        onChange={(event) => setNote(event.target.value)}
        placeholder="Instructions shared with the candidate"
        className="w-full px-2 py-1.5 rounded-lg border border-surface-container-high bg-surface-container-lowest"
      />
      {error && <p className="text-rose-600">{error}</p>}
      <button
        type="submit"
        disabled={busy}
        className="px-3 py-1.5 rounded-full bg-primary text-on-primary font-bold disabled:opacity-60"
      >
        {busy ? 'Saving…' : 'Send interview details'}
      </button>
    </form>
  );
}