import { useState } from 'react';
import { useStore } from '../../store/appStore';
import { NVIDIA_MODELS } from '../../types';

export default function AgentDetailView() {
  const agentId = useStore((s) => s.selectedAgentId);
  const agents = useStore((s) => s.agents);
  const merge = useStore((s) => s.merge);
  const setMainView = useStore((s) => s.setMainView);
  const agent = agents.find((a) => a.id === agentId);

  const [model, setModel] = useState(agent?.model ?? NVIDIA_MODELS[0]);
  const [notes, setNotes] = useState(agent?.personalityNotes ?? '');
  const [editing, setEditing] = useState(false);

  if (!agent) return null;

  const save = async () => {
    await window.electronAPI.updateAgent(agent.id, { model, personalityNotes: notes });
    merge(await window.electronAPI.getState());
    setEditing(false);
  };

  const remove = async () => {
    if (!confirm(`Remove ${agent.name} from the team?`)) return;
    await window.electronAPI.removeAgent(agent.id);
    merge(await window.electronAPI.getState());
    setMainView('empty');
  };

  return (
    <div className="mx-auto w-full max-w-2xl p-8">
      <div className="flex items-start gap-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#F0F0F0] text-xl font-bold text-primary">
          {agent.monogram}
        </div>
        <div>
          <h1 className="text-2xl font-semibold text-primary">{agent.name}</h1>
          <p className="text-secondary">{agent.role}</p>
          <p className="mt-2 text-sm text-muted capitalize">Status: {agent.status}</p>
          {agent.currentTask && (
            <p className="mt-1 text-sm text-secondary">{agent.currentTask}</p>
          )}
        </div>
      </div>

      <section className="mt-8">
        <div className="flex items-center justify-between">
          <h2 className="font-medium text-primary">Model</h2>
          <button onClick={() => setEditing(!editing)} className="text-sm text-primary underline">
            {editing ? 'Cancel' : 'Edit'}
          </button>
        </div>
        {editing ? (
          <div className="mt-2 flex gap-2">
            <select
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="flex-1 rounded-input border border-border px-3 py-2 text-sm"
            >
              {NVIDIA_MODELS.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
            <button onClick={save} className="rounded-input bg-primary px-3 py-2 text-sm text-white">
              Save
            </button>
          </div>
        ) : (
          <p className="mt-1 font-mono text-sm text-secondary">{agent.model}</p>
        )}
      </section>

      <section className="mt-6">
        <h2 className="font-medium text-primary">Personality notes</h2>
        {editing ? (
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="mt-2 w-full rounded-input border border-border px-3 py-2 text-sm"
            rows={3}
          />
        ) : (
          <p className="mt-1 text-sm text-secondary">
            {agent.personalityNotes || 'No notes yet.'}
          </p>
        )}
      </section>

      <section className="mt-6">
        <h2 className="font-medium text-primary">Activity log</h2>
        <ul className="mt-2 space-y-2">
          {agent.activityLog.length === 0 ? (
            <li className="text-sm text-muted">No activity yet.</li>
          ) : (
            agent.activityLog.map((e) => (
              <li key={e.id} className="rounded-input border border-border px-3 py-2 text-sm text-secondary">
                <span className="capitalize text-muted">{e.type}: </span>
                {e.message}
              </li>
            ))
          )}
        </ul>
      </section>

      <button
        onClick={remove}
        className="mt-10 text-sm font-medium text-warning hover:underline"
      >
        Remove from team
      </button>
    </div>
  );
}
