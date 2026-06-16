import { useStore } from '../../store/appStore';
import ChatView from '../messages/ChatView';
import AgentDetailView from '../agents/AgentDetailView';
import AddAgentView from '../agents/AddAgentView';
import NewGroupView from '../messages/NewGroupView';
import FilePreviewView from '../files/FilePreviewView';
import SettingsView from '../settings/SettingsView';
import ProfileView from '../profile/ProfileView';

export default function MainContent() {
  const mainView = useStore((s) => s.mainView);
  const section = useStore((s) => s.sidebarSection);

  if (section === 'settings' || mainView === 'settings') return <SettingsView />;
  if (section === 'profile' || mainView === 'profile') return <ProfileView />;

  switch (mainView) {
    case 'chat':
      return <ChatView />;
    case 'agent-detail':
      return <AgentDetailView />;
    case 'add-agent':
      return <AddAgentView />;
    case 'new-group':
      return <NewGroupView />;
    case 'file-preview':
      return <FilePreviewView />;
    default:
      return (
        <div className="flex flex-1 items-center justify-center bg-background text-muted">
          Select a conversation, agent, or file
        </div>
      );
  }
}
