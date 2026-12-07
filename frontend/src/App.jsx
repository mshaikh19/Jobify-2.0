import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import JobApplyModal from './components/JobApplyModal';
import PostJobModal from './components/PostJobModal';
import LandingPage from './pages/public/LandingPage';
import AuthPage from './pages/auth/AuthPage';
import AuthCallbackPage from './pages/auth/AuthCallbackPage';
import OnboardingPage from './pages/Onboarding/OnboardingPage';
import ExploreJobsPage from './pages/jobs/ExploreJobsPage';
import SavedJobsPage from './pages/jobs/SavedJobsPage';
import CareerSalaryPage from './pages/career/CareerSalaryPage';
import MyApplicationsPage from './pages/candidate/MyApplicationsPage';
import CandidateDashboardPage from './pages/candidate/CandidateDashboardPage';
import EmployerDashboardPage from './pages/employer/EmployerDashboardPage';
import EmployerJobsPage from './pages/employer/EmployerJobsPage';
import AtsPipelinePage from './pages/employer/AtsPipelinePage';
import TalentPoolPage from './pages/employer/TalentPoolPage';
import DataRetentionPage from './pages/admin/DataRetentionPage';
import ScreeningReviewPage from './pages/employer/ScreeningReviewPage';
import MessagesPage from './pages/messages/MessagesPage';
import CandidateMessagesPage from './pages/candidate/CandidateMessagesPage';
import ApplicationsTrackerPage from './pages/candidate/ApplicationsTrackerPage';
import SalaryIntelligencePage from './pages/career/SalaryIntelligencePage';
import { ToastProvider } from './context/ToastContext';
import { authAPI, jobsAPI, applicationsAPI, savedJobsAPI } from './services/api';
import { DEFAULT_JOB_SEARCH, EMPTY_PAGINATION, buildJobSearchParams } from './utils/jobSearch';

