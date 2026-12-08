import React, { useState } from 'react';
import { jobsAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';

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

const renderDescription = (text) => {
  if (!text) return null;
  const lines = text.split('\n');
  const blocks = [];
  let currentList = null;
  let currentPara = [];

  const flushPara = () => {
    if (currentPara.length > 0) {
      blocks.push(<p key={`p-${blocks.length}`} className="whitespace-pre-wrap text-on-surface-variant mb-3">{currentPara.join(' ')}</p>);
      currentPara = [];
    }
    if (currentList) {
      blocks.push(<ul key={`ul-${blocks.length}`} className="list-disc list-inside space-y-1 text-on-surface-variant mb-3">{currentList}</ul>);
      currentList = null;
    }
  };

  lines.forEach((line) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('## ')) {
      flushPara();
      blocks.push(<h4 key={`h-${blocks.length}`} className="font-bold text-on-surface mb-1 mt-3">{trimmed.slice(3).trim()}</h4>);
    } else if (trimmed.startsWith('- ')) {
      if (currentPara.length > 0) flushPara();
      currentList = [...(currentList || []), <li key={currentList ? currentList.length : 0}>{trimmed.slice(2).trim()}</li>];
    } else if (trimmed === '') {
      flushPara();
    } else {
      currentPara.push(trimmed);
    }
  });
  flushPara();
  return <div className="space-y-3">{blocks}</div>;
};

