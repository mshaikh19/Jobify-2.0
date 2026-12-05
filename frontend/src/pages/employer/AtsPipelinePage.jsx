import React, { useEffect, useState } from 'react';
import CustomSelect from '../../components/CustomSelect';
import { pipelineAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';

<<<<<<< HEAD
const DEFAULT_COLUMNS = [
  { key: 'applied', name: 'Applied', order: 0, is_terminal: false, sla_hours: 48 },
  { key: 'reviewed', name: 'Under Review', order: 1, is_terminal: false, sla_hours: 72 },
  { key: 'interviewing', name: 'Interview Loops', order: 2, is_terminal: false, sla_hours: 120 },
  { key: 'accepted', name: 'Offer Extended', order: 3, is_terminal: true, sla_hours: null },
  { key: 'rejected', name: 'Archived', order: 4, is_terminal: true, sla_hours: null },
];

export default function AtsPipelinePage({ applications, onUpdateStatus }) {
  const { showError, showSuccess } = useToast();
  const [selectedRoleFilter, setSelectedRoleFilter] = useState('all');
  const [stages, setStages] = useState(DEFAULT_COLUMNS);
  const [draggedAppId, setDraggedAppId] = useState(null);
  const [activeApp, setActiveApp] = useState(null);
  const [activeTab, setActiveTab] = useState('scorecards');
  const [collabLoading, setCollabLoading] = useState(false);
=======
const STATUS_OPTIONS = [
  { value: 'applied', label: 'Applied' },
  { value: 'reviewed', label: 'Under Review' },
  { value: 'interviewing', label: 'Interview Loop' },
  { value: 'accepted', label: 'Offer Extended' },
  { value: 'rejected', label: 'Archived' },
];

function answerText(answer) {
  return typeof answer === 'string' ? answer : answer?.answer ?? '';
}

export default function AtsPipelinePage({ applications, jobs = [], onUpdateStatus }) {
  const [selectedRoleFilter, setSelectedRoleFilter] = useState('all');
  const [expandedId, setExpandedId] = useState(null);
>>>>>>> origin/main

  const [scorecards, setScorecards] = useState([]);
  const [notes, setNotes] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [history, setHistory] = useState([]);

  const [scCompetency, setScCompetency] = useState('Technical Depth');
  const [scRating, setScRating] = useState(4);
  const [scEvidence, setScEvidence] = useState('');
  const [scRec, setScRec] = useState('yes');
  const [scSummary, setScSummary] = useState('');

  const [noteText, setNoteText] = useState('');
  const [noteVisibility, setNoteVisibility] = useState('internal');

  const [taskTitle, setTaskTitle] = useState('');
  const [taskPlan, setTaskPlan] = useState('');

  const filteredApps = applications.filter(a => {
    if (selectedRoleFilter === 'all') return true;
    return a.job_title === selectedRoleFilter;
  });

  const uniqueRoles = Array.from(new Set(applications.map(a => a.job_title)));

<<<<<<< HEAD
  useEffect(() => {
    const firstJobId = filteredApps[0]?.job_id;
    if (!firstJobId || selectedRoleFilter === 'all') {
      setStages(DEFAULT_COLUMNS);
      return;
    }
    pipelineAPI.getStages(firstJobId)
      .then(res => {
        if (Array.isArray(res.data) && res.data.length > 0) setStages(res.data);
      })
      .catch(() => setStages(DEFAULT_COLUMNS));
  }, [selectedRoleFilter, filteredApps.length]);

  const loadCollaboration = async (app) => {
    setActiveApp(app);
    setCollabLoading(true);
    try {
      const [scRes, noteRes, taskRes, histRes] = await Promise.all([
        pipelineAPI.getScorecards(app.id),
        pipelineAPI.getNotes(app.id),
        pipelineAPI.getTasks(app.id),
        pipelineAPI.getHistory(app.id),
      ]);
      setScorecards(scRes.data || []);
      setNotes(noteRes.data || []);
      setTasks(taskRes.data || []);
      setHistory(histRes.data || []);
    } catch (err) {
      showError(err.response?.data?.detail || 'Could not load collaboration details.');
    } finally {
      setCollabLoading(false);
    }
  };

  const handleStageMove = async (appId, targetStage) => {
    try {
      await pipelineAPI.transitionStage(appId, { target_stage: targetStage });
      onUpdateStatus?.(appId, targetStage);
      showSuccess(`Moved candidate to ${targetStage}.`);
    } catch (err) {
      if (err.response?.status === 409) {
        showError('Another reviewer updated this candidate. Please refresh.');
      } else {
        onUpdateStatus?.(appId, targetStage);
      }
    }
  };

  const handleSubmitScorecard = async (e) => {
    e.preventDefault();
    if (!activeApp || !scEvidence.trim() || !scSummary.trim()) return;
    try {
      const res = await pipelineAPI.submitScorecard(activeApp.id, {
        competencies: [{ competency: scCompetency, rating: Number(scRating), evidence: scEvidence.trim() }],
        overall_recommendation: scRec,
        summary: scSummary.trim(),
      });
      setScorecards(prev => [res.data, ...prev]);
      setScEvidence('');
      setScSummary('');
      showSuccess('Scorecard submitted.');
    } catch (err) {
      showError(err.response?.data?.detail || 'Failed to submit scorecard.');
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!activeApp || !noteText.trim()) return;
    try {
      const res = await pipelineAPI.addNote(activeApp.id, {
        content: noteText.trim(),
        visibility: noteVisibility,
      });
      setNotes(prev => [res.data, ...prev]);
      setNoteText('');
      showSuccess('Note added.');
    } catch (err) {
      showError(err.response?.data?.detail || 'Failed to add note.');
    }
  };

  const handleAddTask = async (e) => {
    e.preventDefault();
    if (!activeApp || !taskTitle.trim()) return;
    try {
      const res = await pipelineAPI.createTask(activeApp.id, {
        title: taskTitle.trim(),
        interview_plan: taskPlan.trim() || undefined,
      });
      setTasks(prev => [res.data, ...prev]);
      setTaskTitle('');
      setTaskPlan('');
      showSuccess('Task created.');
    } catch (err) {
      showError(err.response?.data?.detail || 'Failed to create task.');
    }
  };

  const handleToggleTask = async (task) => {
    const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
    try {
      const res = await pipelineAPI.updateTask(task.id, nextStatus);
      setTasks(prev => prev.map(t => (t.id === task.id ? res.data : t)));
    } catch (err) {
      showError(err.response?.data?.detail || 'Could not update task.');
    }
  };
=======
  const jobById = new Map(jobs.map(job => [job.id, job]));
  const selectedRoleJob = jobs.find(job => job.title === selectedRoleFilter) || null;
  const visibleJobs = selectedRoleFilter === 'all'
    ? jobs
    : jobs.filter(job => job.title === selectedRoleFilter);

  const screeningQuestionFor = (job, questionId) =>
    (job?.screening_questions || []).find(question => question.id === questionId);
>>>>>>> origin/main

  return (
    <div className="w-full pt-24 pb-16 bg-background min-h-screen px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-surface-container-high/60">
        <div>
          <span className="font-label-caps text-xs uppercase text-secondary font-bold tracking-widest">
            Enterprise ATS Pipeline
          </span>
          <h1 className="font-headline-lg text-2xl sm:text-3xl text-primary font-bold mt-1">
            Recruiter Kanban Stage Board
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5">
<<<<<<< HEAD
            Drag candidates across stages or click a card to submit scorecards, notes, and tasks.
=======
            Advance candidates across the stages configured on each requisition and review their screening answers.
>>>>>>> origin/main
          </p>
        </div>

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

<<<<<<< HEAD
=======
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
>>>>>>> origin/main
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4 items-start">
        {stages.map(col => {
          const colApps = filteredApps.filter(a => a.status === col.key);
          return (
            <div
              key={col.key}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (draggedAppId) {
                  handleStageMove(draggedAppId, col.key);
                  setDraggedAppId(null);
                }
              }}
              className="bg-surface-container-low/70 rounded-2xl p-3 border border-surface-container-high/70 min-h-[500px] flex flex-col"
            >
              <div className="flex items-center justify-between p-2 mb-3 bg-surface-container-lowest rounded-xl border border-surface-container-high/50 shadow-xs">
                <div>
                  <span className="font-headline-sm text-xs font-bold text-primary block">{col.name}</span>
                  {col.sla_hours && (
                    <span className="text-[9px] text-on-surface-variant">SLA: {col.sla_hours}h</span>
                  )}
                </div>
                <span className="w-5 h-5 rounded-full bg-surface-container text-on-surface font-bold text-[10px] flex items-center justify-center">
                  {colApps.length}
                </span>
              </div>

              <div className="space-y-3 flex-1">
<<<<<<< HEAD
                {colApps.map(app => (
                  <div
                    key={app.id}
                    draggable
                    onDragStart={() => setDraggedAppId(app.id)}
                    className="bg-surface-container-lowest rounded-xl p-3.5 border border-surface-container-high shadow-xs hover:border-primary/40 transition-all space-y-2.5 cursor-grab"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => loadCollaboration(app)}
                        className="flex items-center gap-2 text-left"
                      >
                        <div className="w-7 h-7 rounded-full bg-primary-container text-secondary-container font-bold text-xs flex items-center justify-center shrink-0">
                          {app.seeker_name.charAt(0)}
                        </div>
                        <div>
                          <h4 className="font-bold text-xs text-primary leading-tight hover:underline">{app.seeker_name}</h4>
                          <span className="text-[10px] text-on-surface-variant block">{app.job_title}</span>
                        </div>
                      </button>
                    </div>
=======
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
>>>>>>> origin/main

                      {app.recruiter_notes && (
                        <p className="text-[10px] text-on-surface-variant/90 bg-surface-container-low p-2 rounded-lg italic">
                          &quot;{app.recruiter_notes}&quot;
                        </p>
                      )}

<<<<<<< HEAD
                    <div className="pt-2 border-t border-surface-container-low flex items-center justify-between text-[10px] gap-2">
                      <button
                        type="button"
                        onClick={() => loadCollaboration(app)}
                        className="text-primary font-bold hover:underline"
                      >
                        Review & Notes
                      </button>
                      <CustomSelect
                        value={app.status}
                        onChange={(v) => handleStageMove(app.id, v)}
                        placeholder="Stage"
                        options={stages.map(s => ({ value: s.key, label: s.name }))}
                      />
=======
                      {answers.length > 0 && (
                        <div className="rounded-lg border border-surface-container-high/70 overflow-hidden">
                          <button
                            type="button"
                            onClick={() => setExpandedId(expanded ? null : app.id)}
                            className="w-full flex items-center justify-between gap-2 px-2 py-1.5 bg-surface-container-low text-[10px] font-bold text-primary hover:bg-surface-container transition-colors"
                          >
                            <span className="inline-flex items-center gap-1">
                              <span className="material-symbols-outlined text-sm">quiz</span>
                              {answers.length} screening answer{answers.length === 1 ? '' : 's'}
                            </span>
                            <span className={`material-symbols-outlined text-sm transition-transform ${expanded ? 'rotate-180' : ''}`}>
                              expand_more
                            </span>
                          </button>
                          {expanded && (
                            <ul className="divide-y divide-surface-container-high/60">
                              {answers.map((answer, index) => {
                                const question = screeningQuestionFor(job, answer.question_id);
                                return (
                                  <li key={`${answer.question_id || index}`} className="p-2 space-y-0.5">
                                    <p className="text-[10px] font-semibold text-on-surface-variant">
                                      {question ? question.question : answer.question_id}
                                    </p>
                                    <p className="text-[11px] text-primary break-words">
                                      {answerText(answer) || 'No answer'}
                                    </p>
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </div>
                      )}

                      {/* Stage Transition Selector matching ApplicationStatusUpdate */}
                      <div className="pt-2 border-t border-surface-container-low flex items-center justify-between text-[10px]">
                        <span className="text-on-surface-variant font-medium">Stage:</span>
                        <CustomSelect
                          value={app.status}
                          onChange={(v) => onUpdateStatus(app.id, v)}
                          placeholder="Stage"
                          options={STATUS_OPTIONS}
                        />
                      </div>
>>>>>>> origin/main
                    </div>
                  );
                })}

                {colApps.length === 0 && (
                  <div className="h-32 flex items-center justify-center text-[11px] text-on-surface-variant/60 border border-dashed border-surface-container-high rounded-xl">
                    Drop candidate here
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {activeApp && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 border border-surface-container-high shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-surface-container-low pb-3">
              <div>
                <h2 className="font-headline-sm text-lg font-bold text-primary">{activeApp.seeker_name}</h2>
                <p className="text-xs text-on-surface-variant">{activeApp.job_title} • Stage: {activeApp.status}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveApp(null)}
                className="px-3 py-1 rounded-full text-xs font-bold bg-surface-container-low hover:bg-surface-container"
              >
                Close
              </button>
            </div>

            <div className="flex gap-2 border-b border-surface-container-low pb-2">
              {['scorecards', 'notes', 'tasks', 'history'].map(tab => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold capitalize ${
                    activeTab === tab ? 'bg-primary text-on-primary' : 'bg-surface-container-low text-on-surface-variant'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {collabLoading ? (
              <p className="text-xs text-on-surface-variant py-6 text-center">Loading collaboration records…</p>
            ) : (
              <>
                {activeTab === 'scorecards' && (
                  <div className="space-y-4">
                    <form onSubmit={handleSubmitScorecard} className="space-y-2 bg-surface-container-low p-3 rounded-xl">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={scCompetency}
                          onChange={(e) => setScCompetency(e.target.value)}
                          placeholder="Competency"
                          className="px-2.5 py-1.5 rounded-lg text-xs bg-surface-container-lowest border border-surface-container-high"
                        />
                        <select
                          value={scRating}
                          onChange={(e) => setScRating(e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg text-xs bg-surface-container-lowest border border-surface-container-high"
                        >
                          {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>Rating: {n}/5</option>)}
                        </select>
                        <select
                          value={scRec}
                          onChange={(e) => setScRec(e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg text-xs bg-surface-container-lowest border border-surface-container-high"
                        >
                          <option value="strong_yes">Strong Yes</option>
                          <option value="yes">Yes</option>
                          <option value="neutral">Neutral</option>
                          <option value="no">No</option>
                          <option value="strong_no">Strong No</option>
                        </select>
                      </div>
                      <input
                        type="text"
                        value={scEvidence}
                        onChange={(e) => setScEvidence(e.target.value)}
                        placeholder="Written evidence for this competency..."
                        className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-surface-container-lowest border border-surface-container-high"
                        required
                      />
                      <textarea
                        value={scSummary}
                        onChange={(e) => setScSummary(e.target.value)}
                        placeholder="Overall scorecard summary..."
                        rows={2}
                        className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-surface-container-lowest border border-surface-container-high"
                        required
                      />
                      <button type="submit" className="px-4 py-1.5 rounded-full bg-primary text-on-primary text-xs font-bold">
                        Submit Scorecard
                      </button>
                    </form>
                    <div className="space-y-2">
                      {scorecards.map(sc => (
                        <div key={sc.id} className="p-3 rounded-xl border border-surface-container-high text-xs space-y-1">
                          <div className="flex justify-between font-bold text-primary">
                            <span>{sc.reviewer_name}</span>
                            <span className="uppercase text-[10px]">{sc.overall_recommendation}</span>
                          </div>
                          <p className="text-on-surface-variant">{sc.summary}</p>
                        </div>
                      ))}
                      {scorecards.length === 0 && <p className="text-xs text-on-surface-variant">No scorecards yet.</p>}
                    </div>
                  </div>
                )}

                {activeTab === 'notes' && (
                  <div className="space-y-4">
                    <form onSubmit={handleAddNote} className="space-y-2 bg-surface-container-low p-3 rounded-xl">
                      <textarea
                        value={noteText}
                        onChange={(e) => setNoteText(e.target.value)}
                        placeholder="Add an append-only note..."
                        rows={2}
                        className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-surface-container-lowest border border-surface-container-high"
                        required
                      />
                      <div className="flex items-center justify-between">
                        <select
                          value={noteVisibility}
                          onChange={(e) => setNoteVisibility(e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg text-xs bg-surface-container-lowest border border-surface-container-high"
                        >
                          <option value="internal">Internal Team Only</option>
                          <option value="candidate_visible">Candidate Visible</option>
                        </select>
                        <button type="submit" className="px-4 py-1.5 rounded-full bg-primary text-on-primary text-xs font-bold">
                          Add Note
                        </button>
                      </div>
                    </form>
                    <div className="space-y-2">
                      {notes.map(n => (
                        <div key={n.id} className="p-3 rounded-xl border border-surface-container-high text-xs space-y-1">
                          <div className="flex justify-between font-bold text-primary">
                            <span>{n.author_name}</span>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-surface-container-low">
                              {n.visibility === 'candidate_visible' ? 'Candidate Visible' : 'Internal'}
                            </span>
                          </div>
                          <p className="text-on-surface-variant">{n.content}</p>
                        </div>
                      ))}
                      {notes.length === 0 && <p className="text-xs text-on-surface-variant">No notes yet.</p>}
                    </div>
                  </div>
                )}

                {activeTab === 'tasks' && (
                  <div className="space-y-4">
                    <form onSubmit={handleAddTask} className="space-y-2 bg-surface-container-low p-3 rounded-xl">
                      <input
                        type="text"
                        value={taskTitle}
                        onChange={(e) => setTaskTitle(e.target.value)}
                        placeholder="Task title (e.g. Schedule system design loop)"
                        className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-surface-container-lowest border border-surface-container-high"
                        required
                      />
                      <input
                        type="text"
                        value={taskPlan}
                        onChange={(e) => setTaskPlan(e.target.value)}
                        placeholder="Interview plan / notes (optional)"
                        className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-surface-container-lowest border border-surface-container-high"
                      />
                      <button type="submit" className="px-4 py-1.5 rounded-full bg-primary text-on-primary text-xs font-bold">
                        Create Task
                      </button>
                    </form>
                    <div className="space-y-2">
                      {tasks.map(t => (
                        <div key={t.id} className="p-3 rounded-xl border border-surface-container-high text-xs flex items-center justify-between">
                          <div>
                            <p className={`font-bold ${t.status === 'completed' ? 'line-through text-on-surface-variant' : 'text-primary'}`}>
                              {t.title}
                            </p>
                            {t.interview_plan && <p className="text-[11px] text-on-surface-variant">{t.interview_plan}</p>}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleTask(t)}
                            className="px-3 py-1 rounded-full text-[10px] font-bold bg-surface-container-low"
                          >
                            {t.status === 'completed' ? 'Reopen' : 'Complete'}
                          </button>
                        </div>
                      ))}
                      {tasks.length === 0 && <p className="text-xs text-on-surface-variant">No tasks yet.</p>}
                    </div>
                  </div>
                )}

                {activeTab === 'history' && (
                  <div className="space-y-2">
                    {history.map(ev => (
                      <div key={ev.id} className="p-2.5 rounded-xl border border-surface-container-high text-xs flex justify-between">
                        <div>
                          <span className="font-bold text-primary">{ev.actor_name}</span>{' '}
                          <span className="text-on-surface-variant">{ev.event_type}</span>
                          {ev.from_stage && ev.to_stage && (
                            <span className="text-on-surface-variant"> ({ev.from_stage} → {ev.to_stage})</span>
                          )}
                          {ev.details && <p className="text-[11px] text-on-surface-variant">{ev.details}</p>}
                        </div>
                      </div>
                    ))}
                    {history.length === 0 && <p className="text-xs text-on-surface-variant">No audit events yet.</p>}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
