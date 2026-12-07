import React, { useState } from 'react';

const STATUS_FILTERS = [
  { value: 'all', label: 'All Requisitions' },
  { value: 'draft', label: 'Drafts' },
  { value: 'published', label: 'Published' },
  { value: 'paused', label: 'Paused' },
  { value: 'closed', label: 'Closed' },
];

const STATUS_STYLES = {
  draft: 'bg-surface-container text-on-surface-variant ring-1 ring-surface-container-high',
  published: 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300',
  active: 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300',
  paused: 'bg-amber-100 text-amber-800 ring-1 ring-amber-300',
  closed: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200',
};

const formatDate = (value) => {
  if (!value) return 'No deadline';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'No deadline';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

export default function EmployerJobsPage({
  jobs,
  onChangeJobStatus,
  onDuplicateJob,
  onSaveTemplate,
  onOpenPostJob,
  onNavigate,
}) {
  const [filter, setFilter] = useState('all');
  const [historyJob, setHistoryJob] = useState(null);

  const filteredJobs = jobs.filter((job) => {
    if (filter === 'all') return true;
    if (filter === 'published') return job.status === 'published' || job.status === 'active';
    return job.status === filter;
  });

  const statusButton = (jobId, status, label, extraClass = '') => (
    <button
      type="button"
      onClick={() => onChangeJobStatus(jobId, status)}
      className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors ${extraClass}`}
    >
      {label}
    </button>
  );

  return (
    <div className="w-full pt-24 pb-16 bg-background min-h-screen px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-surface-container-high/60">
        <div>
          <span className="font-label-caps text-xs uppercase text-secondary font-bold tracking-widest">
            Requisition Operations
          </span>
          <h1 className="font-headline-lg text-2xl sm:text-3xl text-primary font-bold mt-1">
            My Job Requisitions
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5">
            Manage lifecycle states, configured pipelines and candidate-facing deadlines.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenPostJob}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-secondary-container text-on-secondary-fixed text-xs font-bold shadow-xs hover:bg-secondary-fixed-dim transition-all"
          >
            <span className="material-symbols-outlined text-base">add_circle</span>
            <span>Create Requisition</span>
          </button>
        </div>
      </div>

      {/* Lifecycle filter tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {STATUS_FILTERS.map((item) => {
          const count =
            item.value === 'all'
              ? jobs.length
              : jobs.filter((job) =>
                  item.value === 'published'
                    ? job.status === 'published' || job.status === 'active'
                    : job.status === item.value,
                ).length;
          return (
            <button
              key={item.value}
              type="button"
              onClick={() => setFilter(item.value)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                filter === item.value
                  ? 'bg-primary text-secondary-container shadow-xs'
                  : 'bg-surface-container-lowest text-on-surface-variant border border-surface-container-high hover:text-primary'
              }`}
            >
              {item.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Requisitions cards */}
      <div className="bg-surface-container-lowest rounded-2xl border border-surface-container-high/80 shadow-xs overflow-hidden">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-4">
          {filteredJobs.map((job) => {
            const status = job.status || 'published';
            const mustHaves = job.must_have_skills || [];
            const stages = job.interview_stages || [];
            const questions = job.screening_questions || [];
            return (
              <article
                key={job.id}
                className="bg-surface-container-lowest border border-surface-container-high/60 rounded-xl p-4 hover:shadow-sm hover:border-primary/20 transition-all"
              >
                <div className="flex items-start justify-between gap-2 mb-3">
                  <span className="font-bold text-sm text-primary line-clamp-1">{job.title}</span>
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold capitalize ${STATUS_STYLES[status] || STATUS_STYLES.published} shrink-0`}>
                    <span className="w-1 h-1 rounded-full bg-current" />
                    {status}
                  </span>
                </div>
                
                <div className="text-[11px] text-on-surface-variant mb-2">
                  {job.category} • {job.location}
                </div>
                
                {mustHaves.length > 0 && (
                  <div className="text-[10px] text-on-surface-variant/80 mb-2 line-clamp-2">
                    Must-have: {mustHaves.join(', ')}
                  </div>
                )}
                
                <div className="flex items-center gap-2 mb-3">
                  <span className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface text-[10px] font-semibold">
                    {job.work_arrangement || 'On-site'}
                  </span>
                  <span className="text-[10px] text-on-surface-variant">
                    {job.seniority || 'Mid level'} • {job.job_type}
                  </span>
                </div>
                
                <div className="flex items-center justify-between mb-3">
                  <span className="font-bold text-primary text-sm">
                    {job.salary_display || job.salary_range || 'Not disclosed'}
                  </span>
                  {!job.compensation_disclosed && (
                    <span className="text-[10px] font-normal text-amber-700">Not disclosed</span>
                  )}
                </div>
                
                <div className="flex items-center justify-between text-xs mb-3">
                  <button
                    type="button"
                    onClick={() => onNavigate('ats_pipeline')}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-secondary-container/20 text-on-secondary-container font-bold hover:bg-secondary-container/30 transition-colors"
                  >
                    <span>{job.applicant_count ?? 0} Applicants</span>
                    <span className="material-symbols-outlined text-sm">open_in_new</span>
                  </button>
                  <span className="text-on-surface-variant">
                    {formatDate(job.application_deadline)}
                  </span>
                </div>
                
                <div className="text-[10px] text-on-surface-variant mb-3">
                  {stages.length} stages • {questions.length} questions
                </div>
                
                <div className="flex flex-wrap gap-1.5 mb-3">
                  {status === 'draft' ? statusButton(job.id, 'published', 'Publish', 'bg-emerald-100 text-emerald-800') : null}
                  {(status === 'published' || status === 'active') ? statusButton(job.id, 'paused', 'Pause', 'bg-amber-100 text-amber-800') : null}
                  {status === 'paused' ? statusButton(job.id, 'published', 'Resume', 'bg-emerald-100 text-emerald-800') : null}
                  {(status === 'published' || status === 'active' || status === 'paused' || status === 'draft') ? statusButton(job.id, 'closed', 'Close', 'bg-rose-50 text-rose-700') : null}
                  {status === 'closed' ? statusButton(job.id, 'published', 'Reopen', 'bg-emerald-100 text-emerald-800') : null}
                </div>
                
                <div className="flex items-center justify-end gap-1 pt-3 border-t border-surface-container-high">
                  <button
                    type="button"
                    onClick={() => onDuplicateJob(job.id)}
                    className="p-1.5 rounded-lg hover:bg-surface-container text-primary"
                    title="Duplicate as draft"
                  >
                    <span className="material-symbols-outlined text-lg">content_copy</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSaveTemplate(job)}
                    className="p-1.5 rounded-lg hover:bg-surface-container text-primary"
                    title="Save as reusable template"
                  >
                    <span className="material-symbols-outlined text-lg">bookmark_add</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('ats_pipeline')}
                    className="p-1.5 rounded-lg hover:bg-surface-container text-primary"
                    title="View ATS pipeline"
                  >
                    <span className="material-symbols-outlined text-lg">view_kanban</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistoryJob(job)}
                    className="p-1.5 rounded-lg hover:bg-surface-container text-primary"
                    title="View lifecycle history"
                  >
                    <span className="material-symbols-outlined text-lg">history</span>
                  </button>
                </div>
              </article>
            );
          })}
          {filteredJobs.length === 0 && (
            <div className="col-span-full py-12 text-center text-on-surface-variant">
              No requisitions in this lifecycle state yet.
            </div>
          )}
        </div>
      </div>

      {/* Lifecycle history */}
      {historyJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary/70 backdrop-blur-sm animate-fadeIn">
          <div className="bg-surface-container-lowest w-full max-w-md rounded-2xl border border-surface-container-high shadow-xl overflow-hidden">
            <div className="bg-primary-container p-5 text-on-primary flex items-center justify-between">
              <div>
                <h3 className="font-headline-sm text-base font-bold">Lifecycle History</h3>
                <p className="text-xs text-on-primary-container mt-0.5">{historyJob.title}</p>
              </div>
              <button type="button" onClick={() => setHistoryJob(null)} className="p-1 rounded-full hover:bg-surface-container-lowest/10">
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>
            <div className="p-5 max-h-96 overflow-y-auto">
              {(historyJob.status_history || []).length === 0 ? (
                <p className="text-xs text-on-surface-variant">No lifecycle events recorded for this requisition.</p>
              ) : (
                <ol className="space-y-4">
                  {[...historyJob.status_history].reverse().map((entry, index) => (
                    <li key={index} className="flex gap-3">
                      <span className={`w-8 h-8 rounded-full bg-surface-container flex items-center justify-center shrink-0 ${entry.event_type === 'withdrawal' ? 'bg-rose-100' : ''}`}>
                        <span className={`material-symbols-outlined text-base ${entry.event_type === 'withdrawal' ? 'text-rose-600' : 'text-primary'}`}>
                          {entry.event_type === 'withdrawal' ? 'logout' : 'flag'}
                        </span>
                      </span>
                      <div>
                        <p className={`text-xs font-bold ${entry.event_type === 'withdrawal' ? 'text-rose-600' : 'text-primary'} capitalize`}>
                          {entry.event_type === 'withdrawal' ? 'Withdrawn' : entry.status}
                        </p>
                        <p className="text-[11px] text-on-surface-variant">
                          {formatDate(entry.at)} · {entry.changed_by || 'System'}
                        </p>
                        {entry.note && <p className="text-[11px] text-on-surface-variant mt-0.5">{entry.note}</p>}
                        {entry.withdrawal_reason && <p className="text-[11px] text-rose-600 mt-0.5">Reason: {entry.withdrawal_reason}</p>}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}