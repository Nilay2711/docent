import { useEffect, useState } from "react";
import { useAuth } from "@clerk/clerk-react";
import api from "../services/api";
import Spinner from "../components/Spinner";
import Tooltip from "../components/Tooltip";
import { fmtDate, fmtDateTime } from "../utils/date";

const STATUS_BADGE = {
  completed: "bg-green-500/10 text-green-400",
  processing: "bg-primary/10 text-primary",
  failed: "bg-error/10 text-error",
  pending: "bg-secondary-container/40 text-secondary",
  cancelled: "bg-surface-variant text-on-surface-variant",
};

function StatusPill({ status }) {
  const key = (status || "").toLowerCase();
  const cls = STATUS_BADGE[key] || "bg-surface-variant text-on-surface-variant";
  return (
    <span className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full ${cls}`}>
      {key === "processing" && (
        <span className="material-symbols-outlined text-sm animate-spin">
          progress_activity
        </span>
      )}
      {status || "unknown"}
    </span>
  );
}

function Jobs() {
  const { getToken } = useAuth();
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [logJob, setLogJob] = useState(null);
  const [retryingId, setRetryingId] = useState(null);

  const authHeader = async () => ({
    headers: { Authorization: `Bearer ${await getToken()}` },
  });

  const load = async () => {
    try {
      const res = await api.get("/jobs", await authHeader());
      setJobs(res.data.jobs || []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const retry = async (job) => {
    try {
      setRetryingId(job.job_id);
      await api.post(`/jobs/${job.job_id}/retry`, {}, await authHeader());
      await load();
    } catch (error) {
      console.error(error);
      alert(error.response?.data?.detail || "Retry failed");
    } finally {
      setRetryingId(null);
    }
  };

  const cancel = async (job) => {
    try {
      setRetryingId(job.job_id);
      await api.post(`/jobs/${job.job_id}/cancel`, {}, await authHeader());
      await load();
    } catch (error) {
      console.error(error);
      alert(error.response?.data?.detail || "Cancel failed");
    } finally {
      setRetryingId(null);
    }
  };

  useEffect(() => {
    load();
  }, []);

  // Auto-refresh while any job is still processing.
  useEffect(() => {
    if (!jobs.some((j) => (j.status || "").toLowerCase() === "processing")) return;
    const id = setInterval(load, 4000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobs]);

  const s = (x) => (x || "").toLowerCase();
  const total = jobs.length;
  const processing = jobs.filter((j) => s(j.status) === "processing").length;
  const completed = jobs.filter((j) => s(j.status) === "completed").length;
  const failed = jobs.filter((j) => s(j.status) === "failed").length;
  const successRate =
    completed + failed > 0
      ? Math.round((completed / (completed + failed)) * 100) + "%"
      : "—";

  const STATS = [
    { label: "Total Jobs", value: total, tone: "text-on-surface" },
    { label: "Processing", value: processing, tone: "text-primary" },
    { label: "Success Rate", value: successRate, tone: "text-green-400" },
    { label: "Failed", value: failed, tone: "text-error" },
  ];

  return (
    <div className="max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-3xl font-semibold tracking-tight text-on-surface">
            System Jobs
          </h2>
          <p className="text-on-surface-variant mt-1">
            Document processing &amp; embedding tasks
          </p>
        </div>
        <button
          onClick={load}
          className="h-11 px-5 flex items-center gap-2 rounded-lg border border-surface-variant text-on-surface hover:border-primary hover:text-primary transition-colors"
        >
          <span className="material-symbols-outlined text-lg">refresh</span>
          Refresh
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter mb-gutter">
        {STATS.map((st) => (
          <div
            key={st.label}
            className="rounded-xl bg-surface-container-low border border-surface-variant p-5"
          >
            <p className="text-sm text-on-surface-variant">{st.label}</p>
            <p className={`text-3xl font-semibold mt-2 ${st.tone}`}>{st.value}</p>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="rounded-xl border border-surface-variant overflow-hidden">
        {loading ? (
          <div className="px-5 py-12 flex flex-col items-center gap-2 text-on-surface-variant text-sm">
            <Spinner size={28} />
            Loading jobs...
          </div>
        ) : jobs.length === 0 ? (
          <div className="px-5 py-12 text-center text-on-surface-variant text-sm">
            No jobs yet. Upload a document to a bot to start one.
          </div>
        ) : (
          <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[640px]">
            <thead className="bg-surface-container-low text-on-surface-variant">
              <tr>
                <th className="text-left font-medium px-5 py-3">File</th>
                <th className="text-left font-medium px-5 py-3">Bot</th>
                <th className="text-left font-medium px-5 py-3">Status</th>
                <th className="text-left font-medium px-5 py-3">Created</th>
                <th className="px-5 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-variant">
              {jobs.map((j) => (
                <tr
                  key={j.job_id}
                  className="hover:bg-surface-container transition-colors"
                >
                  <td className="px-5 py-3 text-on-surface">
                    <Tooltip label={j.file_name} className="max-w-[240px]">
                      <span className="block truncate">{j.file_name || "—"}</span>
                    </Tooltip>
                  </td>
                  <td className="px-5 py-3 text-on-surface-variant">
                    <Tooltip label={j.bot_name} className="max-w-[200px]">
                      <span className="block truncate">{j.bot_name || "—"}</span>
                    </Tooltip>
                  </td>
                  <td className="px-5 py-3">
                    {s(j.status) === "failed" && j.error ? (
                      <Tooltip label={j.error}>
                        <StatusPill status={j.status} />
                      </Tooltip>
                    ) : (
                      <StatusPill status={j.status} />
                    )}
                  </td>
                  <td className="px-5 py-3 font-code text-on-surface-variant">
                    <Tooltip label={fmtDateTime(j.created_at)}>
                      <span>{fmtDate(j.created_at)}</span>
                    </Tooltip>
                  </td>
                  <td className="px-5 py-3 text-right">
                    {s(j.status) === "processing" && (
                      <button
                        onClick={() => cancel(j)}
                        disabled={retryingId === j.job_id}
                        className="text-xs px-2.5 py-1.5 rounded-lg border border-error/40 text-error hover:bg-error/10 disabled:opacity-50 transition-colors inline-flex items-center gap-1"
                      >
                        {retryingId === j.job_id ? (
                          <Spinner size={14} />
                        ) : (
                          <span className="material-symbols-outlined text-sm">stop_circle</span>
                        )}
                        Cancel
                      </button>
                    )}
                    {s(j.status) === "failed" && (
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setLogJob(j)}
                          className="text-xs px-2.5 py-1.5 rounded-lg border border-surface-variant text-on-surface hover:border-primary hover:text-primary transition-colors"
                        >
                          Log
                        </button>
                        <button
                          onClick={() => retry(j)}
                          disabled={retryingId === j.job_id}
                          className="text-xs px-2.5 py-1.5 rounded-lg bg-primary-container text-on-primary-container hover:opacity-90 disabled:opacity-50 transition-opacity inline-flex items-center gap-1"
                        >
                          {retryingId === j.job_id ? (
                            <Spinner size={14} />
                          ) : (
                            <span className="material-symbols-outlined text-sm">refresh</span>
                          )}
                          Retry
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        )}
      </div>

      {/* Error log modal */}
      {logJob && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setLogJob(null)}
        >
          <div
            className="w-full max-w-lg rounded-xl bg-surface-container border border-surface-variant"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-surface-variant flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-semibold text-on-surface truncate">Error Log</h3>
                <p className="text-xs text-on-surface-variant truncate">
                  {logJob.file_name} · {logJob.bot_name}
                </p>
              </div>
              <button
                onClick={() => setLogJob(null)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high"
              >
                <span className="material-symbols-outlined text-lg">close</span>
              </button>
            </div>
            <div className="p-5">
              <pre className="text-xs font-code text-error whitespace-pre-wrap [overflow-wrap:anywhere] max-h-80 overflow-y-auto bg-surface-container-lowest rounded-lg p-4 border border-surface-variant">
                {logJob.error || "No error details recorded."}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Jobs;
