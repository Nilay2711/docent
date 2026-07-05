import { useState } from "react";
import { useAuth } from "@clerk/clerk-react";
import api from "../services/api";

const FAQS = [
  {
    q: "How do I create a bot?",
    a: "Click 'Create Bot' in the sidebar or the empty state on the Dashboard. Free plan allows up to 3 bots.",
  },
  {
    q: "How do I give my bot knowledge?",
    a: "Open a bot, then upload a PDF, TXT or DOCX file in the Knowledge Base section. It's chunked, embedded and searchable within a moment.",
  },
  {
    q: "Why does my bot say it can't find the answer?",
    a: "Bots answer only from your uploaded, enabled files. Make sure the file is enabled (toggle in the Knowledge Base table) and actually contains the answer.",
  },
  {
    q: "Why won't it answer general questions?",
    a: "By design, bots stay scoped to your knowledge base and organization. Off-topic questions (geography, sports, trivia) are politely declined.",
  },
  {
    q: "Can I change the AI model?",
    a: "Yes — per bot in Bot Details, or set a default for new bots in Settings → Preferences. Anthropic and Gemini are coming soon.",
  },
  {
    q: "How do I set my organization name?",
    a: "Settings → Organization. It's used in every bot's greetings and off-topic replies, and applies to all your bots.",
  },
  {
    q: "A file failed to process — what now?",
    a: "Go to the Jobs page. Failed jobs can be retried; running jobs can be cancelled.",
  },
];

function FaqItem({ q, a }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-surface-variant last:border-b-0">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-3 py-4 text-left"
      >
        <span className="text-on-surface font-medium">{q}</span>
        <span className="material-symbols-outlined text-on-surface-variant shrink-0">
          {open ? "expand_less" : "expand_more"}
        </span>
      </button>
      {open && <p className="pb-4 text-sm text-on-surface-variant">{a}</p>}
    </div>
  );
}

function Support() {
  const { getToken } = useAuth();

  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) return;
    try {
      setSending(true);
      setError("");
      const token = await getToken();
      await api.post(
        "/support",
        { subject: subject.trim(), message: message.trim() },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setSent(true);
      setSubject("");
      setMessage("");
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.detail || "Failed to send. Try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-gutter">
      <div>
        <h2 className="text-3xl font-semibold tracking-tight text-on-surface">
          Support
        </h2>
        <p className="text-on-surface-variant mt-1">
          Answers to common questions, or reach out to us directly
        </p>
      </div>

      {/* FAQ */}
      <section className="rounded-xl bg-surface-container-low border border-surface-variant px-6">
        <h3 className="font-semibold text-on-surface pt-6 pb-2">
          Frequently asked questions
        </h3>
        <div>
          {FAQS.map((f) => (
            <FaqItem key={f.q} q={f.q} a={f.a} />
          ))}
        </div>
      </section>

      {/* Contact form */}
      <section className="rounded-xl bg-surface-container-low border border-surface-variant p-6">
        <h3 className="font-semibold text-on-surface">Contact us</h3>
        <p className="text-sm text-on-surface-variant mt-0.5 mb-4">
          Can't find what you need? Send us a message.
        </p>

        {sent ? (
          <div className="flex items-start gap-3 rounded-lg bg-green-500/10 border border-green-500/20 p-4">
            <span className="material-symbols-outlined text-green-400">check_circle</span>
            <div>
              <p className="text-on-surface font-medium">Message sent</p>
              <p className="text-sm text-on-surface-variant">
                Thanks — we'll get back to you by email.
              </p>
              <button
                onClick={() => setSent(false)}
                className="text-sm text-primary mt-2 hover:underline"
              >
                Send another
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject"
              className="w-full h-11 rounded-lg bg-surface-container-lowest border border-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 px-3 text-on-surface outline-none"
            />
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="How can we help?"
              rows={5}
              className="w-full rounded-lg bg-surface-container-lowest border border-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 px-3 py-2 text-on-surface outline-none resize-y"
            />
            {error && <p className="text-sm text-error">{error}</p>}
            <button
              type="submit"
              disabled={sending || !subject.trim() || !message.trim()}
              className="h-11 px-5 rounded-lg bg-primary text-on-primary font-medium disabled:opacity-40 hover:opacity-90 transition-opacity"
            >
              {sending ? "Sending..." : "Send message"}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}

export default Support;
