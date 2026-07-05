import { useEffect, useState } from "react";
import { useAuth } from "@clerk/clerk-react";
import api from "../services/api";
import Spinner from "./Spinner";

const APP_URL = import.meta.env.VITE_APP_URL || window.location.origin;

function CopyBlock({ label, value }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard?.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs text-on-surface-variant">{label}</span>
        <button
          onClick={copy}
          className="inline-flex items-center gap-1 text-xs text-on-surface-variant hover:text-primary transition-colors"
        >
          <span className="material-symbols-outlined text-sm">
            {copied ? "check" : "content_copy"}
          </span>
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="text-xs font-code text-on-surface bg-surface-container-lowest border border-surface-variant rounded-lg px-3 py-2 overflow-x-auto whitespace-pre-wrap [overflow-wrap:anywhere]">
        {value}
      </pre>
    </div>
  );
}

function ShareSection({ botId }) {
  const { getToken } = useAuth();

  const [loading, setLoading] = useState(true);
  const [isPublic, setIsPublic] = useState(false);
  const [publicKey, setPublicKey] = useState(null);
  const [shareName, setShareName] = useState("");
  const [welcome, setWelcome] = useState("");
  const [accent, setAccent] = useState("#4f46e5");
  const [suggestions, setSuggestions] = useState("");
  const [domains, setDomains] = useState("");
  const [dailyLimit, setDailyLimit] = useState(200);

  const [publishing, setPublishing] = useState(false);
  const [savingA, setSavingA] = useState(false);
  const [savedA, setSavedA] = useState(false);
  const [savingS, setSavingS] = useState(false);
  const [savedS, setSavedS] = useState(false);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  const authHeader = async () => ({
    headers: { Authorization: `Bearer ${await getToken()}` },
  });

  const apply = (bot) => {
    setIsPublic(bot.is_public === true);
    setPublicKey(bot.public_key || null);
    setShareName(bot.share_name || "");
    setWelcome(bot.welcome_message || "");
    setAccent(bot.accent_color || "#4f46e5");
    setSuggestions((bot.suggestions || []).join("\n"));
    setDomains((bot.allowed_domains || []).join(", "));
    setDailyLimit(bot.daily_message_limit ?? 200);
  };

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get(`/bots/${botId}`, await authHeader());
        apply(res.data.bot);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [botId]);

  const togglePublish = async () => {
    try {
      setPublishing(true);
      const res = await api.patch(
        `/bots/${botId}`,
        { is_public: !isPublic },
        await authHeader()
      );
      apply(res.data.bot);
    } catch (error) {
      console.error(error);
    } finally {
      setPublishing(false);
    }
  };

  const saveAppearance = async () => {
    try {
      setSavingA(true);
      const res = await api.patch(
        `/bots/${botId}`,
        {
          share_name: shareName,
          welcome_message: welcome,
          accent_color: accent,
          suggestions: suggestions.split("\n").map((s) => s.trim()).filter(Boolean),
        },
        await authHeader()
      );
      apply(res.data.bot);
      setSavedA(true);
      setTimeout(() => setSavedA(false), 1500);
    } catch (error) {
      console.error(error);
    } finally {
      setSavingA(false);
    }
  };

  const saveSecurity = async () => {
    try {
      setSavingS(true);
      const res = await api.patch(
        `/bots/${botId}`,
        {
          allowed_domains: domains.split(",").map((d) => d.trim()).filter(Boolean),
          daily_message_limit: Number(dailyLimit) || 0,
        },
        await authHeader()
      );
      apply(res.data.bot);
      setSavedS(true);
      setTimeout(() => setSavedS(false), 1500);
    } catch (error) {
      console.error(error);
    } finally {
      setSavingS(false);
    }
  };

  const regenerate = async () => {
    try {
      setRegenerating(true);
      const res = await api.post(
        `/bots/${botId}/regenerate-key`,
        {},
        await authHeader()
      );
      setPublicKey(res.data.public_key);
      setConfirmRegen(false);
    } catch (error) {
      console.error(error);
    } finally {
      setRegenerating(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-surface-variant bg-surface-container-low p-6 flex justify-center">
        <Spinner size={24} />
      </div>
    );
  }

  const link = `${APP_URL}/b/${publicKey}`;
  const iframe = `<iframe src="${APP_URL}/embed/${publicKey}" width="400" height="600" style="border:none;border-radius:16px"></iframe>`;
  const scriptTag = `<script src="${APP_URL}/widget.js" data-key="${publicKey}" data-accent="${accent}" async></script>`;

  const inputCls =
    "w-full rounded-lg bg-surface-container-lowest border border-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 px-3 py-2 text-sm text-on-surface outline-none";

  return (
    <div className="rounded-xl border border-surface-variant bg-surface-container-low p-6 mb-6">
      {/* Publish toggle */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h3 className="font-semibold text-on-surface flex items-center gap-2">
            <span className="material-symbols-outlined text-primary">share</span>
            Share &amp; Embed
          </h3>
          <p className="text-sm text-on-surface-variant mt-0.5">
            {isPublic
              ? "Anyone with the link or embed can chat with this bot."
              : "Publish to get a link, iframe, and website widget."}
          </p>
        </div>
        <button
          onClick={togglePublish}
          disabled={publishing}
          role="switch"
          aria-checked={isPublic}
          className={`relative w-12 h-7 rounded-full transition-colors disabled:opacity-50 shrink-0 ${
            isPublic ? "bg-primary-container" : "bg-surface-variant"
          }`}
        >
          <span
            className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-on-surface transition-transform ${
              isPublic ? "translate-x-5" : "translate-x-0"
            }`}
          />
        </button>
      </div>

      {isPublic && publicKey && (
        <div className="mt-6 space-y-6">
          {/* Embed snippets */}
          <div className="space-y-4">
            <CopyBlock label="Share link" value={link} />
            <CopyBlock label="Website widget (floating bubble)" value={scriptTag} />
            <CopyBlock label="Iframe embed" value={iframe} />
          </div>

          {/* Appearance */}
          <div className="border-t border-surface-variant pt-5">
            <h4 className="text-sm font-semibold text-on-surface mb-3">Appearance</h4>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-on-surface-variant">Display name</label>
                <input
                  value={shareName}
                  onChange={(e) => setShareName(e.target.value)}
                  placeholder="Shown in the widget header"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="text-xs text-on-surface-variant">Welcome message</label>
                <input
                  value={welcome}
                  onChange={(e) => setWelcome(e.target.value)}
                  placeholder="Hi! Ask me anything."
                  className={inputCls}
                />
              </div>
              <div className="flex items-center gap-3">
                <label className="text-xs text-on-surface-variant">Accent color</label>
                <input
                  type="color"
                  value={accent}
                  onChange={(e) => setAccent(e.target.value)}
                  className="w-10 h-9 rounded bg-transparent border border-surface-variant cursor-pointer"
                />
                <span className="text-xs font-code text-on-surface-variant">{accent}</span>
              </div>
              <div>
                <label className="text-xs text-on-surface-variant">
                  Suggested prompts (one per line, up to 4)
                </label>
                <textarea
                  value={suggestions}
                  onChange={(e) => setSuggestions(e.target.value)}
                  rows={3}
                  placeholder={"Summarize the key points\nWhat topics are covered?"}
                  className={`${inputCls} resize-y`}
                />
              </div>
              <button
                onClick={saveAppearance}
                disabled={savingA}
                className="h-10 px-4 rounded-lg bg-primary text-on-primary text-sm font-medium disabled:opacity-40 hover:opacity-90 transition-opacity"
              >
                {savingA ? "Saving..." : savedA ? "Saved" : "Save appearance"}
              </button>
            </div>
          </div>

          {/* Security */}
          <div className="border-t border-surface-variant pt-5">
            <h4 className="text-sm font-semibold text-on-surface mb-3">Security</h4>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-on-surface-variant">
                  Allowed domains (comma-separated, empty = anywhere)
                </label>
                <input
                  value={domains}
                  onChange={(e) => setDomains(e.target.value)}
                  placeholder="example.com, app.example.com"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="text-xs text-on-surface-variant">
                  Daily message limit (0 = unlimited)
                </label>
                <input
                  type="number"
                  min="0"
                  value={dailyLimit}
                  onChange={(e) => setDailyLimit(e.target.value)}
                  className={`${inputCls} w-40`}
                />
              </div>
              <button
                onClick={saveSecurity}
                disabled={savingS}
                className="h-10 px-4 rounded-lg bg-primary text-on-primary text-sm font-medium disabled:opacity-40 hover:opacity-90 transition-opacity"
              >
                {savingS ? "Saving..." : savedS ? "Saved" : "Save security"}
              </button>
            </div>
          </div>

          {/* Regenerate key */}
          <div className="border-t border-surface-variant pt-5">
            <button
              onClick={() => setConfirmRegen(true)}
              className="inline-flex items-center gap-1 text-sm text-error hover:underline"
            >
              <span className="material-symbols-outlined text-base">refresh</span>
              Regenerate key
            </button>
            <p className="text-xs text-outline mt-1">
              Invalidates the current link, iframe, and widget everywhere they're installed.
            </p>
          </div>
        </div>
      )}

      {/* Regenerate confirm */}
      {confirmRegen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-xl bg-surface-container border border-surface-variant p-6">
            <h3 className="text-lg font-semibold text-on-surface mb-2">Regenerate key?</h3>
            <p className="text-sm text-on-surface-variant mb-6">
              The current share link, iframe, and widget will stop working immediately.
              You'll need to re-copy and re-install the new snippets.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setConfirmRegen(false)}
                disabled={regenerating}
                className="h-10 px-4 rounded-lg border border-surface-variant text-on-surface hover:bg-surface-container-high transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={regenerate}
                disabled={regenerating}
                className="h-10 px-4 rounded-lg bg-error text-on-error font-medium disabled:opacity-50 hover:opacity-90 transition-opacity"
              >
                {regenerating ? "Regenerating..." : "Regenerate"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default ShareSection;
