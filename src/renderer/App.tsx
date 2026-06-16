import { useEffect } from 'react';
import { useStore } from '../store/appStore';
import OnboardingFlow from './onboarding/OnboardingFlow';
import AppShell from './layout/AppShell';

export default function App() {
  const onboardingComplete = useStore((s) => s.onboardingComplete);
  const merge = useStore((s) => s.merge);
  const addMessage = useStore((s) => s.addMessage);
  const setTyping = useStore((s) => s.setTyping);

  useEffect(() => {
    window.electronAPI.getState().then(merge);
    const u1 = window.electronAPI.onStateUpdate(merge);
    const u2 = window.electronAPI.onMessage(addMessage);
    const u3 = window.electronAPI.onTyping(({ agentId, typing }) => setTyping(agentId, typing));
    return () => {
      u1();
      u2();
      u3();
    };
  }, [merge, addMessage, setTyping]);

  if (!onboardingComplete) return <OnboardingFlow />;
  return <AppShell />;
}
