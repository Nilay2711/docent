import { useEffect, useRef, useState } from "react";
import { useAuth } from "@clerk/clerk-react";
import api from "../services/api";
import { useParams, useNavigate, Link } from "react-router-dom";
import Spinner from "../components/Spinner";
import Tooltip from "../components/Tooltip";
import ShareSection from "../components/ShareSection";
import { fmtDate, fmtDateTime } from "../utils/date";

function CopyIdButton({ value, label = "Copy ID" }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard?.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <button
      onClick={copy}
      className="mt-1 inline-flex items-center gap-1 text-xs text-on-surface-variant hover:text-primary transition-colors"
    >
      <span className="material-symbols-outlined text-sm">
        {copied ? "check" : "content_copy"}
      </span>
      {copied ? "Copied!" : label}
    </button>
  );
}

function BotDetails() {
  const { botId } = useParams();
  const { getToken } = useAuth();
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const pollRef = useRef(null);

  const [file, setFile] = useState(null);
  const [message, setMessage] = useState("");
  const [uploading, setUploading] = useState(false);
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [botName, setBotName] = useState("");
  const [botModel, setBotModel] = useState("gpt-4o-mini");
  const [modelGroups, setModelGroups] = useState([]);
  const [botLoading, setBotLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const authHeader = async () => ({
    headers: { Authorization: `Bearer ${await getToken()}` },
  });

  const loadBot = async () => {
    try {
      const res = await api.get(`/bots/${botId}`, await authHeader());
      setBotName(res.data.bot?.name || "");
      setBotModel(res.data.bot?.model || "gpt-4o-mini");
    } catch (error) {
      console.error(error);
    } finally {
      setBotLoading(false);
    }
  };

  const loadModels = async () => {
    try {
      const res = await api.get("/models", await authHeader());
      setModelGroups(res.data.groups || []);
    } catch (error) {
      console.error(error);
    }
  };

  const changeModel = async (model) => {
    const prev = botModel;
    setBotModel(model);
    try {
      await api.patch(`/bots/${botId}`, { model }, await authHeader());
    } catch (error) {
      console.error(error);
      setBotModel(prev);
    }
  };

  const startEdit = () => {
    setDraftName(botName);
    setEditing(true);
  };

  const saveDetails = async () => {
    const name = draftName.trim();
    if (!name) return;
    try {
      const res = await api.patch(
        `/bots/${botId}`,
        { name },
        await authHeader()
      );
      setBotName(res.data.bot.name);
      setEditing(false);
    } catch (error) {
      console.error(error);
    }
  };

  const loadFiles = async () => {
    try {
      const res = await api.get(`/knowledge/${botId}`, await authHeader());
      setFiles(res.data.files || []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBot();
    loadFiles();
    loadModels();
    return () => clearInterval(pollRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [botId]);

  // Poll a job until it leaves "processing", then refresh the file list.
  const pollJob = (jobId) => {
    clearInterval(pollRef.current);
    let tries = 0;
    pollRef.current = setInterval(async () => {
      tries += 1;
      try {
        const res = await api.get(`/jobs/${jobId}`, await authHeader());
        const status = (res.data.status || "").toLowerCase();
        if (status !== "processing" || tries >= 30) {
          clearInterval(pollRef.current);
          setMessage(
            status === "completed"
              ? "Your document is ready and added to the knowledge base."
              : status === "failed"
              ? `Upload failed: ${res.data.error || "please try again"}`
              : "Still processing — check the Jobs page for progress."
          );
          loadFiles();
        }
      } catch (error) {
        console.error(error);
        clearInterval(pollRef.current);
      }
    }, 2000);
  };

  const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

  const uploadFile = async () => {
    if (!file) {
      setMessage("Select a file first");
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setMessage("File too large. Maximum size is 10MB.");
      return;
    }
    try {
      setUploading(true);
      setMessage("Uploading...");
      const formData = new FormData();
      formData.append("file", file);

      const res = await api.post(`/upload?bot_id=${botId}`, formData, await authHeader());
      setMessage("Got it — processing your document. This can take a moment.");
      setFile(null);
      loadFiles();
      pollJob(res.data.job_id);
    } catch (error) {
      console.error(error);
      setMessage("Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const toggleFile = async (file) => {
    const next = file.is_active === false; // flip
    setFiles((prev) =>
      prev.map((f) =>
        f.file_id === file.file_id ? { ...f, is_active: next } : f
      )
    );
    try {
      await api.patch(
        `/knowledge/${file.file_id}`,
        { is_active: next },
        await authHeader()
      );
    } catch (error) {
      console.error(error);
      setFiles((prev) =>
        prev.map((f) =>
          f.file_id === file.file_id ? { ...f, is_active: !next } : f
        )
      );
    }
  };

  const deleteFile = async (fileId) => {
    if (deletingId) return;
    try {
      setDeletingId(fileId);
      await api.delete(`/knowledge/${fileId}`, await authHeader());
      await loadFiles();
    } catch (error) {
      console.error(error);
    } finally {
      setDeletingId(null);
    }
  };

  const deleteBot = async () => {
    try {
      setDeleting(true);
      await api.delete(`/bots/${botId}`, await authHeader());
      localStorage.removeItem(`chat_session_${botId}`);
      window.dispatchEvent(new Event("bots:changed"));
      navigate("/");
    } catch (error) {
      console.error(error);
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  const activeCount = files.filter((f) => f.is_active !== false).length;
  const chatDisabled = !loading && activeCount === 0;
  const chatDisabledReason =
    files.length === 0 ? "Upload a document first" : "Enable at least one file";

  return (
    <div className="max-w-container-max mx-auto">
      {/* Breadcrumb + header */}
      <Link
        to="/"
        className="inline-flex items-center gap-1 text-sm text-on-surface-variant hover:text-primary transition-colors mb-4"
      >
        <span className="material-symbols-outlined text-base">arrow_back</span>
        Dashboard
      </Link>

      <div className="flex items-center justify-between mb-8">
        <div className="min-w-0">
          {botLoading ? (
            <div className="space-y-2">
              <div className="h-8 w-48 rounded-lg bg-surface-container animate-pulse" />
              <div className="h-4 w-24 rounded bg-surface-container animate-pulse" />
            </div>
          ) : editing ? (
            <div className="flex items-center gap-2">
              <input
                autoFocus
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="Bot name"
                onKeyDown={(e) => {
                  if (e.key === "Enter") saveDetails();
                  if (e.key === "Escape") setEditing(false);
                }}
                className="text-2xl font-semibold bg-surface-container-lowest border border-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 rounded-lg px-3 py-1 text-on-surface outline-none"
              />
              <Tooltip label="Save">
                <button
                  onClick={saveDetails}
                  className="w-9 h-9 rounded-lg flex items-center justify-center bg-primary text-on-primary hover:opacity-90"
                >
                  <span className="material-symbols-outlined text-lg">check</span>
                </button>
              </Tooltip>
              <Tooltip label="Cancel">
                <button
                  onClick={() => setEditing(false)}
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container"
                >
                  <span className="material-symbols-outlined text-lg">close</span>
                </button>
              </Tooltip>
            </div>
          ) : (
            <div className="flex items-center gap-2 group">
              <h2 className="text-3xl font-semibold tracking-tight text-on-surface truncate">
                {botName || "Untitled Bot"}
              </h2>
              <Tooltip label="Rename bot">
                <button
                  onClick={startEdit}
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container hover:text-primary transition-colors"
                >
                  <span className="material-symbols-outlined text-lg">edit</span>
                </button>
              </Tooltip>
            </div>
          )}
          <CopyIdButton value={botId} label="Copy Bot ID" />
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={() => setConfirmDelete(true)}
            className="h-11 px-4 flex items-center gap-2 rounded-lg border border-error/40 text-error hover:bg-error/10 transition-colors"
          >
            <span className="material-symbols-outlined text-lg">delete</span>
            Delete
          </button>
          <Tooltip label={chatDisabled ? chatDisabledReason : ""}>
            <button
              onClick={() => navigate(`/chat/${botId}`)}
              disabled={chatDisabled}
              className="h-11 px-5 flex items-center gap-2 rounded-lg bg-primary-container text-on-primary-container font-medium hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
            >
              <span className="material-symbols-outlined text-lg">chat</span>
              Open Chat
            </button>
          </Tooltip>
        </div>
      </div>

      {/* Model selection */}
      <div className="rounded-xl border border-surface-variant bg-surface-container-low p-5 mb-6 flex items-center justify-between gap-4">
        <div>
          <p className="font-medium text-on-surface">Chat Model</p>
          <p className="text-sm text-on-surface-variant">
            Model used to generate answers. Anthropic &amp; Gemini coming soon.
          </p>
        </div>
        <select
          value={botModel}
          onChange={(e) => changeModel(e.target.value)}
          className="h-11 min-w-56 rounded-lg bg-surface-container-lowest border border-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 px-3 text-on-surface outline-none"
        >
          {modelGroups.length === 0 && (
            <option value={botModel}>{botModel}</option>
          )}
          {modelGroups.map((group) => (
            <optgroup
              key={group.provider}
              label={group.provider}
              disabled={group.disabled}
            >
              {group.models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>

      {/* Share & Embed */}
      <ShareSection botId={botId} />

      {/* Upload dropzone */}
      <div
        onClick={() => inputRef.current?.click()}
        className="rounded-xl border-2 border-dashed border-primary/30 bg-surface-container/40 hover:border-primary/60 transition-colors cursor-pointer p-10 flex flex-col items-center text-center mb-4"
      >
        <span className="material-symbols-outlined text-primary text-4xl mb-2">
          cloud_upload
        </span>
        <p className="text-on-surface font-medium">
          {file ? file.name : "Click to select a document"}
        </p>
        <p className="text-sm text-on-surface-variant mt-1">
          PDF, TXT, DOCX up to 10MB — embedded into this bot's knowledge base
        </p>
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.txt,.docx"
          className="hidden"
          onChange={(e) => setFile(e.target.files[0] || null)}
        />
      </div>

      <div className="flex items-center gap-3 mb-8">
        <button
          onClick={uploadFile}
          disabled={uploading || !file}
          className="h-11 px-5 rounded-lg bg-primary text-on-primary font-medium disabled:opacity-40 hover:opacity-90 transition-opacity"
        >
          {uploading ? "Uploading..." : "Upload & Embed"}
        </button>
        {message && (
          <div className="flex items-center gap-3 text-sm">
            <span className="text-on-surface-variant">{message}</span>
            <Link
              to="/jobs"
              className="inline-flex items-center gap-1 text-primary shrink-0 group"
            >
              <span className="group-hover:underline">View in Jobs</span>
              <span className="material-symbols-outlined text-base">arrow_forward</span>
            </Link>
          </div>
        )}
      </div>

      {/* Files table */}
      <div className="rounded-xl border border-surface-variant overflow-hidden">
        <div className="px-5 py-4 border-b border-surface-variant bg-surface-container-low flex items-center justify-between">
          <h3 className="font-semibold text-on-surface">Knowledge Base</h3>
          <button
            onClick={loadFiles}
            className="text-sm text-on-surface-variant hover:text-primary flex items-center gap-1 transition-colors"
          >
            <span className="material-symbols-outlined text-base">refresh</span>
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="px-5 py-12 flex flex-col items-center gap-2 text-on-surface-variant text-sm">
            <Spinner size={28} />
            Loading knowledge base...
          </div>
        ) : files.length === 0 ? (
          <div className="px-5 py-10 text-center text-on-surface-variant text-sm">
            No files uploaded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[720px]">
            <thead className="bg-surface-container-low text-on-surface-variant">
              <tr>
                <th className="text-left font-medium px-5 py-3">Filename</th>
                <th className="text-left font-medium px-5 py-3">Type</th>
                <th className="text-left font-medium px-5 py-3">Chunks</th>
                <th className="text-left font-medium px-5 py-3">Uploaded</th>
                <th className="text-left font-medium px-5 py-3">Enabled</th>
                <th className="px-5 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-variant">
              {files.map((f) => (
                <tr key={f.file_id} className="hover:bg-surface-container transition-colors">
                  <td className="px-5 py-3 text-on-surface">
                    <Tooltip label={f.file_name} className="max-w-[260px]">
                      <span className="block truncate">{f.file_name}</span>
                    </Tooltip>
                  </td>
                  <td className="px-5 py-3 text-on-surface-variant uppercase">
                    {f.file_type}
                  </td>
                  <td className="px-5 py-3 font-code text-on-surface-variant">
                    {f.chunks_count}
                  </td>
                  <td className="px-5 py-3 font-code text-on-surface-variant">
                    <Tooltip label={fmtDateTime(f.created_at)}>
                      <span>{fmtDate(f.created_at)}</span>
                    </Tooltip>
                  </td>
                  <td className="px-5 py-3">
                    <Tooltip label={f.is_active !== false ? "Disable file" : "Enable file"}>
                      <button
                        onClick={() => toggleFile(f)}
                        role="switch"
                        aria-checked={f.is_active !== false}
                        className={`relative w-10 h-6 rounded-full transition-colors ${
                          f.is_active !== false ? "bg-primary-container" : "bg-surface-variant"
                        }`}
                      >
                        <span
                          className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-on-surface transition-transform ${
                            f.is_active !== false ? "translate-x-4" : "translate-x-0"
                          }`}
                        />
                      </button>
                    </Tooltip>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <Tooltip label="Delete file">
                      <button
                        onClick={() => deleteFile(f.file_id)}
                        disabled={deletingId === f.file_id}
                        className="text-on-surface-variant hover:text-error transition-colors disabled:cursor-not-allowed"
                      >
                        {deletingId === f.file_id ? (
                          <Spinner size={18} />
                        ) : (
                          <span className="material-symbols-outlined text-lg">delete</span>
                        )}
                      </button>
                    </Tooltip>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        )}
      </div>

      {/* Delete confirmation */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-xl bg-surface-container border border-surface-variant p-6">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-lg bg-error/10 flex items-center justify-center">
                <span className="material-symbols-outlined text-error">warning</span>
              </div>
              <h3 className="text-lg font-semibold text-on-surface">Delete this bot?</h3>
            </div>
            <p className="text-sm text-on-surface-variant mb-6">
              This permanently deletes <span className="text-on-surface font-medium">{botName || "this bot"}</span>,
              its uploaded files, embeddings, and all chat history. This cannot be undone.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setConfirmDelete(false)}
                disabled={deleting}
                className="h-10 px-4 rounded-lg border border-surface-variant text-on-surface hover:bg-surface-container-high transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={deleteBot}
                disabled={deleting}
                className="h-10 px-4 rounded-lg bg-error text-on-error font-medium hover:opacity-90 disabled:opacity-50 transition-opacity"
              >
                {deleting ? "Deleting..." : "Delete Bot"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default BotDetails;
