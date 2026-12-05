<<<<<<< HEAD
import React, { useEffect, useState } from "react";
import CustomSelect from '../../components/CustomSelect';
import { talentAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';

export default function ExploreJobsPage({
  jobs,
  user,
=======
import React, { useState } from 'react';
import CustomSelect from '../../components/CustomSelect';
import {
  CATEGORY_OPTIONS,
  JOB_TYPE_OPTIONS,
  LOCATION_OPTIONS,
  SALARY_OPTIONS,
  SENIORITY_OPTIONS,
  SORT_OPTIONS,
  WORK_ARRANGEMENT_OPTIONS,
  hasActiveFilters,
} from '../../utils/jobSearch';

const isClosed = (job) => {
  if (!job) return true;
  if (job.status === 'draft' || job.status === 'paused' || job.status === 'closed') return true;
  if (!job.application_deadline) return false;
  return new Date(job.application_deadline).getTime() < Date.now();
};

const formatDate = (value) => {
  if (!value) return 'No stated deadline';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'No stated deadline';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

const formatSalary = (job) => {
  if (job?.salary_display) return job.salary_display;
  if (job?.salary_range) return job.salary_range;
  return 'Not disclosed';
};

export default function ExploreJobsPage({
  jobs = [],
>>>>>>> origin/main
  savedJobIds = [],
  searchCriteria = {},
  pagination = {},
  loading = false,
  onSearch,
  onToggleSave,
  onApplyJob,
  onNavigate,
}) {
<<<<<<< HEAD
  const { showError, showSuccess } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedType, setSelectedType] = useState("all");
  const [selectedLocation, setSelectedLocation] = useState("all");
  const [minSalary, setMinSalary] = useState("0");
=======
  // Draft filters stay local until Search is submitted; the applied criteria
  // live in App so the landing hero and Explore always agree.
  const [draft, setDraft] = useState(searchCriteria);
>>>>>>> origin/main
  const [selectedJob, setSelectedJob] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [showRecommendations, setShowRecommendations] = useState(false);
  const [recommendedJobs, setRecommendedJobs] = useState([]);
  const [recommendationsLoading, setRecommendationsLoading] = useState(false);
  const [feedbackByJob, setFeedbackByJob] = useState({});

<<<<<<< HEAD
  const handleJobFeedback = async (jobId, rating) => {
    try {
      await talentAPI.submitFeedback({
        target_id: jobId,
        target_type: 'job',
        job_id: jobId,
        rating,
      });
      setFeedbackByJob((prev) => ({ ...prev, [jobId]: rating }));
      showSuccess('Feedback recorded.');
    } catch (error) {
      showError(error.response?.data?.detail || 'Could not record feedback.');
    }
  };

  useEffect(() => {
    if (!showRecommendations || user?.role !== 'job_seeker') return undefined;
    let active = true;
    setRecommendationsLoading(true);
    talentAPI.recommendedJobs({ top_k: 100 })
      .then((response) => {
        if (active) setRecommendedJobs(response.data || []);
      })
      .catch((error) => {
        if (active) {
          setRecommendedJobs([]);
          showError(error.response?.data?.detail || 'Could not load semantic job recommendations.');
        }
      })
      .finally(() => {
        if (active) setRecommendationsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showRecommendations, user?.id, user?.role, showError]);

  const jobsToDisplay = showRecommendations ? recommendedJobs : jobs;
  const filtered = jobsToDisplay.filter((job) => {
    const matchesSearch =
      !searchQuery ||
      job.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      job.company_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      job.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (job.tags &&
        job.tags.some((t) =>
          t.toLowerCase().includes(searchQuery.toLowerCase()),
        ));
=======
  // App remounts this page with a key derived from the applied criteria, so
  // `useState` always starts from the shared state without a sync effect.
  const setField = (key, value) => setDraft((prev) => ({ ...prev, [key]: value }));
>>>>>>> origin/main

  const submit = (event) => {
    if (event) event.preventDefault();
    // Any new filter/keyword starts from the first page of results.
    onSearch?.({ ...draft, page: 1 });
  };

  const reset = () => {
    const cleared = {
      q: '',
      location: 'all',
      category: 'all',
      job_type: 'all',
      work_arrangement: 'all',
      seniority: 'all',
      skills: '',
      experience_years: '',
      salary_min: '',
      sort: 'newest',
      page: 1,
    };
    setDraft(cleared);
    onSearch?.(cleared);
  };

  const goToPage = (page) => {
    onSearch?.({ page });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCopyLink = (job) => {
    setCopiedId(job.id);
    navigator.clipboard?.writeText(window.location.origin + '?job=' + job.id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const filtersActive = hasActiveFilters(searchCriteria);
  const total = pagination.total ?? jobs.length;

  return (
    <div className="w-full pt-20 pb-12 bg-background min-h-screen px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-6 animate-fadeIn">
      {/* Header */}
      <div>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container/20 text-on-secondary-container text-xs font-bold uppercase tracking-wider mb-2">
              <span className="material-symbols-outlined text-sm">hub</span>
              Live Requisition Marketplace
            </div>
            <h1 className="font-headline-lg text-2xl sm:text-3xl text-primary font-bold">
              Explore Job Requisitions
            </h1>
            <p className="font-body-md text-xs sm:text-sm text-on-surface-variant mt-0.5">
              Every role carries structured skills, screening questions and a configured hiring pipeline.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 w-full sm:w-auto">
            {onNavigate && (
              <button
                onClick={() => onNavigate('saved_jobs')}
                className="w-full sm:auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-surface-container-low hover:bg-surface-container text-xs font-bold text-primary transition-colors border border-surface-container-high"
              >
                <span className="material-symbols-outlined text-sm text-secondary">bookmark</span>
                <span>Saved Jobs ({savedJobIds.length})</span>
              </button>
            )}
<<<<<<< HEAD

            {user?.role === 'job_seeker' && (
              <button
                onClick={() => setShowRecommendations((current) => !current)}
                aria-pressed={showRecommendations}
                className={`w-full sm:auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition-colors border ${
                  showRecommendations
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-surface-container-low hover:bg-surface-container text-primary border-surface-container-high'
                }`}
              >
                <span className="material-symbols-outlined text-sm">auto_awesome</span>
                <span>{showRecommendations ? 'All Jobs' : 'For You'}</span>
              </button>
            )}

            <span className="w-full sm:auto px-3 py-1.5 rounded-full bg-secondary-container/20 text-on-secondary-container text-xs font-bold text-center">
              {recommendationsLoading ? 'Finding matches…' : `${filtered.length} ${showRecommendations ? 'Recommended Roles' : 'Active Positions'}`}
=======
            <span className="w-full sm:auto px-3 py-1.5 rounded-full bg-secondary-container/20 text-on-secondary-container text-xs font-bold text-center">
              {total} published role{total === 1 ? '' : 's'}
>>>>>>> origin/main
            </span>
          </div>
        </div>

        {/* Global keyword search */}
        <form
          onSubmit={submit}
          className="flex items-center gap-3 p-2 bg-surface-container-lowest rounded-2xl shadow-sm border border-surface-container-high"
        >
          <span className="material-symbols-outlined text-primary-container text-2xl pl-2">search</span>
          <input
            type="text"
            placeholder="Search by title, skill, company, location or requirement..."
            value={draft.q || ''}
            onChange={(e) => setField('q', e.target.value)}
            className="flex-1 bg-transparent text-sm text-on-surface focus:outline-none placeholder:text-outline font-medium"
          />
          {draft.q && (
            <button
              type="button"
              onClick={() => setField('q', '')}
              className="text-on-surface-variant hover:text-on-surface p-1 rounded-full"
            >
              <span className="material-symbols-outlined text-lg">close</span>
            </button>
          )}
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2 rounded-xl bg-primary text-secondary-container text-xs font-bold hover:bg-primary/90 disabled:opacity-60"
          >
            {loading ? 'Searching...' : 'Search'}
          </button>
        </form>
      </div>

      {/* Filter bar */}
      <form
        onSubmit={submit}
        className="bg-surface-container-lowest rounded-2xl p-4 sm:p-5 border border-surface-container-high/80 shadow-xs"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">Location</label>
            <CustomSelect value={draft.location} onChange={(v) => setField('location', v)} placeholder="Any location" options={LOCATION_OPTIONS} />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">Discipline</label>
            <CustomSelect value={draft.category} onChange={(v) => setField('category', v)} placeholder="All disciplines" options={CATEGORY_OPTIONS} />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">Employment type</label>
            <CustomSelect value={draft.job_type} onChange={(v) => setField('job_type', v)} placeholder="All types" options={JOB_TYPE_OPTIONS} />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">Work arrangement</label>
            <CustomSelect value={draft.work_arrangement} onChange={(v) => setField('work_arrangement', v)} placeholder="Any arrangement" options={WORK_ARRANGEMENT_OPTIONS} />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">Seniority</label>
            <CustomSelect value={draft.seniority} onChange={(v) => setField('seniority', v)} placeholder="All levels" options={SENIORITY_OPTIONS} />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">Skills (comma separated)</label>
            <input
              type="text"
              value={draft.skills || ''}
              onChange={(e) => setField('skills', e.target.value)}
              placeholder="e.g. Python, SQL, Figma"
              className="w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-surface-container-high text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">Years of experience</label>
            <input
              type="number"
              min="0"
              max="60"
              value={draft.experience_years ?? ''}
              onChange={(e) => setField('experience_years', e.target.value)}
              placeholder="Any"
              className="w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-surface-container-high text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">Minimum disclosed pay</label>
            <CustomSelect value={draft.salary_min} onChange={(v) => setField('salary_min', v)} placeholder="All ranges" options={SALARY_OPTIONS} />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 mt-4 pt-3 border-t border-surface-container-low">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider shrink-0">Sort:</span>
            <CustomSelect value={draft.sort} onChange={(v) => { setField('sort', v); onSearch?.({ sort: v }); }} options={SORT_OPTIONS} />
            {filtersActive && (
              <button type="button" onClick={reset} className="px-3 py-2 rounded-xl text-xs font-bold text-primary hover:bg-surface-container-low">
                Reset filters
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-primary text-secondary-container text-sm font-bold hover:bg-primary/90 disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-base">search</span>
            {loading ? 'Searching...' : 'Search Jobs'}
          </button>
        </div>
      </form>

      {/* Results */}
      <div className="space-y-4">
<<<<<<< HEAD
          {recommendationsLoading ? (
            <div className="bg-surface-container-lowest rounded-2xl p-12 text-center border border-surface-container-high shadow-xs">
              <span className="material-symbols-outlined text-3xl text-primary animate-pulse">auto_awesome</span>
              <p className="text-sm text-on-surface-variant mt-2">Finding roles relevant to your profile…</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-surface-container-lowest rounded-2xl p-12 text-center border border-surface-container-high shadow-xs">
              <span className="material-symbols-outlined text-4xl text-on-surface-variant mb-2">
                search_off
              </span>
              <h3 className="font-headline-sm text-lg font-bold text-primary">
                No Matching Positions Found
              </h3>
              <p className="text-xs text-on-surface-variant mt-1">
                Try resetting your search query or discipline filter.
              </p>
              <button
                onClick={() => {
                  setSelectedCategory("all");
                  setSelectedType("all");
                  setSelectedLocation("all");
                  setSearchQuery("");
                }}
                className="mt-4 px-5 py-2 rounded-full bg-primary-container text-on-primary text-xs font-bold"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            filtered.map((job) => {
              const isSaved = savedJobIds.includes(job.id);
              return (
                <div
                  key={job.id}
                  className="bg-surface-container-lowest rounded-2xl p-6 border border-surface-container-high/80 hover:border-primary/40 transition-all hover:shadow-md group"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    {/* Role Title & Details */}
                    <div className="flex items-start gap-4">
                      <img
                        src={
                          job.logo ||
                          `https://api.dicebear.com/7.x/jdentification/svg?seed=${encodeURIComponent(job.company_name || job.title)}&radius=50&backgroundColor=b6e3f4,c0aede,d1d4e9`
                        }
                        alt={job.company_name}
                        onError={(e) => {
                          e.currentTarget.src = `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(job.company_name || job.title)}&radius=50&backgroundColor=b6e3f4,c0aede,d1d4e9`;
                        }}
                        className="w-13 h-13 rounded-xl object-contain ring-1 ring-surface-container-high shrink-0 bg-surface-container-low"
                      />
                      <div>
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <h3
                            onClick={() => setSelectedJob(job)}
                            className="font-headline-sm text-base sm:text-lg font-bold text-primary group-hover:text-primary-container cursor-pointer transition-colors"
                          >
                            {job.title}
                          </h3>
                          <span className="px-2.5 py-0.5 rounded-full bg-secondary-container/20 text-on-secondary-container text-[11px] font-bold">
                            {job.job_type}
                          </span>
                          {showRecommendations && (
                            <span
                              className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-[11px] font-bold"
                              title="A ranking signal, not a probability of being hired"
                            >
                              Match score {Math.round(job.score || 0)} / 100
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-on-surface-variant font-medium">
                          {job.company_name} • {job.location} •{" "}
                          <span className="text-primary font-semibold">
                            {job.category}
                          </span>
                        </p>
                        {showRecommendations && job.match_reasons?.length > 0 && (
                          <p className="text-[11px] text-primary mt-2">
                            {job.match_reasons[0]}
                          </p>
                        )}
                        {showRecommendations && job.transferable_skills?.length > 0 && (
                          <p className="text-[10px] text-on-surface-variant mt-1">
                            Transferable: {job.transferable_skills.slice(0, 2).join('; ')}
                          </p>
                        )}
                        {showRecommendations && job.uncertainty_note && (
                          <p className="text-[10px] text-on-surface-variant/80 italic mt-1">
                            {job.uncertainty_note}
                          </p>
                        )}
                        {showRecommendations && (
                          <div className="flex items-center gap-1.5 mt-2">
                            <button
                              type="button"
                              onClick={() => handleJobFeedback(job.id, 'relevant')}
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                feedbackByJob[job.id] === 'relevant'
                                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                  : 'bg-surface-container-low text-on-surface-variant border-surface-container-high'
                              }`}
                            >
                              Relevant
                            </button>
                            <button
                              type="button"
                              onClick={() => handleJobFeedback(job.id, 'not_relevant')}
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                feedbackByJob[job.id] === 'not_relevant'
                                  ? 'bg-rose-100 text-rose-800 border-rose-300'
                                  : 'bg-surface-container-low text-on-surface-variant border-surface-container-high'
                              }`}
                            >
                              Not relevant
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Bookmark action */}
                    <div className="flex items-center gap-1 self-start sm:self-auto">
                      <button
                        onClick={() => handleCopyLink(job)}
                        title="Copy Job Link"
                        className="p-2 rounded-full text-on-surface-variant hover:text-primary hover:bg-surface-container transition-colors"
                      >
                        <span className="material-symbols-outlined text-lg">
                          {copiedId === job.id ? "check" : "share"}
                        </span>
                      </button>

                      <button
                        onClick={() => onToggleSave(job)}
                        title={
                          isSaved ? "Remove from Saved" : "Save Opportunity"
                        }
                        className={`p-2 rounded-full transition-colors cursor-pointer ${
                          isSaved
                            ? "bg-secondary-container text-on-secondary-fixed"
                            : "text-on-surface-variant hover:bg-surface-container hover:text-primary"
                        }`}
                      >
                        <span
                          className="material-symbols-outlined text-xl"
                          style={{
                            fontVariationSettings: isSaved
                              ? "'FILL' 1"
                              : "'FILL' 0",
                          }}
=======
        {jobs.length === 0 ? (
          <div className="bg-surface-container-lowest rounded-2xl p-12 text-center border border-surface-container-high shadow-xs">
            <span className="material-symbols-outlined text-4xl text-on-surface-variant mb-2">search_off</span>
            <h3 className="font-headline-sm text-lg font-bold text-primary">No Matching Requisitions Found</h3>
            <p className="text-xs text-on-surface-variant mt-1">
              Try a broader keyword or reset your filters — all searches run against published roles only.
            </p>
            {filtersActive && (
              <button onClick={reset} className="mt-4 px-5 py-2 rounded-full bg-primary-container text-on-primary text-xs font-bold">
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          jobs.map((job) => {
            const isSaved = savedJobIds.includes(job.id);
            const closed = isClosed(job);
            return (
              <div
                key={job.id}
                className="bg-surface-container-lowest rounded-2xl p-6 border border-surface-container-high/80 hover:border-primary/40 transition-all hover:shadow-md group"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <img
                      src={job.logo || `https://api.dicebear.com/7.x/jdentification/svg?seed=${encodeURIComponent(job.company_name || job.title)}&radius=50&backgroundColor=b6e3f4,c0aede,d1d4e9`}
                      alt={job.company_name}
                      onError={(e) => {
                        e.currentTarget.src = `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(job.company_name || job.title)}&radius=50&backgroundColor=b6e3f4,c0aede,d1d4e9`;
                      }}
                      className="w-13 h-13 rounded-xl object-contain ring-1 ring-surface-container-high shrink-0 bg-surface-container-low"
                    />
                    <div>
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <h3
                          onClick={() => setSelectedJob(job)}
                          className="font-headline-sm text-base sm:text-lg font-bold text-primary group-hover:text-primary-container cursor-pointer transition-colors"
>>>>>>> origin/main
                        >
                          {job.title}
                        </h3>
                        <span className="px-2.5 py-0.5 rounded-full bg-secondary-container/20 text-on-secondary-container text-[11px] font-bold">
                          {job.job_type}
                        </span>
                        {job.company_verified && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                            <span className="material-symbols-outlined text-[13px]">verified</span>
                            Verified employer
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-on-surface-variant font-medium">
                        {job.company_name} • {job.location} • {job.category}
                      </p>
                      <p className="text-[10px] text-on-surface-variant/70 mt-0.5">
                        Location: {job.location_source || 'Employer-provided'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 self-start sm:self-auto">
                    <button
                      onClick={() => handleCopyLink(job)}
                      title="Copy Job Link"
                      className="p-2 rounded-full text-on-surface-variant hover:text-primary hover:bg-surface-container transition-colors"
                    >
                      <span className="material-symbols-outlined text-lg">{copiedId === job.id ? 'check' : 'share'}</span>
                    </button>
                    <button
                      onClick={() => onToggleSave(job)}
                      title={isSaved ? 'Remove from Saved' : 'Save Opportunity'}
                      className={`p-2 rounded-full transition-colors ${isSaved ? 'bg-secondary-container text-on-secondary-fixed' : 'text-on-surface-variant hover:bg-surface-container hover:text-primary'}`}
                    >
                      <span className="material-symbols-outlined text-xl" style={{ fontVariationSettings: isSaved ? "'FILL' 1" : "'FILL' 0" }}>bookmark</span>
                    </button>
                  </div>
                </div>

                <p className="text-xs text-on-surface-variant/90 mt-3 leading-relaxed line-clamp-2">{job.description}</p>

                <div className="flex flex-wrap items-center gap-1.5 mt-3">
                  {(job.must_have_skills || []).slice(0, 6).map((skill) => (
                    <span key={skill} className="px-2.5 py-1 rounded-md bg-secondary-container/15 text-[11px] font-semibold text-on-secondary-container">
                      {skill}
                    </span>
                  ))}
                  {(job.tags || []).filter((tag) => !(job.must_have_skills || []).includes(tag)).slice(0, 4).map((tag, idx) => (
                    <span key={`${tag}-${idx}`} className="px-2.5 py-1 rounded-md bg-surface-container-low text-[11px] font-medium text-on-surface-variant">{tag}</span>
                  ))}
                </div>

                <div className="pt-4 mt-4 border-t border-surface-container-low flex items-center justify-between flex-wrap gap-3">
                  <div>
                    <span className="material-symbols-outlined text-secondary text-base align-middle mr-1">payments</span>
                    <span className="text-xs font-bold text-primary">{formatSalary(job)}</span>
                    <span className="text-[10px] text-on-surface-variant block mt-1">
                      Apply by {formatDate(job.application_deadline)} · {job.seniority || 'Mid level'} · {job.work_arrangement || 'On-site'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => setSelectedJob(job)} className="px-4 py-2 rounded-full text-xs font-bold text-on-surface-variant hover:text-primary hover:bg-surface-container transition-colors">
                      Role Brief
                    </button>
                    <button
                      onClick={() => onApplyJob(job)}
                      disabled={closed}
                      title={closed ? 'This requisition is not accepting applications' : 'Apply with screening questions'}
                      className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-secondary-container hover:bg-secondary-fixed-dim text-on-secondary-fixed text-xs font-bold transition-all shadow-[0_4px_16px_rgba(204,242,26,0.3)] disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <span>{closed ? 'Applications Closed' : 'Apply Now'}</span>
                      <span className="material-symbols-outlined text-sm">arrow_forward</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Pagination */}
      {(pagination.total_pages || 0) > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
          <button
            onClick={() => goToPage((pagination.page || 1) - 1)}
            disabled={!pagination.has_previous || loading}
            className="px-4 py-2 rounded-full border border-surface-container-high text-xs font-bold text-primary disabled:opacity-40"
          >
            ← Previous
          </button>
          {Array.from({ length: Math.min(pagination.total_pages, 7) }, (_, index) => {
            const page = pagination.total_pages <= 7 ? index + 1 : Math.max(1, Math.min(pagination.page + index - 3, pagination.total_pages - 6));
            return (
              <button
                key={page}
                onClick={() => goToPage(page)}
                className={`w-9 h-9 rounded-full text-xs font-bold ${page === pagination.page ? 'bg-primary text-secondary-container' : 'bg-surface-container-lowest border border-surface-container-high text-on-surface-variant hover:text-primary'}`}
              >
                {page}
              </button>
            );
          })}
          <button
            onClick={() => goToPage((pagination.page || 1) + 1)}
            disabled={!pagination.has_next || loading}
            className="px-4 py-2 rounded-full border border-surface-container-high text-xs font-bold text-primary disabled:opacity-40"
          >
            Next →
          </button>
          <span className="text-[11px] text-on-surface-variant ml-2">
            Page {pagination.page} of {pagination.total_pages} · {total} results
          </span>
        </div>
      )}

      {/* Role brief */}
      {selectedJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary/75 backdrop-blur-sm animate-fadeIn">
          <div className="bg-surface-container-lowest w-full max-w-2xl rounded-3xl shadow-2xl border border-surface-container-high overflow-hidden max-h-[85vh] flex flex-col">
            <div className="bg-primary-container p-6 text-on-primary flex items-center justify-between shrink-0">
              <div>
                <h2 className="font-headline-md text-lg font-bold text-on-primary">{selectedJob.title}</h2>
                <p className="text-xs text-on-primary-container">{selectedJob.company_name} • {selectedJob.location}</p>
              </div>
              <button onClick={() => setSelectedJob(null)} className="text-on-primary-container hover:text-on-primary p-1.5 rounded-full hover:bg-surface-container-lowest/10">
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs text-on-surface">
              <div className="p-4 rounded-xl bg-surface-container-low flex items-center justify-between gap-4 flex-wrap">
                <div>
                  <span className="text-[10px] uppercase font-bold text-on-surface-variant block">Compensation (employer-provided)</span>
                  <span className="text-base font-bold text-primary">{formatSalary(selectedJob)}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-on-surface-variant block">Application deadline</span>
                  <span className="text-sm font-bold text-primary">{formatDate(selectedJob.application_deadline)}</span>
                </div>
                <span className="px-3 py-1 rounded-full bg-secondary-container/20 text-on-secondary-container font-bold">
                  {selectedJob.job_type} · {selectedJob.work_arrangement || 'On-site'}
                </span>
              </div>
              <div className="flex flex-wrap gap-2 text-[11px]">
                {selectedJob.company_verified ? (
                  <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold">Company verification confirmed</span>
                ) : (
                  <span className="px-2.5 py-1 rounded-full bg-surface-container text-on-surface-variant font-bold">Company verification not confirmed</span>
                )}
                <span className="px-2.5 py-1 rounded-full bg-surface-container text-on-surface-variant">Location source: {selectedJob.location_source || 'Employer-provided'}</span>
                <span className="px-2.5 py-1 rounded-full bg-surface-container text-on-surface-variant">{selectedJob.seniority || 'Mid level'} · {selectedJob.min_experience_years ?? 0}+ years</span>
              </div>

              <div>
                <h4 className="font-bold uppercase tracking-wider text-on-surface-variant mb-1">About the Role</h4>
                <p className="leading-relaxed text-on-surface-variant whitespace-pre-wrap">{selectedJob.description}</p>
              </div>

              <div>
                <h4 className="font-bold uppercase tracking-wider text-on-surface-variant mb-2">Must-have skills</h4>
                <div className="flex flex-wrap gap-1.5">
                  {(selectedJob.must_have_skills || []).map((skill) => (
                    <span key={skill} className="px-2.5 py-1 rounded-md bg-secondary-container/15 text-on-secondary-container font-semibold">{skill}</span>
                  ))}
                  {(selectedJob.must_have_skills || []).length === 0 && <span className="text-on-surface-variant">None specified</span>}
                </div>
              </div>

              {(selectedJob.nice_to_have_skills || []).length > 0 && (
                <div>
                  <h4 className="font-bold uppercase tracking-wider text-on-surface-variant mb-2">Nice-to-have skills</h4>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedJob.nice_to_have_skills.map((skill) => (
                      <span key={skill} className="px-2.5 py-1 rounded-md bg-surface-container text-on-surface-variant">{skill}</span>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <h4 className="font-bold uppercase tracking-wider text-on-surface-variant mb-2">Core requirements</h4>
                <ul className="space-y-2">
                  {(selectedJob.requirements || []).map((req, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-on-surface-variant">
                      <span className="material-symbols-outlined text-secondary text-base shrink-0 mt-0.5">check_circle</span>
                      <span>{req}</span>
                    </li>
                  ))}
                  {(selectedJob.requirements || []).length === 0 && <li className="text-on-surface-variant">None specified</li>}
                </ul>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <h4 className="font-bold uppercase tracking-wider text-on-surface-variant mb-2">Hiring pipeline ({(selectedJob.interview_stages || []).length} stages)</h4>
                  <ol className="space-y-1.5">
                    {(selectedJob.interview_stages || []).map((stage, idx) => (
                      <li key={stage.id || idx} className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-primary-container text-on-primary text-[10px] font-bold flex items-center justify-center shrink-0">{idx + 1}</span>
                        <span className="text-on-surface-variant">{stage.name}{stage.duration_minutes ? ` · ${stage.duration_minutes} min` : ''}</span>
                      </li>
                    ))}
                    {(selectedJob.interview_stages || []).length === 0 && <li className="text-on-surface-variant">Pipeline not configured</li>}
                  </ol>
                </div>
                <div>
                  <h4 className="font-bold uppercase tracking-wider text-on-surface-variant mb-2">Screening ({(selectedJob.screening_questions || []).length} questions)</h4>
                  <ul className="space-y-1.5">
                    {(selectedJob.screening_questions || []).map((question) => (
                      <li key={question.id} className="text-on-surface-variant flex items-start gap-1.5">
                        <span className="material-symbols-outlined text-base shrink-0">quiz</span>
                        <span>{question.question}{question.required ? ' *' : ''}</span>
                      </li>
                    ))}
                    {(selectedJob.screening_questions || []).length === 0 && <li className="text-on-surface-variant">No screening questions</li>}
                  </ul>
                </div>
              </div>
            </div>

            <div className="p-4 bg-surface-container-low border-t border-surface-container-high flex items-center justify-end gap-3 shrink-0">
              <button onClick={() => setSelectedJob(null)} className="px-4 py-2 rounded-full font-bold text-xs text-on-surface-variant hover:text-on-surface">Close</button>
              <button
                onClick={() => { const job = selectedJob; setSelectedJob(null); onApplyJob(job); }}
                disabled={isClosed(selectedJob)}
                className="px-6 py-2 rounded-full bg-secondary-container text-on-secondary-fixed font-bold text-xs disabled:opacity-50"
              >
                {isClosed(selectedJob) ? 'Applications Closed' : 'Apply to this Role'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
