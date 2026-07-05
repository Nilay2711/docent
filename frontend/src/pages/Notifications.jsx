// Static for now. Later: fetch from a notifications service / collection.
const NOTIFICATIONS = [
  {
    id: "welcome",
    icon: "celebration",
    title: "Welcome to Docent",
    message:
      "Create your first assistant, upload documents to its knowledge base, and start chatting. Head to the Dashboard to get started.",
    time: "Just now",
    unread: true,
  },
];

function Notifications() {
  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-8">
        <h2 className="text-3xl font-semibold tracking-tight text-on-surface">
          Notifications
        </h2>
        <p className="text-on-surface-variant mt-1">Updates and activity</p>
      </div>

      {NOTIFICATIONS.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center border border-dashed border-surface-variant rounded-xl">
          <div className="w-14 h-14 rounded-xl bg-primary-container/20 flex items-center justify-center mb-4">
            <span className="material-symbols-outlined text-primary text-3xl">
              notifications
            </span>
          </div>
          <h3 className="text-lg font-semibold text-on-surface">No notifications</h3>
          <p className="text-on-surface-variant mt-1">You're all caught up.</p>
        </div>
      ) : (
        <div className="rounded-xl bg-surface-container-low border border-surface-variant overflow-hidden divide-y divide-surface-variant">
          {NOTIFICATIONS.map((n) => (
            <div
              key={n.id}
              className={`flex items-start gap-4 px-5 py-4 ${
                n.unread ? "bg-primary/5" : ""
              }`}
            >
              <div className="w-10 h-10 rounded-lg bg-primary-container/20 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-primary">{n.icon}</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="font-medium text-on-surface">{n.title}</p>
                  {n.unread && <span className="w-2 h-2 rounded-full bg-primary shrink-0" />}
                </div>
                <p className="text-sm text-on-surface-variant mt-1">{n.message}</p>
                <p className="text-xs text-outline mt-2">{n.time}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default Notifications;
