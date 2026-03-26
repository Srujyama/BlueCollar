// ─── Bobby API Client ───

const BASE_URL = '/api';

let authToken: string | null = localStorage.getItem('bobby_token');

export function setAuthToken(token: string | null) {
  authToken = token;
  if (token) {
    localStorage.setItem('bobby_token', token);
  } else {
    localStorage.removeItem('bobby_token');
  }
}

export function getAuthToken(): string | null {
  return authToken;
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: { message: 'Network error' } }));
    throw new Error(error.error?.message || `HTTP ${response.status}`);
  }

  return response.json();
}

// ─── Auth ───
export const auth = {
  login: (email: string, password: string) =>
    request<{ token: string; user: unknown; company: unknown }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  register: (data: { email: string; password: string; firstName: string; lastName: string; companyName: string }) =>
    request<{ token: string; user: unknown; company: unknown }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  me: () => request<{ user: unknown; company: unknown }>('/auth/me'),
};

// ─── Projects ───
export const projects = {
  list: (params?: { status?: string; trade?: string; search?: string }) => {
    const qs = new URLSearchParams(params as Record<string, string>).toString();
    return request<{ data: unknown[]; count: number }>(`/projects${qs ? `?${qs}` : ''}`);
  },
  get: (id: string) => request<{ data: unknown }>(`/projects/${id}`),
  create: (data: unknown) => request<{ data: unknown }>('/projects', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: unknown) => request<{ data: unknown }>(`/projects/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: (id: string) => request<{ message: string }>(`/projects/${id}`, { method: 'DELETE' }),
};

// ─── Pay Applications ───
export const payApplications = {
  list: (params?: { status?: string; projectId?: string }) => {
    const qs = new URLSearchParams(params as Record<string, string>).toString();
    return request<{ data: unknown[]; count: number }>(`/pay-applications${qs ? `?${qs}` : ''}`);
  },
  get: (id: string) => request<{ data: unknown }>(`/pay-applications/${id}`),
  create: (data: unknown) => request<{ data: unknown }>('/pay-applications', { method: 'POST', body: JSON.stringify(data) }),
  updateStatus: (id: string, status: string) =>
    request<{ data: unknown }>(`/pay-applications/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  generate: (data: unknown) => request<{ data: unknown }>('/pay-applications/generate', { method: 'POST', body: JSON.stringify(data) }),
};

// ─── Change Orders ───
export const changeOrders = {
  list: (params?: { status?: string; projectId?: string }) => {
    const qs = new URLSearchParams(params as Record<string, string>).toString();
    return request<{ data: unknown[]; count: number }>(`/change-orders${qs ? `?${qs}` : ''}`);
  },
  get: (id: string) => request<{ data: unknown }>(`/change-orders/${id}`),
  create: (data: unknown) => request<{ data: unknown }>('/change-orders', { method: 'POST', body: JSON.stringify(data) }),
  fieldCapture: (data: unknown) => request<{ data: unknown }>('/change-orders/field-capture', { method: 'POST', body: JSON.stringify(data) }),
  updateStatus: (id: string, status: string) =>
    request<{ data: unknown }>(`/change-orders/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  update: (id: string, data: unknown) => request<{ data: unknown }>(`/change-orders/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
};

// ─── Compliance ───
export const compliance = {
  list: (params?: { status?: string; type?: string }) => {
    const qs = new URLSearchParams(params as Record<string, string>).toString();
    return request<{ data: unknown[]; count: number }>(`/compliance${qs ? `?${qs}` : ''}`);
  },
  get: (id: string) => request<{ data: unknown }>(`/compliance/${id}`),
  create: (data: unknown) => request<{ data: unknown }>('/compliance', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: unknown) => request<{ data: unknown }>(`/compliance/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  submit: (id: string) => request<{ data: unknown }>(`/compliance/${id}/submit`, { method: 'POST' }),
  expiringSummary: () => request<{ expiringSoon: number; expired: number; data: unknown[] }>('/compliance/expiring/summary'),
};

// ─── Lien Waivers ───
export const lienWaivers = {
  list: (params?: { status?: string; projectId?: string }) => {
    const qs = new URLSearchParams(params as Record<string, string>).toString();
    return request<{ data: unknown[]; count: number }>(`/lien-waivers${qs ? `?${qs}` : ''}`);
  },
  get: (id: string) => request<{ data: unknown }>(`/lien-waivers/${id}`),
  create: (data: unknown) => request<{ data: unknown }>('/lien-waivers', { method: 'POST', body: JSON.stringify(data) }),
  updateStatus: (id: string, status: string) =>
    request<{ data: unknown }>(`/lien-waivers/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
};

// ─── Receivables ───
export const receivables = {
  list: (params?: { risk?: string; projectId?: string }) => {
    const qs = new URLSearchParams(params as Record<string, string>).toString();
    return request<{ data: unknown[]; count: number }>(`/receivables${qs ? `?${qs}` : ''}`);
  },
  get: (id: string) => request<{ data: unknown }>(`/receivables/${id}`),
  create: (data: unknown) => request<{ data: unknown }>('/receivables', { method: 'POST', body: JSON.stringify(data) }),
  chase: (id: string) => request<{ data: unknown; message: string }>(`/receivables/${id}/chase`, { method: 'POST' }),
  recordPayment: (id: string, amount: number) =>
    request<{ data: unknown }>(`/receivables/${id}/payment`, { method: 'POST', body: JSON.stringify({ amount }) }),
  agingSummary: () => request<{ totalOutstanding: number; aging: Record<string, number> }>('/receivables/aging/summary'),
  gcProfiles: () => request<{ data: unknown[] }>('/receivables/gc-profiles/summary'),
  chaseBatch: () => request<{ message: string; data: unknown[] }>('/receivables/chase-batch/send', { method: 'POST' }),
};

// ─── Dashboard ───
export const dashboard = {
  kpis: () => request<{ data: unknown }>('/dashboard/kpis'),
  cashFlow: () => request<{ data: unknown[] }>('/dashboard/cash-flow'),
};

// ─── Activities ───
export const activities = {
  list: (params?: { type?: string; urgent?: string; limit?: string }) => {
    const qs = new URLSearchParams(params as Record<string, string>).toString();
    return request<{ data: unknown[]; count: number }>(`/activities${qs ? `?${qs}` : ''}`);
  },
};

// ─── Agent ───
export const agent = {
  listConversations: () => request<{ data: unknown[] }>('/agent/conversations'),
  getConversation: (id: string) => request<{ data: unknown }>(`/agent/conversations/${id}`),
  createConversation: (title?: string) =>
    request<{ data: unknown }>('/agent/conversations', { method: 'POST', body: JSON.stringify({ title }) }),
  sendMessage: (conversationId: string, content: string) =>
    request<{ userMessage: unknown; agentMessage: unknown }>(`/agent/conversations/${conversationId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    }),
  getBriefing: () => request<{ briefing: string; summary: unknown }>('/agent/briefing', { method: 'POST' }),
};

// ─── Settings ───
export const settings = {
  getCompany: () => request<{ data: unknown }>('/settings/company'),
  updateCompany: (data: unknown) => request<{ data: unknown }>('/settings/company', { method: 'PATCH', body: JSON.stringify(data) }),
  getIntegrations: () => request<{ data: unknown[] }>('/settings/integrations'),
  createIntegration: (data: unknown) => request<{ data: unknown }>('/settings/integrations', { method: 'POST', body: JSON.stringify(data) }),
  updateIntegration: (id: string, data: unknown) =>
    request<{ data: unknown }>(`/settings/integrations/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  getTeam: () => request<{ data: unknown[] }>('/settings/team'),
  inviteTeamMember: (data: unknown) => request<{ data: unknown }>('/settings/team/invite', { method: 'POST', body: JSON.stringify(data) }),
};

// ─── Health Check ───
export const health = () => request<{ status: string; service: string; timestamp: string }>('/health');
