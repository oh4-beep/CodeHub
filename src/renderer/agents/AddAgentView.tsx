import { useState } from 'react';
import { useStore } from '../../store/appStore';
import { NVIDIA_MODELS } from '../../types';

export default function AddAgentView() {
  const merge = useStore((s) => s.merge);
  const setMainView = useStore((s) => s.setMainView);
  const selectAgent = useStore((s) => s.selectAgent);
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [model, setModel] = useState(NVIDIA_MODELS[0]);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!name.trim() || !role.trim()) return;
    setLoading(true);
    try {
      const agent = await window.electronAPI.addAgent({
        name: name.trim(),
        role: role.trim(),
        model,
        personalityNotes: notes.trim(),
      });
      const state = await window.electronAPI.getState();
      merge(state);
      selectAgent(agent.id);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-lg p-8">
      <h1 className="text-xl font-semibold text-primary">Add AI teammate</h1>

      <div className="mt-6 space-y-4">
        <Field label="Name" value={name} onChange={setName} placeholder="e.g. Alex Chen" />
        <Field label="Role" value={role} onChange={setRole} placeholder="e.g. Senior Frontend Dev" />
        <div>
          <label className="mb-1.5 block text-sm font-medium text-primary">Model</label>
          <select
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="w-full rounded-input border border-border px-3 py-2.5 text-sm outline-none focus:border-primary"
          >
            {NVIDIA_MODELS.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-primary">
            Personality notes <span className="text-muted">(optional)</span>
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="Concise and direct. Prefers TypeScript..."
            className="w-full rounded-input border border-border px-3 py-2.5 text-sm outline-none focus:border-primary"
          />
        </div>
      </div>

      <div className="mt-6 flex gap-2">
        <button
          onClick={submit}
          disabled={loading || !name.trim() || !role.trim()}
          className="rounded-input bg-primary px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
        >
          Add to team
        </button>
        <button onClick={() => setMainView('empty')} className="text-sm text-muted">
          Cancel
        </button>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-primary">{label}</label>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-input border border-border px-3 py-2.5 outline-none focus:border-primary"
      />
    </div>
  );
}
