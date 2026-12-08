import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import AdminLayout from './components/AdminLayout';
import JobApplyModal from './components/JobApplyModal';
import PostJobModal from './components/PostJobModal';
import LandingPage from './pages/public/LandingPage';
import AuthPage from './pages/auth/AuthPage';
import AuthCallbackPage from './pages/auth/AuthCallbackPage';
import OnboardingPage from './pages/Onboarding/OnboardingPage';
import ExploreJobsPage from './pages/jobs/ExploreJobsPage';
import SavedJobsPage from './pages/jobs/SavedJobsPage';
import MyApplicationsPage from './pages/candidate/MyApplicationsPage';
import CandidateDashboardPage from './pages/candidate/CandidateDashboardPage';
import ProfilePage from './pages/candidate/ProfilePage';
import EmployerDashboardPage from './pages/employer/EmployerDashboardPage';
import EmployerJobsPage from './pages/employer/EmployerJobsPage';
import EmployerTeamPage from './pages/employer/EmployerTeamPage';
import EmployerCompanyProfilePage from './pages/employer/EmployerCompanyProfilePage';
import AtsPipelinePage from './pages/employer/AtsPipelinePage';
import TalentPoolPage from './pages/employer/TalentPoolPage';
import DataRetentionPage from './pages/admin/DataRetentionPage';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import ScreeningReviewPage from './pages/employer/ScreeningReviewPage';
import MessagesPage from './pages/messages/MessagesPage';
import CandidateMessagesPage from './pages/candidate/CandidateMessagesPage';
import ApplicationsTrackerPage from './pages/candidate/ApplicationsTrackerPage';
import { ToastProvider } from './context/ToastContext';
import { authAPI, jobsAPI, applicationsAPI, savedJobsAPI } from './services/api';
import { DEFAULT_JOB_SEARCH, EMPTY_PAGINATION, buildJobSearchParams } from './utils/jobSearch';

