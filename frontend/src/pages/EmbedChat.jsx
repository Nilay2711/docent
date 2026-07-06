import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import api from "../services/api";
import Spinner from "../components/Spinner";

const API_BASE = api.defaults.baseURL || "";
const APP_URL = import.meta.env.VITE_APP_URL || window.location.origin;

function getVisitorId() {
  let id = localStorage.getItem("docent_visitor_id");
  if (!id) {
    id =
      "v_" +
      Math.random().toString(36).slice(2) +
      Date.now().toString(36);
    localStorage.setItem("docent_visitor_id", id);
  }
  return id;
}

function Sources({ sources }) {
  const [open, setOpen] = useState(false);
  if (!sources || !sources.length) return null;
  return (
    <div className="mt-2">
      <button
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-1 text-xs text-on-surface-variant hover:text-on-surface transition-colors"
      >
        <span className="material-symbols-outlined text-sm">
          {open ? "expand_less" : "menu_book"}
        </span>
        {open ? "Hide sources" : `View sources (${sources.length})`}
      </button>
      {open && (
        <div className="grid gap-2 mt-2">
          {sources.map((s, i) => (
            <div
              key={i}
              className="rounded-lg border border-surface-variant bg-surface-container px-3 py-2 text-xs font-code text-on-surface-variant [overflow-wrap:anywhere]"
            >
              {typeof s === "string" ? s : s.content || s.title || "Source"}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function EmbedChat({ fullpage = false }) {
  const { key } = useParams();

  const [config, setConfig] = useState(null);
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [errorMsg, setErrorMsg] = useState("");
  const [messages, setMessages] = useState([]);
  const [query, setQuery] = useState("");
  const [sessionId, setSessionId] = useState(
    localStorage.getItem(`docent_pub_session_${key}`) || null
  );
  const [isLoading, setIsLoading] = useState(false);

  const endRef = useRef(null);
  const visitorId = useRef(getVisitorId());

  const accent = config?.accent_color || "#4f46e5";

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get(`/public/bot/${key}`);
        setConfig(res.data.bot);
        setStatus("ready");
        const stored = localStorage.getItem(`docent_pub_session_${key}`);
        if (stored) {
          try {
            const m = await api.get(`/public/session/${key}/${stored}/messages`);
            setMessages(
              (m.data.messages || []).map((x) => ({
                role: x.role,
                content: x.content,
                sources: [],
              }))
            );
          } catch {
            localStorage.removeItem(`docent_pub_session_${key}`);
            setSessionId(null);
          }
        }
      } catch (err) {
        setStatus("error");
        setErrorMsg(
          err.response?.data?.detail || "This assistant is unavailable."
        );
      }
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const runStream = async (text) => {
    let assistantIndex;
    try {
      setIsLoading(true);
      setMessages((prev) => {
        assistantIndex = prev.length + 1;
        return [
          ...prev,
          { role: "user", content: text },
          { role: "assistant", content: "", sources: [] },
        ];
      });

      const response = await fetch(`${API_BASE}/public/chat/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          public_key: key,
          query: text,
          session_id: sessionId,
          visitor_id: visitorId.current,
          parent_url: document.referrer || null,
        }),
      });

      if (!response.ok) {
        let detail = "Something went wrong. Please try again.";
        try {
          detail = (await response.json()).detail || detail;
        } catch {
          // ignore
        }
        setMessages((prev) => {
          const u = [...prev];
          u[assistantIndex] = { ...u[assistantIndex], content: detail };
          return u;
        });
        return;
      }

      const newSid = response.headers.get("X-Session-Id");
      if (newSid && newSid !== sessionId) {
        setSessionId(newSid);
        localStorage.setItem(`docent_pub_session_${key}`, newSid);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let full = "";
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop();
        for (const ev of events) {
          if (!ev.startsWith("data: ")) continue;
          const payload = JSON.parse(ev.replace("data: ", ""));
          if (payload.type === "token") {
            full += payload.content;
            setMessages((prev) => {
              const u = [...prev];
              u[assistantIndex] = { ...u[assistantIndex], content: full };
              return u;
            });
          }
          if (payload.type === "sources") {
            setMessages((prev) => {
              const u = [...prev];
              u[assistantIndex] = { ...u[assistantIndex], sources: payload.content };
              return u;
            });
          }
        }
      }
    } catch (err) {
      console.error(err);
      setMessages((prev) => {
        const u = [...prev];
        if (assistantIndex != null && u[assistantIndex]) {
          u[assistantIndex] = {
            ...u[assistantIndex],
            content: "Connection error. Please try again.",
          };
        }
        return u;
      });
    } finally {
      setIsLoading(false);
    }
  };

  const sendText = (text) => {
    if (!text.trim() || isLoading) return;
    setQuery("");
    runStream(text.trim());
  };

  if (status === "loading") {
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <Spinner size={32} />
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="h-screen flex items-center justify-center bg-background p-6">
        <div className="text-center max-w-sm">
          <div className="w-14 h-14 rounded-xl bg-surface-container flex items-center justify-center mx-auto mb-4">
            <span className="material-symbols-outlined text-on-surface-variant text-3xl">
              sentiment_dissatisfied
            </span>
          </div>
          <h1 className="text-lg font-semibold text-on-surface">Unavailable</h1>
          <p className="text-on-surface-variant mt-1">{errorMsg}</p>
        </div>
      </div>
    );
  }

  const shell = fullpage
    ? "min-h-screen flex items-center justify-center bg-background p-4"
    : "h-screen bg-background";
  const panel = fullpage
    ? "w-full max-w-lg h-[80vh] rounded-2xl border border-surface-variant overflow-hidden shadow-2xl"
    : "h-full";

  return (
    <div className={shell}>
      <div className={`${panel} flex flex-col bg-surface-dim`}>
        {/* Header */}
        <div
          className="h-14 shrink-0 flex items-center gap-3 px-4 text-white"
          style={{ backgroundColor: accent }}
        >
          <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center">
            <span className="material-symbols-outlined text-white text-lg">
              auto_awesome
            </span>
          </div>
          <p className="font-semibold truncate">{config?.name || "Assistant"}</p>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden">
          <div className="px-4 py-5 space-y-5">
            {messages.length === 0 && (
              <div className="text-center py-8">
                <p className="text-on-surface">{config?.welcome_message}</p>
                {config?.suggestions?.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2 justify-center">
                    {config.suggestions.map((s) => (
                      <button
                        key={s}
                        onClick={() => sendText(s)}
                        className="px-3 py-1.5 rounded-full text-sm border border-surface-variant text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {messages.map((m, i) => (
              <div
                key={i}
                className={`flex animate-fade-in-up ${
                  m.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div className="max-w-[85%] min-w-0 flex flex-col">
                  <div
                    className={`rounded-xl px-4 py-2.5 [overflow-wrap:anywhere] text-sm ${
                      m.role === "user"
                        ? "text-white rounded-tr-none"
                        : "bg-surface-container-high text-on-surface border border-outline-variant rounded-tl-none"
                    }`}
                    style={m.role === "user" ? { backgroundColor: accent } : undefined}
                  >
                    {m.role === "assistant" ? (
                      <div className="markdown">
                        <ReactMarkdown>{m.content}</ReactMarkdown>
                      </div>
                    ) : (
                      <span className="whitespace-pre-wrap">{m.content}</span>
                    )}
                    {isLoading &&
                      i === messages.length - 1 &&
                      m.role === "assistant" &&
                      m.content === "" && (
                        <span className="inline-flex items-center gap-1 py-1">
                          {[0, 160, 320].map((d) => (
                            <span
                              key={d}
                              className="w-1.5 h-1.5 rounded-full bg-on-surface-variant animate-bounce"
                              style={{ animationDelay: `${d}ms` }}
                            />
                          ))}
                        </span>
                      )}
                  </div>
                  {m.role === "assistant" && <Sources sources={m.sources} />}
                </div>
              </div>
            ))}
            <div ref={endRef} />
          </div>
        </div>

        {/* Input */}
        <div className="border-t border-surface-variant bg-surface p-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendText(query);
            }}
            className="flex items-center gap-2 rounded-xl bg-surface-container-high border border-outline-variant px-2 py-1.5 focus-within:border-primary transition-colors"
          >
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              disabled={isLoading}
              placeholder="Type your message..."
              className="flex-1 bg-transparent px-2 py-1.5 outline-none text-sm text-on-surface placeholder:text-on-surface-variant disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={isLoading || !query.trim()}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-white disabled:opacity-40"
              style={{ backgroundColor: accent }}
            >
              <span className="material-symbols-outlined text-lg">send</span>
            </button>
          </form>
          {config?.branding !== false && (
            <a
              href={APP_URL}
              target="_blank"
              rel="noreferrer"
              className="block text-center text-[11px] text-outline mt-2 hover:text-on-surface-variant"
            >
              Powered by Docent
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

export default EmbedChat;
