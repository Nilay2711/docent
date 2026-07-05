import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useAuth } from "@clerk/clerk-react";
import { useEffect, useRef } from "react";
import Sidebar from "../components/Sidebar";
import Spinner from "../components/Spinner";
import BotAvatar from "../components/BotAvatar";
import ReactMarkdown from "react-markdown";
import api, { API_BASE_URL } from "../services/api";
import { fmtDateTime } from "../utils/date";

function sourceText(s) {
  return typeof s === "string" ? s : s.content || s.title || "Source";
}

function SourceItem({ index, text }) {
  const [open, setOpen] = useState(false);
  return (
    <button
      onClick={() => setOpen((o) => !o)}
      className="w-full text-left rounded-lg border border-surface-variant bg-surface-container px-3 py-2 text-xs font-code text-on-surface-variant hover:border-primary/40 transition-colors"
    >
      <div className="flex items-center gap-1 text-primary mb-1">
        <span className="material-symbols-outlined text-sm">description</span>
        <span>Source {index + 1}</span>
        <span className="material-symbols-outlined text-sm ml-auto">
          {open ? "expand_less" : "expand_more"}
        </span>
      </div>
      <p
        className={`whitespace-pre-wrap [overflow-wrap:anywhere] ${
          open ? "" : "line-clamp-2"
        }`}
      >
        {text}
      </p>
    </button>
  );
}

function SourceList({ sources }) {
  const [show, setShow] = useState(false);
  if (!sources || !sources.length) return null;
  return (
    <div className="mt-2 w-full">
      <button
        onClick={() => setShow((s) => !s)}
        className="inline-flex items-center gap-1 text-xs text-on-surface-variant hover:text-primary transition-colors"
      >
        <span className="material-symbols-outlined text-sm">
          {show ? "expand_less" : "menu_book"}
        </span>
        {show ? "Hide sources" : `View sources (${sources.length})`}
      </button>

      {show && (
        <div className="grid gap-2 mt-2">
          {sources.map((s, i) => (
            <SourceItem key={i} index={i} text={sourceText(s)} />
          ))}
        </div>
      )}
    </div>
  );
}

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <button
      onClick={copy}
      className="inline-flex items-center gap-1 text-xs text-on-surface-variant hover:text-primary transition-colors"
    >
      <span className="material-symbols-outlined text-sm">
        {copied ? "check" : "content_copy"}
      </span>
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

function TypingDots() {
  return (
    <span className="inline-flex items-center gap-1 py-1 align-middle">
      {[0, 160, 320].map((d) => (
        <span
          key={d}
          className="w-2 h-2 rounded-full bg-primary/70 animate-bounce"
          style={{ animationDelay: `${d}ms` }}
        />
      ))}
    </span>
  );
}

function CopyIdButton({ value, label = "Copy ID" }) {
  const [copied, setCopied] = useState(false);
  const copy = (e) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <span
      onClick={copy}
      className="inline-flex items-center gap-1 text-xs text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
    >
      <span className="material-symbols-outlined text-sm">
        {copied ? "check" : "content_copy"}
      </span>
      {copied ? "Copied!" : label}
    </span>
  );
}

