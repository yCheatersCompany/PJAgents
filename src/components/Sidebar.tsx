import React from 'react';
import {
  Home,
  Briefcase,
  Cpu,
  Globe,
  Users,
  FolderKanban,
  Sparkles,
  Activity,
  History,
  Plug,
  Settings,
} from 'lucide-react';
import { useAppStore } from '../stores/appStore';
import type { NavPage } from '../../shared/types';

const NAV_ITEMS: Array<{ id: NavPage; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'home', label: 'Início', icon: Home },
  { id: 'office', label: 'Escritório', icon: Briefcase },
  { id: 'agents', label: 'Agentes', icon: Cpu },
  { id: 'browser', label: 'Navegador', icon: Globe },
  { id: 'teams', label: 'Equipes', icon: Users },
  { id: 'projects', label: 'Projetos', icon: FolderKanban },
  { id: 'skills', label: 'Skills', icon: Sparkles },
  { id: 'system', label: 'PJ System', icon: Activity },
  { id: 'history', label: 'Histórico', icon: History },
  { id: 'integrations', label: 'Integrações', icon: Plug },
  { id: 'settings', label: 'Configurações', icon: Settings },
];

export const Sidebar: React.FC = () => {
  const { page, setPage, accounts, tabs } = useAppStore();
  const connectedCount = accounts.filter((a) => a.status === 'connected').length;

  return (
    <aside className="w-56 shrink-0 border-r border-white/[0.06] bg-[#0B0C10]/90 flex flex-col justify-between p-2.5 select-none">
      <nav className="space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = page === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setPage(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] font-medium transition-all cursor-pointer ${
                active
                  ? 'bg-white/[0.08] text-white border border-white/[0.08] shadow-sm'
                  : 'text-[#8A93A4] hover:text-[#E8EBF0] hover:bg-white/[0.04] border border-transparent'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className={`w-4 h-4 ${active ? 'text-white' : 'text-[#6D7688]'}`} />
                <span>{item.label}</span>
              </span>
              {item.id === 'agents' && connectedCount > 0 && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/20">
                  {connectedCount}
                </span>
              )}
              {item.id === 'browser' && tabs.length > 0 && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/[0.08] text-[#C8CFDC]">
                  {tabs.length}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-2.5 rounded-xl bg-[#101217] border border-white/[0.06] text-[11px] text-[#7F8899]">
        <div className="flex items-center justify-between mb-1">
          <span className="text-[#C8CFDC] font-medium">Status do Escritório</span>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
        </div>
        <p className="leading-relaxed">
          {connectedCount > 0
            ? `${connectedCount} conta(s) de IA conectada(s)`
            : 'Conecte uma IA em Agentes'}
        </p>
      </div>
    </aside>
  );
};
