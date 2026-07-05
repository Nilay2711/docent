import { useEffect, useState } from "react";
import { useAuth } from "@clerk/clerk-react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import BotCard from "../components/BotCard";
import Spinner from "../components/Spinner";
import { fmtDate, fmtDateTime } from "../utils/date";

const fmtNum = (n) => {
  const v = Number(n || 0);
  if (v >= 1_000_000) return (v / 1_000_000).toFixed(1) + "M";
  if (v >= 1_000) return (v / 1_000).toFixed(1) + "k";
  return String(v);
};

const STATUS_BADGE = {
  completed: "bg-green-500/10 text-green-400",
  processing: "bg-primary/10 text-primary",
  failed: "bg-error/10 text-error",
  pending: "bg-secondary-container/40 text-secondary",
};

function Dashboard() {
  const { getToken } = useAuth();
  const navigate = useNavigate();

  const [bots, setBots] = useState([]);
  const [botLimit, setBotLimit] = useState(3);
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState(null);
  const [creating, setCreating] = useState(false);

  const atLimit = bots.length >= botLimit;

  const authHeader = async () => ({
    headers: { Authorization: `Bearer ${await getToken()}` },
  });

  const loadBots = async () => {
    try {
      const response = await api.get("/bots", await authHeader());
      setBots(response.data.bots || []);
      if (typeof response.data.bot_limit === "number") {
        setBotLimit(response.data.bot_limit);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const loadSummary = async () => {
    try {
      const res = await api.get("/dashboard", await authHeader());
      setSummary(res.data);
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    loadBots();
    loadSummary();
    const onCreating = () => setCreating(true);
    const onChange = async () => {
      await loadBots();
      loadSummary();
      setCreating(false);
    };
    window.addEventListener("bots:creating", onCreating);
    window.addEventListener("bots:changed", onChange);
    return () => {
      window.removeEventListener("bots:creating", onCreating);
      window.removeEventListener("bots:changed", onChange);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-refresh while any bot is still processing.
  useEffect(() => {
    const anyNotReady = bots.some((b) => b.ready === false);
    if (!anyNotReady) return;
    const id = setInterval(() => {
      loadBots();
      loadSummary();
    }, 4000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bots]);

  const createBot = async () => {
    if (bots.length >= botLimit) return;
    try {
      await api.post("/bots", {}, await authHeader());
      window.dispatchEvent(new Event("bots:changed"));
      await loadBots();
      loadSummary();
    } catch (error) {
      console.error(error);
    }
  };

  const stats = summary?.stats;
  const quota = summary?.quota;
  const usedPct = quota ? Math.min(100, (quota.bots_used / quota.bot_limit) * 100) : 0;

  const KPIS = [
    {
      label: "Bots",
      value: stats ? stats.bots_total : "—",
      icon: "smart_toy",
      sub: stats ? `${stats.bots_active} active` : "",
    },
    {
      label: "Documents",
      value: stats ? stats.documents : "—",
      icon: "description",
      sub: stats ? `${stats.documents_active} active` : "",
    },
    {
      label: "Conversations",
      value: stats ? stats.conversations : "—",
      icon: "forum",
    },
    {
      label: "Tokens Used",
      value: stats ? fmtNum(stats.tokens) : "—",
      icon: "toll",
    },
  ];

  return (
    <div className="max-w-container-max mx-auto">
      {/* Header */}
      <div className="mb-6">
        <h2 className="text-3xl font-semibold tracking-tight text-on-surface">
          Overview
        </h2>
        <p className="text-on-surface-variant mt-1">
          Your workspace at a glance
        </p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter mb-gutter">
        {KPIS.map((k) => (
          <div
            key={k.label}
            className="rounded-xl bg-surface-container-low border border-surface-variant p-5"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm text-on-surface-variant">{k.label}</p>
              <span className="material-symbols-outlined text-primary text-xl">
                {k.icon}
              </span>
            </div>
            <p className="text-3xl font-semibold text-on-surface mt-2">{k.value}</p>
            {k.sub && <p className="text-xs text-on-surface-variant mt-1">{k.sub}</p>}
          </div>
        ))}
      </div>

      {/* Quota */}
      {quota && (
        <div className="rounded-xl bg-surface-container-low border border-surface-variant p-5 mb-gutter">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-medium text-on-surface">Bot Usage</p>
            <p className="text-sm text-on-surface-variant">
              {quota.bots_used} / {quota.bot_limit} used
              {atLimit && (
                <span className="text-outline"> · plans coming soon</span>
              )}
            </p>
          </div>
          <div className="h-2 rounded-full bg-surface-container overflow-hidden">
            <div
              className={`h-full rounded-full ${atLimit ? "bg-tertiary" : "bg-primary"}`}
              style={{ width: `${usedPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Assistants */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-xl font-semibold text-on-surface">Your Assistants</h3>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-56 rounded-lg bg-surface-container border border-surface-variant animate-pulse"
            />
          ))}
        </div>
      ) : bots.length === 0 && !creating ? (
        <div className="flex flex-col items-center justify-center py-16 text-center border border-dashed border-surface-variant rounded-xl">
          <div className="w-14 h-14 rounded-xl bg-primary-container/20 flex items-center justify-center mb-4">
            <span className="material-symbols-outlined text-primary text-3xl">
              smart_toy
            </span>
          </div>
          <h3 className="text-lg font-semibold text-on-surface">No bots yet</h3>
          <p className="text-on-surface-variant mt-1 mb-5">
            Create your first AI assistant to get started.
          </p>
          <button
            onClick={createBot}
            className="h-11 px-5 flex items-center gap-2 rounded-lg bg-primary-container text-on-primary-container font-medium hover:opacity-90 transition-opacity"
          >
            <span className="material-symbols-outlined text-lg">add</span>
            Create Bot
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter">
          {creating && (
            <div className="h-56 rounded-lg bg-surface-container border border-surface-variant animate-pulse flex items-center justify-center">
              <Spinner size={28} />
            </div>
          )}
          {bots.map((bot) => (
            <BotCard key={bot.bot_id} bot={bot} />
          ))}
        </div>
      )}

      {/* Recent activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter mt-gutter">
        {/* Recent uploads */}
        <div className="rounded-xl bg-surface-container-low border border-surface-variant overflow-hidden">
          <div className="px-5 py-4 border-b border-surface-variant">
            <h3 className="font-semibold text-on-surface">Recent Uploads</h3>
          </div>
          <div className="divide-y divide-surface-variant">
            {!summary?.recent_jobs?.length ? (
              <p className="px-5 py-8 text-center text-sm text-on-surface-variant">
                No uploads yet.
              </p>
            ) : (
              summary.recent_jobs.map((j) => (
                <div
                  key={j.job_id}
                  onClick={() => j.bot_id && navigate(`/bot/${j.bot_id}`)}
                  className="px-5 py-3 flex items-center gap-3 cursor-pointer hover:bg-surface-container transition-colors"
                >
                  <span className="material-symbols-outlined text-on-surface-variant">
                    description
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-on-surface truncate">{j.file_name || "—"}</p>
                    <p className="text-xs text-on-surface-variant truncate">
                      {j.bot_name} · {fmtDate(j.created_at)}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-xs px-2 py-1 rounded-full ${
                      STATUS_BADGE[(j.status || "").toLowerCase()] ||
                      "bg-surface-variant text-on-surface-variant"
                    }`}
                  >
                    {j.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent conversations */}
        <div className="rounded-xl bg-surface-container-low border border-surface-variant overflow-hidden">
          <div className="px-5 py-4 border-b border-surface-variant">
            <h3 className="font-semibold text-on-surface">Recent Conversations</h3>
          </div>
          <div className="divide-y divide-surface-variant">
            {!summary?.recent_conversations?.length ? (
              <p className="px-5 py-8 text-center text-sm text-on-surface-variant">
                No conversations yet.
              </p>
            ) : (
              summary.recent_conversations.map((c) => (
                <div
                  key={c.session_id}
                  onClick={() => c.bot_id && navigate(`/chat/${c.bot_id}`)}
                  className="px-5 py-3 flex items-center gap-3 cursor-pointer hover:bg-surface-container transition-colors"
                >
                  <span className="material-symbols-outlined text-on-surface-variant">
                    forum
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-on-surface truncate">
                      {c.title || "Untitled conversation"}
                    </p>
                    <p className="text-xs text-on-surface-variant truncate">
                      {c.bot_name} · {fmtDateTime(c.created_at)}
                    </p>
                  </div>
                  <span className="material-symbols-outlined text-on-surface-variant text-base shrink-0">
                    chevron_right
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