function ChatPage() {

    const { botId } = useParams();
    const messagesEndRef = useRef(null);
    const scrollRef = useRef(null);
    const { getToken } = useAuth();
    const [showScrollBtn, setShowScrollBtn] = useState(false);
    const [navOpen, setNavOpen] = useState(false);

    const [query, setQuery] = useState("");
    const [messages, setMessages] = useState([]);
    const [sessionId, setSessionId] = useState(null);
    const [sessions, setSessions] = useState([]);
    const [botName, setBotName] = useState("");
    const [sessionsLoading, setSessionsLoading] = useState(true);
    const [messagesLoading, setMessagesLoading] = useState(false);
    const [editingSessionId, setEditingSessionId] = useState(null);
    const [draftTitle, setDraftTitle] = useState("");

    const [isLoading, setIsLoading] = useState(false);


useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages]);

    const authHeader = async () => ({
      headers: { Authorization: `Bearer ${await getToken()}` },
    });

    const loadBot = async () => {
      try {
        const res = await api.get(`/bots/${botId}`, await authHeader());
        setBotName(res.data.bot?.name || "");
      } catch (error) {
        console.error(error);
      }
    };

    const loadSessions = async () => {
      try {
        const res = await api.get(`/chat/sessions/${botId}`, await authHeader());
        setSessions(res.data.sessions || []);
      } catch (error) {
        console.error(error);
      } finally {
        setSessionsLoading(false);
      }
    };

    const loadMessages = async (sid) => {
      try {
        setMessagesLoading(true);
        const res = await api.get(
          `/chat/session/${sid}/messages`,
          await authHeader()
        );
        setMessages(
          (res.data.messages || []).map((m) => ({
            role: m.role,
            content: m.content,
            sources: [],
          }))
        );
      } catch (error) {
        console.error(error);
      } finally {
        setMessagesLoading(false);
      }
    };

    // On open: list past sessions, restore last-used one from localStorage.
    useEffect(() => {
      loadBot();
      loadSessions();
      const stored = localStorage.getItem(`chat_session_${botId}`);
      if (stored) {
        setSessionId(stored);
        loadMessages(stored);
      } else {
        setSessionId(null);
        setMessages([]);
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [botId]);

    // Persist active session so reopening the chat restores it.
    useEffect(() => {
      if (sessionId) localStorage.setItem(`chat_session_${botId}`, sessionId);
    }, [sessionId, botId]);

    const selectSession = (sid) => {
      setSessionId(sid);
      loadMessages(sid);
    };

    const startRename = (session) => {
      setEditingSessionId(session.session_id);
      setDraftTitle(session.title || "");
    };

    const saveTitle = async (sid) => {
      const title = draftTitle.trim();
      if (!title) {
        setEditingSessionId(null);
        return;
      }
      try {
        await api.patch(`/chat/session/${sid}`, { title }, await authHeader());
        setSessions((prev) =>
          prev.map((s) => (s.session_id === sid ? { ...s, title } : s))
        );
      } catch (error) {
        console.error(error);
      }
      setEditingSessionId(null);
    };

    const newChat = () => {
      setSessionId(null);
      setMessages([]);
      localStorage.removeItem(`chat_session_${botId}`);
    };

    const deleteCurrentChat = async () => {
      if (!sessionId) return;
      if (!window.confirm("Delete this conversation? This cannot be undone.")) return;
      try {
        await api.delete(`/chat/session/${sessionId}`, await authHeader());
        newChat();
        loadSessions();
      } catch (error) {
        console.error(error);
      }
    };

    const runStream = async (url, body) => {
        try {
            setIsLoading(true);
            const token = await getToken();

            let assistantMessageIndex;

            setMessages(prev => {
                assistantMessageIndex = prev.length;
                return [
                    ...prev,
                    { role: "assistant", content: "", sources: [] }
                ];
            });

            const response = await fetch(
                url,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "Authorization": `Bearer ${token}`
                    },
                    body: JSON.stringify(body)
                }
            );

            if (!response.ok) {
                throw new Error(`Request failed with status ${response.status}`);
            }

            const newSessionId = response.headers.get("X-Session-Id");

            if (newSessionId && newSessionId !== sessionId) {
                setSessionId(newSessionId);
                loadSessions();
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder();

            let fullText = "";
            let buffer = "";

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                buffer += decoder.decode(value, { stream: true });
                const events = buffer.split("\n\n");
                buffer = events.pop();

                for (const event of events) {
                    if (!event.startsWith("data: ")) continue;

                    const payload = JSON.parse(event.replace("data: ", ""));

                    if (payload.type === "token") {
                        fullText += payload.content;
                        setMessages(prev => {
                            const updated = [...prev];
                            updated[assistantMessageIndex] = {
                                ...updated[assistantMessageIndex],
                                content: fullText
                            };
                            return updated;
                        });
                    }

                    if (payload.type === "sources") {
                        setMessages(prev => {
                            const updated = [...prev];
                            updated[assistantMessageIndex] = {
                                ...updated[assistantMessageIndex],
                                sources: payload.content
                            };
                            return updated;
                        });
                    }
                }
            }

        } catch (error) {
            console.error("STREAM ERROR:", error);
            setMessages(prev => {
                const updated = [...prev];
                const last = updated.length - 1;
                if (last >= 0 && updated[last].role === "assistant" && !updated[last].content) {
                    updated[last] = { ...updated[last], content: "Error generating response" };
                    return updated;
                }
                return [...prev, { role: "assistant", content: "Error generating response" }];
            });
        } finally {
            setIsLoading(false);
        }
    };

    const sendText = (text) => {
        if (!text.trim() || isLoading) return;
        setMessages(prev => [...prev, { role: "user", content: text }]);
        setQuery("");
        runStream(`${API_BASE_URL}/chat/stream`, {
            bot_id: botId,
            query: text,
            session_id: sessionId
        });
    };

    const sendMessage = async (e) => {
        e?.preventDefault();
        sendText(query);
    };

    const regenerate = () => {
        if (isLoading || !sessionId) return;
        if (!messages.some(m => m.role === "user")) return;

        // Drop the stale reply locally; backend deletes it server-side too.
        setMessages(prev => {
            const copy = [...prev];
            while (copy.length && copy[copy.length - 1].role === "assistant") copy.pop();
            return copy;
        });
        runStream(`${API_BASE_URL}/chat/regenerate`, {
            bot_id: botId,
            session_id: sessionId
        });
    };
    return (
  <div className="h-screen flex bg-background text-on-background overflow-hidden">

    {/* GLOBAL NAV */}
    <Sidebar open={navOpen} onClose={() => setNavOpen(false)} />

    {/* CONVERSATION RAIL */}
    <div className="w-72 shrink-0 hidden lg:flex flex-col border-r border-surface-variant bg-surface-container-low">
      <div className="h-16 flex items-center gap-3 px-5 border-b border-surface-variant">
        <BotAvatar name={botName} id={botId} size={36} />
        <div className="min-w-0">
          <p className="font-semibold text-on-surface leading-tight truncate">
            {botName || "AI Assistant"}
          </p>
        </div>
      </div>

      <div className="p-3">
        <button
          onClick={newChat}
          className="w-full h-10 flex items-center justify-center gap-2 rounded-lg border border-surface-variant text-on-surface hover:border-primary hover:text-primary transition-colors"
        >
          <span className="material-symbols-outlined text-lg">add</span>
          New Chat
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-3">
        <p className="px-2 text-xs uppercase tracking-wide text-outline mb-2">
          Conversation History
        </p>

        {sessionsLoading && (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-12 rounded-lg bg-surface-container animate-pulse"
              />
            ))}
          </div>
        )}

        {!sessionsLoading && sessions.length === 0 && (
          <p className="px-2 text-xs text-on-surface-variant">No conversations yet.</p>
        )}

        <div className="space-y-1">
          {sessions.map((s) => {
            const active = s.session_id === sessionId;
            const label = s.title || fmtDateTime(s.created_at) || s.session_id;
            const editing = editingSessionId === s.session_id;
            return (
              <div
                key={s.session_id}
                onClick={() => !editing && selectSession(s.session_id)}
                className={`group w-full rounded-lg px-3 py-2.5 cursor-pointer transition-colors ${
                  active
                    ? "bg-surface-container-high border-l-4 border-primary"
                    : "hover:bg-surface-container border-l-4 border-transparent"
                }`}
              >
                {editing ? (
                  <div
                    className="flex items-center gap-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      autoFocus
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") saveTitle(s.session_id);
                        if (e.key === "Escape") setEditingSessionId(null);
                      }}
                      className="flex-1 min-w-0 bg-surface-container-lowest border border-primary focus:ring-2 focus:ring-primary/20 rounded-lg px-2 py-1.5 text-sm text-on-surface outline-none"
                    />
                    <button
                      onClick={() => saveTitle(s.session_id)}
                      className="shrink-0 w-7 h-7 rounded-lg flex items-center justify-center bg-primary text-on-primary hover:opacity-90"
                    >
                      <span className="material-symbols-outlined text-base">check</span>
                    </button>
                    <button
                      onClick={() => setEditingSessionId(null)}
                      className="shrink-0 w-7 h-7 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container"
                    >
                      <span className="material-symbols-outlined text-base">close</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex items-start gap-2">
                    <span className="material-symbols-outlined text-base text-on-surface-variant shrink-0 mt-0.5">
                      chat_bubble
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-on-surface truncate">{label}</p>
                      <p className="text-xs text-outline mt-0.5 truncate">
                        {fmtDateTime(s.created_at)}
                      </p>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        startRename(s);
                      }}
                      className="shrink-0 opacity-0 group-hover:opacity-100 text-on-surface-variant hover:text-primary transition-opacity"
                    >
                      <span className="material-symbols-outlined text-base">edit</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="p-3 border-t border-surface-variant">
        <Link
          to={`/bot/${botId}`}
          className="flex items-center gap-2 px-3 h-10 rounded-lg text-sm text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
        >
          <span className="material-symbols-outlined text-lg">folder</span>
          Knowledge Base
        </Link>
      </div>
    </div>

    {/* CHAT AREA */}
    <div className="flex-1 flex flex-col min-w-0 bg-surface-dim relative">

      {/* HEADER */}
      <div className="h-16 shrink-0 px-4 sm:px-6 flex items-center justify-between border-b border-surface-variant bg-surface/80 backdrop-blur-md">
        <button
          onClick={() => setNavOpen(true)}
          className="lg:hidden w-10 h-10 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
        >
          <span className="material-symbols-outlined">menu</span>
        </button>
        {sessionId && (
          <div className="flex items-center gap-4 shrink-0 ml-auto">
            <CopyIdButton value={sessionId} label="Copy chat ID" />
            <button
              onClick={deleteCurrentChat}
              className="inline-flex items-center gap-1 text-xs text-on-surface-variant hover:text-error transition-colors"
            >
              <span className="material-symbols-outlined text-sm">delete</span>
              Delete chat
            </button>
          </div>
        )}
      </div>

      {/* MESSAGES */}
      <div
        ref={scrollRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          setShowScrollBtn(el.scrollHeight - el.scrollTop - el.clientHeight > 160);
        }}
        className="flex-1 overflow-y-auto overflow-x-hidden"
      >
        <div className="max-w-4xl mx-auto px-6 py-8 min-w-0">

          {messagesLoading ? (
            <div className="h-[60vh] flex flex-col items-center justify-center gap-3 text-on-surface-variant">
              <Spinner size={32} />
              <p className="text-sm">Loading conversation...</p>
            </div>
          ) : messages.length === 0 ? (
            <div className="min-h-[60vh] flex items-center justify-center">
              <div className="text-center max-w-xl">
                <div className="w-14 h-14 rounded-xl bg-primary-container/20 flex items-center justify-center mx-auto mb-4">
                  <span className="material-symbols-outlined text-primary text-3xl">
                    auto_awesome
                  </span>
                </div>
                <h2 className="text-2xl font-semibold text-on-surface">
                  {botName ? `Ask ${botName}` : "How can I help you today?"}
                </h2>
                <p className="text-on-surface-variant mt-2">
                  Grounded answers from this bot's knowledge base — with sources.
                </p>
                <div className="mt-6 flex flex-wrap gap-2 justify-center">
                  {[
                    "Summarize the key points",
                    "What topics are covered?",
                    "Give me the highlights",
                  ].map((s) => (
                    <button
                      key={s}
                      onClick={() => sendText(s)}
                      className="px-3.5 py-2 rounded-full text-sm border border-surface-variant text-on-surface-variant hover:border-primary hover:text-primary hover:bg-surface-container transition-colors"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {messages.map((message, index) => (
            <div
              key={index}
              className={`mb-8 flex animate-fade-in-up ${
                message.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              <div
                className={`max-w-3xl min-w-0 flex flex-col ${
                  message.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`rounded-xl px-5 py-4 [overflow-wrap:anywhere] max-w-full ${
                    message.role === "user"
                      ? "bg-primary text-on-primary rounded-tr-none"
                      : "bg-surface-container-high text-on-surface border border-outline-variant rounded-tl-none"
                  }`}
                >
                  {message.role === "assistant" ? (
                    <div className="markdown">
                      <ReactMarkdown>{message.content}</ReactMarkdown>
                    </div>
                  ) : (
                    <span className="whitespace-pre-wrap">{message.content}</span>
                  )}

                  {isLoading &&
                    index === messages.length - 1 &&
                    message.role === "assistant" &&
                    message.content === "" && <TypingDots />}
                </div>

                {message.role === "assistant" && (
                  <SourceList sources={message.sources} />
                )}

                {message.role === "assistant" && message.content && (
                  <div className="mt-2 flex items-center gap-3">
                    <CopyButton text={message.content} />
                    {index === messages.length - 1 && !isLoading && (
                      <button
                        onClick={regenerate}
                        className="inline-flex items-center gap-1 text-xs text-on-surface-variant hover:text-primary transition-colors"
                      >
                        <span className="material-symbols-outlined text-sm">refresh</span>
                        Regenerate
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Scroll to bottom */}
      {showScrollBtn && (
        <button
          onClick={() =>
            messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
          }
          className="absolute bottom-28 left-1/2 -translate-x-1/2 z-10 w-10 h-10 rounded-full bg-surface-container-high border border-surface-variant text-on-surface hover:text-primary hover:border-primary transition-colors flex items-center justify-center"
          title="Jump to latest"
        >
          <span className="material-symbols-outlined">arrow_downward</span>
        </button>
      )}

      {/* INPUT */}
      <div className="border-t border-surface-variant bg-surface">
        <div className="max-w-4xl mx-auto p-4">
          <form
            onSubmit={sendMessage}
            className="flex gap-3 items-center rounded-xl bg-surface-container-high border border-outline-variant px-2 py-2 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 transition-all"
          >
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              disabled={isLoading}
              placeholder="Ask anything..."
              className="flex-1 bg-transparent px-3 py-2 outline-none text-on-surface placeholder:text-on-surface-variant disabled:opacity-50"
            />

            <button
              type="submit"
              disabled={isLoading}
              className="rounded-lg bg-primary text-on-primary px-5 py-2.5 font-medium disabled:opacity-50 flex items-center gap-1 hover:opacity-90 transition-opacity"
            >
              {isLoading ? "Thinking..." : "Send"}
              {!isLoading && (
                <span className="material-symbols-outlined text-lg">send</span>
              )}
            </button>
          </form>
        </div>
      </div>

    </div>
  </div>
);
}

export default ChatPage;
