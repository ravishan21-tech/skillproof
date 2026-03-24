const API_BASE = 'http://localhost:3001/api';

// ─── Token Management ────────────────────────────────────────────────────────
const getToken = () => localStorage.getItem('sp_token');
const getUser = () => {
  try { return JSON.parse(localStorage.getItem('sp_user') || 'null'); }
  catch { return null; }
};
const setAuth = (token, user) => {
  localStorage.setItem('sp_token', token);
  localStorage.setItem('sp_user', JSON.stringify(user));
};
const clearAuth = () => {
  localStorage.removeItem('sp_token');
  localStorage.removeItem('sp_user');
};
const isLoggedIn = () => !!getToken();

// ─── Core Fetch Wrapper ──────────────────────────────────────────────────────
const request = async (method, endpoint, data = null, isFormData = false) => {
  const headers = {};
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (!isFormData) headers['Content-Type'] = 'application/json';

  const opts = { method, headers };
  if (data) opts.body = isFormData ? data : JSON.stringify(data);

  const res = await fetch(`${API_BASE}${endpoint}`, opts);

  if (res.status === 401 || res.status === 403) {
    clearAuth();
    window.location.href = 'index.html';
    return;
  }

  const json = await res.json();
  if (!res.ok) throw new Error(json.message || 'Request failed');
  return json;
};

// ─── API Methods ─────────────────────────────────────────────────────────────
const API = {
  // Auth
  register: (data) => request('POST', '/auth/register', data),
  login: (data) => request('POST', '/auth/login', data),
  getProfile: () => request('GET', '/auth/profile'),
  updateProfile: (data) => request('PUT', '/auth/profile', data),
  addSkills: (skills) => request('POST', '/auth/skills', { skills }),

  // Projects
  uploadProject: (formData) => request('POST', '/projects/upload', formData, true),
  getProjects: (userId) => request('GET', `/projects${userId ? '?userId=' + userId : ''}`),
  verifyProject: (id) => request('POST', `/projects/${id}/verify`),

  // Jobs
  createJob: (data) => request('POST', '/jobs', data),
  getJobs: () => request('GET', '/jobs'),
  getMyJobs: () => request('GET', '/jobs/my'),
  getJobById: (id) => request('GET', `/jobs/${id}`),
  deleteJob: (id) => request('DELETE', `/jobs/${id}`),

  // Applications
  applyToJob: (jobId) => request('POST', '/applications', { job_id: jobId }),
  getMyApplications: () => request('GET', '/applications/my'),
  getApplicants: (jobId) => request('GET', `/applications/job/${jobId}`),
  updateApplicationStatus: (id, status) => request('PATCH', `/applications/${id}/status`, { status }),
};

// ─── Utility Helpers ─────────────────────────────────────────────────────────
const showToast = (message, type = 'success') => {
  const toast = document.getElementById('toast');
  if (!toast) return;
  
  let icon = 'check-circle';
  if (type === 'error') icon = 'alert-circle';
  if (type === 'info') icon = 'info';
  
  toast.innerHTML = `<i data-lucide=\"${icon}\"></i> <span>${message}</span>`;
  toast.className = `toast toast-${type} show`;
  lucide.createIcons({ props: { style: 'width:18px;height:18px;' }, nameAttr: 'data-lucide' });
  setTimeout(() => toast.classList.remove('show'), 4000);
};

const setLoading = (btnId, loading, text = '') => {
  const btn = document.getElementById(btnId);
  if (!btn) return;
  btn.disabled = loading;
  if (loading) {
    btn.dataset.original = btn.textContent;
    btn.innerHTML = `<span class="spinner"></span> ${text || 'Loading...'}`;
  } else {
    btn.textContent = btn.dataset.original || text;
  }
};

const formatDate = (dateStr) => {
  if (!dateStr) return 'N/A';
  return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const getVerificationBadge = (status) => {
  const badges = {
    VERIFIED: '<span class="badge badge-verified"><i data-lucide=\"shield-check\" style=\"width:14px;height:14px;\"></i> Verified</span>',
    PARTIAL: '<span class="badge badge-partial"><i data-lucide=\"alert-circle\" style=\"width:14px;height:14px;\"></i> Partial</span>',
    UNVERIFIED: '<span class="badge badge-unverified"><i data-lucide=\"x-circle\" style=\"width:14px;height:14px;\"></i> Unverified</span>',
    PENDING: '<span class="badge badge-pending"><i data-lucide=\"clock\" style=\"width:14px;height:14px;\"></i> Pending</span>'
  };
  return badges[status] || badges['PENDING'];
};

const refreshIcons = () => {
  if (window.lucide) {
    lucide.createIcons();
  }
};

const getScoreColor = (score) => {
  if (score >= 75) return '#22c55e';
  if (score >= 50) return '#f59e0b';
  return '#ef4444';
};

const redirectIfNotLoggedIn = (role = null) => {
  if (!isLoggedIn()) {
    window.location.href = 'index.html';
    return true;
  }
  if (role) {
    const user = getUser();
    if (user && user.role !== role) {
      window.location.href = user.role === 'recruiter' ? 'recruiter.html' : 'applicant.html';
      return true;
    }
  }
  return false;
};
