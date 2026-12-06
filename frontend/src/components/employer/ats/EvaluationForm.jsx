import React, { useState } from 'react';
import { applicationsAPI } from '../../../services/api';

export default function EvaluationForm({ app, onSaved }) {
  const [open, setOpen] = useState(false);
  const [decision, setDecision] = useState('advance');
  const [score, setScore] = useState('4');
  const [summary, setSummary] = useState('');
  const [internal, setInternal] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await applicationsAPI.addEvaluation(app.id, {
        decision,
        score: score ? Number(score) : null,
        summary_public: summary.trim() || null,
        notes_internal: internal.trim() || null,
      });
      onSaved?.(response.data);
      setSummary('');
      setInternal('');
      setOpen(false);
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not save the evaluation.');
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
        <span className="material-symbols-outlined text-xs">rate_review</span>
        Add evaluation
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-2 p-2 rounded-lg border border-surface-container-high bg-surface-container-lowest">
      <div className="flex items-center justify-between">
        <p className="font-bold text-primary">New evaluation</p>
        <button type="button" onClick={() => setOpen(false)} className="text-on-surface-variant hover:text-primary">
          <span className="material-symbols-outlined text-sm">close</span>
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <select
          value={decision}
          onChange={(event) => setDecision(event.target.value)}
          className="px-2 py-1.5 rounded-lg border border-surface-container-high bg-surface-container-lowest"
        >
          <option value="advance">Advance</option>
          <option value="hold">Hold</option>
          <option value="reject">Reject</option>
          <option value="hire">Hire</option>
        </select>
        <select
          value={score}
          onChange={(event) => setScore(event.target.value)}
          className="px-2 py-1.5 rounded-lg border border-surface-container-high bg-surface-container-lowest"
        >
          <option value="5">5 / 5</option>
          <option value="4">4 / 5</option>
          <option value="3">3 / 5</option>
          <option value="2">2 / 5</option>
          <option value="1">1 / 5</option>
        </select>
      </div>
      <textarea
        rows={2}
        value={summary}
        onChange={(event) => setSummary(event.target.value)}
        placeholder="Feedback shared with the candidate (optional)"
        className="w-full px-2 py-1.5 rounded-lg border border-surface-container-high bg-surface-container-lowest"
      />
      <textarea
        rows={2}
        value={internal}
        onChange={(event) => setInternal(event.target.value)}
        placeholder="Internal notes — never shown to the candidate"
        className="w-full px-2 py-1.5 rounded-lg border border-amber-200 bg-amber-50/50"
      />
      {error && <p className="text-rose-600">{error}</p>}
      <button
        type="submit"
        disabled={busy}
        className="px-3 py-1.5 rounded-full bg-primary text-on-primary font-bold disabled:opacity-60"
      >
        {busy ? 'Saving…' : 'Save evaluation'}
      </button>
    </form>
  );
}