import { NavLink } from "react-router-dom";

function Topbar({ onMenu }) {
  return (
    <header className="h-16 shrink-0 sticky top-0 z-10 flex items-center gap-2 px-4 sm:px-gutter bg-surface/80 backdrop-blur-md border-b border-surface-variant">
      <button
        onClick={onMenu}
        className="lg:hidden w-10 h-10 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
        title="Menu"
      >
        <span className="material-symbols-outlined">menu</span>
      </button>

      <div className="ml-auto flex items-center gap-2">
        <NavLink
          to="/notifications"
          className={({ isActive }) =>
            `relative w-10 h-10 rounded-lg flex items-center justify-center transition-colors ${
              isActive
                ? "bg-surface-container text-primary"
                : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
            }`
          }
        >
          <span className="material-symbols-outlined">notifications</span>
          <span className="absolute top-2 right-2.5 w-2 h-2 rounded-full bg-primary" />
        </NavLink>
      </div>
    </header>
  );
}

export default Topbar;
