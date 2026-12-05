import React, { useEffect, useState } from "react";
import CustomSelect from '../../components/CustomSelect';
import { talentAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';

export default function ExploreJobsPage({
  jobs,
  user,
  savedJobIds = [],
  onToggleSave,
  onApplyJob,
  onNavigate,
}) {
  const { showError, showSuccess } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedType, setSelectedType] = useState("all");
  const [selectedLocation, setSelectedLocation] = useState("all");
  const [minSalary, setMinSalary] = useState("0");
  const [selectedJob, setSelectedJob] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [showRecommendations, setShowRecommendations] = useState(false);
  const [recommendedJobs, setRecommendedJobs] = useState([]);
  const [recommendationsLoading, setRecommendationsLoading] = useState(false);
  const [feedbackByJob, setFeedbackByJob] = useState({});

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

    const matchesCategory =
      selectedCategory === "all" || job.category === selectedCategory;
    const matchesType = selectedType === "all" || job.job_type === selectedType;

    const matchesLocation =
      selectedLocation === "all" ||
      (selectedLocation === "remote" &&
        (job.job_type === "Remote" ||
          job.location.toLowerCase().includes("remote"))) ||
      job.location.toLowerCase().includes(selectedLocation.toLowerCase());

    const extractNum = (str) => {
      const match = (str || "").match(/\$(\d+)/);
      return match ? parseInt(match[1], 10) : 0;
    };
    const salaryNum = extractNum(job.salary_range);
    const matchesSalary =
      minSalary === "0" || salaryNum >= parseInt(minSalary, 10);

    return (
      matchesSearch &&
      matchesCategory &&
      matchesType &&
      matchesLocation &&
      matchesSalary
    );
  });

  const handleCopyLink = (job) => {
    setCopiedId(job.id);
    navigator.clipboard?.writeText(window.location.origin + "?job=" + job.id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  // Format salary for display in Indian Rupees (₹). Handles malformed DB values.
  const formatSalary = (salary) => {
    if (!salary) return "₹ Competitive";
    let cleaned = String(salary)
      .replace(/\\,/g, ",") // remove backslash before comma
      .replace(/\\\\/g, "") // remove any remaining backslashes
      .trim();

    // If already has ₹ symbol, return cleaned version
    if (cleaned.includes("₹")) {
      return cleaned || "₹ Competitive";
    }

    // Extract digits to check if there's a real number
    const digitsOnly = cleaned.replace(/[^0-9]/g, "");
    if (!digitsOnly || digitsOnly === "0") {
      return "₹ Competitive";
    }

    // Prepend ₹ if not present
    return "₹ " + cleaned;
  };

  return (
    <div className="w-full pt-20 pb-12 bg-background min-h-screen px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-6 animate-fadeIn">
      {/* Top Header & Search Bar */}
      <div>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container/20 text-on-secondary-container text-xs font-bold uppercase tracking-wider mb-2">
              <span className="material-symbols-outlined text-sm">hub</span>{" "}
              Live Executive Marketplace
            </div>
            <h1 className="font-headline-lg text-2xl sm:text-3xl text-primary font-bold">
              Explore Executive Roles
            </h1>
            <p className="font-body-md text-xs sm:text-sm text-on-surface-variant mt-0.5">
              Curated positions across top tier-1 enterprises, frontier AI labs,
              and high-growth engineering teams.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 w-full sm:w-auto">
            {onNavigate && (
              <button
                onClick={() => onNavigate("saved_jobs")}
                className="w-full sm:auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-surface-container-low hover:bg-surface-container text-xs font-bold text-primary transition-colors border border-surface-container-high"
              >
                <span className="material-symbols-outlined text-sm text-secondary">
                  bookmark
                </span>
                <span>Saved Jobs ({savedJobIds.length})</span>
              </button>
            )}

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
            </span>
          </div>
        </div>

        {/* Global Search Input */}
        <div className="flex items-center gap-3 p-2 bg-surface-container-lowest rounded-2xl shadow-sm border border-surface-container-high">
          <span className="material-symbols-outlined text-primary-container text-2xl pl-2">
            search
          </span>
          <input
            type="text"
            placeholder="Search by role title, technology stack (e.g. Go, Rust, React, AI), or company name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1 bg-transparent text-sm text-on-surface focus:outline-none placeholder:text-outline font-medium"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="text-on-surface-variant hover:text-on-surface p-1 rounded-full"
            >
              <span className="material-symbols-outlined text-lg">close</span>
            </button>
          )}
        </div>

        {/* Quick Location & Salary Bar */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mt-3 overflow-x-auto pb-1">
          <div className="flex items-center gap-1.5 text-xs flex-wrap">
            <span className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider pr-1 shrink-0">
              Metro:
            </span>
            {[
              { id: "all", label: "All Regions" },
              { id: "remote", label: "Remote Only" },
              { id: "san francisco", label: "San Francisco" },
              { id: "new york", label: "New York" },
              { id: "seattle", label: "Seattle" },
            ].map((loc) => (
              <button
                key={loc.id}
                onClick={() => setSelectedLocation(loc.id)}
                className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-colors shrink-0 ${
                  selectedLocation === loc.id
                    ? "bg-primary text-secondary-container shadow-xs"
                    : "bg-surface-container-low text-on-surface-variant hover:text-on-surface"
                }`}
              >
                {loc.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
            <span className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider hidden sm:inline">
              Min Comp:
            </span>
            <CustomSelect
              value={minSalary}
              onChange={setMinSalary}
              placeholder="All Ranges"
              options={[
                { value: '0', label: 'All Ranges' },
                { value: '180', label: '$180k+ / yr' },
                { value: '200', label: '$200k+ / yr' },
                { value: '250', label: '$250k+ / yr' },
              ]}
            />
          </div>
        </div>
      </div>

      {/* Horizontal Filter Bar */}
      <div className="bg-surface-container-lowest rounded-2xl p-4 sm:p-5 border border-surface-container-high/80 shadow-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">Role or Keyword</label>
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-surface-container-low border border-surface-container-high focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
              <span className="material-symbols-outlined text-on-surface-variant text-base">search</span>
              <input type="text" placeholder="e.g. Staff Distributed, AI Researcher" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="flex-1 bg-transparent text-sm text-on-surface focus:outline-none placeholder:text-outline" />
            </div>
          </div>
           <div>
             <label className="block text-[10px] font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">Location</label>
             <CustomSelect
               value={selectedLocation}
               onChange={setSelectedLocation}
               placeholder="Any Location (Global / Remote)"
               options={[
                 { value: 'all', label: 'Any Location (Global / Remote)' },
                 { value: 'remote', label: 'Remote Only' },
                 { value: 'san francisco', label: 'San Francisco' },
                 { value: 'new york', label: 'New York' },
                 { value: 'seattle', label: 'Seattle' },
               ]}
             />
           </div>
           <div>
             <label className="block text-[10px] font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">Category</label>
             <CustomSelect
               value={selectedCategory}
               onChange={setSelectedCategory}
               placeholder="All Disciplines"
               options={[
                 { value: 'all', label: 'All Disciplines' },
                 { value: 'Engineering & Tech', label: 'Engineering & Tech' },
                 { value: 'UI/UX Design', label: 'UI/UX Design' },
                 { value: 'Product Management', label: 'Product Management' },
                 { value: 'Data Science & AI', label: 'Data Science & AI' },
                 { value: 'Cybersecurity & Infra', label: 'Cybersecurity & Infra' },
                 { value: 'Marketing & Growth', label: 'Marketing & Growth' },
               ]}
             />
           </div>
           <div className="flex flex-col sm:flex-row items-end gap-2 sm:items-end sm:gap-2">
             <button onClick={() => {}} className="w-full sm:flex-1 inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-primary text-secondary-container text-sm font-bold shadow-xs hover:bg-primary/90 transition-colors cursor-pointer">
               <span className="material-symbols-outlined text-base">search</span>
               Search Jobs
             </button>
             {(selectedCategory !== "all" || selectedType !== "all" || selectedLocation !== "all" || minSalary !== "0" || searchQuery) && (
               <button onClick={() => { setSelectedCategory("all"); setSelectedType("all"); setSelectedLocation("all"); setMinSalary("0"); setSearchQuery(""); }} className="w-full sm:auto px-3 py-2.5 rounded-xl text-xs font-bold text-primary hover:bg-surface-container-low cursor-pointer">Reset</button>
             )}
           </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-surface-container-low">
          <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider shrink-0">Type:</span>
          {["all", "Full-Time", "Remote", "Contract", "Part-Time"].map((type) => (
            <button key={type} onClick={() => setSelectedType(type)} className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer shrink-0 ${selectedType === type ? "bg-secondary-container text-on-secondary-fixed shadow-xs" : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container"}`}>
              {type === "all" ? "All Types" : type}
            </button>
          ))}
           <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider shrink-0 ml-2">Min Comp:</span>
           <div className="w-full sm:w-28">
             <CustomSelect
               value={minSalary}
               onChange={setMinSalary}
               placeholder="All Ranges"
               options={[
                 { value: '0', label: 'All Ranges' },
                 { value: '180', label: '$180k+' },
                 { value: '200', label: '$200k+' },
                 { value: '250', label: '$250k+' },
               ]}
             />
           </div>
        </div>
      </div>

      {/* Job Cards Stream (full width) */}
      <div className="space-y-4">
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
                        >
                          bookmark
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Description Snippet */}
                  <p className="text-xs text-on-surface-variant/90 mt-3 leading-relaxed">
                    {job.description}
                  </p>

                  {/* Tech Stack Tags */}
                  <div className="flex flex-wrap items-center gap-1.5 mt-3">
                    {job.tags?.map((tag, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-md bg-surface-container-low text-[11px] font-medium text-on-surface-variant"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  {/* Footer: Salary + Actions */}
                  <div className="pt-4 mt-4 border-t border-surface-container-low flex items-center justify-between flex-wrap gap-3">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-secondary text-base">
                        payments
                      </span>
                      <span className="text-xs font-bold text-primary">
                        {formatSalary(job.salary_range)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setSelectedJob(job)}
                        className="px-4 py-2 rounded-full text-xs font-bold text-on-surface-variant hover:text-primary hover:bg-surface-container transition-colors cursor-pointer"
                      >
                        Role Brief
                      </button>
                      <button
                        onClick={() => onApplyJob(job)}
                        className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-secondary-container hover:bg-secondary-fixed-dim text-on-secondary-fixed font-label-md text-xs font-bold transition-all shadow-[0_4px_16px_rgba(204,242,26,0.3)] cursor-pointer"
                      >
                        <span>Fast-Track Apply</span>
                        <span className="material-symbols-outlined text-sm">
                          arrow_forward
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

      {/* Role Details Modal Drawer */}
      {selectedJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary/75 backdrop-blur-sm animate-fadeIn">
          <div className="bg-surface-container-lowest w-full max-w-2xl rounded-3xl shadow-2xl border border-surface-container-high overflow-hidden max-h-[85vh] flex flex-col">
            <div className="bg-primary-container p-6 text-on-primary flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <img
                  src={
                    selectedJob.logo ||
                    `https://api.dicebear.com/7.x/jdentification/svg?seed=${encodeURIComponent(selectedJob.company_name || selectedJob.title)}&radius=50&backgroundColor=b6e3f4,c0aede,d1d4e9`
                  }
                  alt={selectedJob.company_name}
                  onError={(e) => {
                    e.currentTarget.src = `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(selectedJob.company_name || selectedJob.title)}&radius=50&backgroundColor=b6e3f4,c0aede,d1d4e9`;
                  }}
                  className="w-12 h-12 rounded-xl object-contain ring-2 ring-secondary-container bg-surface-container-low"
                />
                <div>
                  <h2 className="font-headline-md text-lg font-bold text-on-primary">
                    {selectedJob.title}
                  </h2>
                  <p className="text-xs text-on-primary-container">
                    {selectedJob.company_name} • {selectedJob.location}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedJob(null)}
                className="text-on-primary-container hover:text-on-primary p-1.5 rounded-full hover:bg-surface-container-lowest/10 cursor-pointer"
              >
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs text-on-surface">
              <div className="p-4 rounded-xl bg-surface-container-low flex items-center justify-between">
                <div>
                  <span className="text-[10px] uppercase font-bold text-on-surface-variant block">
                    Disclosed Compensation
                  </span>
                  <span className="text-base font-bold text-primary">
                    {formatSalary(selectedJob.salary_range)}
                  </span>
                </div>
                <span className="px-3 py-1 rounded-full bg-secondary-container/20 text-on-secondary-container font-bold">
                  {selectedJob.job_type}
                </span>
              </div>

              <div>
                <h4 className="font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                  About the Role
                </h4>
                <p className="leading-relaxed text-on-surface-variant">
                  {selectedJob.description}
                </p>
              </div>

              <div>
                <h4 className="font-bold uppercase tracking-wider text-on-surface-variant mb-2">
                  Core Requirements & Competencies
                </h4>
                <ul className="space-y-2">
                  {selectedJob.requirements?.map((req, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-on-surface-variant"
                    >
                      <span className="material-symbols-outlined text-secondary text-base shrink-0 mt-0.5">
                        check_circle
                      </span>
                      <span>{req}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="p-4 bg-surface-container-low border-t border-surface-container-high flex items-center justify-end gap-3 shrink-0">
              <button
                onClick={() => setSelectedJob(null)}
                className="px-4 py-2 rounded-full font-bold text-xs text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                Close
              </button>
              <button
                onClick={() => {
                  const j = selectedJob;
                  setSelectedJob(null);
                  onApplyJob(j);
                }}
                className="px-6 py-2 rounded-full bg-secondary-container text-on-secondary-fixed font-bold text-xs shadow-sm hover:bg-secondary-fixed-dim cursor-pointer"
              >
                Apply to this Role
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
