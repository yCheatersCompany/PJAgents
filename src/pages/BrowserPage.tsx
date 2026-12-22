import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  RotateCw,
  Plus,
  X,
  Star,
  ExternalLink,
  History,
  UserPlus,
  Trash2,
  Loader2,
} from 'lucide-react';
import { useAppStore } from '../stores/appStore';

export const BrowserPage: React.FC = () => {
  const {
    providers,
    tabs,
    activeTabId,
    openBrowserTab,
    closeBrowserTab,
    setActiveTab,
    updateBrowserTab,
    bookmarks,
    browserHistory,
    browserProfiles,
    hydrateAll,
    pushToast,
  } = useAppStore();

  const activeTab = tabs.find((t) => t.id === activeTabId) || null;
  const [urlInput, setUrlInput] = useState('');
  const [showDrawer, setShowDrawer] = useState<'none' | 'bookmarks' | 'history' | 'profiles'>('none');
  const [newProfileName, setNewProfileName] = useState('');
  const [selectedPartition, setSelectedPartition] = useState('persist:pj_default');
  const webviewRefs = useRef<Record<string, HTMLElement | null>>({});

  useEffect(() => {
    if (activeTab) {
      setUrlInput(activeTab.url);
    }
  }, [activeTab?.id, activeTab?.url]);

  // Attach listeners to each webview element
  useEffect(() => {
    const cleanups: Array<() => void> = [];
    for (const tab of tabs) {
      const el = webviewRefs.current[tab.id] as any;
      if (!el || el.__pjBound) continue;
      el.__pjBound = true;

      const onStart = () => updateBrowserTab(tab.id, { isLoading: true });
      const onStop = () => {
        updateBrowserTab(tab.id, {
          isLoading: false,
          canGoBack: el.canGoBack?.() ?? false,
          canGoForward: el.canGoForward?.() ?? false,
          title: el.getTitle?.() || tab.title,
          url: el.getURL?.() || tab.url,
        });
        const currentUrl = el.getURL?.();
        const currentTitle = el.getTitle?.() || currentUrl;
        if (currentUrl && currentUrl.startsWith('http')) {
          window.pjAgents.browser
            .addHistory({ title: currentTitle, url: currentUrl, partition: tab.partition })
            .catch(() => {});
        }
      };
      const onNav = (e: any) => {
        if (e.url) {
          updateBrowserTab(tab.id, {
            url: e.url,
            canGoBack: el.canGoBack?.() ?? false,
            canGoForward: el.canGoForward?.() ?? false,
          });
        }
      };
      const onTitle = (e: any) => {
        if (e.title) updateBrowserTab(tab.id, { title: e.title });
      };

      el.addEventListener('did-start-loading', onStart);
      el.addEventListener('did-stop-loading', onStop);
      el.addEventListener('did-navigate', onNav);
      el.addEventListener('did-navigate-in-page', onNav);
      el.addEventListener('page-title-updated', onTitle);

      cleanups.push(() => {
        el.removeEventListener('did-start-loading', onStart);
        el.removeEventListener('did-stop-loading', onStop);
        el.removeEventListener('did-navigate', onNav);
        el.removeEventListener('did-navigate-in-page', onNav);
        el.removeEventListener('page-title-updated', onTitle);
      });
    }
    return () => cleanups.forEach((fn) => fn());
  }, [tabs, updateBrowserTab]);

  const activeWv = activeTab ? (webviewRefs.current[activeTab.id] as any) : null;

  const navigateUrl = (e: React.FormEvent) => {
    e.preventDefault();
    let target = urlInput.trim();
    if (!target) return;
    if (!target.startsWith('http://') && !target.startsWith('https://')) {
      target = `https://${target}`;
    }
    if (activeWv && activeTab) {
      activeWv.loadURL(target);
      updateBrowserTab(activeTab.id, { url: target });
    } else {
      openBrowserTab({ url: target, partition: selectedPartition });
    }
  };

  const toggleBookmark = async () => {
    if (!activeTab) return;
    const existing = bookmarks.find((b) => b.url === activeTab.url);
    if (existing) {
      await window.pjAgents.browser.deleteBookmark(existing.id);
      pushToast('Removido dos favoritos.', 'info');
    } else {
      await window.pjAgents.browser.addBookmark({
        title: activeTab.title || activeTab.url,
        url: activeTab.url,
        providerId: activeTab.providerId,
      });
      pushToast('Adicionado aos favoritos.', 'success');
    }
    await hydrateAll();
  };

  const createProfile = async () => {
    if (!newProfileName.trim()) return;
    const p = await window.pjAgents.browser.createProfile(newProfileName.trim());
    setNewProfileName('');
    setSelectedPartition(p.partition);
    await hydrateAll();
    pushToast(`Perfil "${p.name}" criado.`, 'success');
  };

  const isBookmarked = activeTab ? bookmarks.some((b) => b.url === activeTab.url) : false;

  return (
    <div className="h-full flex flex-col bg-[#090A0D] pb-16">
      {/* Tab bar */}
      <div className="h-10 px-2 border-b border-white/[0.06] bg-[#0B0C10] flex items-center gap-1 overflow-x-auto">
        {tabs.map((tab) => {
          const active = tab.id === activeTabId;
          return (
            <div
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`group flex items-center gap-2 h-7 px-3 rounded-lg text-[12px] max-w-[200px] shrink-0 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#171A23] text-white border border-white/[0.08]'
                  : 'text-[#8A93A4] hover:bg-white/[0.04]'
              }`}
            >
              {tab.isLoading ? (
                <Loader2 className="w-3 h-3 animate-spin shrink-0 text-[#8A93A4]" />
              ) : (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400/80 shrink-0" />
              )}
              <span className="truncate flex-1">{tab.title || tab.url}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  closeBrowserTab(tab.id);
                }}
                className="opacity-60 hover:opacity-100 hover:text-white cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          );
        })}

        <button
          onClick={() =>
            openBrowserTab({
              url: 'https://chatgpt.com',
              title: 'Nova Aba',
              partition: selectedPartition,
            })
          }
          title="Nova Aba"
          className="w-7 h-7 rounded-lg flex items-center justify-center text-[#8A93A4] hover:text-white hover:bg-white/[0.06] shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Navigation bar */}
      <div className="h-11 px-3 border-b border-white/[0.06] bg-[#0D0F14] flex items-center gap-2">
        <button
          onClick={() => activeWv?.goBack?.()}
          disabled={!activeTab?.canGoBack}
          className="w-7 h-7 rounded-lg flex items-center justify-center text-[#8A93A4] hover:text-white disabled:opacity-30 hover:bg-white/[0.06] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => activeWv?.goForward?.()}
          disabled={!activeTab?.canGoForward}
          className="w-7 h-7 rounded-lg flex items-center justify-center text-[#8A93A4] hover:text-white disabled:opacity-30 hover:bg-white/[0.06] cursor-pointer"
        >
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => activeWv?.reload?.()}
          disabled={!activeTab}
          className="w-7 h-7 rounded-lg flex items-center justify-center text-[#8A93A4] hover:text-white disabled:opacity-30 hover:bg-white/[0.06] cursor-pointer"
        >
          <RotateCw className={`w-3.5 h-3.5 ${activeTab?.isLoading ? 'animate-spin' : ''}`} />
        </button>

        <form onSubmit={navigateUrl} className="flex-1">
          <input
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="Digite a URL ou escolha uma IA abaixo..."
            className="w-full h-8 px-3.5 rounded-full bg-[#090A0D] border border-white/[0.08] text-[12.5px] text-[#E8EBF0] placeholder-[#6D7688] outline-none focus:border-white/20"
          />
        </form>

        <button
          onClick={toggleBookmark}
          disabled={!activeTab}
          title="Favoritar"
          className={`w-7 h-7 rounded-lg flex items-center justify-center hover:bg-white/[0.06] cursor-pointer ${
            isBookmarked ? 'text-amber-400' : 'text-[#8A93A4] hover:text-white'
          }`}
        >
          <Star className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => setShowDrawer(showDrawer === 'bookmarks' ? 'none' : 'bookmarks')}
          title="Favoritos"
          className="h-7 px-2.5 rounded-lg text-[11.5px] text-[#8A93A4] hover:text-white hover:bg-white/[0.06] cursor-pointer"
        >
          Favoritos
        </button>
        <button
          onClick={() => {
            hydrateAll();
            setShowDrawer(showDrawer === 'history' ? 'none' : 'history');
          }}
          title="Histórico"
          className="w-7 h-7 rounded-lg flex items-center justify-center text-[#8A93A4] hover:text-white hover:bg-white/[0.06] cursor-pointer"
        >
          <History className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => setShowDrawer(showDrawer === 'profiles' ? 'none' : 'profiles')}
          title="Perfis Isolados"
          className="w-7 h-7 rounded-lg flex items-center justify-center text-[#8A93A4] hover:text-white hover:bg-white/[0.06] cursor-pointer"
        >
          <UserPlus className="w-3.5 h-3.5" />
        </button>
        {activeTab && (
          <button
            onClick={() => window.pjAgents.shell.openExternal(activeTab.url)}
            title="Abrir no navegador externo"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-[#8A93A4] hover:text-white hover:bg-white/[0.06] cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Main viewport + optional side drawer */}
      <div className="flex-1 relative flex overflow-hidden">
        <div className="flex-1 relative bg-[#090A0D]">
          {tabs.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center p-6 text-center">
              <h2 className="text-lg font-semibold text-white mb-1">Navegador Multi-IA</h2>
              <p className="text-[13px] text-[#7F8899] mb-6 max-w-md">
                Abra qualquer inteligência artificial com cookies e sessões persistentes
                isoladas por provedor e perfil.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-w-2xl w-full">
                {providers.map((p) => (
                  <button
                    key={p.id}
                    onClick={() =>
                      openBrowserTab({
                        url: p.webUrl,
                        title: p.name,
                        providerId: p.id,
                        partition: `persist:pj_${p.id}`,
                      })
                    }
                    className="p-3 rounded-xl bg-[#101217] hover:bg-[#161922] border border-white/[0.07] text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: p.accentColor }}
                      />
                      <span className="text-[13px] font-medium text-white">{p.name}</span>
                    </div>
                    <span className="text-[11px] text-[#6D7688] truncate block">{p.webUrl}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            tabs.map((tab) => (
              <webview
                key={tab.id}
                ref={(el) => {
                  webviewRefs.current[tab.id] = el;
                }}
                src={tab.url}
                partition={tab.partition}
                allowpopups={true}
                className={`w-full h-full ${tab.id === activeTabId ? 'flex' : 'hidden'}`}
              />
            ))
          )}
        </div>

        {showDrawer !== 'none' && (
          <div className="w-72 border-l border-white/[0.07] bg-[#0D0F14] p-4 overflow-y-auto space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[13px] font-semibold text-white">
                {showDrawer === 'bookmarks'
                  ? 'Favoritos'
                  : showDrawer === 'history'
                    ? 'Histórico'
                    : 'Perfis de Sessão'}
              </h3>
              <button
                onClick={() => setShowDrawer('none')}
                className="text-[#8A93A4] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {showDrawer === 'bookmarks' && (
              <div className="space-y-1.5">
                {bookmarks.length === 0 ? (
                  <p className="text-[12px] text-[#6D7688]">Nenhum favorito salvo.</p>
                ) : (
                  bookmarks.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#14171F] text-[12px]"
                    >
                      <button
                        onClick={() =>
                          openBrowserTab({
                            url: b.url,
                            title: b.title,
                            providerId: b.providerId,
                            partition: b.providerId ? `persist:pj_${b.providerId}` : selectedPartition,
                          })
                        }
                        className="text-left text-[#E8EBF0] hover:text-white truncate flex-1 cursor-pointer"
                      >
                        {b.title}
                      </button>
                      <button
                        onClick={async () => {
                          await window.pjAgents.browser.deleteBookmark(b.id);
                          await hydrateAll();
                        }}
                        className="text-[#6D7688] hover:text-red-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            {showDrawer === 'history' && (
              <div className="space-y-2">
                <button
                  onClick={async () => {
                    await window.pjAgents.browser.clearHistory();
                    await hydrateAll();
                  }}
                  className="text-[11.5px] text-red-300 hover:underline cursor-pointer"
                >
                  Limpar histórico
                </button>
                {browserHistory.map((h) => (
                  <button
                    key={h.id}
                    onClick={() =>
                      openBrowserTab({ url: h.url, title: h.title, partition: h.partition })
                    }
                    className="w-full text-left p-2 rounded-lg bg-[#14171F] hover:bg-[#191D27] text-[12px] cursor-pointer"
                  >
                    <div className="text-[#E8EBF0] truncate">{h.title}</div>
                    <div className="text-[10.5px] text-[#6D7688] truncate">{h.url}</div>
                  </button>
                ))}
              </div>
            )}

            {showDrawer === 'profiles' && (
              <div className="space-y-3">
                <div className="flex gap-1.5">
                  <input
                    value={newProfileName}
                    onChange={(e) => setNewProfileName(e.target.value)}
                    placeholder="Novo perfil..."
                    className="flex-1 h-8 px-2.5 rounded-lg bg-[#090A0D] border border-white/[0.08] text-[12px] text-white outline-none"
                  />
                  <button
                    onClick={createProfile}
                    className="h-8 px-3 rounded-lg bg-white text-[#090A0D] text-[12px] font-medium cursor-pointer"
                  >
                    Criar
                  </button>
                </div>
                <div className="space-y-1.5">
                  {browserProfiles.map((pr) => (
                    <div
                      key={pr.id}
                      className="flex items-center justify-between p-2 rounded-lg bg-[#14171F] text-[12px]"
                    >
                      <button
                        onClick={() => setSelectedPartition(pr.partition)}
                        className={`text-left flex-1 cursor-pointer ${
                          selectedPartition === pr.partition ? 'text-white font-medium' : 'text-[#9AA3B5]'
                        }`}
                      >
                        {pr.name}
                      </button>
                      <button
                        onClick={async () => {
                          await window.pjAgents.browser.clearPartition(pr.partition);
                          await window.pjAgents.browser.deleteProfile(pr.id);
                          await hydrateAll();
                        }}
                        className="text-[#6D7688] hover:text-red-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
