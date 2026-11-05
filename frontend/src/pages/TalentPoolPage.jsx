import React, { useState, useEffect } from 'react';
import { talentAPI, usersAPI } from '../services/api';
import { useToast } from '../context/ToastContext';

export default function TalentPoolPage({ jobs = [], onNavigate }) {
  const { showError } = useToast();
  const [candidates, setCandidates] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState(null);
  const [search, setSearch] = useState('');
  const [invitedIds, setInvitedIds] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    usersAPI.seekers().then(res => setCandidates(res.data || [])).catch(err => { showError('Failed to load talent pool. Please try again.'); setCandidates([]); });
  }, []);

  const rankedCandidates = candidates.filter(c => {
    const name = (c.full_name || c.name || '').toLowerCase();
    const skills = Array.isArray(c.skills) ? c.skills : [];
    const q = search.toLowerCase();
    return name.includes(q) || skills.some(s => (s || '').toLowerCase().includes(q));
  });

  const selectedJob = jobs.find(j => j.id === selectedJobId) || null;

  useEffect(() => {
    if (!selectedJobId) {
      setCandidates([]);
      return;
    }
    setLoading(true);
    talentAPI.matchForJob(selectedJobId, { top_k: 20, min_score: 0 })
      .then(res => setCandidates(res.data || []))
      .catch(err => { showError('Failed to find matching candidates. Please try again.'); setCandidates([]); })
      .finally(() => setLoading(false));
  }, [selectedJobId, showError]);

  const handleInvite = (id) => {
    if (invitedIds.includes(id)) return;
    setInvitedIds([...invitedIds, id]);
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
            Verified Executive Talent Pool
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5">
            Ranked candidates matched to your active job postings.
          </p>
        </div>

        {/* Search */}
        <div className="flex items-center gap-2 p-1.5 bg-surface-container-lowest rounded-full border border-surface-container-high w-full sm:w-80 shadow-xs">
          <span className="material-symbols-outlined text-primary text-xl pl-2">search</span>
          <input
            type="text"
            placeholder="Search by skill or name..."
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
              <div className="font-headline-lg text-2xl font-bold text-primary">{rankedCandidates.length}</div>
              <span className="text-[11px] text-on-surface-variant mt-1 block">ordered by match score</span>
            </div>

            <div className="bg-surface-container-lowest rounded-2xl p-5 border border-surface-container-high/80 shadow-xs">
              <span className="font-label-caps text-[11px] uppercase font-bold text-on-surface-variant block mb-1">
                Top Match
              </span>
              <div className="font-headline-lg text-2xl font-bold text-primary">
                {rankedCandidates[0] ? Math.round(rankedCandidates[0].score || 0) : '—'}%
              </div>
              <span className="text-[11px] text-on-surface-variant mt-1 block">{rankedCandidates[0]?.full_name || '—'}</span>
            </div>
          </div>

          <div className="flex items-center justify-between mb-3">
            <span className="font-label-caps text-xs uppercase text-secondary font-bold tracking-widest">
              Ranked Candidates
            </span>
            <span className="text-xs text-on-surface-variant">{loading ? 'Loading matches...' : rankedCandidates.length + ' candidates found'}</span>
          </div>

          {/* Candidate Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {rankedCandidates.map(cand => {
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
                          src={
                            cand.avatar_url ||
                            `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(cand.email || cand.full_name || cand.candidate_id)}&radius=50&backgroundColor=b6e3f4,c0aede,d1d4e9`
                          }
                          alt={cand.full_name || cand.name}
                          onError={(e) => {
                            const name = cand.full_name || cand.name || 'User';
                            e.currentTarget.src = `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name[0] || 'U')}${encodeURIComponent(name.split(' ').pop()?.[0] || '')}&radius=50&backgroundColor=b6e3f4,c0aede,d1d4e9`;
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
                          {Math.round(score)}% Match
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
                  </div>

                  {/* Footer */}
                  <div className="pt-4 mt-4 border-t border-surface-container-low flex items-center justify-between">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-on-surface-variant block">Target Salary:</span>
                      <span className="text-xs font-bold text-primary">{cand.salary_expectation}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => onNavigate('messages')}
                        className="p-2 rounded-full hover:bg-surface-container text-on-surface-variant hover:text-primary transition-colors"
                        title="Send Direct Inquiry"
                      >
                        <span className="material-symbols-outlined text-lg">chat</span>
                      </button>
                      <button
                        onClick={() => handleInvite(cand.id)}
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