export default function App() {
  const [currentRole, setRole] = useState('job_seeker'); // 'job_seeker' | 'employer'
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(() => !!localStorage.getItem('jobify_token'));
  const [activeTab, setActiveTab] = useState(() => localStorage.getItem('jobify_active_tab') || 'landing');
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [savedJobs, setSavedJobs] = useState([]);
  const [applyModalJob, setApplyModalJob] = useState(null);
  const [applyModalSession, setApplyModalSession] = useState(0);
  const [isPostJobOpen, setIsPostJobOpen] = useState(() => localStorage.getItem('jobify_post_job_open') === 'true');

  // Persist Post Job modal open state
  useEffect(() => {
    localStorage.setItem('jobify_post_job_open', isPostJobOpen.toString());
  }, [isPostJobOpen]);
  const [toastMessage, setToastMessage] = useState('');
  const [activeThreadId, setActiveThreadId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [searchCriteria, setSearchCriteria] = useState(DEFAULT_JOB_SEARCH);
  const [searchPagination, setSearchPagination] = useState(EMPTY_PAGINATION);

  // Persist active tab
  useEffect(() => {
    localStorage.setItem('jobify_active_tab', activeTab);
  }, [activeTab]);

  // Detect Google OAuth callback on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("auth_callback") === "true") {
      setActiveTab("auth_callback");
    }
  }, [setActiveTab]);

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
          setActiveTab('onboarding');
          return;
        }

        const currentTab = localStorage.getItem('jobify_active_tab') || activeTab;
        if (currentTab === 'onboarding' || currentTab === 'auth' || currentTab === 'landing') {
          setActiveTab(userData.role === 'employer' ? 'employer_dashboard' : 'candidate_dashboard');
        }
        fetchDashboardData(userData.role);
      } catch (e) {
        localStorage.removeItem('jobify_token');
        localStorage.removeItem('jobify_user');
        setUser(null);
        setIsAuthenticated(false);
        setRole('job_seeker');
        setActiveTab('auth');
      }
    };
    bootstrap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch all dashboard data from backend based on role
  const fetchDashboardData = async (role) => {
    setLoading(true);
    try {
      if (role === 'employer') {
        // Fetch employer's own job postings
        const jobsRes = await jobsAPI.myPostings();
        const employerJobs = jobsRes.data || [];

        // Compute live applicant counts per job from applications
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

        // Attach dynamic applicant counts to each job object
        const jobsWithCounts = employerJobs.map(j => ({
          ...j,
          applicant_count: applicantCounts[j.id] ?? 0,
        }));

        setJobs(jobsWithCounts);

        // Flat list of all applications for the ATS pipeline / dashboard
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
        // Fetch published requisitions with the shared search contract.
        const jobsRes = await jobsAPI.search(
          buildJobSearchParams({ ...searchCriteria, page: 1, page_size: 50 }),
        );
        setJobs(jobsRes.data?.items || []);
        setSearchPagination(jobsRes.data?.pagination || EMPTY_PAGINATION);

        // Fetch seeker's own applications
        const appsRes = await applicationsAPI.list();
        setApplications(appsRes.data || []);

        // Fetch seeker's saved jobs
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

  const savedJobIds = savedJobs.map(s => s.job_id || s.id);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3500);
  };

  // A fresh key on every open guarantees the application form starts with
  // empty answers even when the same requisition is applied to again.
  const openApplyModal = (job) => {
    setApplyModalSession((value) => value + 1);
    setApplyModalJob(job);
  };

  // One search path for the landing hero and Explore. Filter changes reset to
  // page 1; pagination and sorting pass an explicit page.
  const runJobSearch = async (updates = {}, navigateToExplore = false) => {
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
    if (navigateToExplore) setActiveTab('explore');
  };

  const handleSearchFromLanding = (criteria) => {
    // A landing search starts a fresh query; advanced Explore filters from a
    // previous search must not silently narrow the new results.
    runJobSearch({ ...DEFAULT_JOB_SEARCH, ...criteria }, true);
  };

  const handleOpenMessage = (companyName) => {
    if (companyName && companyName.toLowerCase().includes('vercel')) {
      setActiveThreadId('thread-1');
    } else if (companyName && companyName.toLowerCase().includes('linear')) {
      setActiveThreadId('thread-2');
    } else if (companyName && companyName.toLowerCase().includes('cognition')) {
      setActiveThreadId('thread-3');
    } else if (companyName && companyName.toLowerCase().includes('stripe')) {
      setActiveThreadId('thread-4');
    }
    setActiveTab('messages');
  };

  const handleApplySuccess = async (newApp) => {
    // The modal already shows the success toast; this only keeps local state
    // in sync so the tracker and pipeline reflect the new application.
    setApplications((prev) => [newApp, ...prev]);
    if (currentRole === 'job_seeker') {
      try {
        const savedRes = await savedJobsAPI.list();
        setSavedJobs(savedRes.data || []);
      } catch {
        // Saved jobs are non-critical here; keep the submitted application.
      }
    }
  };

  const handleToggleSave = async (job) => {
    const isSaved = savedJobIds.includes(job.id);
    try {
      setLoading(true);
      if (isSaved) {
        await savedJobsAPI.remove(job.id);
        setSavedJobs(savedJobs.filter(s => (s.job_id || s.id) !== job.id));
        showToast('Removed from saved opportunities.');
      } else {
        const response = await savedJobsAPI.save(job.id);
        const newSaved = {
          id: response.data.id || `save-${Date.now()}`,
          user_id: response.data.user_id || user?.id,
          job_id: response.data.job_id || job.id,
          job_title: response.data.job_title || job.title,
          company_name: response.data.company_name || job.company_name,
          location: response.data.location || job.location,
          job_type: response.data.job_type || job.job_type,
          salary_range: response.data.salary_range || job.salary_range,
          created_at: response.data.created_at || new Date().toISOString()
        };
        setSavedJobs([newSaved, ...savedJobs]);
        showToast('Saved opportunity to your bookmarks!');
      }
    } catch (err) {
      const msg = err.response?.data?.detail || err.message || 'Save failed.';
      showToast(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleWithdrawApplication = async (appId, reason) => {
    try {
      setLoading(true);
      const response = await applicationsAPI.withdraw(appId, reason);
      // Withdrawal is retained, not deleted: replace the record so the
      // candidate still sees its history and one-year retention date.
      setApplications(apps =>
        apps.map(a => (a.id === appId ? response.data : a))
      );
      showToast('Application withdrawn. Your record is retained for 12 months.');
    } catch (err) {
      const msg = err.response?.data?.detail || err.message || 'Withdraw failed.';
      showToast(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleJobCreated = async (jobData) => {
    const response = await jobsAPI.create(jobData);
    const newJob = response.data;
    setJobs([newJob, ...jobs]);
    showToast(
      `Requisition "${newJob.title}" ${newJob.status === 'draft' ? 'saved as a draft' : 'published successfully'}!`,
    );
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
    const name = window.prompt('Template name', `${job.title} template`);
    if (!name) return;
    try {
      setLoading(true);
      await jobsAPI.saveTemplate({ name, source_job_id: job.id, description: job.category });
      showToast(`Template "${name}" saved for future requisitions.`);
    } catch (err) {
      const msg = err.response?.data?.detail || err.message || 'Could not save template.';
      showToast(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (appId, newStatus) => {
    try {
      setLoading(true);
      const response = await applicationsAPI.updateStatus(appId, newStatus);
      setApplications(apps =>
        apps.map(a => (a.id === appId ? response.data : a))
      );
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
    setApplications(apps =>
      apps.map(a => (a.id === updated.id ? { ...a, ...updated } : a))
    );
  };

  const handleRespondToInterview = async (appId, interviewId, payload) => {
    try {
      setLoading(true);
      const response = await applicationsAPI.respondToInterview(
        appId,
        interviewId,
        payload
      );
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

  const handleLoginSuccess = (userData) => {
    setUser(userData);
    setIsAuthenticated(true);
    setRole(userData.role);

    if (userData.redirectToOnboarding || !userData.onboarding_complete) {
      setActiveTab('onboarding');
      return;
    }

    showToast(`Welcome ${userData.full_name}!`);
    fetchDashboardData(userData.role);
    setActiveTab(userData.role === 'employer' ? 'employer_dashboard' : 'candidate_dashboard');
  };

  const handleLogout = () => {
    localStorage.removeItem('jobify_token');
    localStorage.removeItem('jobify_user');
    setUser(null);
    setIsAuthenticated(false);
    setRole('job_seeker');
    setActiveTab('landing');
    setJobs([]);
    setApplications([]);
    setSavedJobs([]);
    showToast('Logged out successfully.');
  };

  return (
    <ToastProvider>
      <div className="min-h-screen bg-background text-on-surface font-body-md selection:bg-secondary-container selection:text-on-secondary-fixed">
        
        {/* Global Navigation Bar */}
        <Navbar
          currentRole={currentRole}
        setRole={(role) => {
          setRole(role);
          if (role === 'employer' && (activeTab === 'candidate_dashboard' || activeTab === 'my_applications' || activeTab === 'saved_jobs')) {
            setActiveTab('employer_dashboard');
          } else if (role === 'job_seeker' && activeTab === 'employer_dashboard') {
            setActiveTab('explore');
          }
        }}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenPostJob={() => setIsPostJobOpen(true)}
        applicationsCount={applications.length}
        savedJobsCount={savedJobs.length}
        unreadMessagesCount={1}
        user={user}
        isAuthenticated={isAuthenticated}
        onLogout={handleLogout}
      />

      {/* Pages Container */}
      <main className="w-full">
        {activeTab === 'landing' && (
          <LandingPage
            key={`landing-${searchCriteria.q}-${searchCriteria.location}-${searchCriteria.category}`}
            jobs={jobs}
            searchCriteria={searchCriteria}
            totalJobs={searchPagination.total || jobs.length}
            onSearch={handleSearchFromLanding}
            onSelectJob={openApplyModal}
            onApplyJob={openApplyModal}
            onNavigate={(tab) => setActiveTab(tab)}
          />
        )}

        {/* 1. Explore Jobs */}
        {activeTab === 'explore' && (
          <ExploreJobsPage
            key={`explore-${JSON.stringify(searchCriteria)}`}
            jobs={jobs}
            user={user}
            savedJobIds={savedJobIds}
            searchCriteria={searchCriteria}
            pagination={searchPagination}
            loading={loading}
            onSearch={runJobSearch}
            onToggleSave={handleToggleSave}
            onApplyJob={openApplyModal}
            onNavigate={(tab) => setActiveTab(tab)}
          />
        )}

        {/* 2. My Applications */}
        {(activeTab === 'my_applications' || activeTab === 'applications_tracker') && (
          <MyApplicationsPage
            applications={applications}
            onNavigate={(tab) => setActiveTab(tab)}
            onWithdrawApplication={handleWithdrawApplication}
            onOpenMessage={handleOpenMessage}
            onRespondToInterview={handleRespondToInterview}
          />
        )}

        {/* 3. Messages */}
        {activeTab === 'messages' && (
          <MessagesPage
            currentRole={currentRole}
            initialThreadId={activeThreadId}
            onNavigate={(tab) => setActiveTab(tab)}
          />
        )}

        {/* 4. Saved Jobs */}
        {activeTab === 'saved_jobs' && (
          <SavedJobsPage
            savedJobs={savedJobs}
            onRemoveSaved={(jobId) => setSavedJobs(savedJobs.filter(s => (s.job_id || s.id) !== jobId))}
            onApplyJob={openApplyModal}
            onNavigate={(tab) => setActiveTab(tab)}
          />
        )}

        {/* 5. Career & Salary */}
        {(activeTab === 'career_salary' || activeTab === 'salary_intelligence') && (
          <CareerSalaryPage
            onNavigate={(tab) => setActiveTab(tab)}
          />
        )}
        {activeTab === 'salary_intelligence' && (
          <SalaryIntelligencePage
            onNavigate={(tab) => setActiveTab(tab)}
          />
        )}

        {/* Candidate Dashboard Overview */}
        {activeTab === 'candidate_dashboard' && (
          <CandidateDashboardPage
            applications={applications}
            savedJobs={savedJobs}
            user={user}
            onUserUpdate={(updatedUser) => {
              setUser(updatedUser);
              localStorage.setItem('jobify_user', JSON.stringify(updatedUser));
            }}
            onNavigate={(tab) => setActiveTab(tab)}
            onSelectJob={openApplyModal}
          />
        )}

        {/* Auth / Account Page */}
        {activeTab === 'auth' && (
          <AuthPage
            onLoginSuccess={handleLoginSuccess}
            isAuthenticated={isAuthenticated}
            user={user}
          />
        )}

        {/* Google OAuth Callback Page */}
        {activeTab === 'auth_callback' && (
          <AuthCallbackPage
            setActiveTab={setActiveTab}
            setUser={setUser}
            setIsAuthenticated={setIsAuthenticated}
            setRole={setRole}
            fetchDashboardData={fetchDashboardData}
          />
        )}

        {/* Onboarding Page */}
        {activeTab === 'onboarding' && (
          <OnboardingPage
            onComplete={(userData) => {
              setUser(userData);
              setIsAuthenticated(true);
              setRole(userData.role);

              // Onboarding has been saved successfully; always enter the dashboard.
              setActiveTab(userData.role === 'employer' ? 'employer_dashboard' : 'candidate_dashboard');
              fetchDashboardData(userData.role);
            }}
          />
        )}

        {/* Employer Side Pages */}
        {activeTab === 'employer_dashboard' && isAuthenticated && user?.role === 'employer' && (
          <EmployerDashboardPage
            jobs={jobs}
            applications={applications}
            onOpenPostJob={() => { if (isAuthenticated && user?.role === 'employer') setIsPostJobOpen(true); }}
            onNavigate={(tab) => setActiveTab(tab)}
          />
        )}

        {activeTab === 'employer_jobs' && isAuthenticated && user?.role === 'employer' && (
          <EmployerJobsPage
            jobs={jobs}
            onChangeJobStatus={handleChangeJobStatus}
            onDuplicateJob={handleDuplicateJob}
            onSaveTemplate={handleSaveTemplate}
            onOpenPostJob={() => { if (isAuthenticated && user?.role === 'employer') setIsPostJobOpen(true); }}
            onNavigate={(tab) => setActiveTab(tab)}
          />
        )}

        {activeTab === 'ats_pipeline' && (
          <AtsPipelinePage
            applications={applications}
            jobs={jobs}
            onUpdateStatus={handleUpdateStatus}
            onApplicationUpdated={handleApplicationUpdated}
            onNavigate={(tab) => setActiveTab(tab)}
          />
        )}

        {activeTab === 'talent_pool' && (
          <TalentPoolPage
            jobs={jobs}
            onNavigate={(tab) => setActiveTab(tab)}
          />
        )}

        {activeTab === 'screening_review' && isAuthenticated && user?.role === 'employer' && (
          <ScreeningReviewPage onNavigate={setActiveTab} />
        )}

        {activeTab === 'data_retention' && isAuthenticated && user?.role === 'admin' && (
          <DataRetentionPage />
        )}
      </main>

      {/* Reusable Modals */}
      {applyModalJob && (
        <JobApplyModal
          key={`apply-${applyModalJob.id}-${applyModalSession}`}
          job={applyModalJob}
          isOpen
          onClose={() => setApplyModalJob(null)}
          onApplySuccess={handleApplySuccess}
        />
      )}

      <PostJobModal
        isOpen={isPostJobOpen}
        onClose={() => setIsPostJobOpen(false)}
        onJobCreated={handleJobCreated}
        user={user}
        isAuthenticated={isAuthenticated}
      />

      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-2xl bg-primary text-on-primary text-xs font-bold shadow-xl animate-fadeIn">
          {toastMessage}
        </div>
      )}
      </div>
    </ToastProvider>
  );
}
