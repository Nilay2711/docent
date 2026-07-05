import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth, useClerk, useUser } from "@clerk/clerk-react";
import api from "../services/api";
import Tooltip from "./Tooltip";
import Spinner from "./Spinner";
import Logo from "./Logo";

const NAV = [
  { to: "/", label: "Dashboard", icon: "grid_view", end: true },
  { to: "/jobs", label: "Jobs", icon: "manage_history" },
  { to: "/analytics", label: "Analytics", icon: "monitoring" },
];

function Sidebar({ open = false, onClose = () => {} }) {
  const navigate = useNavigate();
  const { getToken } = useAuth();
  const { signOut } = useClerk();
  const { user } = useUser();

  const [botCount, setBotCount] = useState(0);
  const [botLimit, setBotLimit] = useState(3);
  const [creating, setCreating] = useState(false);
  const atLimit = botCount >= botLimit;

  const authHeader = async () => ({
    headers: { Authorization: `Bearer ${await getToken()}` },
  });

  const loadCount = async () => {
    try {
      const res = await api.get("/bots", await authHeader());
      setBotCount((res.data.bots || []).length);
      if (typeof res.data.bot_limit === "number") setBotLimit(res.data.bot_limit);
    } catch (error) {
      console.error(error);
    }
  };

  // Keep count in sync; refresh whenever bots change anywhere in the app.
  useEffect(() => {
    loadCount();
    const onChange = () => loadCount();
    window.addEventListener("bots:changed", onChange);
    return () => window.removeEventListener("bots:changed", onChange);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync Clerk email/name into our Mongo user record once loaded.
  useEffect(() => {
    if (!user) return;
    const sync = async () => {
      try {
        await api.patch(
          "/me",
          {
            email: user.primaryEmailAddress?.emailAddress || null,
            name: user.fullName || user.firstName || null,
          },
          await authHeader()
        );
      } catch (error) {
        console.error(error);
      }
    };
    sync();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const createBot = async () => {
    if (atLimit || creating) return;
    try {
      setCreating(true);
      onClose();
      window.dispatchEvent(new Event("bots:creating"));
      navigate("/");
      await api.post("/bots", {}, await authHeader());
      window.dispatchEvent(new Event("bots:changed"));
    } catch (error) {
      console.error(error);
      loadCount();
      window.dispatchEvent(new Event("bots:changed"));
    } finally {
      setCreating(false);
    }
  };

  const linkClass = ({ isActive }) =>
    [
      "flex items-center gap-3 px-4 h-11 rounded-lg text-sm transition-colors",
      isActive
        ? "bg-surface-container-high text-primary border-r-2 border-primary"
        : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface",
    ].join(" ");

  return (
    <>
      {/* Mobile backdrop */}
      <div
        onClick={onClose}
        className={`fixed inset-0 z-30 bg-black/50 lg:hidden ${open ? "block" : "hidden"}`}
      />

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 shrink-0 h-full flex flex-col bg-surface border-r border-surface-variant transition-transform duration-200 lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
      {/* Logo */}
      <div className="h-16 flex items-center px-5 border-b border-surface-variant">
        <Logo size={34} />
      </div>

      {/* Create Bot */}
      <div className="p-4">
        <Tooltip
          label={atLimit ? "Bot limit reached — plans coming soon" : "Create a new bot"}
          position="bottom"
          className="w-full"
        >
          <button
            onClick={createBot}
            disabled={atLimit || creating}
            className="w-full h-11 flex items-center justify-center gap-2 rounded-lg bg-primary-container text-on-primary-container font-medium hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
          >
            {creating ? (
              <Spinner size={18} />
            ) : (
              <span className="material-symbols-outlined text-lg">add</span>
            )}
            {creating ? "Creating..." : "Create Bot"}
          </button>
        </Tooltip>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onClose}
            className={linkClass}
          >
            <span className="material-symbols-outlined text-xl">{item.icon}</span>
            {item.label}
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="px-3 py-4 border-t border-surface-variant space-y-1">
        <NavLink to="/settings" onClick={onClose} className={linkClass}>
          <span className="material-symbols-outlined text-xl">settings</span>
          Settings
        </NavLink>
        <NavLink to="/support" onClick={onClose} className={linkClass}>
          <span className="material-symbols-outlined text-xl">help</span>
          Support
        </NavLink>

        {/* User + sign out */}
        <div className="mt-2 pt-2 border-t border-surface-variant flex items-center gap-3 px-2">
          {user?.imageUrl ? (
            <img
              src={user.imageUrl}
              alt=""
              className="w-8 h-8 rounded-full shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-primary-container/30 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-lg text-primary">person</span>
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm text-on-surface truncate">
              {user?.fullName || user?.firstName || "Account"}
            </p>
            <p className="text-xs text-on-surface-variant truncate">
              {user?.primaryEmailAddress?.emailAddress || ""}
            </p>
          </div>
          <Tooltip label="Sign out">
            <button
              onClick={() => signOut({ redirectUrl: "/" })}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-error/10 hover:text-error transition-colors shrink-0"
            >
              <span className="material-symbols-outlined text-xl">logout</span>
            </button>
          </Tooltip>
        </div>
      </div>
      </aside>
    </>
  );
}

export default Sidebar;
