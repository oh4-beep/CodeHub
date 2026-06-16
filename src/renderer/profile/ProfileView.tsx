import { useStore } from '../../store/appStore';

export default function ProfileView() {
  const session = useStore((s) => s.session);

  if (!session) return null;

  return (
    <div className="flex flex-1 items-start justify-center p-8">
      <div className="w-full max-w-md rounded-card border border-border bg-surface p-8">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#F0F0F0] text-xl font-bold text-primary">
          {session.profile.name.slice(0, 2).toUpperCase()}
        </div>
        <h1 className="mt-4 text-xl font-semibold text-primary">{session.profile.name}</h1>
        <p className="mt-1 text-secondary">{session.profile.role}</p>
        <p className="mt-6 truncate font-mono text-xs text-muted">{session.rootPath}</p>
        <p className="mt-4 text-sm text-muted">
          Edit your name and role in Settings.
        </p>
      </div>
    </div>
  );
}
