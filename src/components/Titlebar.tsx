import React, { useEffect, useState } from 'react';
import { Minus, Square, X, Search, Copy } from 'lucide-react';
import { useAppStore } from '../stores/appStore';

export const Titlebar: React.FC = () => {
  const { auth, setCommandOpen } = useAppStore();
  const [isMax, setIsMax] = useState(false);

  useEffect(() => {
    window.pjAgents.win.isMaximized().then(setIsMax).catch(() => {});
    return window.pjAgents.win.onMaximized(setIsMax);
  }, []);

  return (
    <header className="h-10 w-full flex items-center justify-between px-3 border-b border-white/[0.06] bg-[#090A0D]/95 select-none drag-region shrink-0">
      <div className="flex items-center gap-2.5 no-drag">
        <div className="w-5 h-5 rounded-md bg-white/[0.08] border border-white/[0.12] flex items-center justify-center">
          <span className="text-[10px] font-bold tracking-tight text-white">PJ</span>
        </div>
        <span className="text-[12px] font-semibold tracking-[0.08em] text-[#E8EBF0]">
          PJ AGENTS
        </span>
        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/[0.05] text-[#8A93A4] border border-white/[0.06]">
          v1.0
        </span>
      </div>

      <button
        onClick={() => setCommandOpen(true)}
        className="no-drag hidden sm:flex items-center gap-2 h-7 px-3 rounded-full bg-[#111318] hover:bg-[#161920] border border-white/[0.07] text-[12px] text-[#8A93A4] transition-colors cursor-pointer"
      >
        <Search className="w-3.5 h-3.5 text-[#6D7688]" />
        <span>Buscar agentes, provedores, projetos...</span>
        <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-white/[0.06] text-[#9AA3B5] font-mono">
          Ctrl K
        </kbd>
      </button>

      <div className="flex items-center gap-2 no-drag">
        {auth.session && (
          <div className="flex items-center gap-2 pr-2 mr-1 border-r border-white/[0.07]">
            {auth.session.avatarUrl ? (
              <img
                src={auth.session.avatarUrl}
                alt={auth.session.username}
                className="w-5 h-5 rounded-full object-cover border border-white/10"
              />
            ) : (
              <div className="w-5 h-5 rounded-full bg-white/10" />
            )}
            <span className="text-[12px] text-[#B8C0CF] max-w-[110px] truncate">
              {auth.session.username}
            </span>
          </div>
        )}

        <button
          onClick={() => window.pjAgents.win.minimize()}
          aria-label="Minimizar"
          className="w-7 h-7 rounded-md flex items-center justify-center text-[#8A93A4] hover:text-white hover:bg-white/[0.06] transition-colors"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => window.pjAgents.win.maximize()}
          aria-label="Maximizar"
          className="w-7 h-7 rounded-md flex items-center justify-center text-[#8A93A4] hover:text-white hover:bg-white/[0.06] transition-colors"
        >
          {isMax ? <Copy className="w-3 h-3" /> : <Square className="w-3 h-3" />}
        </button>
        <button
          onClick={() => window.pjAgents.win.close()}
          aria-label="Fechar"
          className="w-7 h-7 rounded-md flex items-center justify-center text-[#8A93A4] hover:text-white hover:bg-red-500/20 hover:text-red-300 transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
