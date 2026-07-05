import { useEffect, useState } from "react";
import { useAuth } from "@clerk/clerk-react";
import api from "../services/api";
import Spinner from "../components/Spinner";
import Tooltip from "../components/Tooltip";

const fmtNum = (n) => {
  const v = Number(n || 0);
  if (v >= 1_000_000) return (v / 1_000_000).toFixed(1) + "M";
  if (v >= 1_000) return (v / 1_000).toFixed(1) + "k";
  return String(v);
};

// Categorical palette for data viz — harmonized with the dark theme.
const CHART_COLORS = [
  "#c3c0ff", // indigo/lavender
  "#7fd1c7", // teal
  "#ffb695", // amber
  "#f3a4c9", // rose
  "#8fd694", // green
  "#7cc4f0", // sky
];

// "2026-07-05" -> "05/07"
const shortDate = (iso) => {
  const [, m, d] = String(iso).split("-");
  return d && m ? `${d}/${m}` : iso;
};

function TokenBarChart({ data }) {
  const max = Math.max(...data.map((d) => d.tokens), 1);
  const gridlines = [1, 0.75, 0.5, 0.25, 0];

  return (
    <div>
      <div className="relative h-56 pl-12">
        {/* Y gridlines + labels */}
        {gridlines.map((g) => (
          <div
            key={g}
            className="absolute left-0 right-0 flex items-center"
            style={{ top: `${(1 - g) * 100}%` }}
          >
            <span className="w-11 pr-2 text-right text-[10px] text-outline shrink-0">
              {fmtNum(Math.round(max * g))}
            </span>
            <div className="flex-1 border-t border-surface-variant/60" />
          </div>
        ))}

        {/* Bars */}
        <div className="absolute inset-0 left-12 flex items-end gap-2">
          {data.map((d) => (
            <div key={d.date} className="flex-1 h-full flex items-end justify-center">
              <Tooltip
                label={`${d.tokens.toLocaleString()} tokens`}
                className="w-full h-full flex items-end justify-center"
              >
                <div
                  className="w-full max-w-[36px] rounded-t bg-primary hover:opacity-80 transition-all min-h-[3px]"
                  style={{ height: `${(d.tokens / max) * 100}%` }}
                />
              </Tooltip>
            </div>
          ))}
        </div>
      </div>

      {/* X labels */}
      <div className="flex gap-2 mt-2 pl-12">
        {data.map((d) => (
          <div key={d.date} className="flex-1 text-center text-[10px] text-outline">
            {shortDate(d.date)}
          </div>
        ))}
      </div>
    </div>
  );
}

function Analytics() {
  const { getToken } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const token = await getToken();
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
        const res = await api.get(`/analytics?tz=${encodeURIComponent(tz)}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setData(res.data);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-32 gap-2 text-on-surface-variant">
        <Spinner size={32} />
        <p className="text-sm">Loading analytics...</p>
      </div>
    );
  }

  const s = data?.summary || {};
  const daily = data?.daily || [];
  const byBot = data?.by_bot || [];
  const hasUsage = (s.queries || 0) > 0;

  const KPI = [
    { label: "Total Tokens", value: fmtNum(s.total_tokens) },
    { label: "Total Queries", value: fmtNum(s.queries) },
    { label: "Prompt Tokens", value: fmtNum(s.prompt_tokens) },
    { label: "Completion Tokens", value: fmtNum(s.completion_tokens) },
  ];

  return (
    <div className="max-w-container-max mx-auto">
      <div className="mb-8">
        <h2 className="text-3xl font-semibold tracking-tight text-on-surface">
          Analytics
        </h2>
        <p className="text-on-surface-variant mt-1">Token usage across all assistants</p>
      </div>

      {!hasUsage ? (
        <div className="flex flex-col items-center justify-center py-24 text-center border border-dashed border-surface-variant rounded-xl">
          <div className="w-14 h-14 rounded-xl bg-primary-container/20 flex items-center justify-center mb-4">
            <span className="material-symbols-outlined text-primary text-3xl">
              monitoring
            </span>
          </div>
          <h3 className="text-lg font-semibold text-on-surface">No usage yet</h3>
          <p className="text-on-surface-variant mt-1">
            Chat with a bot to start generating analytics.
          </p>
        </div>
      ) : (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter mb-gutter">
            {KPI.map((k) => (
              <div
                key={k.label}
                className="rounded-xl bg-surface-container-low border border-surface-variant p-5"
              >
                <p className="text-sm text-on-surface-variant">{k.label}</p>
                <p className="text-3xl font-semibold text-on-surface mt-2">{k.value}</p>
              </div>
            ))}
          </div>

          {/* Daily token usage */}
          <div className="rounded-xl bg-surface-container-low border border-surface-variant p-6 mb-gutter">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="font-semibold text-on-surface">Token Usage per Day</h3>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  Total tokens used each day
                </p>
              </div>
              <span className="text-sm text-on-surface-variant">
                Last {daily.length} day{daily.length === 1 ? "" : "s"}
              </span>
            </div>
            {daily.length === 0 ? (
              <p className="py-12 text-center text-sm text-on-surface-variant">
                No daily data yet.
              </p>
            ) : (
              <TokenBarChart data={daily} />
            )}
          </div>

          {/* Per-bot */}
          <div className="rounded-xl bg-surface-container-low border border-surface-variant p-6">
            <h3 className="font-semibold text-on-surface mb-5">Usage by Bot</h3>
            {byBot.length === 0 ? (
              <p className="text-sm text-on-surface-variant">No per-bot usage yet.</p>
            ) : (
              <div className="space-y-4">
                {byBot.map((b, i) => (
                  <div key={b.bot_name}>
                    <div className="flex justify-between text-sm mb-1.5">
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }}
                        />
                        <span className="text-on-surface truncate">{b.bot_name}</span>
                      </span>
                      <span className="font-code text-on-surface-variant shrink-0 ml-2">
                        {fmtNum(b.tokens)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-surface-container overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${b.pct}%`,
                          backgroundColor: CHART_COLORS[i % CHART_COLORS.length],
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default Analytics;
