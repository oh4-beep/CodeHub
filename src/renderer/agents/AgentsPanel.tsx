import { useStore } from '../../store/appStore';

function StatusDot({ status }: { status: string }) {
  if (status === 'working') return <span className="h-2 w-2 rounded-full bg-success" />;
  if (status === 'thinking')
    return <span className="h-2 w-2 animate-pulse-dot rounded-full bg-warning" />;
  return <span className="h-2 w-2 rounded-full bg-muted" />;
}

export default function AgentsPanel() {
  const agents = useStore((s) => s.agents);
  const selectAgent = useStore((s) => s.selectAgent);
  const setMainView = useStore((s) => s.setMainView);

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="font-semibold text-primary">Your Team</h2>
        <button
          onClick={() => setMainView('add-agent')}
          className="text-sm font-medium text-primary hover:underline"
        >
          Add agent +
        </button>
      </header>

      <div className="flex-1 overflow-y-auto p-2">
        {agents.length === 0 ? (
          <p className="px-2 py-4 text-sm text-muted">
            No agents yet. Add your first AI teammate.
          </p>
        ) : (
          agents.map((a) => (
            <button
              key={a.id}
              onClick={() => selectAgent(a.id)}
              className="flex w-full items-center gap-3 rounded-input px-2 py-3 text-left hover:bg-background"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F0F0F0] text-sm font-bold text-primary">
                {a.monogram}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-medium text-primary">{a.name}</div>
                <div className="text-xs text-secondary">{a.role}</div>
              </div>
              <StatusDot status={a.status} />
            </button>
          ))
        )}
      </div>
    </div>
  );
}
