import React, { useEffect, useMemo, useState } from 'react';
import { Search, ArrowRight } from 'lucide-react';
import { useAppStore } from '../stores/appStore';
import type { NavPage } from '../../shared/types';

const PAGES: Array<{ id: NavPage; label: string; desc: string }> = [
  { id: 'home', label: 'Início', desc: 'Visão geral do escritório' },
  { id: 'office', label: 'Escritório', desc: 'Executar tarefas com agentes e equipes' },
  { id: 'agents', label: 'Agentes', desc: 'Central de provedores e contas de IA' },
  { id: 'browser', label: 'Navegador', desc: 'Navegador Multi-IA com sessões isoladas' },
  { id: 'teams', label: 'Equipes', desc: 'Grupos e fluxos de colaboração' },
  { id: 'projects', label: 'Projetos', desc: 'Memória persistente e arquivos' },
  { id: 'skills', label: 'Skills', desc: 'Biblioteca de habilidades' },
  { id: 'history', label: 'Histórico', desc: 'Execuções anteriores' },
  { id: 'integrations', label: 'Integrações', desc: 'APIs, webhooks e adaptadores' },
  { id: 'settings', label: 'Configurações', desc: 'Preferências, privacidade e atualizações' },
];

export const CommandPalette: React.FC = () => {
  const {
    commandOpen,
    setCommandOpen,
    setPage,
    providers,
    agents,
    projects,
    openBrowserTab,
  } = useAppStore();
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen(!commandOpen);
      } else if (e.key === 'Escape' && commandOpen) {
        setCommandOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [commandOpen, setCommandOpen]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pageItems = PAGES.filter(
      (p) => !q || p.label.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q)
    ).map((p) => ({
      id: `page-${p.id}`,
      group: 'Páginas',
      title: p.label,
      subtitle: p.desc,
      action: () => {
        setPage(p.id);
        setCommandOpen(false);
      },
    }));

    const agentItems = agents
      .filter((a) => !q || a.name.toLowerCase().includes(q) || a.specialty.toLowerCase().includes(q))
      .slice(0, 5)
      .map((a) => ({
        id: `agent-${a.id}`,
        group: 'Agentes',
        title: a.name,
        subtitle: `${a.providerId} • ${a.specialty}`,
        action: () => {
          setPage('office');
          setCommandOpen(false);
        },
      }));

    const provItems = providers
      .filter((p) => !q || p.name.toLowerCase().includes(q))
      .slice(0, 5)
      .map((p) => ({
        id: `prov-${p.id}`,
        group: 'Abrir no Navegador',
        title: p.name,
        subtitle: p.webUrl,
        action: () => {
          openBrowserTab({
            url: p.webUrl,
            title: p.name,
            providerId: p.id,
            partition: `persist:pj_${p.id}`,
          });
          setCommandOpen(false);
        },
      }));

    const projItems = projects
      .filter((p) => !q || p.name.toLowerCase().includes(q))
      .slice(0, 4)
      .map((p) => ({
        id: `proj-${p.id}`,
        group: 'Projetos',
        title: p.name,
        subtitle: p.description || 'Projeto salvo',
        action: () => {
          setPage('projects');
          setCommandOpen(false);
        },
      }));

    return [...pageItems, ...agentItems, ...projItems, ...provItems];
  }, [query, agents, providers, projects, setPage, setCommandOpen, openBrowserTab]);

  if (!commandOpen) return null;

  return (
    <div
      onClick={() => setCommandOpen(false)}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-start justify-center pt-24 px-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-2xl bg-[#111318] border border-white/[0.1] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-3 px-4 h-12 border-b border-white/[0.07]">
          <Search className="w-4 h-4 text-[#6D7688]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ir para página, agente, projeto ou abrir IA..."
            className="flex-1 bg-transparent text-[13.5px] text-white placeholder-[#6D7688] outline-none"
          />
          <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-white/[0.06] text-[#8A93A4]">
            ESC
          </kbd>
        </div>
        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {results.length === 0 ? (
            <div className="py-8 text-center text-[13px] text-[#6D7688]">
              Nenhum resultado encontrado.
            </div>
          ) : (
            results.map((item) => (
              <button
                key={item.id}
                onClick={item.action}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-white/[0.06] text-left transition-colors cursor-pointer group"
              >
                <div>
                  <div className="text-[13px] font-medium text-[#E8EBF0]">{item.title}</div>
                  <div className="text-[11.5px] text-[#7F8899]">
                    {item.group} · {item.subtitle}
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[#6D7688] opacity-0 group-hover:opacity-100 transition-opacity" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
