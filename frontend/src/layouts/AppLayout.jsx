import { useState } from "react";
import { Outlet } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";

function AppLayout() {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex h-screen bg-background text-on-background overflow-hidden">
      <Sidebar open={open} onClose={() => setOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar onMenu={() => setOpen(true)} />
        <main className="flex-1 overflow-y-auto p-4 sm:p-gutter">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default AppLayout;
