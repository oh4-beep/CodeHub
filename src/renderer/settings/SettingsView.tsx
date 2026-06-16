import { useEffect, useState } from 'react';
import { useStore } from '../../store/appStore';
import { NVIDIA_MODELS } from '../../types';

export default function SettingsView() {
  const agents = useStore((s) => s.agents);
  const session = useStore((s) => s.session);
  const merge = useStore((s) => s.merge);
  const reset = useStore((s) => s.reset);

  const [apiKey, setApiKey] = useState('');
  const [name, setName] = useState(session?.profile.name ?? '');
  const [role, setRole] = useState(session?.profile.role ?? '');
  const [models, setModels] = useState<Record<string, string>>({});
  const [availableModels, setAvailableModels] = useState<string[]>(NVIDIA_MODELS);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    window.electronAPI.getApiKey().then(setApiKey);
    window.electronAPI.getModels().then(setAvailableModels).catch(() => setAvailableModels(NVIDIA_MODELS));
    const m: Record<string, string> = {};
    agents.forEach((a) => (m[a.id] = a.model));
    setModels(m);
  }, [agents]);

  const saveKey = async () => {
    await window.electronAPI.setApiKey(apiKey);
    const live = await window.electronAPI.getModels();
    setAvailableModels(live.length ? live : NVIDIA_MODELS);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const saveProfile = async () => {
    await window.electronAPI.updateProfile({ name, role });
    merge(await window.electronAPI.getState());
  };

  const saveModels = async () => {
    for (const a of agents) {
      if (models[a.id] && models[a.id] !== a.model) {
        await window.electronAPI.updateAgent(a.id, { model: models[a.id] });
      }
    }
    merge(await window.electronAPI.getState());
  };

  const closeProject = async () => {
    if (!confirm('Close this project?')) return;
    await window.electronAPI.closeProject();
    reset();
  };

  const clearMessages = async () => {
    if (!confirm('Clear all messages?')) return;
    await window.electronAPI.clearMessages();
    merge(await window.electronAPI.getState());
  };

  return (
    <div className="flex-1 overflow-y-auto bg-background p-8">
      <div className="mx-auto max-w-2xl space-y-10">
        <h1 className="text-2xl font-semibold text-primary">Settings</h1>

        <section>
          <h2 className="mb-3 font-medium text-primary">NVIDIA API Key</h2>
          <div className="flex gap-2">
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="nvapi-..."
              className="flex-1 rounded-input border border-border px-3 py-2 font-mono text-sm"
            />
            <button
              onClick={saveKey}
              className="rounded-input bg-primary px-4 py-2 text-sm font-semibold text-white"
            >
              {saved ? 'Saved' : 'Save'}
            </button>
          </div>
          <p className="mt-2 text-xs text-muted">Encrypted with Electron safeStorage.</p>
        </section>

        <section>
          <h2 className="mb-3 font-medium text-primary">Your Profile</h2>
          <div className="space-y-3">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="w-full rounded-input border border-border px-3 py-2"
            />
            <input
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="Your role"
              className="w-full rounded-input border border-border px-3 py-2"
            />
            <button onClick={saveProfile} className="text-sm font-medium text-primary underline">
              Save profile
            </button>
          </div>
        </section>

        <section>
          <h2 className="mb-3 font-medium text-primary">Agent Models</h2>
          <div className="space-y-3">
            {agents.map((a) => (
              <div key={a.id} className="flex items-center gap-3">
                <span className="w-32 truncate text-sm text-primary">{a.name}</span>
                <select
                  value={models[a.id] ?? a.model}
                  onChange={(e) => setModels({ ...models, [a.id]: e.target.value })}
                  className="flex-1 rounded-input border border-border px-2 py-1.5 text-sm"
                >
                  {(availableModels.includes(a.model) ? availableModels : [a.model, ...availableModels]).map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
          {agents.length > 0 && (
            <button onClick={saveModels} className="mt-3 text-sm font-medium text-primary underline">
              Save models
            </button>
          )}
        </section>

        <section>
          <h2 className="mb-3 font-medium text-primary">Session</h2>
          <div className="flex gap-3">
            <button
              onClick={closeProject}
              className="rounded-input border border-border px-4 py-2 text-sm text-primary hover:bg-surface"
            >
              Close project
            </button>
            <button
              onClick={clearMessages}
              className="rounded-input border border-border px-4 py-2 text-sm text-primary hover:bg-surface"
            >
              Clear all messages
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
