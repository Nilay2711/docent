import { useEffect, useState } from "react";
import { useAuth, UserProfile } from "@clerk/clerk-react";
import api from "../services/api";
import Spinner from "../components/Spinner";

const fmtNum = (n) => {
  const v = Number(n || 0);
  if (v >= 1_000_000) return (v / 1_000_000).toFixed(1) + "M";
  if (v >= 1_000) return (v / 1_000).toFixed(1) + "k";
  return String(v);
};

const clerkAppearance = {
  variables: {
    colorPrimary: "#c3c0ff",
    colorBackground: "#122131",
    colorInputBackground: "#010f1f",
    colorInputText: "#d4e4fa",
    colorText: "#d4e4fa",
    colorTextSecondary: "#c7c4d8",
    borderRadius: "0.5rem",
  },
  elements: {
    rootBox: "w-full",
    card: "bg-transparent shadow-none",
    navbar: "hidden",
    scrollBox: "bg-transparent",
  },
};

function Section({ title, desc, children }) {
  return (
    <section className="rounded-xl bg-surface-container-low border border-surface-variant p-6">
      <h3 className="font-semibold text-on-surface">{title}</h3>
      {desc && <p className="text-sm text-on-surface-variant mt-0.5 mb-4">{desc}</p>}
      {!desc && <div className="mb-4" />}
      {children}
    </section>
  );
}

