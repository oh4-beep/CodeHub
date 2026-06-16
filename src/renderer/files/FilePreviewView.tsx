import { useStore } from '../../store/appStore';

export default function FilePreviewView() {
  const path = useStore((s) => s.selectedFilePath);
  const preview = useStore((s) => s.filePreview);
  const project = useStore((s) => s.session);

  if (!path || !preview) return null;

  const openEditor = async () => {
    if (!project) return;
    const full = `${project.rootPath}/${path}`;
    await window.electronAPI.openInEditor(full);
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col bg-background">
      <header className="flex items-center justify-between border-b border-border px-6 py-3">
        <p className="truncate font-mono text-sm text-secondary">{path}</p>
        <button
          onClick={openEditor}
          className="shrink-0 rounded-input border border-border px-3 py-1.5 text-sm text-primary hover:bg-surface"
        >
          Open in editor
        </button>
      </header>
      <pre className="flex-1 overflow-auto p-6 font-mono text-sm leading-relaxed text-primary">
        {preview.slice(0, 80000)}
        {preview.length > 80000 && '\n\n… truncated'}
      </pre>
    </div>
  );
}
