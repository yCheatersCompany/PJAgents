import React, { useEffect } from 'react';
import { useAppStore } from './stores/appStore';
import { Titlebar } from './components/Titlebar';
import { Sidebar } from './components/Sidebar';
import { FloatingDock } from './components/FloatingDock';
import { SplashBoot } from './components/SplashBoot';
import { DiscordLoginGate } from './components/DiscordLoginGate';
import { CommandPalette } from './components/CommandPalette';
import { ToastContainer } from './components/ToastContainer';
import { HomePage } from './pages/HomePage';
import { OfficePage } from './pages/OfficePage';
import { AgentsCenterPage } from './pages/AgentsCenterPage';
import { BrowserPage } from './pages/BrowserPage';
import { TeamsPage } from './pages/TeamsPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { SkillsPage } from './pages/SkillsPage';
import { SystemPanelPage } from './pages/SystemPanelPage';
import { HistoryPage } from './pages/HistoryPage';
import { IntegrationsPage } from './pages/IntegrationsPage';
import { SettingsPage } from './pages/SettingsPage';

export const App: React.FC = () => {
  const {
    bootDone,
    auth,
    settings,
    setAuth,
    setUpdater,
    page,
    hydrateAll,
    upsertTaskRun,
    openBrowserTab,
  } = useAppStore();

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--pj-accent', settings.accentColor || '#FFFFFF');
    root.style.setProperty('--pj-bg', settings.surfaceColor || '#090A0D');
    const fontMap: Record<string, string> = {
      Inter: "'Inter', -apple-system, sans-serif",
      'Segoe UI': "'Segoe UI', sans-serif",
      'JetBrains Mono': "'JetBrains Mono', Consolas, monospace",
      'Space Grotesk': "'Space Grotesk', 'Segoe UI', sans-serif",
      System: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    };
    root.style.setProperty('--pj-font', fontMap[settings.fontFamily] || fontMap.Inter);
    root.style.setProperty(
      '--pj-anim-ms',
      settings.animationSpeed === 'off' ? '0ms' : settings.animationSpeed === 'fast' ? '90ms' : '180ms'
    );
    root.style.fontSize = `${Math.round((settings.scale || 1) * 16)}px`;
  }, [settings.accentColor, settings.surfaceColor, settings.fontFamily, settings.animationSpeed, settings.scale]);

  useEffect(() => {
    window.pjAgents.auth.getState().then(setAuth);
    window.pjAgents.updater.getState().then(setUpdater);

    const unsubAuth = window.pjAgents.auth.onStateChange((state) => {
      setAuth(state);
    });
    const unsubUpd = window.pjAgents.updater.onStateChange((state) => {
      setUpdater(state);
    });
    const unsubTask = window.pjAgents.tasks.onProgress((run) => {
      upsertTaskRun(run);
    });
    const unsubTab = window.pjAgents.browser.onOpenTabRequest((url) => {
      openBrowserTab({ url, title: url });
    });

    return () => {
      unsubAuth();
      unsubUpd();
      unsubTask();
      unsubTab();
    };
  }, [setAuth, setUpdater, upsertTaskRun, openBrowserTab]);

  useEffect(() => {
    if (bootDone && auth.status === 'valid') {
      hydrateAll().catch(() => {});
    }
  }, [bootDone, auth.status, hydrateAll]);

  if (!bootDone) {
    return <SplashBoot />;
  }

  return (
    <div className="h-screen w-screen flex flex-col bg-[#090A0D] text-[#E8EBF0] overflow-hidden">
      <Titlebar />

      {auth.status !== 'valid' ? (
        <DiscordLoginGate />
      ) : (
        <div className="flex-1 flex overflow-hidden relative">
          <Sidebar />
          <main className="flex-1 overflow-y-auto radial-canvas">
            {page === 'home' && <HomePage />}
            {page === 'office' && <OfficePage />}
            {page === 'agents' && <AgentsCenterPage />}
            {page === 'browser' && <BrowserPage />}
            {page === 'teams' && <TeamsPage />}
            {page === 'projects' && <ProjectsPage />}
            {page === 'skills' && <SkillsPage />}
            {page === 'system' && <SystemPanelPage />}
            {page === 'history' && <HistoryPage />}
            {page === 'integrations' && <IntegrationsPage />}
            {page === 'settings' && <SettingsPage />}
          </main>
          <FloatingDock />
        </div>
      )}

      <CommandPalette />
      <ToastContainer />
    </div>
  );
};

export default App;
