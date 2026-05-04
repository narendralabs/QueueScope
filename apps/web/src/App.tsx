import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  CheckCircle2,
  Clock,
  Database,
  ListFilter,
  LogOut,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Upload
} from "lucide-react";
import { useEffect, useState } from "react";
import type { JobSummary, QueueState } from "@queuescope/schemas";
import { api, clearSession, readSession, saveSession } from "./lib/api.js";
import { useDashboardStore } from "./store/use-dashboard-store.js";

const states: QueueState[] = ["failed", "waiting", "active", "delayed", "completed", "paused"];

type PendingConfirmation = {
  title: string;
  message: string;
  confirmLabel: string;
  dangerous?: boolean;
  onConfirm: () => void;
};

function formatDate(value?: number | null) {
  if (!value) return "Not yet";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(value);
}

function CountPill({ label, value }: { label: string; value: number }) {
  return (
    <span className="count-pill">
      <span>{label}</span>
      <strong>{value}</strong>
    </span>
  );
}

export function App() {
  const queryClient = useQueryClient();
  const [session, setSession] = useState(() => readSession());
  const [errorMessage, setErrorMessage] = useState<string>();
  const [connectionName, setConnectionName] = useState("Local Redis");
  const [connectionUrl, setConnectionUrl] = useState("redis://localhost:6379");
  const [editedPayload, setEditedPayload] = useState("");
  const [connectionMessage, setConnectionMessage] = useState<string>();
  const [pendingConfirmation, setPendingConfirmation] = useState<PendingConfirmation>();
  const [filterName, setFilterName] = useState("");
  const [newJobName, setNewJobName] = useState("default");
  const [newJobPayload, setNewJobPayload] = useState("{}");
  const [auditAction, setAuditAction] = useState("");
  const [auditJobId, setAuditJobId] = useState("");
  const {
    view,
    selectedQueue,
    selectedJob,
    state,
    search,
    page,
    pageSize,
    selectedJobIds,
    setSelectedQueue,
    setSelectedJob,
    setState,
    setSearch,
    setPage,
    setView,
    toggleJobSelection,
    clearJobSelection
  } =
    useDashboardStore();

  const isAuthed = Boolean(session);
  const appConfig = useQuery({ queryKey: ["config"], queryFn: api.config, enabled: isAuthed });
  const queues = useQuery({ queryKey: ["queues"], queryFn: api.queues, enabled: isAuthed });
  const activeQueue = selectedQueue ?? queues.data?.[0]?.name;
  const metrics = useQuery({
    queryKey: ["metrics", activeQueue],
    queryFn: () => api.metrics(activeQueue!),
    enabled: Boolean(isAuthed && activeQueue)
  });
  const health = useQuery({
    queryKey: ["health", activeQueue],
    queryFn: () => api.health(activeQueue!),
    enabled: Boolean(isAuthed && activeQueue)
  });
  const snapshots = useQuery({
    queryKey: ["snapshots", activeQueue],
    queryFn: () => api.snapshots(activeQueue!),
    enabled: Boolean(isAuthed && activeQueue)
  });
  const jobs = useQuery({
    queryKey: ["jobs", activeQueue, state, page, pageSize],
    queryFn: () => api.jobs(activeQueue!, state, page * pageSize, page * pageSize + pageSize - 1),
    enabled: Boolean(isAuthed && activeQueue)
  });
  const jobDetail = useQuery({
    queryKey: ["job", activeQueue, selectedJob?.id],
    queryFn: () => api.job(activeQueue!, selectedJob!.id),
    enabled: Boolean(isAuthed && activeQueue && selectedJob)
  });
  const audit = useQuery({
    queryKey: ["audit", activeQueue, auditAction, auditJobId],
    queryFn: () => api.audit({ queueName: activeQueue, action: auditAction, jobId: auditJobId }),
    enabled: isAuthed
  });
  const connections = useQuery({ queryKey: ["connections"], queryFn: api.connections, enabled: isAuthed });
  const savedFilters = useQuery({ queryKey: ["filters"], queryFn: api.filters, enabled: isAuthed });
  const readOnly = Boolean(appConfig.data?.readOnlyMode || session?.user.role === "viewer");

  useEffect(() => {
    setEditedPayload(JSON.stringify(jobDetail.data?.data ?? {}, null, 2));
  }, [jobDetail.data?.id, jobDetail.data?.data]);

  const refreshQueue = () => {
    queryClient.invalidateQueries({ queryKey: ["queues"] });
    queryClient.invalidateQueries({ queryKey: ["metrics", activeQueue] });
    queryClient.invalidateQueries({ queryKey: ["jobs", activeQueue] });
    queryClient.invalidateQueries({ queryKey: ["audit"] });
  };

  const refreshConnectionsAndQueues = () => {
    queryClient.invalidateQueries({ queryKey: ["connections"] });
    setSelectedQueue(undefined);
    setSelectedJob(undefined);
    refreshQueue();
  };

  const onMutationError = (error: Error) => setErrorMessage(error.message);
  const pause = useMutation({ mutationFn: () => api.pauseQueue(activeQueue!), onSuccess: refreshQueue, onError: onMutationError });
  const resume = useMutation({ mutationFn: () => api.resumeQueue(activeQueue!), onSuccess: refreshQueue, onError: onMutationError });
  const createJob = useMutation({
    mutationFn: (input: { name: string; data: unknown }) => api.createJob(activeQueue!, input.name, input.data),
    onSuccess: () => {
      setNewJobName("default");
      setNewJobPayload("{}");
      setErrorMessage(undefined);
      setState("waiting");
      refreshQueue();
    },
    onError: onMutationError
  });
  const retry = useMutation({
    mutationFn: (payload?: unknown) => api.retryJob(activeQueue!, selectedJob!.id, payload),
    onSuccess: refreshQueue,
    onError: onMutationError
  });
  const promote = useMutation({
    mutationFn: () => api.promoteJob(activeQueue!, selectedJob!.id),
    onSuccess: refreshQueue,
    onError: onMutationError
  });
  const remove = useMutation({
    mutationFn: () => api.removeJob(activeQueue!, selectedJob!.id),
    onSuccess: () => {
      setSelectedJob(undefined);
      refreshQueue();
    },
    onError: onMutationError
  });
  const createConnection = useMutation({
    mutationFn: () => api.createConnection(connectionName, connectionUrl),
    onSuccess: () => {
      setConnectionName("");
      setConnectionUrl("");
      refreshConnectionsAndQueues();
    },
    onError: onMutationError
  });
  const createFilter = useMutation({
    mutationFn: () => api.createFilter(filterName || `${activeQueue} ${state}`, activeQueue!, { state, search }),
    onSuccess: () => {
      setFilterName("");
      queryClient.invalidateQueries({ queryKey: ["filters"] });
    },
    onError: onMutationError
  });
  const removeFilter = useMutation({
    mutationFn: (id: string) => api.removeFilter(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["filters"] }),
    onError: onMutationError
  });
  const activateConnection = useMutation({
    mutationFn: (id: string) => api.activateConnection(id),
    onSuccess: refreshConnectionsAndQueues,
    onError: onMutationError
  });
  const testConnection = useMutation({
    mutationFn: (id: string) => api.testConnection(id),
    onSuccess: (result) => setConnectionMessage(result.message),
    onError: onMutationError
  });
  const removeConnection = useMutation({
    mutationFn: (id: string) => api.removeConnection(id),
    onSuccess: refreshConnectionsAndQueues,
    onError: onMutationError
  });
  const bulkRetry = useMutation({
    mutationFn: () => api.bulkRetryJobs(activeQueue!, selectedJobIds),
    onSuccess: () => {
      clearJobSelection();
      refreshQueue();
    },
    onError: onMutationError
  });
  const bulkPromote = useMutation({
    mutationFn: () => api.bulkPromoteJobs(activeQueue!, selectedJobIds),
    onSuccess: () => {
      clearJobSelection();
      refreshQueue();
    },
    onError: onMutationError
  });
  const bulkRemove = useMutation({
    mutationFn: () => api.bulkRemoveJobs(activeQueue!, selectedJobIds),
    onSuccess: () => {
      clearJobSelection();
      refreshQueue();
    },
    onError: onMutationError
  });

  const filteredJobs = (jobs.data ?? []).filter((job) => {
    const query = search.trim().toLowerCase();
    return !query || job.id.toLowerCase().includes(query) || job.name.toLowerCase().includes(query);
  });
  const hasNextPage = (jobs.data?.length ?? 0) === pageSize;
  const pageStart = page * pageSize + 1;
  const pageEnd = page * pageSize + (jobs.data?.length ?? 0);

  const login = useMutation({
    mutationFn: (input: { email: string; password: string }) => api.login(input.email, input.password),
    onSuccess: (nextSession) => {
      saveSession(nextSession);
      setSession(nextSession);
      setErrorMessage(undefined);
    },
    onError: onMutationError
  });

  const logout = () => {
    clearSession();
    setSession(undefined);
    queryClient.clear();
  };

  const retryWithEditedPayload = () => {
    try {
      const parsedPayload = JSON.parse(editedPayload);
      setPendingConfirmation({
        title: "Retry with edited payload?",
        message: `This will remove job #${selectedJob?.id} and enqueue a replacement with the edited payload.`,
        confirmLabel: "Retry edited",
        dangerous: true,
        onConfirm: () => retry.mutate(parsedPayload)
      });
    } catch {
      setErrorMessage("Edited payload must be valid JSON.");
    }
  };

  const submitNewJob = () => {
    if (!activeQueue) return;
    try {
      createJob.mutate({ name: newJobName.trim(), data: JSON.parse(newJobPayload) });
    } catch {
      setErrorMessage("New job payload must be valid JSON.");
    }
  };

  const confirmPauseQueue = () => {
    if (!activeQueue) return;
    setPendingConfirmation({
      title: "Pause queue?",
      message: `Workers will stop taking new jobs from "${activeQueue}" until the queue is resumed.`,
      confirmLabel: "Pause queue",
      dangerous: true,
      onConfirm: () => pause.mutate()
    });
  };

  const confirmRemoveJob = () => {
    if (!selectedJob) return;
    setPendingConfirmation({
      title: "Remove job?",
      message: `Job #${selectedJob.id} will be removed from "${activeQueue}". This cannot be undone.`,
      confirmLabel: "Remove job",
      dangerous: true,
      onConfirm: () => remove.mutate()
    });
  };

  const confirmRemoveConnection = (id: string, name: string) => {
    setPendingConfirmation({
      title: "Delete Redis connection?",
      message: `"${name}" will be removed from QueueScope. Jobs in Redis are not deleted.`,
      confirmLabel: "Delete connection",
      dangerous: true,
      onConfirm: () => removeConnection.mutate(id)
    });
  };

  const confirmBulkAction = (action: "retry" | "promote" | "remove") => {
    const mutation = action === "retry" ? bulkRetry : action === "promote" ? bulkPromote : bulkRemove;
    setPendingConfirmation({
      title: `${action[0].toUpperCase()}${action.slice(1)} selected jobs?`,
      message: `${selectedJobIds.length} selected jobs in "${activeQueue}" will be ${
        action === "remove" ? "removed" : action === "retry" ? "retried" : "promoted"
      }.`,
      confirmLabel: `${action[0].toUpperCase()}${action.slice(1)} selected`,
      dangerous: action === "remove",
      onConfirm: () => mutation.mutate()
    });
  };

  const runConfirmation = () => {
    pendingConfirmation?.onConfirm();
    setPendingConfirmation(undefined);
  };

  const applyFilter = (filter: { queueName: string; filterJson: unknown }) => {
    const value = filter.filterJson as { state?: QueueState; search?: string };
    setSelectedQueue(filter.queueName);
    if (value.state) setState(value.state);
    setSearch(value.search ?? "");
  };

  const copyPayload = async () => {
    await navigator.clipboard.writeText(JSON.stringify(jobDetail.data?.data ?? null, null, 2));
  };

  const downloadPayload = () => {
    const blob = new Blob([JSON.stringify(jobDetail.data?.data ?? null, null, 2)], { type: "application/json" });
    const href = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = href;
    link.download = `queuescope-${selectedJob?.id ?? "payload"}.json`;
    link.click();
    URL.revokeObjectURL(href);
  };

  if (!session) {
    return <LoginScreen isPending={login.isPending} message={errorMessage} onLogin={(email, password) => login.mutate({ email, password })} />;
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <Database size={24} />
          <div>
            <h1>QueueScope</h1>
            <p>BullMQ operations console</p>
          </div>
        </div>

        <section className="panel user-panel">
          <div>
            <span>{session.user.email}</span>
            <small>{session.user.role} session{readOnly ? " / read-only" : ""}</small>
          </div>
          <button className="icon-button" onClick={logout} title="Log out" type="button">
            <LogOut size={16} />
          </button>
        </section>

        <section className="panel">
          <div className="panel-title">
            <span>Redis Connection</span>
            <Database size={16} />
          </div>
          <div className="connection-list">
            {(connections.data ?? []).map((connection) => (
              <div className="connection-row" key={connection.id}>
                <div className="connection-heading">
                  <strong>{connection.name}</strong>
                  {connection.active ? (
                    <span className="status-pill">
                      <CheckCircle2 size={12} /> Active
                    </span>
                  ) : null}
                </div>
                <span>{connection.url}</span>
                <div className="connection-actions">
                  <button
                    disabled={readOnly || connection.active || activateConnection.isPending}
                    onClick={() => activateConnection.mutate(connection.id)}
                    type="button"
                  >
                    Use
                  </button>
                  <button disabled={testConnection.isPending} onClick={() => testConnection.mutate(connection.id)} type="button">
                    Test
                  </button>
                  <button
                    className="icon-button danger"
                    disabled={readOnly || removeConnection.isPending}
                    onClick={() => confirmRemoveConnection(connection.id, connection.name)}
                    title="Delete connection"
                    type="button"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
            {connectionMessage ? <p className="inline-note">{connectionMessage}</p> : null}
          </div>
          <form
            className="connection-form"
            onSubmit={(event) => {
              event.preventDefault();
              createConnection.mutate();
            }}
          >
            <input value={connectionName} onChange={(event) => setConnectionName(event.target.value)} placeholder="Connection name" />
            <input value={connectionUrl} onChange={(event) => setConnectionUrl(event.target.value)} placeholder="redis://localhost:6379" />
            <button disabled={readOnly || createConnection.isPending} type="submit">
              <Plus size={16} /> Add
            </button>
          </form>
        </section>

        <section className="panel">
          <div className="panel-title">
            <span>Queues</span>
            <button className="icon-button" onClick={refreshQueue} title="Refresh queues" type="button">
              <RefreshCw size={16} />
            </button>
          </div>
          <div className="queue-list">
            {(queues.data ?? []).map((queue) => (
              <button
                className={queue.name === activeQueue ? "queue-item active" : "queue-item"}
                key={queue.name}
                onClick={() => setSelectedQueue(queue.name)}
                type="button"
              >
                <span>{queue.name}</span>
                <strong>{queue.counts.failed}</strong>
              </button>
            ))}
            {!queues.isLoading && !queues.data?.length ? <p className="empty">No BullMQ queues found.</p> : null}
          </div>
        </section>

        <section className="panel audit-panel">
          <div className="panel-title">
            <span>Saved Filters</span>
            <ShieldCheck size={16} />
          </div>
          <div className="audit-list">
            {(savedFilters.data ?? []).slice(0, 8).map((filter) => (
              <div className="audit-row saved-filter-row" key={filter.id}>
                <button onClick={() => applyFilter(filter)} type="button">
                  <strong>{filter.name}</strong>
                  <span>{filter.queueName}</span>
                </button>
                <button className="icon-button danger" onClick={() => removeFilter.mutate(filter.id)} title="Delete filter" type="button">
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </section>
      </aside>

      <section className="workspace">
        {errorMessage ? (
          <div className="error-banner">
            <span>{errorMessage}</span>
            <button onClick={() => setErrorMessage(undefined)} type="button">Dismiss</button>
          </div>
        ) : null}

        <header className="topbar">
          <div>
            <p className="eyebrow">Active queue</p>
            <h2>{activeQueue ?? "Waiting for Redis data"}</h2>
          </div>
          <div className="toolbar">
            <button className={view === "jobs" ? "active" : ""} onClick={() => setView("jobs")} type="button">
              Jobs
            </button>
            <button className={view === "audit" ? "active" : ""} onClick={() => setView("audit")} type="button">
              Audit
            </button>
            <button disabled={readOnly || !activeQueue || pause.isPending} onClick={confirmPauseQueue} type="button">
              <Pause size={16} /> Pause
            </button>
            <button disabled={readOnly || !activeQueue || resume.isPending} onClick={() => resume.mutate()} type="button">
              <Play size={16} /> Resume
            </button>
          </div>
        </header>

        <section className="metrics-strip">
          <CountPill label="Waiting" value={metrics.data?.counts.waiting ?? 0} />
          <CountPill label="Active" value={metrics.data?.counts.active ?? 0} />
          <CountPill label="Failed" value={metrics.data?.counts.failed ?? 0} />
          <CountPill label="Delayed" value={metrics.data?.counts.delayed ?? 0} />
          <CountPill label="Completed" value={metrics.data?.counts.completed ?? 0} />
        </section>

        <section className="health-strip">
          <CountPill label="Total jobs" value={health.data?.totalJobs ?? 0} />
          <CountPill label="Failed rate %" value={Math.round((health.data?.failedRate ?? 0) * 100)} />
          <CountPill label="Oldest waiting min" value={Math.round((health.data?.oldestWaitingMs ?? 0) / 60000)} />
          <CountPill label="Snapshots" value={snapshots.data?.length ?? 0} />
        </section>

        {view === "jobs" ? <section className="jobs-section">
          <form
            className="create-job-form"
            onSubmit={(event) => {
              event.preventDefault();
              submitNewJob();
            }}
          >
            <input
              aria-label="Job name"
              value={newJobName}
              onChange={(event) => setNewJobName(event.target.value)}
              placeholder="Job name"
            />
            <textarea
              aria-label="Job payload"
              value={newJobPayload}
              onChange={(event) => setNewJobPayload(event.target.value)}
              placeholder="{}"
            />
            <button disabled={readOnly || !activeQueue || !newJobName.trim() || createJob.isPending} type="submit">
              <Plus size={16} /> Create
            </button>
          </form>
          <div className="jobs-controls">
            <div className="segmented" aria-label="Job state">
              {states.map((item) => (
                <button className={state === item ? "active" : ""} key={item} onClick={() => setState(item)} type="button">
                  {item}
                </button>
              ))}
            </div>
            <label className="search-box">
              <Search size={16} />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search job id or name" />
            </label>
            <form
              className="save-filter-form"
              onSubmit={(event) => {
                event.preventDefault();
                if (activeQueue) createFilter.mutate();
              }}
            >
              <input value={filterName} onChange={(event) => setFilterName(event.target.value)} placeholder="Filter name" />
              <button disabled={!activeQueue || createFilter.isPending} type="submit">
                <Save size={16} /> Save
              </button>
            </form>
          </div>

          <div className="jobs-pagination">
            <span>
              {jobs.data?.length ? `${pageStart}-${pageEnd}` : "0"} jobs in this page
              {selectedJobIds.length ? ` / ${selectedJobIds.length} selected` : ""}
            </span>
            <div>
              <button disabled={readOnly || !selectedJobIds.length || bulkRetry.isPending} onClick={() => confirmBulkAction("retry")} type="button">
                Retry selected
              </button>
              <button disabled={readOnly || !selectedJobIds.length || bulkPromote.isPending} onClick={() => confirmBulkAction("promote")} type="button">
                Promote selected
              </button>
              <button className="danger" disabled={readOnly || !selectedJobIds.length || bulkRemove.isPending} onClick={() => confirmBulkAction("remove")} type="button">
                Remove selected
              </button>
              <button disabled={page === 0 || jobs.isFetching} onClick={() => setPage(page - 1)} type="button">
                <ChevronLeft size={16} /> Previous
              </button>
              <button disabled={!hasNextPage || jobs.isFetching} onClick={() => setPage(page + 1)} type="button">
                Next <ChevronRight size={16} />
              </button>
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Job</th>
                  <th>Select</th>
                  <th>State</th>
                  <th>Attempts</th>
                  <th>Created</th>
                  <th>Failure</th>
                </tr>
              </thead>
              <tbody>
                {filteredJobs.map((job: JobSummary) => (
                  <tr
                    className={selectedJob?.id === job.id ? "selected" : ""}
                    key={job.id}
                    onClick={() => setSelectedJob(job)}
                  >
                    <td>
                      <strong>#{job.id}</strong>
                      <span>{job.name}</span>
                    </td>
                    <td>
                      <input
                        checked={selectedJobIds.includes(job.id)}
                        onChange={() => toggleJobSelection(job.id)}
                        onClick={(event) => event.stopPropagation()}
                        type="checkbox"
                      />
                    </td>
                    <td><span className={`state ${job.state}`}>{job.state}</span></td>
                    <td>{job.attemptsMade}</td>
                    <td>{formatDate(job.timestamp)}</td>
                    <td className="failure">{job.failedReason ?? "None"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!jobs.isLoading && !filteredJobs.length ? (
              <div className="empty-state">
                <ListFilter size={28} />
                <p>No jobs match this view.</p>
              </div>
            ) : null}
          </div>
        </section> : (
          <section className="jobs-section">
            <div className="jobs-controls">
              <label className="search-box">
                <Search size={16} />
                <input value={auditAction} onChange={(event) => setAuditAction(event.target.value)} placeholder="Filter action" />
              </label>
              <label className="search-box">
                <Search size={16} />
                <input value={auditJobId} onChange={(event) => setAuditJobId(event.target.value)} placeholder="Filter job id" />
              </label>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Action</th>
                    <th>User</th>
                    <th>Queue</th>
                    <th>Job</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {(audit.data ?? []).map((entry) => (
                    <tr key={entry.id}>
                      <td><strong>{entry.action.replaceAll("_", " ")}</strong></td>
                      <td>{entry.userEmail ?? entry.userId ?? "Unknown"}</td>
                      <td>{entry.queueName ?? "system"}</td>
                      <td>{entry.jobId ?? "None"}</td>
                      <td>{new Date(entry.createdAt).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </section>

      <aside className="detail-drawer">
        {selectedJob ? (
          <>
            <div className="drawer-header">
              <p className="eyebrow">Job detail</p>
              <h3>#{selectedJob.id}</h3>
              <span>{selectedJob.name}</span>
            </div>
            <div className="drawer-actions">
              <button disabled={readOnly || retry.isPending} onClick={() => retry.mutate(undefined)} type="button">
                <RotateCcw size={16} /> Retry
              </button>
              <button disabled={readOnly || promote.isPending} onClick={() => promote.mutate()} type="button">
                <Upload size={16} /> Promote
              </button>
              <button className="danger" disabled={readOnly || remove.isPending} onClick={confirmRemoveJob} type="button">
                <Trash2 size={16} /> Remove
              </button>
            </div>
            <div className="detail-grid">
              <span><Clock size={14} /> Created {formatDate(selectedJob.timestamp)}</span>
              <span><Activity size={14} /> Processed {formatDate(selectedJob.processedOn)}</span>
            </div>
            <JsonBlock title="Payload" value={jobDetail.data?.data} />
            <div className="payload-tools">
              <button onClick={copyPayload} type="button"><Copy size={16} /> Copy</button>
              <button onClick={downloadPayload} type="button"><Download size={16} /> Download</button>
            </div>
            <section className="json-block">
              <h4>Edit payload and retry</h4>
              <textarea value={editedPayload} onChange={(event) => setEditedPayload(event.target.value)} />
              <button disabled={readOnly || retry.isPending} onClick={retryWithEditedPayload} type="button">
                <Save size={16} /> Retry edited payload
              </button>
            </section>
            <JsonBlock title="Options" value={jobDetail.data?.opts} />
            <JsonBlock title="Return value" value={jobDetail.data?.returnvalue} />
            {jobDetail.data?.stacktrace?.length ? <JsonBlock title="Stacktrace" value={jobDetail.data.stacktrace} /> : null}
          </>
        ) : (
          <div className="drawer-empty">
            <Activity size={30} />
            <p>Select a job to inspect payloads, attempts, stack traces, and controls.</p>
          </div>
        )}
      </aside>

      {pendingConfirmation ? (
        <ConfirmDialog
          confirmation={pendingConfirmation}
          isPending={
            pause.isPending ||
            retry.isPending ||
            remove.isPending ||
            removeConnection.isPending ||
            bulkRetry.isPending ||
            bulkPromote.isPending ||
            bulkRemove.isPending
          }
          onCancel={() => setPendingConfirmation(undefined)}
          onConfirm={runConfirmation}
        />
      ) : null}
    </main>
  );
}

function LoginScreen({
  isPending,
  message,
  onLogin
}: {
  isPending: boolean;
  message?: string;
  onLogin: (email: string, password: string) => void;
}) {
  const [email, setEmail] = useState("admin@queuescope.local");
  const [password, setPassword] = useState("queuescope");

  return (
    <main className="login-shell">
      <form
        className="login-panel"
        onSubmit={(event) => {
          event.preventDefault();
          onLogin(email, password);
        }}
      >
        <div className="brand">
          <Database size={26} />
          <div>
            <h1>QueueScope</h1>
            <p>Sign in to manage BullMQ queues</p>
          </div>
        </div>
        {message ? <p className="form-error">{message}</p> : null}
        <label>
          <span>Email</span>
          <input value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label>
          <span>Password</span>
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
        </label>
        <button disabled={isPending} type="submit">
          Sign in
        </button>
      </form>
    </main>
  );
}

function JsonBlock({ title, value }: { title: string; value: unknown }) {
  return (
    <section className="json-block">
      <h4>{title}</h4>
      <pre>{JSON.stringify(value ?? null, null, 2)}</pre>
    </section>
  );
}

function ConfirmDialog({
  confirmation,
  isPending,
  onCancel,
  onConfirm
}: {
  confirmation: PendingConfirmation;
  isPending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="modal-backdrop" role="presentation">
      <section aria-modal="true" className="confirm-dialog" role="dialog">
        <div>
          <h3>{confirmation.title}</h3>
          <p>{confirmation.message}</p>
        </div>
        <div className="confirm-actions">
          <button disabled={isPending} onClick={onCancel} type="button">
            Cancel
          </button>
          <button className={confirmation.dangerous ? "danger" : ""} disabled={isPending} onClick={onConfirm} type="button">
            {confirmation.confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}
