import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

// FastAPI expects repeatable query keys (job_type=Full-Time&job_type=Contract).
// axios' default serializer adds [] to array keys, so serialize explicitly.
const serializeParams = (params = {}) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    if (Array.isArray(value)) {
      value.forEach((item) => {
        if (item !== undefined && item !== null && item !== '') search.append(key, String(item));
      });
    } else {
      search.append(key, String(value));
    }
  });
  return search.toString();
};

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  paramsSerializer: serializeParams,
});

// Attach JWT token to every request if present in localStorage
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('jobify_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Optional: handle 401/403 responses globally (e.g., redirect to login)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || '';
    const isAuthAttempt = /\/auth\/(login|json-login|google|register)/.test(url);
    if (error.response && (error.response.status === 401 || error.response.status === 403) && !isAuthAttempt) {
      if (window.__jobify_logout) {
        window.__jobify_logout();
      } else {
        localStorage.removeItem('jobify_token');
        localStorage.removeItem('jobify_user');
        window.location.href = '/auth';
      }
    }
    // Handle 500 errors that might be due to invalid token
    if (error.response && error.response.status === 500 && !isAuthAttempt) {
      const detail = error.response.data?.detail || '';
      if (detail.toLowerCase().includes('token') || detail.toLowerCase().includes('auth') || detail.toLowerCase().includes('jwt')) {
        if (window.__jobify_logout) {
          window.__jobify_logout();
        } else {
          localStorage.removeItem('jobify_token');
          localStorage.removeItem('jobify_user');
          window.location.href = '/auth';
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;

export const authAPI = {
  register: (userData) => api.post('/api/v1/auth/register', userData),
  login: (credentials) => api.post('/api/v1/auth/json-login', credentials),
  googleLogin: ({ credential, role }) =>
    api.post('/api/v1/auth/google', { credential, role }),
  me: () => api.get('/api/v1/auth/me'),
  updateProfile: (data) => api.put('/api/v1/auth/profile', data),
};

export const jobsAPI = {
  // `search` and `list` both return { items, pagination, sort, query, filters }.
  search: (params) => api.get('/api/v1/jobs', { params }),
  list: (params) => api.get('/api/v1/jobs', { params }),
  get: (id) => api.get(`/api/v1/jobs/${id}`),
  create: (data) => api.post('/api/v1/jobs', data),
  update: (id, data) => api.put(`/api/v1/jobs/${id}`, data),
  remove: (id) => api.delete(`/api/v1/jobs/${id}`),
  myPostings: () => api.get('/api/v1/jobs/my/postings'),
  updateStatus: (id, data) => api.patch(`/api/v1/jobs/${id}/status`, data),
  duplicate: (id, data = {}) => api.post(`/api/v1/jobs/${id}/duplicate`, data),
  pipeline: (id) => api.get(`/api/v1/jobs/${id}/pipeline`),
  templates: () => api.get('/api/v1/jobs/templates'),
  saveTemplate: (data) => api.post('/api/v1/jobs/templates', data),
  createFromTemplate: (templateId, data) =>
    api.post(`/api/v1/jobs/templates/${templateId}/create`, data),
  deleteTemplate: (templateId) => api.delete(`/api/v1/jobs/templates/${templateId}`),
};

export const applicationsAPI = {
  list: () => api.get('/api/v1/applications/my'),
  get: (id) => api.get(`/api/v1/applications/${id}`),
  create: (data) => api.post('/api/v1/applications', data),
  updateStatus: (id, status, extra = {}) =>
    api.patch(`/api/v1/applications/${id}/status`, { status, ...extra }),
  withdraw: (id, reason) =>
    api.delete(`/api/v1/applications/${id}`, { params: reason ? { reason } : {} }),
  byJob: (jobId) => api.get(`/api/v1/applications/job/${jobId}`),
  updateReviewers: (id, reviewers) =>
    api.patch(`/api/v1/applications/${id}/reviewers`, { reviewers }),
  addEvaluation: (id, data) =>
    api.post(`/api/v1/applications/${id}/evaluations`, data),
  scheduleInterview: (id, data) =>
    api.post(`/api/v1/applications/${id}/interviews`, data),
  updateInterview: (id, interviewId, data) =>
    api.patch(`/api/v1/applications/${id}/interviews/${interviewId}`, data),
  respondToInterview: (id, interviewId, data) =>
    api.post(`/api/v1/applications/${id}/interviews/${interviewId}/respond`, data),
};

export const notificationsAPI = {
  list: (params) => api.get('/api/v1/notifications', { params }),
  markRead: (id) => api.post(`/api/v1/notifications/${id}/read`),
  markAllRead: () => api.post('/api/v1/notifications/read-all'),
};

export const savedJobsAPI = {
  list: () => api.get('/api/v1/saved-jobs'),
  save: (jobId) => api.post(`/api/v1/saved-jobs/${jobId}`),
  remove: (jobId) => api.delete(`/api/v1/saved-jobs/${jobId}`),
};

export const usersAPI = {
  seekers: () => api.get('/api/v1/auth/seekers'),
};

export const uploadsAPI = {
  uploadAvatar: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/api/v1/uploads/avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  uploadResume: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/api/v1/uploads/resume', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};

export const talentAPI = {
  matchForJob: (jobId, params = {}) =>
    api.get(`/api/v1/talent/match/${jobId}`, { params }),
  recommendedJobs: (params = {}) =>
    api.get('/api/v1/talent/recommended-jobs', { params }),
  submitFeedback: (data) =>
    api.post('/api/v1/talent/feedback', data),
  health: () =>
    api.get('/api/v1/talent/health'),
};

export const pipelineAPI = {
  getStages: (jobId) => api.get(`/api/v1/pipeline/jobs/${jobId}/stages`),
  updateStages: (jobId, stages) => api.put(`/api/v1/pipeline/jobs/${jobId}/stages`, { stages }),
  getReviewers: (jobId) => api.get(`/api/v1/pipeline/jobs/${jobId}/reviewers`),
  assignReviewer: (jobId, data) => api.post(`/api/v1/pipeline/jobs/${jobId}/reviewers`, data),
  transitionStage: (appId, data) => api.post(`/api/v1/pipeline/applications/${appId}/transition`, data),
  getHistory: (appId) => api.get(`/api/v1/pipeline/applications/${appId}/history`),
  getScorecards: (appId) => api.get(`/api/v1/pipeline/applications/${appId}/scorecards`),
  submitScorecard: (appId, data) => api.post(`/api/v1/pipeline/applications/${appId}/scorecards`, data),
  getNotes: (appId) => api.get(`/api/v1/pipeline/applications/${appId}/notes`),
  addNote: (appId, data) => api.post(`/api/v1/pipeline/applications/${appId}/notes`, data),
  getTasks: (appId) => api.get(`/api/v1/pipeline/applications/${appId}/tasks`),
  createTask: (appId, data) => api.post(`/api/v1/pipeline/applications/${appId}/tasks`, data),
  updateTask: (taskId, status) => api.patch(`/api/v1/pipeline/tasks/${taskId}`, { status }),
};

export const verificationAPI = {
  addPortfolioLink: (data) => api.post('/api/v1/verification/portfolio', data),
  deletePortfolioLink: (linkId) => api.delete(`/api/v1/verification/portfolio/${linkId}`),
  listChallenges: () => api.get('/api/v1/verification/challenges'),
  submitChallenge: (data) => api.post('/api/v1/verification/challenges/submit', data),
  deleteSubmission: (submissionId) => api.delete(`/api/v1/verification/submissions/${submissionId}`),
  overrideSubmission: (submissionId, data) => api.post(`/api/v1/verification/submissions/${submissionId}/override`, data),
  getCandidateEvidence: (candidateId) => api.get(`/api/v1/verification/candidates/${candidateId}/evidence`),
};

export const salaryAPI = {
  tracks: () => api.get('/api/v1/salary/tracks'),
  track: (id) => api.get(`/api/v1/salary/tracks/${id}`),
  regions: () => api.get('/api/v1/salary/regions'),
  benchmarks: (params = {}) => api.get('/api/v1/salary/benchmarks', { params }),
  calculator: (params) => api.get('/api/v1/salary/calculator', { params }),
  evaluateOffer: (data) => api.post('/api/v1/salary/evaluate-offer', data),
  careerLadder: () => api.get('/api/v1/salary/career-ladder'),
};

export const messagesAPI = {
  getConversations: () => api.get('/api/v1/messages/conversations'),
  createConversation: (data) => api.post('/api/v1/messages/conversations', data),
  getMessages: (conversationId, params = {}) =>
    api.get(`/api/v1/messages/conversations/${conversationId}/messages`, { params }),
  sendMessage: (conversationId, data) =>
    api.post(`/api/v1/messages/conversations/${conversationId}/messages`, data),
  getUnreadCount: (conversationId) =>
    api.get(`/api/v1/messages/conversations/${conversationId}/unread-count`),
  getTotalUnread: () => api.get('/api/v1/messages/unread-total'),
};

export const aiAPI = {
  suggestSkills: (data) => api.post('/api/v1/ai/suggest-skills', data),
};

// Drop empty filters so FastAPI enums/booleans are not sent an empty string.
const cleanParams = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== '' && value !== null && value !== undefined
    )
  );

export const adminAPI = {
  // Platform overview
  getSystemStats: () => api.get('/api/v1/admin/stats'),
  getUsers: (params = {}) => api.get('/api/v1/admin/users', { params: cleanParams(params) }),
  getEmployers: (params = {}) => api.get('/api/v1/admin/employers', { params: cleanParams(params) }),
  deleteUser: (userId) => api.delete(`/api/v1/admin/users/${userId}`),
  toggleUserStatus: (userId) => api.patch(`/api/v1/admin/users/${userId}/toggle-status`),
  getApplicationStats: () => api.get('/api/v1/admin/applications/stats'),

  // Audit trail
  getAuditEvents: (params = {}) => api.get('/api/v1/admin/audit', { params: cleanParams(params) }),
  getAuditEvent: (eventId) => api.get(`/api/v1/admin/audit/${eventId}`),
  getResourceAudit: (resourceType, resourceId, params = {}) =>
    api.get(`/api/v1/admin/audit/resource/${resourceType}/${resourceId}`, { params }),
  getActorActivity: (actorId, params = {}) =>
    api.get(`/api/v1/admin/audit/actor/${actorId}`, { params }),
  exportAudit: (filters = {}, format = 'csv') =>
    api.post('/api/v1/admin/audit/export', filters, {
      params: { format },
      responseType: 'blob',
    }),

  // Operations and health
  getSystemHealth: () => api.get('/api/v1/admin/health/system'),
  getDatabaseHealth: () => api.get('/api/v1/admin/health/database'),
  getModelHealth: () => api.get('/api/v1/admin/health/models'),
  getFailedDocuments: () => api.get('/api/v1/admin/documents/failed'),
  retryFailedDocuments: (documentIds = null) =>
    api.post('/api/v1/admin/documents/retry', documentIds),
  getNotificationFailures: () => api.get('/api/v1/admin/notifications/failed'),
  retryNotifications: () => api.post('/api/v1/admin/notifications/retry'),
  rebuildIndexes: () => api.post('/api/v1/admin/indexes/rebuild'),

  // Abuse reports
  getAbuseReports: (params = {}) => api.get('/api/v1/admin/abuse-reports', { params: cleanParams(params) }),
  getAbuseReport: (reportId) => api.get(`/api/v1/admin/abuse-reports/${reportId}`),
  getAbuseReportStats: () => api.get('/api/v1/admin/abuse-reports/stats'),
  updateAbuseReport: (reportId, data) =>
    api.patch(`/api/v1/admin/abuse-reports/${reportId}`, data),

  // Retention and cleanup
  getExpiredWithdrawals: () => api.get('/api/v1/admin/applications/expired-withdrawals'),
  purgeExpiredWithdrawals: () => api.post('/api/v1/admin/applications/purge-withdrawn'),
  getExpiredScreeningReports: () => api.get('/api/v1/admin/screening-reports/expired'),
  purgeExpiredScreeningReports: () => api.post('/api/v1/admin/screening-reports/purge-expired'),
  getScreeningReportStats: () => api.get('/api/v1/admin/screening-reports/stats'),
};

export const screeningAPI = {
  generate: (applicationId) => api.post('/api/v1/screening/generate', { application_id: applicationId }),
  regenerate: (applicationId, reason) => api.post('/api/v1/screening/regenerate', { application_id: applicationId, reason }),
  override: (applicationId, data) => api.post('/api/v1/screening/override', { application_id: applicationId, ...data }),
  reportError: (applicationId, error_type, description, affected_field) => 
    api.post('/api/v1/screening/report-error', { application_id: applicationId, error_type, description, affected_field }),
  getReport: (applicationId) => api.get(`/api/v1/screening/report/${applicationId}`),
  getHistory: (applicationId) => api.get(`/api/v1/screening/history/${applicationId}`),
  getReviewQueue: (params) => api.get('/api/v1/screening/review-queue', { params }),
  approve: (applicationId) => api.post(`/api/v1/screening/${applicationId}/approve`),
  reject: (applicationId, reason) => api.post(`/api/v1/screening/${applicationId}/reject`, { reason }),
  getStats: () => api.get('/api/v1/screening/stats'),
};

export const teamsAPI = {
  getTeam: () => api.get('/api/v1/teams'),
  getMembers: () => api.get('/api/v1/teams/members'),
  inviteMember: (data) => api.post('/api/v1/teams/invite', data),
  updateMember: (memberId, data) => api.patch(`/api/v1/teams/members/${memberId}`, data),
  removeMember: (memberId) => api.delete(`/api/v1/teams/members/${memberId}`),
  resendInvite: (memberId) => api.post(`/api/v1/teams/members/${memberId}/resend-invite`),
};