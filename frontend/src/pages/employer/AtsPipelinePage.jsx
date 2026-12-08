import React, { useEffect, useState } from 'react';
import { pipelineAPI, screeningAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { optionsForStatus, DEFAULT_COLUMNS } from '../../components/employer/ats/pipelineConstants';
import PipelineHeader from '../../components/employer/ats/PipelineHeader';
import PipelineStages from '../../components/employer/ats/PipelineStages';
import KanbanColumn from '../../components/employer/ats/KanbanColumn';
import CollaborationModal from '../../components/employer/ats/CollaborationModal';

export default function AtsPipelinePage({ applications, jobs = [], onUpdateStatus, onNavigate }) {
  const { showError, showSuccess } = useToast();
  const [selectedRoleFilter, setSelectedRoleFilter] = useState('all');
  const [expandedId, setExpandedId] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);
  const [draggedAppId, setDraggedAppId] = useState(null);

  const [scorecards, setScorecards] = useState([]);
  const [notes, setNotes] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [history] = useState([]);

  const [scCompetency, setScCompetency] = useState('Technical Depth');
  const [scRating, setScRating] = useState(4);
  const [scEvidence, setScEvidence] = useState('');
  const [scRec, setScRec] = useState('yes');
  const [scSummary, setScSummary] = useState('');

  const [noteText, setNoteText] = useState('');
  const [noteVisibility, setNoteVisibility] = useState('internal');

  const [taskTitle, setTaskTitle] = useState('');
  const [taskPlan, setTaskPlan] = useState('');

  const [activeApp, setActiveApp] = useState(null);
  const [activeTab, setActiveTab] = useState('scorecards');
  const [collabLoading] = useState(false);

  // Candidate profile modal state
  const [viewingProfile, setViewingProfile] = useState(null);
  const [generatingScreening, setGeneratingScreening] = useState(null);

  const handleGenerateScreening = async (applicationId) => {
    setGeneratingScreening(applicationId);
    try {
      await screeningAPI.generate(applicationId);
      showSuccess('Screening report ready');
      setViewingProfile(null);
      onNavigate?.('/employer/screening');
    } catch (err) {
      showError(err?.response?.data?.detail || 'Failed to generate screening report');
    } finally {
      setGeneratingScreening(null);
    }
  };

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

  const stages = DEFAULT_COLUMNS.filter(c => filteredApps.some(a => a.status === c.key));

  useEffect(() => {
    const firstJobId = filteredApps[0]?.job_id;
    if (!firstJobId || selectedRoleFilter === 'all') {
      return;
    }
    pipelineAPI.getStages(firstJobId)
      .then(res => {
        if (Array.isArray(res.data) && res.data.length > 0) {
          // Could use res.data for stages if needed
        }
      })
      .catch(() => {});
  }, [selectedRoleFilter, filteredApps]);

  useEffect(() => {
    if (!activeApp) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setActiveApp(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeApp]);

  // Close profile modal on Escape
  useEffect(() => {
    if (!viewingProfile) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setViewingProfile(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewingProfile]);

  const handleViewProfile = (app) => {
    setViewingProfile(app);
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
    <div className="w-full pt-24 pb-16 bg-background min-h-screen px-4 sm:px-6 lg:px-8 max-w-[1800px] mx-auto space-y-6">
      <PipelineHeader
        applications={applications}
        uniqueRoles={uniqueRoles}
        selectedRoleFilter={selectedRoleFilter}
        onRoleFilterChange={setSelectedRoleFilter}
      />

      <PipelineStages job={selectedRoleJob} />

      {jobs.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-2xl p-12 border border-surface-container-high text-center">
          <span className="material-symbols-outlined text-5xl text-on-surface-variant/30 mb-4 block">view_kanban</span>
          <h3 className="font-headline-sm text-lg font-bold text-on-surface mb-2">No requisitions yet</h3>
          <p className="text-on-surface-variant mb-6 max-w-md mx-auto">
            Create a job requisition to start building your ATS pipeline. Candidates will appear here as they apply.
          </p>
          <button
            type="button"
            onClick={() => setActiveTab('employer_jobs')}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-primary text-on-primary font-bold text-xs shadow-[0_4px_16px_rgba(204,242,26,0.35)]"
          >
            <span className="material-symbols-outlined text-base">add_circle</span>
            Create Requisition
          </button>
        </div>
      ) : filteredApps.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-2xl p-12 border border-surface-container-high text-center">
          <span className="material-symbols-outlined text-5xl text-on-surface-variant/30 mb-4 block">people</span>
          <h3 className="font-headline-sm text-lg font-bold text-on-surface mb-2">No candidates yet</h3>
          <p className="text-on-surface-variant mb-6 max-w-md mx-auto">
            {selectedRoleFilter === 'all'
              ? 'No applications across all your requisitions. Publish jobs to start receiving candidates.'
              : `No applications for "${selectedRoleFilter}". Candidates will appear as they apply.`}
          </p>
        </div>
      ) : (
        <div className="grid grid-flow-col auto-cols-[minmax(290px,1fr)] gap-4 items-start overflow-x-auto pb-4 -mx-1 px-1">
          {stages.map(col => {
            const colApps = filteredApps.filter(a => a.status === col.key);
            return (
              <KanbanColumn
                key={col.key}
                col={col}
                colApps={colApps}
                draggedAppId={draggedAppId}
                setDraggedAppId={setDraggedAppId}
                handleStageMove={handleStageMove}
                jobById={jobById}
                visibleJobs={visibleJobs}
                expandedId={expandedId}
                setExpandedId={setExpandedId}
                updatingId={updatingId}
                handleStatusChange={handleStatusChange}
                optionsForStatus={optionsForStatus}
                onViewProfile={handleViewProfile}
              />
            );
          })}
        </div>
      )}

      {/* Candidate Profile Modal */}
      {viewingProfile && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setViewingProfile(null)}>
          <div className="bg-surface-container-lowest rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 border border-surface-container-high shadow-xl space-y-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4 border-b border-surface-container-low pb-3">
              <div className="flex items-start gap-3">
                <div className="w-14 h-14 rounded-full bg-primary-container text-secondary-container font-bold text-lg flex items-center justify-center shrink-0">
                  {viewingProfile.seeker_name.charAt(0)}
                </div>
                <div>
                  <h2 className="font-headline-sm text-lg font-bold text-primary">{viewingProfile.seeker_name}</h2>
                  <p className="text-xs text-on-surface-variant">{viewingProfile.job_title} • Stage: {viewingProfile.current_stage_name || viewingProfile.status}</p>
                  <p className="text-xs text-on-surface-variant/70">Applied: {viewingProfile.applied_at ? new Date(viewingProfile.applied_at).toLocaleDateString() : 'N/A'}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingProfile(null)}
                className="px-3 py-1 rounded-full text-xs font-bold bg-surface-container-low hover:bg-surface-container shrink-0"
              >
                Close
              </button>
            </div>

            {/* AI Screening Action */}
            <div className="rounded-lg border border-surface-container-high/70 bg-surface-container-low/30 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-bold text-primary text-sm flex items-center gap-2">
                  <span className="material-symbols-outlined text-base">psychology</span>
                  AI Screening Report
                </p>
                <p className="text-[11px] text-on-surface-variant mt-0.5">
                  Evaluate this candidate&apos;s screening answers against the job requirements, then review the result.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleGenerateScreening(viewingProfile.id || viewingProfile.application_id)}
                disabled={generatingScreening === (viewingProfile.id || viewingProfile.application_id)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full bg-primary text-on-primary text-xs font-bold hover:bg-primary/90 transition-colors disabled:opacity-60 shrink-0"
              >
                <span className="material-symbols-outlined text-sm">
                  {generatingScreening === (viewingProfile.id || viewingProfile.application_id) ? 'hourglass_top' : 'auto_awesome'}
                </span>
                {generatingScreening === (viewingProfile.id || viewingProfile.application_id)
                  ? 'Generating…'
                  : 'Run AI screening'}
              </button>
            </div>

            {/* AI Screening Section in Profile Modal */}
            {viewingProfile.ai_screening && (
              <div className="rounded-lg border border-surface-container-high/70 overflow-hidden bg-surface-container-low/30">
                <div className="px-3 py-2 bg-surface-container-low font-bold text-primary flex items-center gap-2">
                  <span className="material-symbols-outlined text-sm">psychology</span>
                  AI Screening Summary
                </div>
                <div className="p-3 space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                      (viewingProfile.ai_screening.match_score || viewingProfile.ai_screening.overall_score) >= 0.8 ? 'bg-emerald-100 text-emerald-800' :
                      (viewingProfile.ai_screening.match_score || viewingProfile.ai_screening.overall_score) >= 0.6 ? 'bg-amber-100 text-amber-800' :
                      (viewingProfile.ai_screening.match_score || viewingProfile.ai_screening.overall_score) >= 0.4 ? 'bg-orange-100 text-orange-800' : 'bg-rose-100 text-rose-800'
                    }`}>
                      Match: {(viewingProfile.ai_screening.match_score || viewingProfile.ai_screening.overall_score ? Math.round((viewingProfile.ai_screening.match_score || viewingProfile.ai_screening.overall_score) * 100) : '—')}%
                    </span>
                    {viewingProfile.ai_screening.recommendation && (
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                        viewingProfile.ai_screening.recommendation === 'advance' ? 'bg-emerald-100 text-emerald-800' :
                        viewingProfile.ai_screening.recommendation === 'hold' ? 'bg-amber-100 text-amber-800' :
                        viewingProfile.ai_screening.recommendation === 'reject' ? 'bg-rose-100 text-rose-800' : 'bg-blue-100 text-blue-800'
                      }`}>
                        {viewingProfile.ai_screening.recommendation.charAt(0).toUpperCase() + viewingProfile.ai_screening.recommendation.slice(1)}
                      </span>
                    )}
                    {viewingProfile.ai_screening.confidence && (
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-surface-container text-on-surface-variant">
                        Confidence: {Math.round(viewingProfile.ai_screening.confidence * 100)}%
                      </span>
                    )}
                  </div>
                  {viewingProfile.ai_screening.observations && viewingProfile.ai_screening.observations.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-bold text-on-surface-variant">Key Observations:</p>
                      {viewingProfile.ai_screening.observations.map((obs, idx) => (
                        <div key={idx} className="text-xs text-on-surface/80 bg-surface-container-low p-2 rounded">
                          <span className="font-medium text-primary">{obs.criterion}: </span>
                          {obs.observation}
                          {obs.evidence_quotes && obs.evidence_quotes.length > 0 && (
                            <p className="text-[10px] text-on-surface-variant/70 italic mt-1">"{obs.evidence_quotes[0]}"</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  {viewingProfile.ai_screening.unanswered_areas && viewingProfile.ai_screening.unanswered_areas.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-bold text-amber-600">Unanswered Areas:</p>
                      {viewingProfile.ai_screening.unanswered_areas.map((area, idx) => (
                        <div key={idx} className="text-xs text-amber-600/80 bg-amber-50 p-2 rounded">
                          <span className="font-medium">{area.topic}: </span>
                          {area.reason}
                          {area.suggested_follow_up && (
                            <p className="text-[10px] italic mt-0.5">Suggested: {area.suggested_follow_up}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  {viewingProfile.ai_screening.uncertainty_areas && viewingProfile.ai_screening.uncertainty_areas.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-bold text-orange-600">Uncertainty Areas:</p>
                      <ul className="list-disc list-inside text-xs text-on-surface-variant/80 space-y-0.5">
                        {viewingProfile.ai_screening.uncertainty_areas.map((area, idx) => (
                          <li key={idx}>{area}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <p className="text-[10px] text-on-surface-variant/60 italic border-t border-surface-container-high pt-2">
                    {viewingProfile.ai_screening.disclaimer || 'This report is AI-generated and should be reviewed by a human recruiter.'}
                  </p>
                </div>
              </div>
            )}

            {/* Resume & Cover Letter */}
            <div className="space-y-3">
              <div className="flex gap-2">
                {viewingProfile.resume_url && (
                  <a
                    href={viewingProfile.resume_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-primary text-on-primary hover:opacity-90"
                  >
                    <span className="material-symbols-outlined text-base">description</span>
                    View Resume
                  </a>
                )}
                {viewingProfile.cover_letter && (
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-surface-container-low text-on-surface hover:bg-surface-container border border-surface-container-high"
                  >
                    <span className="material-symbols-outlined text-base">article</span>
                    View Cover Letter
                  </button>
                )}
              </div>

              {viewingProfile.cover_letter && (
                <div className="bg-surface-container-low p-3 rounded-lg text-xs space-y-1">
                  <p className="font-bold text-on-surface-variant">Cover Letter:</p>
                  <p className="text-on-surface/80 whitespace-pre-wrap">{viewingProfile.cover_letter}</p>
                </div>
              )}

              {/* Screening Answers */}
              {viewingProfile.screening_answers && viewingProfile.screening_answers.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-on-surface-variant">Screening Answers:</p>
                  {viewingProfile.screening_answers.map((ans, idx) => (
                    <div key={idx} className="bg-surface-container-low p-2.5 rounded-lg text-xs space-y-0.5">
                      <p className="font-medium text-primary">{ans.question || `Question ${idx + 1}`}</p>
                      <p className="text-on-surface/80">{ans.answer || ans.value || 'No answer provided'}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Status History */}
              {viewingProfile.status_history && viewingProfile.status_history.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-on-surface-variant">Status History:</p>
                  {viewingProfile.status_history.slice().reverse().map((event, idx) => (
                    <div key={idx} className="bg-surface-container-low p-2 rounded-lg text-xs space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-primary">{event.actor_name || 'System'}</span>
                        <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-primary/10 text-primary">
                          {event.event_type}
                        </span>
                        {event.from_stage && event.to_stage && (
                          <span className="text-on-surface-variant/70">{event.from_stage} → {event.to_stage}</span>
                        )}
                      </div>
                      {event.note && <p className="text-on-surface-variant/80">{event.note}</p>}
                      <p className="text-[9px] text-on-surface-variant/60">{event.at ? new Date(event.at).toLocaleString() : ''}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <CollaborationModal
        activeApp={activeApp}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        collabLoading={collabLoading}
        scorecards={scorecards}
        notes={notes}
        tasks={tasks}
        history={history}
        handleSubmitScorecard={handleSubmitScorecard}
        handleAddNote={handleAddNote}
        handleAddTask={handleAddTask}
        handleToggleTask={handleToggleTask}
        scCompetency={scCompetency} setScCompetency={setScCompetency}
        scRating={scRating} setScRating={setScRating}
        scEvidence={scEvidence} setScEvidence={scEvidence}
        scRec={scRec} setScRec={setScRec}
        scSummary={scSummary} setScSummary={setScSummary}
        noteText={noteText} setNoteText={setNoteText}
        noteVisibility={noteVisibility} setNoteVisibility={setNoteVisibility}
        taskTitle={taskTitle} setTaskTitle={setTaskTitle}
        taskPlan={taskPlan} setTaskPlan={setTaskPlan}
        onClose={() => setActiveApp(null)}
      />
    </div>
  );
}