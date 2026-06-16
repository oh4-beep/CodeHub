import { useStore } from '../../store/appStore';
import type { SidebarSection } from '../../types';

const TOP: { id: SidebarSection; icon: string; label: string }[] = [
  { id: 'messages', icon: '💬', label: 'Messages' },
  { id: 'agents', icon: '🤖', label: 'AI Agents' },
  { id: 'files', icon: '📁', label: 'Files' },
];

const BOTTOM: { id: SidebarSection; icon: string; label: string }[] = [
  { id: 'settings', icon: '⚙️', label: 'Settings' },
  { id: 'profile', icon: '👤', label: 'Profile' },
];

function RailButton({
  id,
  icon,
  label,
}: {
  id: SidebarSection;
  icon: string;
  label: string;
}) {
  const togglePanel = useStore((s) => s.togglePanel);
  const active = useStore((s) => s.sidebarSection === id && s.panelExpanded);

  return (
    <button
      title={label}
      onClick={() => togglePanel(id)}
      className={`no-drag flex h-10 w-10 items-center justify-center rounded-card text-lg transition ${
        active ? 'bg-rail-active text-rail-icon-active' : 'text-rail-icon hover:bg-surface'
      }`}
    >
      {icon}
    </button>
  );
}

export default function IconRail() {
  return (
    <nav className="no-drag flex w-rail shrink-0 flex-col items-center border-r border-border bg-background py-3">
      <div className="flex flex-col gap-2">
        {TOP.map((item) => (
          <RailButton key={item.id} {...item} />
        ))}
      </div>
      <div className="mt-auto flex flex-col gap-2">
        {BOTTOM.map((item) => (
          <RailButton key={item.id} {...item} />
        ))}
      </div>
    </nav>
  );
}