function SaveTemplateModal({ job, onClose, onSave }) {
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setName(`${job?.title || 'Job'} template`);
  }, [job]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSave(name.trim());
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fadeIn">
      <div className="fixed inset-0 bg-primary/70" onClick={onClose} />
      <div className="relative z-51 bg-surface-container-lowest w-full max-w-md rounded-2xl border border-surface-container-high shadow-xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="bg-primary-container p-5 text-on-primary flex items-center justify-between">
          <h3 className="font-headline-sm text-base font-bold">Save as Template</h3>
          <button type="button" onClick={onClose} className="p-1 rounded-full hover:bg-surface-container-lowest/10">
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5">
          <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">Template Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl border text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none border-surface-container-high"
            autoFocus
            placeholder="e.g. Senior Engineer Template"
          />
          <p className="text-[11px] text-on-surface-variant mt-1">This template will be available for future requisitions.</p>
          <div className="flex justify-end gap-2 mt-5">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-full border border-surface-container-high text-xs font-bold text-on-surface-variant hover:bg-surface-container transition-colors disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="px-5 py-2.5 rounded-full bg-primary text-on-primary text-xs font-bold transition-all shadow-[0_4px_16px_rgba(204,242,26,0.35)] disabled:opacity-40"
            >
              {saving ? 'Saving...' : 'Save Template'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function homeForRole(role) {
  if (role === 'admin') return '/admin';
  if (role === 'employer') return '/employer/dashboard';
  return '/dashboard';
}

function ProtectedRoute({ children, requiredRole, redirectTo = '/auth' }) {
  const location = useLocation();
  const token = localStorage.getItem('jobify_token');
  const user = JSON.parse(localStorage.getItem('jobify_user') || 'null');
  
  if (!token || !user) {
    return <Navigate to={redirectTo} state={{ from: location }} replace />;
  }
  if (requiredRole && user.role !== requiredRole) {
    return <Navigate to={homeForRole(user.role)} replace />;
  }
  return children;
}

function PublicRoute({ children }) {
  const token = localStorage.getItem('jobify_token');
  const user = JSON.parse(localStorage.getItem('jobify_user') || 'null');
  if (token) {
    return <Navigate to={homeForRole(user?.role)} replace />;
  }
  return children;
}

export default function App() {
  const [currentRole, setRole] = useState('job_seeker');
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(() => !!localStorage.getItem('jobify_token'));
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [savedJobs, setSavedJobs] = useState([]);
  const [applyModalJob, setApplyModalJob] = useState(null);
  const [applyModalSession, setApplyModalSession] = useState(0);
  const [isPostJobOpen, setIsPostJobOpen] = useState(() => localStorage.getItem('jobify_post_job_open') === 'true');
  const [saveTemplateJob, setSaveTemplateJob] = useState(null);
  const [toastMessage, setToastMessage] = useState('');
  const [activeThreadId, setActiveThreadId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [searchCriteria, setSearchCriteria] = useState(DEFAULT_JOB_SEARCH);
  const [searchPagination, setSearchPagination] = useState(EMPTY_PAGINATION);

  const handleLogout = () => {
    localStorage.removeItem('jobify_token');
    localStorage.removeItem('jobify_user');
    setUser(null);
    setIsAuthenticated(false);
    setRole('job_seeker');
    setJobs([]);
    setApplications([]);
    setSavedJobs([]);
    showToast('Logged out successfully.');
  };

  // Persist Post Job modal open state
  useEffect(() => {
    localStorage.setItem('jobify_post_job_open', isPostJobOpen.toString());
  }, [isPostJobOpen]);

  // Detect Google OAuth callback on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("auth_callback") === "true") {
      // Handled by AuthCallbackPage route
    }
  }, []);

  // Guests still need real, published requisitions on the landing page.
  useEffect(() => {
    if (isAuthenticated) return;
    let cancelled = false;
    jobsAPI
      .search(buildJobSearchParams({ page: 1, page_size: 6 }))
      .then((res) => {
        if (cancelled) return;
        setJobs(res.data?.items || []);
        setSearchPagination(res.data?.pagination || EMPTY_PAGINATION);
      })
      .catch(() => {
        if (!cancelled) setJobs([]);
      });
    return () => { cancelled = true; };
  }, [isAuthenticated]);
  
  // Bootstrap authenticated user
  useEffect(() => {
    const bootstrap = async () => {
      const token = localStorage.getItem('jobify_token');
      const storedUser = localStorage.getItem('jobify_user');
      if (!token || !storedUser) return;
      try {
        const cached = JSON.parse(storedUser);
        setUser(cached);
        setIsAuthenticated(true);
        setRole(cached.role);

        const meRes = await authAPI.me();
        const userData = meRes.data;
        localStorage.setItem('jobify_user', JSON.stringify(userData));
        setUser(userData);
        setRole(userData.role);

        if (!userData.onboarding_complete) {
          // Will be redirected by ProtectedRoute
          return;
        }

        fetchDashboardData(userData.role);
      } catch (e) {
        localStorage.removeItem('jobify_token');
        localStorage.removeItem('jobify_user');
        setUser(null);
        setIsAuthenticated(false);
        setRole('job_seeker');
      }
    };
    bootstrap();
  }, []);

  // Handle logout from other tabs or api interceptors
  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key === 'jobify_token' && e.newValue === null) {
        setUser(null);
        setIsAuthenticated(false);
        setRole('job_seeker');
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Global logout function
  const logout = () => {
    localStorage.removeItem('jobify_token');
    localStorage.removeItem('jobify_user');
    setUser(null);
    setIsAuthenticated(false);
    setRole('job_seeker');
    window.location.href = '/auth';
  };

  // Expose logout globally for api interceptor
  useEffect(() => {
    window.__jobify_logout = logout;
    return () => { delete window.__jobify_logout; };
  }, [logout]);

  // Fetch all dashboard data from backend based on role
  const fetchDashboardData = async (role) => {
    // Admin screens load their own aggregates; the candidate/employer
    // dashboard feeds must not run (they would 403 for an admin).
    if (role === 'admin') {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      if (role === 'employer') {
        const jobsRes = await jobsAPI.myPostings();
        const employerJobs = jobsRes.data || [];
        const employerJobIds = employerJobs.map(j => j.id);
        const applicantCounts = {};
        for (const jobId of employerJobIds) {
          try {
            const appsRes = await applicationsAPI.byJob(jobId);
            applicantCounts[jobId] = (appsRes.data || []).length;
          } catch (e) {
            console.warn(`Failed to fetch applications for job ${jobId}`, e);
            applicantCounts[jobId] = 0;
          }
        }
        const jobsWithCounts = employerJobs.map(j => ({ ...j, applicant_count: applicantCounts[j.id] ?? 0 }));
        setJobs(jobsWithCounts);
        const allApps = [];
        for (const jobId of employerJobIds) {
          try {
            const appsRes = await applicationsAPI.byJob(jobId);
            allApps.push(...(appsRes.data || []));
          } catch (e) {
            console.warn(`Failed to fetch applications for job ${jobId}`, e);
          }
        }
        setApplications(allApps);
      } else {
        const jobsRes = await jobsAPI.search(buildJobSearchParams({ ...searchCriteria, page: 1, page_size: 50 }));
        setJobs(jobsRes.data?.items || []);
        setSearchPagination(jobsRes.data?.pagination || EMPTY_PAGINATION);
        const appsRes = await applicationsAPI.list();
        setApplications(appsRes.data || []);
        const savedRes = await savedJobsAPI.list();
        setSavedJobs(savedRes.data || []);
      }
    } catch (err) {
      console.error('Failed to fetch dashboard data:', err);
      showToast('Failed to load dashboard data from server.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSuccess = (userData) => {
    setUser(userData);
    setIsAuthenticated(true);
    setRole(userData.role);
    if (userData.redirectToOnboarding || !userData.onboarding_complete) {
      // Will be handled by ProtectedRoute
      return;
    }
    showToast(`Welcome ${userData.full_name}!`);
    fetchDashboardData(userData.role);
  };

  const handleJobCreated = async (jobData) => {
    const response = await jobsAPI.create(jobData);
    const newJob = response.data;
    setJobs([newJob, ...jobs]);
    showToast(`Requisition "${newJob.title}" ${newJob.status === 'draft' ? 'saved as a draft' : 'published successfully'}!`);
    localStorage.removeItem('jobify_post_job_open');
    return newJob;
  };

  const handleChangeJobStatus = async (jobId, nextStatus) => {
    const job = jobs.find(j => j.id === jobId);
    if (!job || job.status === nextStatus) return;
    try {
      setLoading(true);
      const response = await jobsAPI.updateStatus(jobId, { status: nextStatus });
      setJobs(jobs.map(j => j.id === jobId ? response.data : j));
      showToast(`Requisition "${job.title}" moved to ${nextStatus}.`);
    } catch (err) {
      const msg = err.response?.data?.detail || err.message || 'Status update failed.';
      showToast(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleDuplicateJob = async (jobId) => {
    try {
      setLoading(true);
      const response = await jobsAPI.duplicate(jobId, {});
      setJobs([response.data, ...jobs]);
      showToast(`Requisition duplicated as "${response.data.title}" (draft).`);
    } catch (err) {
      const msg = err.response?.data?.detail || err.message || 'Could not duplicate requisition.';
      showToast(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveTemplate = async (job) => {
    setSaveTemplateJob(job);
  };

  const handleSaveTemplateConfirm = async (name) => {
    if (!saveTemplateJob) return;
    try {
      setLoading(true);
      await jobsAPI.saveTemplate({ name, source_job_id: saveTemplateJob.id, description: saveTemplateJob.category });
      showToast(`Template "${name}" saved for future requisitions.`);
    } catch (err) {
      const msg = err.response?.data?.detail || err.message || 'Could not save template.';
      showToast(msg);
    } finally {
      setLoading(false);
      setSaveTemplateJob(null);
    }
  };

  const handleUpdateStatus = async (appId, newStatus) => {
    try {
      setLoading(true);
      const response = await applicationsAPI.updateStatus(appId, newStatus);
      setApplications(apps => apps.map(a => (a.id === appId ? response.data : a)));
      showToast(`Candidate status updated to ${newStatus}.`);
    } catch (err) {
      const msg = err.response?.data?.detail || err.message || 'Status update failed.';
      showToast(msg);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const handleApplicationUpdated = (updated) => {
    if (!updated?.id) return;
    setApplications(apps => apps.map(a => (a.id === updated.id ? { ...a, ...updated } : a)));
  };

  const handleRespondToInterview = async (appId, interviewId, payload) => {
    try {
      setLoading(true);
      const response = await applicationsAPI.respondToInterview(appId, interviewId, payload);
      handleApplicationUpdated(response.data);
      showToast('Your interview response was sent to the hiring team.');
    } catch (err) {
      const msg = err.response?.data?.detail || err.message || 'Could not send your response.';
      showToast(msg);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const handleWithdrawApplication = async (appId, reason) => {
    try {
      setLoading(true);
      const response = await applicationsAPI.withdraw(appId, reason);
      setApplications(apps => apps.map(a => (a.id === appId ? response.data : a)));
      showToast('Application withdrawn. Your record is retained for 12 months.');
    } catch (err) {
      const msg = err.response?.data?.detail || err.message || 'Withdraw failed.';
      showToast(msg);
    } finally {
      setLoading(false);
    }
  };

  const savedJobIds = savedJobs.map(s => s.job_id || s.id);

  const handleToggleSave = async (job) => {
    const jobId = job.id || job.job_id;
    const isSaved = savedJobIds.includes(jobId);
    try {
      if (isSaved) {
        await savedJobsAPI.remove(jobId);
        setSavedJobs(prev => prev.filter(s => (s.job_id || s.id) !== jobId));
        showToast(`Removed "${job.title}" from saved jobs.`);
      } else {
        const res = await savedJobsAPI.save(jobId);
        setSavedJobs(prev => [res.data || { id: jobId, job_id: jobId, ...job }, ...prev]);
        showToast(`Saved "${job.title}"!`);
      }
    } catch (err) {
      const detail = err.response?.data?.detail;
      showToast(typeof detail === 'string' ? detail : 'Could not update saved jobs.');
    }
  };

  const runJobSearch = async (updates = {}) => {
    const nextCriteria = { ...searchCriteria, ...updates };
    if (!Object.prototype.hasOwnProperty.call(updates, 'page')) nextCriteria.page = 1;
    setSearchCriteria(nextCriteria);
    setLoading(true);
    try {
      const response = await jobsAPI.search(buildJobSearchParams(nextCriteria));
      setJobs(response.data?.items || []);
      setSearchPagination(response.data?.pagination || EMPTY_PAGINATION);
    } catch (err) {
      const detail = err.response?.data?.detail;
      const msg = Array.isArray(detail)
        ? detail.map((d) => d?.msg || JSON.stringify(d)).join(', ')
        : typeof detail === 'object' && detail !== null
          ? detail.msg || JSON.stringify(detail)
          : detail || err.message || 'Job search failed.';
      showToast(msg);
    } finally {
      setLoading(false);
    }
  };

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3500);
  };

  const openApplyModal = (job) => {
    setApplyModalSession((value) => value + 1);
    setApplyModalJob(job);
  };

  const handleApplySuccess = (newApp) => {
    if (newApp) {
      setApplications((prev) => [newApp, ...prev]);
    }
    setApplyModalJob(null);
    showToast('Application submitted!');
  };

  const onNavigate = (tab) => {
    const routeMap = {
      'landing': '/',
      'explore': '/jobs',
      'saved_jobs': '/saved-jobs',
      'candidate_dashboard': '/dashboard',
      'my_applications': '/my-applications',
      'applications_tracker': '/applications',
      'employer_dashboard': '/employer/dashboard',
      'employer_jobs': '/employer/jobs',
      'employer_profile': '/employer/profile',
      'ats_pipeline': '/employer/ats',
      'talent_pool': '/employer/talent',
      'screening_review': '/employer/screening',
      'team': '/employer/team',
      'data_retention': '/employer/data-retention',
      'messages': currentRole === 'employer' ? '/employer/messages' : '/messages',
    };
    if (routeMap[tab]) {
      window.location.href = routeMap[tab];
    }
  };

  return (
    <ToastProvider>
      <div className="min-h-screen bg-background text-on-surface font-body-md selection:bg-secondary-container selection:text-on-secondary-fixed">
        <Navbar
          currentRole={currentRole}
          setRole={(role) => { setRole(role); }}
          activeTab={''}
          setActiveTab={() => {}}
          onOpenPostJob={() => setIsPostJobOpen(true)}
          applicationsCount={applications.length}
          savedJobsCount={savedJobs.length}
          unreadMessagesCount={1}
          user={user}
          isAuthenticated={isAuthenticated}
          onLogout={handleLogout}
        />

        <main className="w-full">
          <Routes>
            {/* Public routes */}
            <Route path="/auth" element={<PublicRoute><AuthPage onLoginSuccess={handleLoginSuccess} /></PublicRoute>} />
            <Route path="/auth/callback" element={<AuthCallbackPage onLoginSuccess={handleLoginSuccess} />} />
            <Route
              path="/"
              element={
                <LandingPage
                  jobs={jobs}
                  searchCriteria={searchCriteria}
                  totalJobs={searchPagination.total || jobs.length}
                  onSearch={(criteria) => {
                    runJobSearch(criteria);
                    onNavigate('explore');
                  }}
                  onNavigate={onNavigate}
                  onSelectJob={openApplyModal}
                  onApplyJob={openApplyModal}
                  onOpenApply={openApplyModal}
                />
              }
            />

            {/* Protected routes - Candidate */}
            <Route
              path="/onboarding"
              element={
                <ProtectedRoute requiredRole="job_seeker">
                  <OnboardingPage onComplete={handleLoginSuccess} />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute requiredRole="job_seeker">
                  <CandidateDashboardPage
                    jobs={jobs}
                    applications={applications}
                    savedJobs={savedJobs}
                    user={user}
                    onUserUpdate={(updatedUser) => {
                      setUser(updatedUser);
                      localStorage.setItem('jobify_user', JSON.stringify(updatedUser));
                    }}
                    onSelectJob={openApplyModal}
                    onOpenApply={openApplyModal}
                    onNavigate={onNavigate}
                    fetchDashboardData={fetchDashboardData}
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute requiredRole="job_seeker">
                  <ProfilePage
                    user={user}
                    onNavigate={onNavigate}
                    onUpdateUser={(updatedUser) => {
                      setUser(updatedUser);
                      localStorage.setItem('jobify_user', JSON.stringify(updatedUser));
                    }}
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/jobs"
              element={
                <ProtectedRoute requiredRole="job_seeker">
                  <ExploreJobsPage
                    jobs={jobs}
                    user={user}
                    savedJobIds={savedJobIds}
                    searchCriteria={searchCriteria}
                    setSearchCriteria={setSearchCriteria}
                    pagination={searchPagination}
                    searchPagination={searchPagination}
                    loading={loading}
                    onSearch={runJobSearch}
                    onToggleSave={handleToggleSave}
                    onApplyJob={openApplyModal}
                    onOpenApply={openApplyModal}
                    onNavigate={onNavigate}
                    fetchDashboardData={fetchDashboardData}
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/saved-jobs"
              element={
                <ProtectedRoute requiredRole="job_seeker">
                  <SavedJobsPage
                    savedJobs={savedJobs}
                    onNavigate={onNavigate}
                    fetchDashboardData={fetchDashboardData}
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/my-applications"
              element={
                <ProtectedRoute requiredRole="job_seeker">
                  <MyApplicationsPage
                    applications={applications}
                    onWithdraw={handleWithdrawApplication}
                    onNavigate={onNavigate}
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/applications"
              element={
                <ProtectedRoute requiredRole="job_seeker">
                  <ApplicationsTrackerPage
                    applications={applications}
                    onWithdraw={handleWithdrawApplication}
                    onNavigate={onNavigate}
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/messages"
              element={
                <ProtectedRoute requiredRole="job_seeker">
                  <CandidateMessagesPage
                    currentRole={currentRole}
                    applications={applications}
                    activeThreadId={activeThreadId}
                    setActiveThreadId={setActiveThreadId}
                    onNavigate={onNavigate}
                  />
                </ProtectedRoute>
              }
            />

            {/* Protected routes - Employer */}
            <Route
              path="/employer/dashboard"
              element={
                <ProtectedRoute requiredRole="employer">
                  <EmployerDashboardPage
                    jobs={jobs}
                    applications={applications}
                    onNavigate={onNavigate}
                    fetchDashboardData={fetchDashboardData}
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/employer/jobs"
              element={
                <ProtectedRoute requiredRole="employer">
                  <EmployerJobsPage
                    jobs={jobs}
                    onChangeJobStatus={handleChangeJobStatus}
                    onDuplicateJob={handleDuplicateJob}
                    onSaveTemplate={handleSaveTemplate}
                    onOpenPostJob={() => setIsPostJobOpen(true)}
                    onNavigate={onNavigate}
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/employer/profile"
              element={
                <ProtectedRoute requiredRole="employer">
                  <EmployerCompanyProfilePage onNavigate={onNavigate} />
                </ProtectedRoute>
              }
            />
            <Route
              path="/employer/ats"
              element={
                <ProtectedRoute requiredRole="employer">
                  <AtsPipelinePage
                    applications={applications}
                    jobs={jobs}
                    onUpdateStatus={handleUpdateStatus}
                    onApplicationUpdated={handleApplicationUpdated}
                    onNavigate={onNavigate}
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/employer/talent"
              element={
                <ProtectedRoute requiredRole="employer">
                  <TalentPoolPage jobs={jobs} onNavigate={onNavigate} />
                </ProtectedRoute>
              }
            />
            <Route
              path="/employer/screening"
              element={
                <ProtectedRoute requiredRole="employer">
                  <ScreeningReviewPage onNavigate={onNavigate} />
                </ProtectedRoute>
              }
            />
            <Route
              path="/employer/data-retention"
              element={
                <ProtectedRoute requiredRole="employer">
                  <DataRetentionPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/employer/team"
              element={
                <ProtectedRoute requiredRole="employer">
                  <EmployerTeamPage user={user} onNavigate={onNavigate} />
                </ProtectedRoute>
              }
            />
            <Route
              path="/employer/messages"
              element={
                <ProtectedRoute requiredRole="employer">
                  <MessagesPage
                    currentRole={currentRole}
                    applications={applications}
                    activeThreadId={activeThreadId}
                    setActiveThreadId={setActiveThreadId}
                    onNavigate={onNavigate}
                  />
                </ProtectedRoute>
              }
            />
            <Route
              element={
                <ProtectedRoute requiredRole="admin">
                  <AdminLayout user={user} onLogout={handleLogout} />
                </ProtectedRoute>
              }
            >
              <Route path="/admin" element={<AdminDashboardPage />} />
              <Route path="/admin/users" element={<AdminDashboardPage />} />
              <Route path="/admin/employers" element={<AdminDashboardPage />} />
              <Route path="/admin/health" element={<AdminDashboardPage />} />
              <Route path="/admin/audit" element={<AdminDashboardPage />} />
              <Route path="/admin/abuse" element={<AdminDashboardPage />} />
              <Route path="/admin/data-retention" element={<DataRetentionPage embedded />} />
            </Route>
          </Routes>
        </main>

        {/* Modals */}
        {isPostJobOpen && (
          <PostJobModal
            isOpen={isPostJobOpen}
            onClose={() => setIsPostJobOpen(false)}
            onJobCreated={handleJobCreated}
            user={user}
            isAuthenticated={isAuthenticated}
          />
        )}

        {saveTemplateJob && (
          <SaveTemplateModal
            job={saveTemplateJob}
            onClose={() => setSaveTemplateJob(null)}
            onSave={handleSaveTemplateConfirm}
          />
        )}

        {applyModalJob && (
          <JobApplyModal
            job={applyModalJob}
            session={applyModalSession}
            onClose={() => setApplyModalJob(null)}
            onApplySuccess={handleApplySuccess}
            user={user}
            isAuthenticated={isAuthenticated}
            savedJobIds={savedJobIds}
            onSaveJob={(jobId) => setSavedJobs(prev => [...prev, { job_id: jobId }])}
          />
        )}

        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 animate-slideUp bg-surface-container-highest text-on-surface px-4 py-3 rounded-xl shadow-lg border border-surface-container-high max-w-sm">
            {toastMessage}
          </div>
        )}
      </div>
    </ToastProvider>
  );
}