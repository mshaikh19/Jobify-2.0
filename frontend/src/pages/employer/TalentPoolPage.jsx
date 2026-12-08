import React, { useState, useEffect } from 'react';
import { talentAPI, messagesAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { getUserAvatarUrl } from '../../utils/avatar';
import CustomSelect from '../../components/CustomSelect';

export default function TalentPoolPage({ jobs = [], onNavigate }) {
  const { showError, showSuccess } = useToast();
  const { user: currentUser } = useAuth();
  const [candidates, setCandidates] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [selectedJobId, setSelectedJobId] = useState(null);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [seniorityFilter, setSeniorityFilter] = useState('');
  const [workArrangementFilter, setWorkArrangementFilter] = useState('');
  const [page, setPage] = useState(0);
  const pageSize = 20;
  const [feedbackByCandidate, setFeedbackByCandidate] = useState({});
  const [invitedIds, setInvitedIds] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({
    status: 'all',
    min_score: 0,
    max_score: 100,
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(0);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const rankedCandidates = candidates;

  const selectedJob = jobs.find(j => j.id === selectedJobId) || null;

  useEffect(() => {
    let active = true;
    if (!selectedJobId) {
      setCandidates([]);
      setTotalCount(0);
      setLoading(false);
      return () => {
        active = false;
      };
    }
    setLoading(true);
    talentAPI.matchForJob(selectedJobId, {
      top_k: pageSize,
      skip: page * pageSize,
      min_score: filters.min_score,
      max_score: filters.max_score,
      location: locationFilter.trim() || undefined,
      seniority: seniorityFilter || undefined,
      work_arrangement: workArrangementFilter || undefined,
      q: debouncedSearch || undefined,
    })
      .then(res => {
        if (active) {
          const rows = res.data || [];
          setCandidates(rows);
          const headerTotal = Number(res.headers?.['x-total-count']);
          setTotalCount(Number.isFinite(headerTotal) ? headerTotal : rows.length);
        }
      })
      .catch(err => {
        if (active) {
          showError(err.response?.data?.detail || 'Failed to find matching candidates. Please try again.');
          setCandidates([]);
          setTotalCount(0);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedJobId, debouncedSearch, locationFilter, seniorityFilter, workArrangementFilter, filters.min_score, filters.max_score, page, showError]);

  const handleFeedback = async (candidateId, rating) => {
    try {
      await talentAPI.submitFeedback({
        target_id: candidateId,
        target_type: 'candidate',
        job_id: selectedJobId,
        rating,
      });
      setFeedbackByCandidate(prev => ({ ...prev, [candidateId]: rating }));
      showSuccess('Match feedback recorded to help tune search quality.');
    } catch (err) {
      showError(err.response?.data?.detail || 'Could not save match feedback.');
    }
  };

  const handleInvite = async (cand) => {
    if (invitedIds.includes(cand.id)) return;
    try {
      const convRes = await messagesAPI.createConversation({
        participant_ids: [currentUser?.id, cand.id],
        participant_names: [currentUser?.full_name || 'You', cand.full_name || cand.name || 'Candidate'],
        participant_roles: ['employer', 'job_seeker'],
        company_name: currentUser?.company_name || selectedJob?.company_name,
        role_context: selectedJob?.title,
      });
      const convId = convRes.data?.id || convRes.data?._id;
      if (convId) {
        await messagesAPI.sendMessage(convId, {
          conversation_id: convId,
          sender_id: currentUser?.id,
          sender_name: currentUser?.full_name || 'You',
          sender_role: currentUser?.role || 'employer',
          text: `Hi ${cand.full_name || cand.name}, I'd like to invite you to discuss the ${selectedJob?.title} role at ${currentUser?.company_name || 'our company'}.`,
        });
      }
      setInvitedIds((prev) => (prev.includes(cand.id) ? prev : [...prev, cand.id]));
      showSuccess('Invitation sent');
    } catch (err) {
      showError(err?.response?.data?.detail || 'Could not send invitation.');
    }
  };

  const handleChat = async (cand) => {
    try {
      const convRes = await messagesAPI.createConversation({
        participant_ids: [currentUser?.id, cand.id],
        participant_names: [currentUser?.full_name || 'You', cand.full_name || cand.name || 'Candidate'],
        participant_roles: ['employer', 'job_seeker'],
        company_name: currentUser?.company_name || selectedJob?.company_name,
        role_context: selectedJob?.title,
      });
      const convId = convRes.data?.id || convRes.data?._id;
      const draft = `Hi ${cand.full_name || cand.name}, I'm reaching out regarding the ${selectedJob?.title} role at ${currentUser?.company_name || 'our company'}.`;
      const url = convId
        ? `/employer/messages?thread=${encodeURIComponent(convId)}&draft=${encodeURIComponent(draft)}`
        : '/employer/messages';
      window.location.href = url;
    } catch (err) {
      showError(err?.response?.data?.detail || 'Could not open conversation.');
    }
  };

  return (
    <div className="w-full pt-24 pb-16 bg-background min-h-screen px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-surface-container-high/60">
        <div>
          <span className="font-label-caps text-xs uppercase text-secondary font-bold tracking-widest">
            Talent Sourcing Directory
          </span>
          <h1 className="font-headline-lg text-2xl sm:text-3xl text-primary font-bold mt-1">
            Candidate Talent Pool
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5">
            Candidates ranked against the structured skills in your requisitions.
          </p>
        </div>

        {/* Search */}
        <div className="flex items-center gap-2 p-1.5 bg-surface-container-lowest rounded-full border border-surface-container-high w-full sm:w-80 shadow-xs">
          <span className="material-symbols-outlined text-primary text-xl pl-2">search</span>
          <input
            type="text"
            placeholder="Describe relevant skills or experience..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-transparent text-xs text-on-surface focus:outline-none font-medium"
          />
        </div>
      </div>

      {/* Job selector */}
      <div className="bg-surface-container-lowest rounded-2xl p-5 border border-surface-container-high/80 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <span className="font-label-caps text-[11px] uppercase font-bold text-on-surface-variant block">
            Select a Job Posting
          </span>
        </div>
        <div className="space-y-2">
          {jobs.map(job => (
            <button
              key={job.id}
              onClick={() => setSelectedJobId(job.id)}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border transition-colors text-left ${
                selectedJobId === job.id
                  ? 'bg-primary/10 border-primary text-primary'
                  : 'bg-surface-container-low border-surface-container-low text-on-surface-variant hover:border-primary/50 hover:bg-surface-container'
              }`}
            >
              <div>
                <h4 className="font-bold text-sm">{job.title}</h4>
                <p className="text-xs text-on-surface-variant">{job.company_name} • {job.location} • {job.job_type}</p>
              </div>
              <span className={`px-2 py-1 rounded-full text-[10px] font-bold ${
                selectedJobId === job.id
                  ? 'bg-primary text-secondary-container'
                  : 'bg-surface-container-low text-on-surface-variant'
              }`}>
                {selectedJobId === job.id ? 'Selected' : 'Select'}
              </span>
            </button>
          ))}
          {jobs.length === 0 && (
            <div className="text-xs text-on-surface-variant text-center py-4">
              No active job postings found. Post a job to see matched talent.
            </div>
          )}
        </div>
      </div>

      {selectedJob && (
        <>
          {/* Hard Filters */}
          <div className="bg-surface-container-lowest rounded-2xl p-4 border border-surface-container-high/80 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <input
              type="text"
              placeholder="Filter by location (e.g. Remote, Bangalore)"
              value={locationFilter}
              onChange={(e) => { setLocationFilter(e.target.value); setPage(0); }}
              className="px-3 py-2 rounded-xl bg-surface-container-low text-xs text-on-surface border border-surface-container-high focus:outline-none focus:border-primary lg:col-span-2"
            />
            <CustomSelect
              value={seniorityFilter}
              onChange={(next) => { setSeniorityFilter(next); setPage(0); }}
              options={[
                { value: '', label: 'All Seniority Levels' },
                { value: 'junior', label: 'Junior' },
                { value: 'mid', label: 'Mid-Level' },
                { value: 'senior', label: 'Senior' },
                { value: 'lead', label: 'Lead' },
                { value: 'executive', label: 'Executive' },
              ]}
              placeholder="All Seniority Levels"
              bordered
              dense
            />
            <CustomSelect
              value={workArrangementFilter}
              onChange={(next) => { setWorkArrangementFilter(next); setPage(0); }}
              options={[
                { value: '', label: 'All Work Arrangements' },
                { value: 'remote', label: 'Remote' },
                { value: 'hybrid', label: 'Hybrid' },
                { value: 'onsite', label: 'On-site' },
              ]}
              placeholder="All Work Arrangements"
              bordered
              dense
            />

            {/* Min/Max Score Range */}
            <div className="flex items-center gap-2 lg:col-span-2">
              <label className="text-[10px] font-medium text-on-surface-variant whitespace-nowrap">Min Score</label>
              <input
                type="number"
                min="0"
                max="100"
                value={filters.min_score}
                onChange={(e) => { setFilters(f => ({ ...f, min_score: Math.min(parseInt(e.target.value) || 0, f.max_score) })); setPage(0); }}
                className="w-20 px-2 py-1.5 rounded-lg bg-surface-container-low text-xs text-on-surface border border-surface-container-high focus:outline-none focus:border-primary"
              />
              <label className="text-[10px] font-medium text-on-surface-variant whitespace-nowrap">Max Score</label>
              <input
                type="number"
                min="0"
                max="100"
                value={filters.max_score}
                onChange={(e) => { setFilters(f => ({ ...f, max_score: Math.max(parseInt(e.target.value) || 100, f.min_score) })); setPage(0); }}
                className="w-20 px-2 py-1.5 rounded-lg bg-surface-container-low text-xs text-on-surface border border-surface-container-high focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* Match summary */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-surface-container-lowest rounded-2xl p-5 border border-surface-container-high/80 shadow-xs">
              <span className="font-label-caps text-[11px] uppercase font-bold text-on-surface-variant block mb-1">
                Selected Role
              </span>
              <div className="font-headline-lg text-2xl font-bold text-primary">{selectedJob.title}</div>
              <span className="text-[11px] text-on-surface-variant mt-1 block">{selectedJob.category}</span>
            </div>

            <div className="bg-surface-container-lowest rounded-2xl p-5 border border-surface-container-high/80 shadow-xs">
              <span className="font-label-caps text-[11px] uppercase font-bold text-on-surface-variant block mb-1">
                Candidates Ranked
              </span>
              <div className="font-headline-lg text-2xl font-bold text-primary">{totalCount}</div>
              <span className="text-[11px] text-on-surface-variant mt-1 block">
                {rankedCandidates[0]?.matching_mode === 'lexical_fallback'
                  ? 'ranked via keyword fallback (model unavailable)'
                  : 'ranked by semantic relevance'}
              </span>
            </div>

            <div className="bg-surface-container-lowest rounded-2xl p-5 border border-surface-container-high/80 shadow-xs">
              <span className="font-label-caps text-[11px] uppercase font-bold text-on-surface-variant block mb-1">
                Top Match
              </span>
              <div className="font-headline-lg text-2xl font-bold text-primary">
                {rankedCandidates[0] ? Math.round(rankedCandidates[0].score || 0) : '—'} / 100
              </div>
              <span className="text-[11px] text-on-surface-variant mt-1 block">ranking signal, not a hiring probability</span>
            </div>
          </div>

          <div className="flex items-center justify-between mb-3">
            <span className="font-label-caps text-xs uppercase text-secondary font-bold tracking-widest">
              Ranked Candidates
            </span>
            <span className="text-xs text-on-surface-variant inline-flex items-center gap-1.5">
              {loading ? (
                <>
                  <span className="material-symbols-outlined text-base animate-spin">progress_activity</span>
                  Loading matches…
                </>
              ) : (
                `${rankedCandidates.length} candidates found`
              )}
            </span>
          </div>

          {/* Candidate Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {loading && rankedCandidates.length === 0 ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={`skeleton-${i}`}
                  className="bg-surface-container-lowest rounded-2xl p-6 border border-surface-container-high/80 shadow-xs animate-pulse"
                >
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-xl bg-surface-container-high shrink-0" />
                      <div className="space-y-2">
                        <div className="h-4 w-32 rounded bg-surface-container-high" />
                        <div className="h-3 w-24 rounded bg-surface-container-high" />
                      </div>
                    </div>
                    <div className="h-6 w-14 rounded-full bg-surface-container-high" />
                  </div>
                  <div className="h-3 w-full rounded bg-surface-container-high mb-2" />
                  <div className="h-3 w-3/4 rounded bg-surface-container-high" />
                </div>
              ))
            ) : rankedCandidates.map(cand => {
              const isInvited = invitedIds.includes(cand.id);
              const skills = Array.isArray(cand.skills) ? cand.skills : [];
              const score = cand.score ?? 0;

              return (
                <div
                  key={cand.id}
                  className="bg-surface-container-lowest rounded-2xl p-6 border border-surface-container-high/80 shadow-xs hover:border-primary/30 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex items-center gap-3.5">
                       <img
                        src={getUserAvatarUrl({ ...cand, role: cand.role || "job_seeker" })}
                        alt={cand.full_name || cand.name}
                        crossOrigin="anonymous"
                        onError={(e) => {
                          e.currentTarget.src = getUserAvatarUrl({ ...cand, role: cand.role || "job_seeker", avatar_url: null });
                        }}
                        className="w-12 h-12 rounded-xl object-contain ring-2 ring-primary/10 shrink-0 bg-surface-container-low"
                      />
                        <div>
                          <h3 className="font-headline-sm text-base font-bold text-primary">{cand.full_name || cand.name}</h3>
                          <p className="text-xs text-on-surface-variant font-medium">{cand.title || cand.role || 'Job Seeker'}</p>
                          <span className="text-[11px] text-on-surface-variant/80 mt-0.5 block">
                            {cand.location || '—'} • {cand.experience || '—'}
                          </span>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className={`text-xs font-bold block ${
                          score >= 70 ? 'text-emerald-600' : score >= 40 ? 'text-amber-600' : 'text-rose-600'
                        }`}>
                          {Math.round(score)} / 100
                        </span>
                        <div className="w-full bg-surface-container-low h-1.5 rounded-full mt-1 overflow-hidden">
                          <div className={`bg-primary h-full rounded-full`} style={{ width: `${Math.min(score, 100)}%` }}></div>
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-on-surface-variant/90 mt-2 leading-relaxed">
                      {cand.bio || 'No bio provided.'}
                    </p>

                    {/* Skills tags */}
                    <div className="flex flex-wrap gap-1.5 mt-3">
                       {skills.map((skill, idx) => (
                        <span key={idx} className="px-2.5 py-0.5 rounded-md bg-surface-container-low text-[10px] font-semibold text-on-surface-variant">
                          {skill}
                        </span>
                      ))}
                    </div>
                    {Array.isArray(cand.match_reasons) && cand.match_reasons.length > 0 && (
                      <div className="mt-3">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant/70 block mb-1">
                          Why this match
                        </span>
                        <ul className="space-y-1 text-[11px] text-on-surface-variant">
                          {cand.match_reasons.map((reason) => (
                            <li key={reason} className="flex items-start gap-1.5">
                              <span className="material-symbols-outlined text-sm text-primary">check_circle</span>
                              <span>{reason}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {Array.isArray(cand.evidence) && cand.evidence.length > 0 && (
                      <div className="mt-2.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant/70 block mb-1">
                          Match evidence
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {cand.evidence.map((ev, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 rounded-md bg-primary/5 border border-primary/15 text-[10px] text-primary"
                              title={`${ev.source} — ${ev.detail}`}
                            >
                              {ev.label}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    {cand.uncertainty_note && (
                      <p className="mt-2 text-[10px] text-on-surface-variant/80 italic">
                        {cand.uncertainty_note}
                      </p>
                    )}
                  </div>

                  {/* Footer */}
                  <div className="pt-4 mt-4 border-t border-surface-container-low flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleFeedback(cand.id, 'relevant')}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition-colors ${
                          feedbackByCandidate[cand.id] === 'relevant'
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                            : 'bg-surface-container-low text-on-surface-variant border-surface-container-high hover:border-primary/40'
                        }`}
                      >
                        Relevant
                      </button>
                      <button
                        type="button"
                        onClick={() => handleFeedback(cand.id, 'not_relevant')}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition-colors ${
                          feedbackByCandidate[cand.id] === 'not_relevant'
                            ? 'bg-rose-100 text-rose-800 border-rose-300'
                            : 'bg-surface-container-low text-on-surface-variant border-surface-container-high hover:border-primary/40'
                        }`}
                      >
                        Not relevant
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleChat(cand)}
                        className="p-2 rounded-full hover:bg-surface-container text-on-surface-variant hover:text-primary transition-colors"
                        title="Send Direct Inquiry"
                      >
                        <span className="material-symbols-outlined text-lg">chat</span>
                      </button>
                      <button
                        onClick={() => handleInvite(cand)}
                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition-all ${
                          isInvited
                            ? 'bg-primary text-secondary-container'
                            : 'bg-secondary-container hover:bg-secondary-fixed-dim text-on-secondary-fixed shadow-xs'
                        }`}
                      >
                        <span className="material-symbols-outlined text-sm">
                          {isInvited ? 'check_circle' : 'mail'}
                        </span>
                        <span>{isInvited ? 'Invitation Sent' : 'Fast-Track Invite'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
            {!loading && rankedCandidates.length === 0 && (
              <div className="col-span-full text-center py-12">
                <p className="text-on-surface-variant text-sm">No matching candidates found for this role.</p>
              </div>
            )}
          </div>
          {totalCount > pageSize && (
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage(p => Math.max(0, p - 1))}
                className="px-4 py-1.5 rounded-full text-xs font-bold bg-surface-container-lowest border border-surface-container-high disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-xs text-on-surface-variant">
                Page {page + 1} of {Math.ceil(totalCount / pageSize)}
              </span>
              <button
                type="button"
                disabled={(page + 1) * pageSize >= totalCount}
                onClick={() => setPage(p => p + 1)}
                className="px-4 py-1.5 rounded-full text-xs font-bold bg-surface-container-lowest border border-surface-container-high disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}

      {!selectedJob && jobs.length > 0 && (
        <div className="text-center py-20 text-on-surface-variant text-sm">
          Select a job posting above to see ranked talent matches.
        </div>
      )}

    </div>
  );
}
