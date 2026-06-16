import IconRail from './IconRail';
import SidePanel from './SidePanel';
import MainContent from './MainContent';

export default function AppShell() {
  return (
    <div className="flex h-full flex-col bg-background">
      <div className="drag-region h-12 shrink-0 border-b border-border" />
      <div className="flex min-h-0 flex-1">
        <IconRail />
        <SidePanel />
        <MainContent />
      </div>
    </div>
  );
}
