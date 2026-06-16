import { useStore } from '../../store/appStore';
import MessagesPanel from '../messages/MessagesPanel';
import AgentsPanel from '../agents/AgentsPanel';
import FilesPanel from '../files/FilesPanel';

export default function SidePanel() {
  const expanded = useStore((s) => s.panelExpanded);
  const section = useStore((s) => s.sidebarSection);

  if (!expanded || !section || section === 'settings' || section === 'profile') {
    return null;
  }

  return (
    <aside className="no-drag w-panel shrink-0 overflow-y-auto border-r border-border bg-surface">
      {section === 'messages' && <MessagesPanel />}
      {section === 'agents' && <AgentsPanel />}
      {section === 'files' && <FilesPanel />}
    </aside>
  );
}
