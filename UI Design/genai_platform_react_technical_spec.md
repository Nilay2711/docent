# Project Structure: GenAI Platform

## Folder Structure
```text
src/
├── assets/           # Static assets (logos, icons)
├── components/       # Reusable UI components
│   ├── layout/       # AppShell, Navbar, Sidebar
│   ├── bot/          # BotCard, BotForm
│   ├── chat/         # Message, ChatInput, Sources
│   ├── shared/       # Button, Table, Badge, Card
│   └── ui/           # Primitive components (Tailwind-based)
├── contexts/         # AuthContext (Clerk), AppContext
├── hooks/            # Custom hooks (useChat, useBots)
├── pages/            # Page components
│   ├── Dashboard/
│   ├── BotDetails/
│   ├── Chat/
│   ├── Jobs/
│   └── Analytics/
├── services/         # API service layers (mocked)
│   ├── botService.js
│   ├── chatService.js
│   └── jobService.js
├── styles/           # Global styles & Tailwind config
├── utils/            # Formatters, constants
├── App.jsx           # Routing & Layout setup
└── main.jsx          # Entry point
```

## Component Architecture

### Layout System
The application uses a persistent `AppLayout` component that wraps all protected routes.
- **SideNavBar**: Fixed left navigation containing the main product tabs (Dashboard, Bots, Jobs, Analytics) and footer links (Settings, Support).
- **TopNavBar**: Breadcrumbs, global search, and user profile integration via Clerk.

### Page Implementation (Mock Data Driven)
- **Dashboard**: Uses `botService` to fetch bot list. Maps `BotCard` in a responsive grid.
- **BotDetails**: Manages file upload state. Contains a custom `FileTable` with dynamic status badges.
- **Chat**: Implements a split-pane layout. `ConversationHistory` sidebar + `MessageList` + `ChatInput`. Sources are rendered conditionally under AI responses.
- **Jobs**: Renders a standard table with auto-refresh logic (mocked).
- **Analytics**: Uses `Chart.js` or `Recharts` for token usage trends and bot performance.

## Routing (React Router v6)
```javascript
<Routes>
  <Route element={<AppLayout />}>
    <Route path="/" element={<Dashboard />} />
    <Route path="/bots/:botId" element={<BotDetails />} />
    <Route path="/chat/:botId" element={<Chat />} />
    <Route path="/jobs" element={<Jobs />} />
    <Route path="/analytics" element={<Analytics />} />
  </Route>
</Routes>
```

## Styling Strategy
- **Tailwind CSS**: Utility-first styling for layout, spacing, and theme.
- **Design Tokens**: Colors and typography mapped to `DESIGN_SYSTEM_1`.
- **Dark Mode**: Defaulting to the Obsidian theme (`#030712`) with high-contrast slate surfaces.
