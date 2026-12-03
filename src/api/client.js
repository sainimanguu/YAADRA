const API_BASE = '/api';

async function request(path, options = {}) {
  const { headers: requestHeaders, ...requestOptions } = options;
  const res = await fetch(`${API_BASE}${path}`, {
    ...requestOptions,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(requestHeaders || {})
    }
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && (path.startsWith('/patients') || path.startsWith('/auth/users') || path.startsWith('/auth/onboarding'))) {
      window.dispatchEvent(new CustomEvent('yaadra:session-expired'));
    }
    const error = new Error(data.error || `Request failed (${res.status})`);
    error.status = res.status;
    error.data = data;
    error.code = data.code;
    throw error;
  }
  return data;
}

export const api = {
  getAuthSession: () => request('/auth/session'),
  signIn: (identifier, password) => request('/auth/login', { method: 'POST', body: JSON.stringify({ identifier, password }) }),
  registerCaregiver: (payload) => request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  getOnboarding: () => request('/auth/onboarding'),
  saveOnboardingDraft: (draft) => request('/auth/onboarding', { method: 'PUT', body: JSON.stringify({ draft }) }),
  signOut: () => request('/auth/logout', { method: 'POST', body: '{}' }),
  getAuthUsers: () => request('/auth/users'),
  createAuthUser: (payload) => request('/auth/users', { method: 'POST', body: JSON.stringify(payload) }),
  updateAuthUser: (userId, payload) => request(`/auth/users/${userId}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  getPatients: () => request('/patients'),
  createPatient: (payload) =>
    request('/patients', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  getPatientDashboard: (patientId) => request(`/patients/${patientId}`),
  getPatientDay: (patientId) => request(`/patients/${patientId}/day`),
  getPatientDailySummaries: (patientId, startDate, endDate) => {
    const query = new URLSearchParams();
    if (startDate) query.set('startDate', startDate);
    if (endDate) query.set('endDate', endDate);
    return request(`/patients/${patientId}/daily-summaries${query.size ? `?${query}` : ''}`);
  },
  generatePatientDailyTrend: (patientId, payload) => request(`/patients/${patientId}/ai-insights/daily-trends`, { method: 'POST', body: JSON.stringify(payload) }),
  generatePatientLevelObservation: (patientId, gameId, level, language = 'English') => request(`/patients/${patientId}/ai-insights/levels/${gameId}/${level}/observation`, { method: 'POST', body: JSON.stringify({ language }) }),
  getPatientJourney: (patientId) => request(`/patients/${patientId}/journey`),
  getPatientAIInsights: (patientId, language) => request(`/patients/${patientId}/ai-insights?language=${encodeURIComponent(language || 'English')}`),
  getPatientAIInsight: (patientId, insightId) => request(`/patients/${patientId}/ai-insights/${insightId}`),
  generatePatientAIInsight: (patientId, payload) =>
    request(`/patients/${patientId}/ai-insights/generate`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  reviewAIRecommendation: (patientId, insightId, recommendationId, status) =>
    request(`/patients/${patientId}/ai-insights/${insightId}/recommendations/${recommendationId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    }),
  updateGameDifficulty: (patientId, gameId, payload) =>
    request(`/patients/${patientId}/games/${gameId}/difficulty`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),
  getPatientMemories: (patientId) => request(`/patients/${patientId}/memories`),
  createPatientMemory: (patientId, payload) =>
    request(`/patients/${patientId}/memories`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  updatePatientMemory: (patientId, memoryId, payload) =>
    request(`/patients/${patientId}/memories/${memoryId}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    }),
  deletePatientMemory: (patientId, memoryId) =>
    request(`/patients/${patientId}/memories/${memoryId}`, { method: 'DELETE' }),
  updatePatient: (patientId, payload) =>
    request(`/patients/${patientId}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    }),
  updateAssessmentRemarks: (patientId, caregiverRemarks) =>
    request(`/patients/${patientId}/assessment`, {
      method: 'PUT',
      body: JSON.stringify({ caregiverRemarks })
    }),
  addTask: (patientId, payload) =>
    request(`/patients/${patientId}/tasks`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  updateTask: (patientId, taskId, payload) =>
    request(`/patients/${patientId}/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),
  undoTaskCompletion: (patientId, taskId, activityDate) =>
    request(`/patients/${patientId}/tasks/${taskId}/undo-completion`, {
      method: 'POST',
      body: JSON.stringify({ activityDate })
    }),
  deleteTask: (patientId, taskId) =>
    request(`/patients/${patientId}/tasks/${taskId}`, {
      method: 'DELETE'
    }),
  recordGameSession: (patientId, gameId, payload) =>
    request(`/patients/${patientId}/games/${gameId}/sessions`, {
      method: 'POST',
      body: JSON.stringify(payload)
    })
};
