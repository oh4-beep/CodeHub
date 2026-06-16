import { useState } from 'react';
import { useStore, dmConversations, groupConversations } from '../../store/appStore';
import { getLastMessagePreview } from '../../types';

export default function MessagesPanel() {
  const conversations = useStore((s) => s.conversations);
  const messages = useStore((s) => s.messages);
  const agents = useStore((s) => s.agents);
  const selectConversation = useStore((s) => s.selectConversation);
  const setMainView = useStore((s) => s.setMainView);
  const [dmsOpen, setDmsOpen] = useState(true);
  const [groupsOpen, setGroupsOpen] = useState(true);

  const dms = dmConversations(conversations);
  const groups = groupConversations(conversations);

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="font-semibold text-primary">Messages</h2>
        <button
          title="New group"
          onClick={() => setMainView('new-group')}
          className="rounded p-1 text-muted hover:bg-background hover:text-primary"
        >
          ✏️
        </button>
      </header>

      <div className="flex-1 overflow-y-auto p-2">
        <Section
          title="Direct Messages"
          open={dmsOpen}
          onToggle={() => setDmsOpen(!dmsOpen)}
        >
          {dms.length === 0 ? (
            <p className="px-2 py-3 text-sm text-muted">Add an agent to start chatting</p>
          ) : (
            dms.map((c) => {
              const agent = agents.find((a) => a.id === c.agentIds[0]);
              const preview = getLastMessagePreview(messages, c.id) ?? 'No messages yet';
              return (
                <button
                  key={c.id}
                  onClick={() => selectConversation(c.id)}
                  className="flex w-full items-center gap-3 rounded-input px-2 py-2 text-left hover:bg-background"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F0F0F0] text-xs font-bold text-primary">
                    {agent?.monogram ?? '?'}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-primary">{c.name}</div>
                    <div className="truncate text-xs text-muted">{preview}</div>
                  </div>
                  {c.unreadCount > 0 && (
                    <span className="h-2 w-2 rounded-full bg-primary" />
                  )}
                </button>
              );
            })
          )}
        </Section>

        <Section
          title="Group Chats"
          open={groupsOpen}
          onToggle={() => setGroupsOpen(!groupsOpen)}
        >
          <button
            onClick={() => setMainView('new-group')}
            className="mb-2 w-full rounded-input border border-dashed border-border py-2 text-sm text-secondary hover:border-primary hover:text-primary"
          >
            + New group chat
          </button>
          {groups.map((c) => (
            <button
              key={c.id}
              onClick={() => selectConversation(c.id)}
              className="flex w-full items-center gap-2 rounded-input px-2 py-2 text-left hover:bg-background"
            >
              <span className="text-muted">#</span>
              <span className="truncate text-sm text-primary">{c.name}</span>
            </button>
          ))}
        </Section>
      </div>
    </div>
  );
}

function Section({
  title,
  open,
  onToggle,
  children,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-4">
      <button
        onClick={onToggle}
        className="flex w-full items-center gap-1 px-2 py-1 text-xs font-semibold uppercase tracking-wide text-muted"
      >
        <span className={`transition ${open ? 'rotate-90' : ''}`}>›</span>
        {title}
      </button>
      {open && <div className="mt-1">{children}</div>}
    </div>
  );
}
