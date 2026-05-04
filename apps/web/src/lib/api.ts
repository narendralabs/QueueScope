import type {
  AuditLog,
  AppConfig,
  AuthSession,
  JobDetail,
  JobSummary,
  QueueHealth,
  QueueMetrics,
  QueueSnapshot,
  QueueState,
  QueueSummary,
  RedisConnection,
  RedisConnectionHealth,
  SavedFilter
} from "@queuescope/schemas";

const baseUrl = import.meta.env.VITE_API_URL ?? "/api";

type RequestOptions = RequestInit & { token?: string };

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const token = options.token ?? localStorage.getItem("queuescope.session.token") ?? undefined;
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    }
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Request failed with ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export function saveSession(session: AuthSession) {
  localStorage.setItem("queuescope.session.token", session.accessToken);
  localStorage.setItem("queuescope.session.user", JSON.stringify(session.user));
}

export function clearSession() {
  localStorage.removeItem("queuescope.session.token");
  localStorage.removeItem("queuescope.session.user");
}

export function readSession(): AuthSession | undefined {
  const accessToken = localStorage.getItem("queuescope.session.token");
  const userJson = localStorage.getItem("queuescope.session.user");
  if (!accessToken || !userJson) return undefined;

  try {
    const user = JSON.parse(userJson) as AuthSession["user"];
    return { accessToken, user: { ...user, role: user.role ?? "admin" } };
  } catch {
    clearSession();
    return undefined;
  }
}

export const api = {
  login: (email: string, password: string) =>
    request<AuthSession>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password })
    }),
  config: () => request<AppConfig>("/config"),
  connections: () => request<RedisConnection[]>("/connections"),
  createConnection: (name: string, url: string) =>
    request<RedisConnection>("/connections", {
      method: "POST",
      body: JSON.stringify({ name, url })
    }),
  activateConnection: (id: string) =>
    request<RedisConnection>(`/connections/${encodeURIComponent(id)}/activate`, { method: "POST" }),
  testConnection: (id: string) =>
    request<RedisConnectionHealth>(`/connections/${encodeURIComponent(id)}/test`, { method: "POST" }),
  removeConnection: (id: string) =>
    request<{ ok: true }>(`/connections/${encodeURIComponent(id)}`, { method: "DELETE" }),
  queues: () => request<QueueSummary[]>("/queues"),
  metrics: (queueName: string) => request<QueueMetrics>(`/queues/${encodeURIComponent(queueName)}/metrics`),
  health: (queueName: string) => request<QueueHealth>(`/queues/${encodeURIComponent(queueName)}/health`),
  snapshots: (queueName: string) => request<QueueSnapshot[]>(`/queues/${encodeURIComponent(queueName)}/snapshots`),
  pauseQueue: (queueName: string) =>
    request<QueueMetrics>(`/queues/${encodeURIComponent(queueName)}/pause`, { method: "POST" }),
  resumeQueue: (queueName: string) =>
    request<QueueMetrics>(`/queues/${encodeURIComponent(queueName)}/resume`, { method: "POST" }),
  jobs: (queueName: string, state: QueueState, start = 0, end = 49) =>
    request<JobSummary[]>(
      `/queues/${encodeURIComponent(queueName)}/jobs?state=${state}&start=${start}&end=${end}`
    ),
  createJob: (queueName: string, name: string, data: unknown) =>
    request<{ id: string }>(`/queues/${encodeURIComponent(queueName)}/jobs`, {
      method: "POST",
      body: JSON.stringify({ name, data })
    }),
  job: (queueName: string, jobId: string) =>
    request<JobDetail>(`/queues/${encodeURIComponent(queueName)}/jobs/${encodeURIComponent(jobId)}`),
  retryJob: (queueName: string, jobId: string, data?: unknown) =>
    request<{ id: string }>(`/queues/${encodeURIComponent(queueName)}/jobs/${encodeURIComponent(jobId)}/retry`, {
      method: "POST",
      body: JSON.stringify(data === undefined ? {} : { data })
    }),
  bulkRetryJobs: (queueName: string, ids: string[]) =>
    request<{ ok: number; failed: Array<{ id: string; message: string }> }>(
      `/queues/${encodeURIComponent(queueName)}/jobs/bulk/retry`,
      {
        method: "POST",
        body: JSON.stringify({ ids })
      }
    ),
  bulkPromoteJobs: (queueName: string, ids: string[]) =>
    request<{ ok: number; failed: Array<{ id: string; message: string }> }>(
      `/queues/${encodeURIComponent(queueName)}/jobs/bulk/promote`,
      {
        method: "POST",
        body: JSON.stringify({ ids })
      }
    ),
  bulkRemoveJobs: (queueName: string, ids: string[]) =>
    request<{ ok: number; failed: Array<{ id: string; message: string }> }>(
      `/queues/${encodeURIComponent(queueName)}/jobs/bulk/remove`,
      {
        method: "POST",
        body: JSON.stringify({ ids })
      }
    ),
  promoteJob: (queueName: string, jobId: string) =>
    request<{ id: string }>(`/queues/${encodeURIComponent(queueName)}/jobs/${encodeURIComponent(jobId)}/promote`, {
      method: "POST"
    }),
  removeJob: (queueName: string, jobId: string) =>
    request<{ ok: true }>(`/queues/${encodeURIComponent(queueName)}/jobs/${encodeURIComponent(jobId)}`, {
      method: "DELETE"
    }),
  audit: (filters: { action?: string; queueName?: string; jobId?: string } = {}) => {
    const params = new URLSearchParams();
    if (filters.action) params.set("action", filters.action);
    if (filters.queueName) params.set("queueName", filters.queueName);
    if (filters.jobId) params.set("jobId", filters.jobId);
    const suffix = params.toString() ? `?${params}` : "";
    return request<AuditLog[]>(`/audit${suffix}`);
  },
  filters: () => request<SavedFilter[]>("/filters"),
  createFilter: (name: string, queueName: string, filterJson: unknown) =>
    request<SavedFilter>("/filters", {
      method: "POST",
      body: JSON.stringify({ name, queueName, filterJson })
    }),
  removeFilter: (id: string) => request<{ ok: true }>(`/filters/${encodeURIComponent(id)}`, { method: "DELETE" })
};