export default function EmployerJobsPage({
  jobs,
  onChangeJobStatus,
  onDuplicateJob,
  onSaveTemplate,
  onOpenPostJob,
  onNavigate,
}) {
  const { showError } = useToast();
  const [filter, setFilter] = useState('all');
  const [historyJob, setHistoryJob] = useState(null);
  const [detailJob, setDetailJob] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const filteredJobs = jobs.filter((job) => {
    if (filter === 'all') return true;
    if (filter === 'published') return job.status === 'published' || job.status === 'active';
    return job.status === filter;
  });

  const loadJobDetail = async (jobId) => {
    setDetailLoading(true);
    try {
      const res = await jobsAPI.get(jobId);
      setDetailJob(res.data);
    } catch (err) {
      showError('Failed to load job details');
    } finally {
      setDetailLoading(false);
    }
  };

  const statusButton = (jobId, status, label, extraClass = '') => (
    <button
      type="button"
      onClick={() => onChangeJobStatus(jobId, status)}
      className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors ${extraClass}`}
    >
      {label}
    </button>
  );

  const DetailModal = () => {
    if (!detailJob) return null;
    const j = detailJob;
    const status = j.status || 'published';
    const mustHaves = j.must_have_skills || [];
    const niceToHaves = j.nice_to_have_skills || [];
    const stages = j.interview_stages || [];
    const questions = j.screening_questions || [];
    const hiringTeam = j.hiring_team || [];
    const tags = j.tags || [];
    const requirements = Array.isArray(j.requirements) ? j.requirements : [];

    const experience = () => {
      const min = j.min_experience_years;
      const max = j.max_experience_years;
      if (min == null && max == null) return null;
      if (min == null) return `Up to ${max} years`;
      if (max == null) return `${min}+ years`;
      return `${min}–${max} years`;
    };

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary/70 backdrop-blur-sm animate-fadeIn">
        <div className="bg-surface-container-lowest w-full max-w-5xl rounded-2xl border border-surface-container-high shadow-xl overflow-hidden max-h-[94vh] flex flex-col">
          {/* Header */}
          <div className="bg-primary-container p-5 sm:p-6 text-on-primary relative shrink-0">
            <button
              onClick={() => setDetailJob(null)}
              className="absolute top-4 right-4 z-20 text-on-primary-container hover:text-on-primary p-1 rounded-full hover:bg-surface-container-lowest/10 transition-colors"
            >
              <span className="material-symbols-outlined text-xl">close</span>
            </button>
            <div className="flex items-start justify-between gap-4 mb-3 pr-16">
              <div className="flex-1">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container/20 text-secondary-container text-xs font-bold uppercase tracking-wider mb-2">
                  <span className="material-symbols-outlined text-sm">account_tree</span>
                  Requisition Details
                </span>
                <h2 className="font-headline-md text-xl sm:text-2xl font-bold">{j.title}</h2>
                <p className="text-on-primary-container text-sm mt-0.5">{j.company_name} • {j.location}</p>
              </div>
              <span className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold shrink-0 ${['published', 'active'].includes(status) ? 'bg-emerald-100 text-emerald-800' : status === 'paused' ? 'bg-amber-100 text-amber-800' : status === 'closed' ? 'bg-rose-50 text-rose-700' : 'bg-surface-container text-on-surface-variant'}`}>
                <span className="w-2 h-2 rounded-full bg-current" />
                {status}
              </span>
            </div>
            <div className="flex flex-wrap gap-2 text-xs text-on-primary-container/90">
              <span>{j.category} • {j.seniority} • {j.job_type} • {j.work_arrangement}</span>
              <span>{j.salary_display || j.salary_range || 'Not disclosed'}</span>
              <span>{experience() || 'Experience not specified'}</span>
              <span>{formatDate(j.application_deadline)}</span>
            </div>
          </div>

          {/* Content */}
          <div className="p-5 sm:p-6 overflow-y-auto flex-1 min-h-0 scroll-smooth">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-full min-h-0">
              {/* Main Content - 2/3 width */}
              <div className="lg:col-span-2 space-y-6 pr-2 sm:pr-3 lg:pr-0">
                {/* Job Description */}
                {(j.description || requirements.length > 0 || j.benefits) && (
                  <section className="space-y-3">
                    <h3 className="font-semibold text-on-surface flex items-center gap-2">
                      <span className="material-symbols-outlined text-primary text-lg">description</span>
                      Job Description
                    </h3>
                    <div className="bg-surface-container-low p-4 rounded-xl">
                      {j.description && <div className="mb-4">{renderDescription(j.description)}</div>}
                      {requirements.length > 0 && (
                        <div className="mb-4">
                          <h4 className="font-bold text-on-surface mb-2">Requirements</h4>
                          <ul className="list-disc list-inside space-y-1 text-on-surface-variant">
                            {requirements.map((req, idx) => (
                              <li key={idx}>{req}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {j.benefits && (
                        <div>
                          <h4 className="font-bold text-on-surface mb-2">Benefits</h4>
                          <p className="whitespace-pre-wrap text-on-surface-variant">{j.benefits}</p>
                        </div>
                      )}
                    </div>
                  </section>
                )}

                {/* Tags */}
                {tags.length > 0 && (
                  <section className="space-y-3">
                    <h3 className="font-semibold text-on-surface flex items-center gap-2">
                      <span className="material-symbols-outlined text-primary text-lg">local_offer</span>
                      Tags
                    </h3>
                    <div className="bg-surface-container-low p-4 rounded-xl flex flex-wrap gap-2">
                      {tags.map((tag, idx) => (
                        <span key={idx} className="px-2.5 py-1 rounded-full bg-surface-container-lowest text-on-surface-variant text-xs font-medium border border-surface-container-high">{tag}</span>
                      ))}
                    </div>
                  </section>
                )}

                {/* Skills */}
                {(mustHaves.length > 0 || niceToHaves.length > 0) && (
                  <section className="space-y-3">
                    <h3 className="font-semibold text-on-surface flex items-center gap-2">
                      <span className="material-symbols-outlined text-primary text-lg">psychology</span>
                      Required Skills
                    </h3>
                    <div className="bg-surface-container-low p-4 rounded-xl">
                      {mustHaves.length > 0 && (
                        <div className="mb-4">
                          <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2 block">Must Have</span>
                          <div className="flex flex-wrap gap-2">
                            {mustHaves.map((skill, idx) => (
                              <span key={idx} className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 text-xs font-medium border border-rose-200">{skill}</span>
                            ))}
                          </div>
                        </div>
                      )}
                      {niceToHaves.length > 0 && (
                        <div>
                          <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2 block">Nice to Have</span>
                          <div className="flex flex-wrap gap-2">
                            {niceToHaves.map((skill, idx) => (
                              <span key={idx} className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-medium border border-blue-200">{skill}</span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </section>
                )}

                {/* Hiring Team */}
                {hiringTeam.length > 0 && (
                  <section className="space-y-3">
                    <h3 className="font-semibold text-on-surface flex items-center gap-2">
                      <span className="material-symbols-outlined text-primary text-lg">people</span>
                      Hiring Team
                    </h3>
                    <div className="bg-surface-container-low p-4 rounded-xl space-y-3">
                      {hiringTeam.map((member, idx) => (
                        <div key={idx} className="flex items-start gap-3 p-3 rounded-lg bg-surface-container-lowest border border-surface-container-high">
                          <span className="w-8 h-8 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center shrink-0 text-sm font-bold">{idx + 1}</span>
                          <div className="flex-1">
                            <p className="font-medium text-on-surface">{member.name}</p>
                            {member.role && <p className="text-xs text-on-surface-variant">{member.role}</p>}
                            {member.email && <p className="text-xs text-on-surface-variant/70">{member.email}</p>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Interview Stages */}
                {stages.length > 0 && (
                  <section className="space-y-3">
                    <h3 className="font-semibold text-on-surface flex items-center gap-2">
                      <span className="material-symbols-outlined text-primary text-lg">view_kanban</span>
                      Interview Pipeline ({stages.length} stages)
                    </h3>
                    <div className="bg-surface-container-low p-4 rounded-xl space-y-2">
                      {stages.map((stage, idx) => (
                        <div key={idx} className="flex items-center gap-3 p-3 rounded-lg bg-surface-container-lowest border border-surface-container-high">
                          <span className="w-8 h-8 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center font-bold text-sm shrink-0">{idx + 1}</span>
                          <div className="flex-1">
                            <p className="font-medium text-on-surface">{stage.name}</p>
                            <p className="text-xs text-on-surface-variant">
                              {stage.type} • {stage.duration_minutes != null ? stage.duration_minutes + ' min' : 'N/A'} • {stage.interviewer_email || 'Unassigned'}
                            </p>
                            {stage.description && <p className="text-xs text-on-surface-variant mt-1">{stage.description}</p>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Screening Questions */}
                {questions.length > 0 && (
                  <section className="space-y-3">
                    <h3 className="font-semibold text-on-surface flex items-center gap-2">
                      <span className="material-symbols-outlined text-primary text-lg">quiz</span>
                      Screening Questions ({questions.length})
                    </h3>
                    <div className="bg-surface-container-low p-4 rounded-xl space-y-3">
                      {questions.map((q, idx) => (
                        <div key={idx} className="p-3 rounded-lg bg-surface-container-lowest border border-surface-container-high">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1">
                              <p className="font-medium text-on-surface">{idx + 1}. {q.question}</p>
                              <div className="flex flex-wrap gap-1.5 mt-1.5">
                                <span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container text-xs font-bold">{q.type}</span>
                                {q.required && <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-xs font-bold">Required</span>}
                                {q.min_score && <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-xs font-bold">Min: {q.min_score}</span>}
                                {q.knockout_answer && <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-xs font-bold">Knockout: {q.knockout_answer}</span>}
                              </div>
                            </div>
                          </div>
                          {q.options && q.options.length > 0 && (
                            <p className="text-xs text-on-surface-variant mt-2">Options: {q.options.join(', ')}</p>
                          )}
                          {q.evaluation_guidance && (
                            <p className="text-xs text-on-surface-variant mt-1 italic">Guidance: {q.evaluation_guidance}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Status History */}
                {(j.status_history || []).length > 0 && (
                  <section className="space-y-3">
                    <h3 className="font-semibold text-on-surface flex items-center gap-2">
                      <span className="material-symbols-outlined text-primary text-lg">history</span>
                      Status History ({j.status_history.length})
                    </h3>
                    <div className="bg-surface-container-low p-4 rounded-xl space-y-2">
                      {j.status_history.map((entry, idx) => (
                        <div key={idx} className="flex gap-3 p-2 rounded-lg bg-surface-container-lowest border border-surface-container-high">
                          <span className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center shrink-0">
                            <span className="material-symbols-outlined text-base text-primary">flag</span>
                          </span>
                          <div>
                            <p className={`text-xs font-bold text-primary capitalize`}>{entry.status}</p>
                            <p className="text-[11px] text-on-surface-variant">
                              {formatDate(entry.changed_at)} · {entry.changed_by || 'System'}
                            </p>
                            {entry.note && <p className="text-[11px] text-on-surface-variant mt-0.5">{entry.note}</p>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* AI Screening Configuration */}
                {(j.ai_screening_enabled != null || j.ai_required_skills != null) && (
                  <section className="space-y-3">
                    <h3 className="font-semibold text-on-surface flex items-center gap-2">
                      <span className="material-symbols-outlined text-primary text-lg">psychology_alt</span>
                      AI Screening Configuration
                    </h3>
                    <div className="bg-surface-container-low p-4 rounded-xl space-y-2">
                      <div className="flex items-center justify-between text-sm border-b border-surface-container-high pb-2">
                        <span className="text-on-surface-variant">AI Screening Enabled</span>
                        <span className={`font-medium ${j.ai_screening_enabled ? 'text-emerald-700' : 'text-rose-600'}`}>
                          {j.ai_screening_enabled ? 'Enabled' : 'Disabled'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-sm border-b border-surface-container-high pb-2">
                        <span className="text-on-surface-variant">Required Skills</span>
                        <span className={`font-medium ${j.ai_required_skills ? 'text-emerald-700' : 'text-rose-600'}`}>
                          {j.ai_required_skills ? 'Enabled' : 'Disabled'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-sm border-b border-surface-container-high pb-2">
                        <span className="text-on-surface-variant">Experience Relevance</span>
                        <span className={`font-medium ${j.ai_experience_relevance ? 'text-emerald-700' : 'text-rose-600'}`}>
                          {j.ai_experience_relevance ? 'Enabled' : 'Disabled'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-sm border-b border-surface-container-high pb-2">
                        <span className="text-on-surface-variant">Education Relevance</span>
                        <span className={`font-medium ${j.ai_education_relevance ? 'text-emerald-700' : 'text-rose-600'}`}>
                          {j.ai_education_relevance ? 'Enabled' : 'Disabled'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-sm border-b border-surface-container-high pb-2">
                        <span className="text-on-surface-variant">Project Relevance</span>
                        <span className={`font-medium ${j.ai_project_relevance ? 'text-emerald-700' : 'text-rose-600'}`}>
                          {j.ai_project_relevance ? 'Enabled' : 'Disabled'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-sm border-b border-surface-container-high pb-2">
                        <span className="text-on-surface-variant">Missing Qualifications</span>
                        <span className={`font-medium ${j.ai_missing_qualifications ? 'text-emerald-700' : 'text-rose-600'}`}>
                          {j.ai_missing_qualifications ? 'Enabled' : 'Disabled'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-on-surface-variant">Evidence Summaries</span>
                        <span className={`font-medium ${j.ai_evidence_summaries ? 'text-emerald-700' : 'text-rose-600'}`}>
                          {j.ai_evidence_summaries ? 'Enabled' : 'Disabled'}
                        </span>
                      </div>
                    </div>
                  </section>
                )}

                {/* Match Score Configuration */}
                <section className="space-y-3">
                  <h3 className="font-semibold text-on-surface flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-lg">scoreboard</span>
                    Match Score Configuration
                  </h3>
                  <div className="bg-surface-container-low p-4 rounded-xl grid grid-cols-3 gap-3 border border-surface-container-high">
                    <div className="p-3 rounded-lg bg-surface-container-lowest text-center border border-surface-container-high">
                      <p className="font-headline-md text-2xl font-bold text-primary">{j.match_required_weight}</p>
                      <p className="text-xs text-on-surface-variant">Required Weight</p>
                    </div>
                    <div className="p-3 rounded-lg bg-surface-container-lowest text-center border border-surface-container-high">
                      <p className="font-headline-md text-2xl font-bold text-primary">{j.match_preferred_weight}</p>
                      <p className="text-xs text-on-surface-variant">Preferred Weight</p>
                    </div>
                    <div className="p-3 rounded-lg bg-surface-container-lowest text-center border border-surface-container-high">
                      <p className="font-headline-md text-2xl font-bold text-primary">{j.match_supporting_weight}</p>
                      <p className="text-xs text-on-surface-variant">Supporting Weight</p>
                    </div>
                  </div>
                </section>
              </div>

              {/* Sidebar - 1/3 width */}
              <div className="lg:col-span-1 space-y-4 sticky top-0 z-10">
                {/* Quick Stats */}
                <div className="bg-surface-container-low p-4 rounded-xl border border-surface-container-high space-y-3">
                  <h4 className="font-semibold text-on-surface flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-lg">analytics</span>
                    Quick Stats
                  </h4>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 rounded-lg bg-surface-container-lowest text-center">
                      <p className="font-headline-md text-2xl font-bold text-primary">{j.applicant_count ?? 0}</p>
                      <p className="text-xs text-on-surface-variant">Applicants</p>
                    </div>
                    <div className="p-3 rounded-lg bg-surface-container-lowest text-center">
                      <p className="font-headline-md text-2xl font-bold text-primary">{stages.length}</p>
                      <p className="text-xs text-on-surface-variant">Stages</p>
                    </div>
                    <div className="p-3 rounded-lg bg-surface-container-lowest text-center">
                      <p className="font-headline-md text-2xl font-bold text-primary">{questions.length}</p>
                      <p className="text-xs text-on-surface-variant">Questions</p>
                    </div>
                    <div className="p-3 rounded-lg bg-surface-container-lowest text-center">
                      <p className="font-headline-md text-2xl font-bold text-primary">{mustHaves.length + niceToHaves.length}</p>
                      <p className="text-xs text-on-surface-variant">Total Skills</p>
                    </div>
                  </div>
                </div>

                {/* Compensation */}
                <div className="bg-surface-container-low p-4 rounded-xl border border-surface-container-high space-y-2">
                  <h4 className="font-semibold text-on-surface flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-lg">payments</span>
                    Compensation
                  </h4>
                  <div className="text-sm">
                    <p className="text-on-surface-variant">Range</p>
                    <p className="font-bold text-on-surface">{j.salary_display || j.salary_range || 'Not disclosed'}</p>
                    {j.compensation_disclosed != null && <p className="text-xs text-on-surface-variant">Disclosed: {String(j.compensation_disclosed)}</p>}
                    {j.salary_min != null && <p className="text-xs text-on-surface-variant">Min: {j.salary_min} {j.salary_currency}</p>}
                    {j.salary_max != null && <p className="text-xs text-on-surface-variant">Max: {j.salary_max} {j.salary_currency}</p>}
                    {j.salary_currency && <p className="text-xs text-on-surface-variant">Currency: {j.salary_currency}</p>}
                    {j.salary_period && <p className="text-xs text-on-surface-variant">Period: {j.salary_period}</p>}
                    {j.equity_offered && <p className="text-xs text-emerald-700">Equity offered</p>}
                    {j.bonus_structure && <p className="text-xs text-on-surface-variant">Bonus: {j.bonus_structure}</p>}
                  </div>
                </div>

                {/* Location Details */}
                <div className="bg-surface-container-low p-4 rounded-xl border border-surface-container-high space-y-2">
                  <h4 className="font-semibold text-on-surface flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-lg">distance</span>
                    Location
                  </h4>
                  <div className="text-sm">
                    <p className="font-medium text-on-surface">{j.location}</p>
                    <p className="text-xs text-on-surface-variant">{j.work_arrangement}</p>
                    {j.location_source && <p className="text-xs text-on-surface-variant/70">Source: {j.location_source}</p>}
                    {j.timezone && <p className="text-xs text-on-surface-variant">Timezone: {j.timezone}</p>}
                    {j.travel_requirements && <p className="text-xs text-on-surface-variant">Travel: {j.travel_requirements}</p>}
                  </div>
                </div>

                {/* Company Verification */}
                <div className="bg-surface-container-low p-4 rounded-xl border border-surface-container-high space-y-2">
                  <h4 className="font-semibold text-on-surface flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-lg">verified</span>
                    Company Verification
                  </h4>
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${j.company_verified ? 'bg-emerald-100' : 'bg-rose-50'}`}>
                      <span className="material-symbols-outlined text-lg {j.company_verified ? 'text-emerald-700' : 'text-rose-600'}">{j.company_verified ? 'verified' : 'warning'}</span>
                    </div>
                    <div>
                      <p className="font-medium text-on-surface">{j.company_verified ? 'Verified' : 'Not Verified'}</p>
                      <p className="text-xs text-on-surface-variant">{j.company_verified ? 'Company identity confirmed' : 'Company identity not yet confirmed'}</p>
                    </div>
                  </div>
                  {j.industry && <p className="text-xs text-on-surface-variant">Industry: {j.industry}</p>}
                  {j.company_size && <p className="text-xs text-on-surface-variant">Size: {j.company_size}</p>}
                  {j.employer_name && <p className="text-xs text-on-surface-variant">Employer: {j.employer_name}</p>}
                  {j.employer_id && <p className="text-xs text-on-surface-variant">Employer ID: {j.employer_id}</p>}
                </div>

                {/* Meta Info */}
                <div className="bg-surface-container-low p-4 rounded-xl border border-surface-container-high space-y-2">
                  <h4 className="font-semibold text-on-surface flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-lg">info</span>
                    Requisition Info
                  </h4>
                  <div className="text-xs text-on-surface-variant space-y-1">
                    <p>ID: <span className="font-mono text-on-surface">{j.id}</span></p>
                    <p>Created: {formatDate(j.created_at)}</p>
                    <p>Updated: {formatDate(j.updated_at)}</p>
                    {j.published_at && <p>Published: {formatDate(j.published_at)}</p>}
                    {j.closed_at && <p>Closed: {formatDate(j.closed_at)}</p>}
                    {j.application_deadline && <p>Application Deadline: {formatDate(j.application_deadline)}</p>}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="p-4 sm:p-6 border-t border-surface-container-high bg-surface-container-low/50 flex flex-wrap items-center justify-end gap-3 shrink-0">
            <button
              onClick={() => setDetailJob(null)}
              className="px-4 py-2.5 rounded-full text-xs font-semibold text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
            >
              Close
            </button>
            <button
              onClick={() => onNavigate('ats_pipeline')}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-secondary-container hover:bg-secondary-fixed-dim text-on-secondary-fixed text-xs font-bold transition-all shadow-[0_4px_16px_rgba(204,242,26,0.35)]"
            >
              <span className="material-symbols-outlined text-base">open_in_new</span>
              View Pipeline
            </button>
          </div>
        </div>
      </div>
    );
  };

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
                    onClick={() => loadJobDetail(job.id)}
                    className="p-1.5 rounded-lg hover:bg-surface-container text-primary"
                    title="View full details"
                  >
                    <span className="material-symbols-outlined text-lg">visibility</span>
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

      {/* Job Detail Modal */}
      <DetailModal />
    </div>
  );
}