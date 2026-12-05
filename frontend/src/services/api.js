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

// Optional: handle 401 responses globally (e.g., redirect to login)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('jobify_token');
      localStorage.removeItem('jobify_user');
      window.location.href = '/auth';
    }
    return Promise.reject(error);
  }
);

export default api;

export const authAPI = {
  register: (userData) => api.post('/api/v1/auth/register', userData),
  login: (credentials) => api.post('/api/v1/auth/json-login', credentials),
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
  create: (data) => api.post('/api/v1/applications', data),
  updateStatus: (id, status) =>
    api.patch(`/api/v1/applications/${id}/status`, { status }),
  withdraw: (id) => api.delete(`/api/v1/applications/${id}`),
  byJob: (jobId) => api.get(`/api/v1/applications/job/${jobId}`),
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