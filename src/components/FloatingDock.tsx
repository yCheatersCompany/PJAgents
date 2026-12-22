import React from 'react';
import { Briefcase, Cpu, Globe, FolderKanban, Search } from 'lucide-react';
import { useAppStore } from '../stores/appStore';

export const FloatingDock: React.FC = () => {
  const { page, setPage, setCommandOpen } = useAppStore();

  const items = [
    { id: 'office' as const, label: 'Escritório', icon: Briefcase },
    { id: 'agents' as const, label: 'Agentes', icon: Cpu },
    { id: 'browser' as const, label: 'Navegador', icon: Globe },
    { id: 'projects' as const, label: 'Projetos', icon: FolderKanban },
  ];

  return (
    <div className="pointer-events-none fixed bottom-4 left-1/2 -translate-x-1/2 z-30">
      <div className="pointer-events-auto flex items-center gap-1 px-2 py-1.5 rounded-full bg-[#111318]/90 backdrop-blur-xl border border-white/[0.09] shadow-[0_12px_36px_rgba(0,0,0,0.6)]">
        {items.map((item) => {
          const Icon = item.icon;
          const active = page === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setPage(item.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-medium transition-all cursor-pointer ${
                active
                  ? 'bg-white text-[#090A0D]'
                  : 'text-[#9AA3B5] hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
        <div className="w-px h-4 bg-white/[0.08] mx-1" />
        <button
          onClick={() => setCommandOpen(true)}
          title="Busca Global (Ctrl+K)"
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[12px] text-[#9AA3B5] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
        >
          <Search className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
