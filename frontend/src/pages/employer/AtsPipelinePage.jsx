import React, { useEffect, useState } from 'react';
import { pipelineAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatWhen, optionsForStatus, answerText, DEFAULT_COLUMNS, screeningQuestionFor } from '../../components/employer/ats/pipelineConstants';
import PipelineHeader from '../../components/employer/ats/PipelineHeader';
import PipelineStages from '../../components/employer/ats/PipelineStages';
import KanbanColumn from '../../components/employer/ats/KanbanColumn';
import CollaborationModal from '../../components/employer/ats/CollaborationModal';

export default function AtsPipelinePage({ applications, jobs = [], onUpdateStatus, onApplicationUpdated }) {
  const { showError, showSuccess } = useToast();
  const [selectedRoleFilter, setSelectedRoleFilter] = useState('all');
  const [expandedId, setExpandedId] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);
  const [draggedAppId, setDraggedAppId] = useState(null);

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

  const [activeApp, setActiveApp] = useState(null);
  const [activeTab, setActiveTab] = useState('scorecards');
  const [collabLoading, setCollabLoading] = useState(false);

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
  }, [selectedRoleFilter, filteredApps.length]);

  useEffect(() => {
    if (!activeApp) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setActiveApp(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeApp]);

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
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4 items-start">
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
              />
            );
          })}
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
        scEvidence={scEvidence} setScEvidence={setScEvidence}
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