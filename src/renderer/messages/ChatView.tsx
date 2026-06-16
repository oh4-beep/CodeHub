import { useState, useRef, useEffect } from 'react';
import { useStore, conversationMessages } from '../../store/appStore';
import MessageBubble from './MessageBubble';
import TypingIndicator from './TypingIndicator';

export default function ChatView() {
  const conversationId = useStore((s) => s.selectedConversationId);
  const conversations = useStore((s) => s.conversations);
  const messages = useStore((s) => s.messages);
  const agents = useStore((s) => s.agents);
  const typingAgents = useStore((s) => s.typingAgents);
  const session = useStore((s) => s.session);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const conv = conversations.find((c) => c.id === conversationId);
  const visible = conversationId ? conversationMessages(messages, conversationId) : [];
  const dmAgent = conv?.type === 'dm' ? agents.find((a) => a.id === conv.agentIds[0]) : null;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [visible.length]);

  if (!conv || !conversationId) return null;

  const headerName = conv.type === 'dm' ? dmAgent?.name ?? conv.name : conv.name;
  const headerRole = dmAgent?.role ?? `${conv.agentIds.length} members`;
  const status = dmAgent?.status;
  const task = dmAgent?.currentTask;

  const typing = conv.agentIds.filter((id) => typingAgents[id]);

  const send = async () => {
    const text = input.trim();
    if (!text || sending) return;
    setSending(true);
    setInput('');
    try {
      await window.electronAPI.sendMessage(conversationId, text);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col bg-background">
      <header className="border-b border-border px-6 py-4">
        <div className="flex items-center gap-2">
          <h1 className="text-lg font-semibold text-primary">{headerName}</h1>
          <span className="text-muted">•</span>
          <span className="text-sm text-secondary">{headerRole}</span>
        </div>
        {status === 'working' && task && (
          <p className="mt-1 flex items-center gap-2 text-sm text-secondary">
            <span className="h-2 w-2 rounded-full bg-success" />
            {task.replace('Started working on ', 'Working on ')}
          </p>
        )}
      </header>

      <div className="flex-1 overflow-y-auto px-6 py-4">
        {visible.map((m) => (
          <MessageBubble key={m.id} message={m} userName={session?.profile.name ?? 'You'} />
        ))}
        {typing.map((id) => {
          const a = agents.find((x) => x.id === id);
          return a ? <TypingIndicator key={id} name={a.name} /> : null;
        })}
        <div ref={bottomRef} />
      </div>

      <div className="border-t border-border p-4">
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && send()}
            placeholder={`Message ${headerName}...`}
            className="flex-1 rounded-input border border-border px-3 py-2.5 text-sm outline-none focus:border-primary"
          />
          <button
            onClick={send}
            disabled={!input.trim() || sending}
            className="rounded-input bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-40"
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
}
