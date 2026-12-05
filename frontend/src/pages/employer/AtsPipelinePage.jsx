import React, { useState } from 'react';
import CustomSelect from '../../components/CustomSelect';
import { applicationsAPI } from '../../services/api';

const STATUS_OPTIONS = [
  { value: 'applied', label: 'Applied' },
  { value: 'reviewed', label: 'Under Review' },
  { value: 'interviewing', label: 'Interview Loop' },
  { value: 'accepted', label: 'Offer Extended' },
  { value: 'rejected', label: 'Archived' },
  { value: 'withdrawn', label: 'Withdrawn' },
];

// Mirrors the backend transition table. The server still validates every
// request; this only keeps impossible stages out of the menu.
const ALLOWED_NEXT = {
  applied: ['applied', 'reviewed', 'rejected'],
  reviewed: ['reviewed', 'interviewing', 'rejected'],
  interviewing: ['interviewing', 'accepted', 'rejected'],
  accepted: ['accepted'],
  rejected: ['rejected'],
  withdrawn: ['withdrawn'],
};

const STATUS_LABELS = {
  applied: 'Applied',
  reviewed: 'Under Review',
  interviewing: 'Interview Loop',
  accepted: 'Offer Extended',
  rejected: 'Archived',
  withdrawn: 'Withdrawn',
};

function optionsForStatus(status) {
  const allowed = ALLOWED_NEXT[status] || [status];
  return STATUS_OPTIONS.filter((option) => allowed.includes(option.value));
}

function formatWhen(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
}

function answerText(answer) {
  return typeof answer === 'string' ? answer : answer?.answer ?? '';
}

