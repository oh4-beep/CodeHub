import { useState } from 'react';
import { useStore } from '../../store/appStore';

export default function NewGroupView() {
  const agents = useStore((s) => s.agents);
  const merge = useStore((s) => s.merge);
  const selectConversation = useStore((s) => s.selectConversation);
  const setMainView = useStore((s) => s.setMainView);
  const [name, setName] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const toggle = (id: string) => {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };

  const create = async () => {
    if (!name.trim() || selected.length === 0) return;
    setLoading(true);
    try {
      const conv = await window.electronAPI.createGroupChat({
        name: name.trim(),
        agentIds: selected,
      });
      const state = await window.electronAPI.getState();
      merge(state);
      selectConversation(conv.id);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-lg p-8">
      <h1 className="text-xl font-semibold text-primary">New group chat</h1>
      <p className="mt-1 text-sm text-secondary">Add agents to coordinate together.</p>

      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="e.g. #frontend-team"
        className="mt-6 w-full rounded-input border border-border px-3 py-2.5 outline-none focus:border-primary"
      />

      <div className="mt-4 space-y-2">
        {agents.map((a) => (
          <label
            key={a.id}
            className="flex cursor-pointer items-center gap-3 rounded-input border border-border px-3 py-2 hover:bg-surface"
          >
            <input
              type="checkbox"
              checked={selected.includes(a.id)}
              onChange={() => toggle(a.id)}
            />
            <span className="font-medium text-primary">{a.name}</span>
            <span className="text-sm text-muted">{a.role}</span>
          </label>
        ))}
      </div>

      <div className="mt-6 flex gap-2">
        <button
          onClick={create}
          disabled={loading || !name.trim() || selected.length === 0}
          className="rounded-input bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
        >
          Create
        </button>
        <button onClick={() => setMainView('empty')} className="text-sm text-muted">
          Cancel
        </button>
      </div>
    </div>
  );
}
