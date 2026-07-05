import { SignedIn, SignedOut, SignIn } from "@clerk/clerk-react";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import Logo from "./components/Logo";
import AppLayout from "./layouts/AppLayout";
import Dashboard from "./pages/Dashboard";
import BotDetails from "./pages/BotDetails";
import ChatPage from "./pages/ChatPage";
import Jobs from "./pages/Jobs";
import Analytics from "./pages/Analytics";
import Settings from "./pages/Settings";
import Support from "./pages/Support";
import Notifications from "./pages/Notifications";
import EmbedChat from "./pages/EmbedChat";

function SignInScreen() {
  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-background">
      {/* Brand panel */}
      <div className="hidden lg:flex flex-col justify-between p-12 relative overflow-hidden bg-surface-container-low border-r border-surface-variant">
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-primary-container/20 blur-3xl" />
        <div className="absolute bottom-0 -left-24 w-80 h-80 rounded-full bg-primary/10 blur-3xl" />

        <Logo size={40} />

        <div className="relative">
          <h1 className="text-4xl font-semibold tracking-tight text-on-surface leading-[1.15]">
            Chat with your
            <br />
            knowledge.
          </h1>
          <p className="text-on-surface-variant mt-4 max-w-md">
            Docent turns your documents into AI assistants that answer from your own
            content — with sources, not guesses.
          </p>
          <ul className="mt-8 space-y-3">
            {[
              "Retrieval-augmented answers with citations",
              "Multiple assistants, fully isolated knowledge",
              "Real-time streaming replies",
            ].map((f) => (
              <li key={f} className="flex items-center gap-3 text-on-surface">
                <span className="material-symbols-outlined text-primary">check_circle</span>
                {f}
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-outline relative">© 2026 Docent</p>
      </div>

      {/* Auth panel */}
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="lg:hidden mb-8 flex justify-center">
            <Logo size={40} />
          </div>
          <SignIn
            appearance={{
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
                card: "shadow-xl",
                formButtonPrimary: "!bg-primary-container !text-white hover:!opacity-90",
                socialButtonsBlockButton:
                  "!bg-white !border !border-white hover:!bg-white/90",
                socialButtonsBlockButtonText: "!text-black !font-medium",
                socialButtonsProviderIcon: "!opacity-100",
              },
            }}
          />
        </div>
      </div>
    </div>
  );
}

function RequireAuth({ children }) {
  return (
    <>
      <SignedOut>
        <SignInScreen />
      </SignedOut>
      <SignedIn>{children}</SignedIn>
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public embed / share — no auth */}
        <Route path="/embed/:key" element={<EmbedChat />} />
        <Route path="/b/:key" element={<EmbedChat fullpage />} />

        {/* Chat is full-screen (authed) */}
        <Route
          path="/chat/:botId"
          element={
            <RequireAuth>
              <ChatPage />
            </RequireAuth>
          }
        />

        {/* Authed app shell */}
        <Route
          element={
            <RequireAuth>
              <AppLayout />
            </RequireAuth>
          }
        >
          <Route path="/" element={<Dashboard />} />
          <Route path="/bot/:botId" element={<BotDetails />} />
          <Route path="/jobs" element={<Jobs />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/support" element={<Support />} />
          <Route path="/notifications" element={<Notifications />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