function Settings() {
  const { getToken } = useAuth();

  const [loading, setLoading] = useState(true);
  const [me, setMe] = useState(null);
  const [dash, setDash] = useState(null);
  const [modelGroups, setModelGroups] = useState([]);

  const [org, setOrg] = useState("");
  const [savingOrg, setSavingOrg] = useState(false);
  const [orgSaved, setOrgSaved] = useState(false);

  const [model, setModel] = useState("gpt-4o-mini");
  const [savingModel, setSavingModel] = useState(false);

  const [billingBusy, setBillingBusy] = useState(false);
  const [justUpgraded, setJustUpgraded] = useState(false);

  const authHeader = async () => ({
    headers: { Authorization: `Bearer ${await getToken()}` },
  });

  useEffect(() => {
    const load = async () => {
      try {
        const h = await authHeader();
        const [meRes, dashRes, modelsRes] = await Promise.all([
          api.get("/me", h),
          api.get("/dashboard", h),
          api.get("/models", h),
        ]);
        const u = meRes.data.user || {};
        setMe(u);
        setOrg(u.organization || "");
        setModel(u.default_model || "gpt-4o-mini");
        setDash(dashRes.data);
        setModelGroups(modelsRes.data.groups || []);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    load();
    // Returning from Stripe checkout.
    if (new URLSearchParams(window.location.search).get("upgraded") === "1") {
      setJustUpgraded(true);
      window.history.replaceState({}, "", "/settings");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const goCheckout = async () => {
    try {
      setBillingBusy(true);
      const res = await api.post("/billing/checkout", {}, await authHeader());
      window.location.href = res.data.url;
    } catch (error) {
      console.error(error);
      setBillingBusy(false);
    }
  };

  const cancelPlan = async () => {
    if (!window.confirm("Cancel Pro? You keep Pro until the current billing period ends.")) return;
    try {
      setBillingBusy(true);
      await api.post("/billing/cancel", {}, await authHeader());
      alert("Subscription cancelled. Pro stays active until the period ends.");
    } catch (error) {
      console.error(error);
      alert(error.response?.data?.detail || "Cancel failed");
    } finally {
      setBillingBusy(false);
    }
  };

  const saveOrg = async () => {
    try {
      setSavingOrg(true);
      await api.patch("/me", { organization: org.trim() }, await authHeader());
      setOrgSaved(true);
      setTimeout(() => setOrgSaved(false), 1500);
    } catch (error) {
      console.error(error);
    } finally {
      setSavingOrg(false);
    }
  };

  const saveModel = async (next) => {
    const prev = model;
    setModel(next);
    try {
      setSavingModel(true);
      await api.patch("/me", { default_model: next }, await authHeader());
    } catch (error) {
      console.error(error);
      setModel(prev);
    } finally {
      setSavingModel(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-32 gap-2 text-on-surface-variant">
        <Spinner size={32} />
        <p className="text-sm">Loading settings...</p>
      </div>
    );
  }

  const quota = dash?.quota;
  const stats = dash?.stats;

  return (
    <div className="max-w-3xl mx-auto space-y-gutter">
      <div>
        <h2 className="text-3xl font-semibold tracking-tight text-on-surface">
          Settings
        </h2>
        <p className="text-on-surface-variant mt-1">
          Manage your account, organization and preferences
        </p>
      </div>

      {/* Organization */}
      <Section
        title="Organization"
        desc="Used in every bot's answers — greetings and off-topic replies reference this name. Applies to all your bots."
      >
        <div className="flex items-center gap-3">
          <input
            value={org}
            onChange={(e) => setOrg(e.target.value)}
            placeholder="e.g. Acme Corp"
            className="flex-1 h-11 rounded-lg bg-surface-container-lowest border border-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 px-3 text-on-surface outline-none"
          />
          <button
            onClick={saveOrg}
            disabled={savingOrg || org.trim() === (me?.organization || "")}
            className="h-11 px-5 rounded-lg bg-primary text-on-primary font-medium disabled:opacity-40 hover:opacity-90 transition-opacity"
          >
            {savingOrg ? "Saving..." : orgSaved ? "Saved" : "Save"}
          </button>
        </div>
        {!org.trim() && (
          <p className="text-xs text-outline mt-2">
            Not set — bots refer to "this knowledge base" generically.
          </p>
        )}
      </Section>

      {/* Preferences */}
      <Section
        title="Preferences"
        desc="Default model applied to newly created bots. Existing bots keep their own model."
      >
        <div className="flex items-center gap-3">
          <span className="text-sm text-on-surface-variant">Default model</span>
          <select
            value={model}
            onChange={(e) => saveModel(e.target.value)}
            disabled={savingModel}
            className="h-11 min-w-56 rounded-lg bg-surface-container-lowest border border-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 px-3 text-on-surface outline-none"
          >
            {modelGroups.length === 0 && <option value={model}>{model}</option>}
            {modelGroups.map((g) => (
              <optgroup key={g.provider} label={g.provider} disabled={g.disabled}>
                {g.models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      </Section>

      {/* Plan & Usage */}
      <Section title="Plan & Usage" desc="Your current plan and workspace usage.">
        {justUpgraded && (
          <div className="mb-4 flex items-center gap-2 rounded-lg bg-green-500/10 border border-green-500/20 px-4 py-3 text-sm text-green-400">
            <span className="material-symbols-outlined text-base">check_circle</span>
            Upgrade received — your Pro plan activates within a few seconds. Refresh if it hasn't updated.
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-lg bg-surface-container border border-surface-variant p-4">
            <p className="text-sm text-on-surface-variant">Plan</p>
            <p className="text-xl font-semibold text-on-surface mt-1 capitalize">
              {me?.plan || "free"}
            </p>
          </div>
          <div className="rounded-lg bg-surface-container border border-surface-variant p-4">
            <p className="text-sm text-on-surface-variant">Bots</p>
            <p className="text-xl font-semibold text-on-surface mt-1">
              {quota ? `${quota.bots_used} / ${quota.bot_limit}` : "—"}
            </p>
          </div>
          <div className="rounded-lg bg-surface-container border border-surface-variant p-4">
            <p className="text-sm text-on-surface-variant">Tokens used</p>
            <p className="text-xl font-semibold text-on-surface mt-1">
              {stats ? fmtNum(stats.tokens) : "—"}
            </p>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-3 flex-wrap">
          {me?.plan === "pro" ? (
            <>
              <button
                onClick={cancelPlan}
                disabled={billingBusy}
                className="h-11 px-5 rounded-lg border border-surface-variant text-on-surface hover:border-error hover:text-error disabled:opacity-40 transition-colors"
              >
                {billingBusy ? "Working..." : "Cancel subscription"}
              </button>
              {quota && quota.bots_used >= quota.bot_limit && (
                <span className="text-xs text-outline">
                  Need more than {quota.bot_limit} bots? Higher plans coming soon.
                </span>
              )}
            </>
          ) : (
            <>
              <button
                onClick={goCheckout}
                disabled={billingBusy}
                className="h-11 px-5 rounded-lg bg-primary text-on-primary font-medium hover:opacity-90 disabled:opacity-40 transition-opacity flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-lg">bolt</span>
                {billingBusy ? "Redirecting..." : "Upgrade to Pro"}
              </button>
              <span className="text-xs text-on-surface-variant">
                Pro: 10 bots, higher message limits, no Docent branding on shared bots.
              </span>
            </>
          )}
        </div>
      </Section>

      {/* Profile & Security */}
      <Section
        title="Profile & Security"
        desc="Change your password, manage email and active sessions."
      >
        <div className="rounded-lg overflow-hidden">
          <UserProfile routing="virtual" appearance={clerkAppearance} />
        </div>
      </Section>
    </div>
  );
}

export default Settings;
