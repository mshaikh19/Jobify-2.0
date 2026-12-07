import React from 'react';
import CustomSelect from '../../CustomSelect';

export default function CollaborationModal({
  activeApp,
  activeTab,
  setActiveTab,
  collabLoading,
  scorecards,
  notes,
  tasks,
  history,
  handleSubmitScorecard,
  handleAddNote,
  handleAddTask,
  handleToggleTask,
  scCompetency, setScCompetency,
  scRating, setScRating,
  scEvidence, setScEvidence,
  scRec, setScRec,
  scSummary, setScSummary,
  noteText, setNoteText,
  noteVisibility, setNoteVisibility,
  taskTitle, setTaskTitle,
  taskPlan, setTaskPlan,
  onClose,
}) {
  if (!activeApp) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-surface-container-lowest rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 border border-surface-container-high shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-surface-container-low pb-3">
          <div>
            <h2 className="font-headline-sm text-lg font-bold text-primary">{activeApp.seeker_name}</h2>
            <p className="text-xs text-on-surface-variant">{activeApp.job_title} • Stage: {activeApp.status}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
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
                    <CustomSelect
                      value={scRating}
                      onChange={(next) => setScRating(next)}
                      options={[1, 2, 3, 4, 5].map(n => ({ value: n, label: `Rating: ${n}/5` }))}
                      placeholder="Rating"
                      bordered
                      dense
                    />
                    <CustomSelect
                      value={scRec}
                      onChange={(next) => setScRec(next)}
                      options={[
                        { value: 'strong_yes', label: 'Strong Yes' },
                        { value: 'yes', label: 'Yes' },
                        { value: 'neutral', label: 'Neutral' },
                        { value: 'no', label: 'No' },
                        { value: 'strong_no', label: 'Strong No' },
                      ]}
                      placeholder="Recommendation"
                      bordered
                      dense
                    />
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
                    <CustomSelect
                      value={noteVisibility}
                      onChange={(next) => setNoteVisibility(next)}
                      options={[
                        { value: 'internal', label: 'Internal Team Only' },
                        { value: 'candidate_visible', label: 'Candidate Visible' },
                      ]}
                      placeholder="Visibility"
                      bordered
                      dense
                      className="w-52"
                    />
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
  );
}