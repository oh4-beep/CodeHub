import { useState } from 'react';
import { useStore } from '../../store/appStore';

type Step = 1 | 2;

export default function OnboardingFlow() {
  const merge = useStore((s) => s.merge);
  const [step, setStep] = useState<Step>(1);
  const [projectPath, setProjectPath] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const pickFolder = async (resume: boolean) => {
    setError('');
    if (resume) {
      const last = await window.electronAPI.getLastProjectPath();
      if (last) {
        setLoading(true);
        const session = await window.electronAPI.openProject(last);
        setLoading(false);
        if (session) {
          merge({
            onboardingComplete: true,
            session: session.project,
            agents: session.agents,
            conversations: session.conversations,
            messages: session.messages,
          });
          return;
        }
      }
    }
    const path = await window.electronAPI.pickFolder();
    if (path) {
      setProjectPath(path);
      setStep(2);
    }
  };

  const start = async () => {
    if (!name.trim() || !role.trim()) {
      setError('Please enter your name and role.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const session = await window.electronAPI.completeOnboarding({
        projectPath,
        name: name.trim(),
        role: role.trim(),
      });
      merge({
        onboardingComplete: true,
        session: session.project,
        agents: session.agents,
        conversations: session.conversations,
        messages: session.messages,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to start');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-full flex-col bg-background">
      <div className="drag-region h-12 shrink-0" />
      <div className="flex flex-1 items-start justify-center overflow-y-auto px-6 pb-12 pt-8">
        <div className="no-drag w-full max-w-[480px]">
          {step === 1 ? (
            <>
              <h1 className="font-display text-[36px] font-bold leading-tight text-primary">
                CodeHub
              </h1>
              <p className="mt-2 text-secondary">
                Your AI development team, ready to work.
              </p>

              <div className="mt-10 grid grid-cols-2 gap-4">
                <button
                  onClick={() => pickFolder(false)}
                  disabled={loading}
                  className="flex flex-col items-start rounded-card border border-border bg-surface p-5 text-left transition hover:border-primary hover:shadow-sm"
                >
                  <FolderIcon className="mb-3 h-8 w-8 text-primary" />
                  <span className="font-semibold text-primary">Create a project</span>
                  <span className="mt-1 text-sm text-secondary">
                    Start from a new or existing folder
                  </span>
                </button>
                <button
                  onClick={() => pickFolder(true)}
                  disabled={loading}
                  className="flex flex-col items-start rounded-card border border-border bg-surface p-5 text-left transition hover:border-primary hover:shadow-sm"
                >
                  <FolderOpenIcon className="mb-3 h-8 w-8 text-primary" />
                  <span className="font-semibold text-primary">Open a project</span>
                  <span className="mt-1 text-sm text-secondary">
                    Continue where you left off
                  </span>
                </button>
              </div>

              {projectPath && (
                <p className="mt-6 truncate rounded-input border border-border bg-surface px-3 py-2 font-mono text-sm text-secondary">
                  {projectPath}
                </p>
              )}
            </>
          ) : (
            <>
              <h1 className="font-display text-[28px] font-bold text-primary">
                Who are you on this team?
              </h1>
              <p className="mt-2 text-secondary">
                Tell your AI teammates how to work with you.
              </p>

              <div className="mt-8 space-y-4">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-primary">
                    Your name
                  </label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Hillel"
                    className="w-full rounded-input border border-border px-3 py-2.5 text-primary outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-primary">
                    Your role
                  </label>
                  <input
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="e.g. Backend Engineer, Full Stack, PM, Designer..."
                    className="w-full rounded-input border border-border px-3 py-2.5 text-primary outline-none focus:border-primary"
                  />
                </div>
              </div>

              {error && <p className="mt-4 text-sm text-warning">{error}</p>}

              <button
                onClick={start}
                disabled={loading}
                className="mt-8 w-full rounded-input bg-primary py-3 text-sm font-semibold text-white transition hover:bg-accent-hover disabled:opacity-50"
              >
                {loading ? 'Starting...' : 'Start Collaborating →'}
              </button>

              <button
                onClick={() => setStep(1)}
                className="mt-3 w-full text-sm text-muted hover:text-primary"
              >
                ← Back
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function FolderIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
    </svg>
  );
}

function FolderOpenIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 19a2 2 0 01-2-2V7a2 2 0 012-2h4l2 2h4a2 2 0 012 2v1M5 19h14a2 2 0 002-2v-5a2 2 0 00-2-2H9a2 2 0 00-2 2v5a2 2 0 01-2 2z" />
    </svg>
  );
}
