import React, { useState } from 'react';
import CustomSelect from '../../components/CustomSelect';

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

  const columns = [
    { key: 'applied', label: 'Applied', color: 'bg-surface-container', count: applications.filter(a => a.status === 'applied').length },
    { key: 'reviewed', label: 'Under Review', color: 'bg-primary-container/10', count: applications.filter(a => a.status === 'reviewed').length },
    { key: 'interviewing', label: 'Interview Loops', color: 'bg-secondary-container/20', count: applications.filter(a => a.status === 'interviewing').length },
    { key: 'accepted', label: 'Offer Extended', color: 'bg-emerald-100', count: applications.filter(a => a.status === 'accepted').length },
    { key: 'rejected', label: 'Archived', color: 'bg-rose-50', count: applications.filter(a => a.status === 'rejected').length }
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
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4 items-start">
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

                      {app.recruiter_notes && (
                        <p className="text-[10px] text-on-surface-variant/90 bg-surface-container-low p-2 rounded-lg italic">
                          &quot;{app.recruiter_notes}&quot;
                        </p>
                      )}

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