export default function AtsPipelinePage({ applications, jobs = [], onUpdateStatus, onApplicationUpdated }) {
  const [selectedRoleFilter, setSelectedRoleFilter] = useState('all');
  const [expandedId, setExpandedId] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);

  const columns = [
    { key: 'applied', label: 'Applied', color: 'bg-surface-container', count: applications.filter(a => a.status === 'applied').length },
    { key: 'reviewed', label: 'Under Review', color: 'bg-primary-container/10', count: applications.filter(a => a.status === 'reviewed').length },
    { key: 'interviewing', label: 'Interview Loops', color: 'bg-secondary-container/20', count: applications.filter(a => a.status === 'interviewing').length },
    { key: 'accepted', label: 'Offer Extended', color: 'bg-emerald-100', count: applications.filter(a => a.status === 'accepted').length },
    { key: 'rejected', label: 'Archived', color: 'bg-rose-50', count: applications.filter(a => a.status === 'rejected').length },
    { key: 'withdrawn', label: 'Withdrawn', color: 'bg-amber-50', count: applications.filter(a => a.status === 'withdrawn').length }
  ];

  const filteredApps = applications.filter(a => {
    if (selectedRoleFilter === 'all') return true;
    return a.job_title === selectedRoleFilter;
  });

  const uniqueRoles = Array.from(new Set(applications.map(a => a.job_title)));

  const jobById = new Map(jobs.map(job => [job.id, job]));
  const selectedRoleJob = jobs.find(job => job.title === selectedRoleFilter) || null;
  const visibleJobs = selectedRoleFilter === 'all'
    ? jobs
    : jobs.filter(job => job.title === selectedRoleFilter);

  const screeningQuestionFor = (job, questionId) =>
    (job?.screening_questions || []).find(question => question.id === questionId);

  const handleStatusChange = async (appId, value) => {
    setUpdatingId(appId);
    try {
      await onUpdateStatus?.(appId, value);
    } catch {
      // App-level toast already explains the server's reason.
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="w-full pt-24 pb-16 bg-background min-h-screen px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-6">
      
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-surface-container-high/60">
        <div>
          <span className="font-label-caps text-xs uppercase text-secondary font-bold tracking-widest">
            Enterprise ATS Pipeline
          </span>
          <h1 className="font-headline-lg text-2xl sm:text-3xl text-primary font-bold mt-1">
            Recruiter Kanban Stage Board
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5">
            Advance candidates across the stages configured on each requisition and review their screening answers.
          </p>
        </div>

        {/* Filter by Role */}
        <div className="flex items-center gap-2">
          <label className="text-xs font-bold text-on-surface-variant">Requisition:</label>
          <CustomSelect
            value={selectedRoleFilter}
            onChange={setSelectedRoleFilter}
            placeholder="All Active Roles"
            options={[
              { value: 'all', label: `All Active Roles (${applications.length})` },
              ...uniqueRoles.map(role => ({ value: role, label: role })),
            ]}
          />
        </div>
      </div>

      {/* Configured interview stages for the selected requisition */}
      {selectedRoleJob && (
        <div className="bg-surface-container-lowest rounded-2xl p-4 border border-surface-container-high">
          <div className="flex items-center gap-2 mb-3">
            <span className="material-symbols-outlined text-primary text-lg">account_tree</span>
            <h2 className="text-sm font-bold text-primary">
              {selectedRoleJob.title} · Configured pipeline
            </h2>
          </div>
          {(selectedRoleJob.interview_stages || []).length === 0 ? (
            <p className="text-xs text-on-surface-variant">
              No interview stages configured for this requisition.
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {[...selectedRoleJob.interview_stages]
                .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
                .map((stage, index) => (
                  <React.Fragment key={`${stage.name}-${index}`}>
                    {index > 0 && (
                      <span className="material-symbols-outlined text-on-surface-variant/50 text-base">arrow_forward</span>
                    )}
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container text-primary text-[11px] font-bold">
                      <span className="material-symbols-outlined text-sm">flag</span>
                      {stage.name}
                      {stage.duration_minutes ? (
                        <span className="text-on-surface-variant font-medium">· {stage.duration_minutes}m</span>
                      ) : null}
                    </span>
                  </React.Fragment>
                ))}
            </div>
          )}
        </div>
      )}

      {/* Kanban Board 5 Columns */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4 items-start">
        {columns.map(col => {
          const colApps = filteredApps.filter(a => a.status === col.key);

          return (
            <div
              key={col.key}
              className="bg-surface-container-low/70 rounded-2xl p-3 border border-surface-container-high/70 min-h-[500px] flex flex-col"
            >
              {/* Column Header */}
              <div className="flex items-center justify-between p-2 mb-3 bg-surface-container-lowest rounded-xl border border-surface-container-high/50 shadow-xs">
                <span className="font-headline-sm text-xs font-bold text-primary">{col.label}</span>
                <span className="w-5 h-5 rounded-full bg-surface-container text-on-surface font-bold text-[10px] flex items-center justify-center">
                  {colApps.length}
                </span>
              </div>

              {/* Candidate Cards Stream */}
              <div className="space-y-3 flex-1">
                {colApps.map(app => {
                  const job = jobById.get(app.job_id) || visibleJobs.find(j => j.title === app.job_title);
                  const answers = app.screening_answers || [];
                  const expanded = expandedId === app.id;

                  return (
                    <div
                      key={app.id}
                      className="bg-surface-container-lowest rounded-xl p-3.5 border border-surface-container-high shadow-xs hover:border-primary/40 transition-all space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-primary-container text-secondary-container font-bold text-xs flex items-center justify-center shrink-0">
                            {app.seeker_name.charAt(0)}
                          </div>
                          <div>
                            <h4 className="font-bold text-xs text-primary leading-tight">{app.seeker_name}</h4>
                            <span className="text-[10px] text-on-surface-variant block">{app.job_title}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold text-on-surface-variant">
                          {app.current_stage_name || STATUS_LABELS[app.status] || 'Applied'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setExpandedId(expanded ? null : app.id)}
                          className="inline-flex items-center gap-1 text-[10px] font-bold text-primary hover:underline"
                        >
                          <span className="material-symbols-outlined text-xs">folder_open</span>
                          {expanded ? 'Hide record' : 'Full record'}
                        </button>
                      </div>

                      {app.recruiter_notes && !expanded && (
                        <p className="text-[10px] text-on-surface-variant/90 bg-surface-container-low p-2 rounded-lg italic">
                          Internal note: &quot;{app.recruiter_notes}&quot;
                        </p>
                      )}

                      {expanded && (
                        <div className="space-y-3 border-t border-surface-container-low pt-2 text-[10px]">
                          <div className="grid grid-cols-2 gap-2 text-on-surface-variant">
                            <span>Applied: {formatWhen(app.applied_at || app.created_at)}</span>
                            <span className="text-right">
                              {app.resume_url ? (
                                <a href={app.resume_url} target="_blank" rel="noreferrer" className="text-primary font-bold hover:underline">
                                  Open resume
                                </a>
                              ) : 'No resume file'}
                            </span>
                          </div>

                          {answers.length > 0 && (
                            <div className="rounded-lg border border-surface-container-high/70 overflow-hidden">
                              <p className="px-2 py-1.5 bg-surface-container-low font-bold text-primary">
                                Screening answers
                              </p>
                              <ul className="divide-y divide-surface-container-high/60">
                                {answers.map((answer, index) => {
                                  const question = screeningQuestionFor(job, answer.question_id);
                                  return (
                                    <li key={`${answer.question_id || index}`} className="p-2 space-y-0.5">
                                      <p className="font-semibold text-on-surface-variant">
                                        {question ? question.question : answer.question_id}
                                      </p>
                                      <p className="text-[11px] text-primary break-words">
                                        {answerText(answer) || 'No answer'}
                                      </p>
                                    </li>
                                  );
                                })}
                              </ul>
                            </div>
                          )}

                          <div>
                            <p className="font-bold text-primary mb-1">Assigned reviewers</p>
                            {(app.reviewers || []).length === 0 ? (
                              <p className="text-on-surface-variant">No reviewers assigned.</p>
                            ) : (
                              <ul className="space-y-1">
                                {(app.reviewers || []).map((reviewer) => (
                                  <li key={`${reviewer.email || reviewer.name}`} className="text-on-surface-variant">
                                    <span className="font-semibold text-primary">{reviewer.name}</span>
                                    {reviewer.role_label ? ` · ${reviewer.role_label}` : ''}
                                    {reviewer.email ? ` · ${reviewer.email}` : ''}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>

                          <div>
                            <p className="font-bold text-primary mb-1">Evaluation history</p>
                            {(app.feedback || []).length === 0 ? (
                              <p className="text-on-surface-variant">No evaluations recorded.</p>
                            ) : (
                              <ul className="space-y-2">
                                {(app.feedback || []).map((entry) => (
                                  <li key={entry.id} className="p-2 rounded-lg bg-surface-container-low">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-semibold text-primary">
                                        {entry.stage_name || 'Stage'} · {entry.decision}
                                      </span>
                                      {entry.score ? <span>{entry.score}/5</span> : null}
                                    </div>
                                    {entry.summary && <p className="mt-0.5">{entry.summary}</p>}
                                    {entry.notes_internal && (
                                      <p className="mt-1 text-amber-700">
                                        <span className="font-bold">Internal:</span> {entry.notes_internal}
                                      </p>
                                    )}
                                    <p className="text-on-surface-variant/70 mt-0.5">
                                      {entry.reviewer_name || 'Reviewer'} · {formatWhen(entry.created_at)}
                                    </p>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>

                          <div>
                            <p className="font-bold text-primary mb-1">Interviews</p>
                            {(app.interviews || []).length === 0 ? (
                              <p className="text-on-surface-variant">No interviews scheduled.</p>
                            ) : (
                              <ul className="space-y-2">
                                {(app.interviews || []).map((interview) => (
                                  <li key={interview.id} className="p-2 rounded-lg bg-surface-container-low space-y-1">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-semibold text-primary">
                                        {interview.stage_name || 'Interview'} · {interview.status}
                                      </span>
                                      <span>{formatWhen(interview.scheduled_at)}</span>
                                    </div>
                                    <p className="text-on-surface-variant">
                                      {interview.duration_minutes}m · {interview.mode}
                                      {interview.location ? ` · ${interview.location}` : ''}
                                    </p>
                                    {interview.candidate_slots?.length > 0 && (
                                      <p>Candidate availability: {interview.candidate_slots.map(formatWhen).join(' · ')}</p>
                                    )}
                                    {interview.candidate_message && (
                                      <p className="italic">&quot;{interview.candidate_message}&quot;</p>
                                    )}
                                    {interview.status === 'proposed' && interview.candidate_slots?.length > 0 && (
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          try {
                                            const res = await applicationsAPI.updateInterview(app.id, interview.id, {
                                              scheduled_at: interview.candidate_slots[0],
                                              status: 'scheduled',
                                            });
                                            onApplicationUpdated?.(res.data);
                                          } catch (err) {
                                            window.alert(err.response?.data?.detail || 'Could not confirm the interview.');
                                          }
                                        }}
                                        className="text-[10px] font-bold text-primary hover:underline"
                                      >
                                        Confirm first proposed time
                                      </button>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>

                          <div>
                            <p className="font-bold text-primary mb-1">Status history</p>
                            <ul className="space-y-1">
                              {(app.status_history || []).map((event) => (
                                <li key={event.id} className="text-on-surface-variant">
                                  <span className={`font-semibold ${event.event_type === 'withdrawal' ? 'text-rose-600' : 'text-primary'}`}>
                                    {event.event_type === 'withdrawal' ? 'Withdrawn' : (STATUS_LABELS[event.status] || event.status)}
                                  </span>
                                  {' · '}{formatWhen(event.at)}
                                  {event.note ? ` · ${event.note}` : ''}
                                  {event.withdrawal_reason ? ` · Reason: ${event.withdrawal_reason}` : ''}
                                  {event.internal_note ? (
                                    <span className="block text-amber-700">Internal: {event.internal_note}</span>
                                  ) : null}
                                </li>
                              ))}
                            </ul>
                          </div>

                          {app.recruiter_notes && (
                            <p className="text-amber-700">
                              <span className="font-bold">Internal note:</span> {app.recruiter_notes}
                            </p>
                          )}

                          <EvaluationForm app={app} onSaved={onApplicationUpdated} />
                          {app.status === 'interviewing' && (
                            <InterviewForm app={app} onSaved={onApplicationUpdated} />
                          )}
                        </div>
                      )}

                      {/* Stage Transition Selector matching ApplicationStatusUpdate */}
                      <div className="pt-2 border-t border-surface-container-low flex items-center justify-between text-[10px]">
                        <span className="text-on-surface-variant font-medium">Stage:</span>
                        <CustomSelect
                          value={app.status}
                          onChange={(v) => handleStatusChange(app.id, v)}
                          placeholder="Stage"
                          disabled={updatingId === app.id}
                          options={optionsForStatus(app.status)}
                        />
                      </div>
                    </div>
                  );
                })}

                {colApps.length === 0 && (
                  <div className="h-32 flex items-center justify-center text-[11px] text-on-surface-variant/60 border border-dashed border-surface-container-high rounded-xl">
                    No candidates
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

    </div>
  );
}

function EvaluationForm({ app, onSaved }) {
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

function InterviewForm({ app, onSaved }) {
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
        <select
          value={mode}
          onChange={(event) => setMode(event.target.value)}
          className="px-2 py-1.5 rounded-lg border border-surface-container-high bg-surface-container-lowest"
        >
          <option value="video">Video</option>
          <option value="phone">Phone</option>
          <option value="onsite">On-site</option>
        </select>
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

