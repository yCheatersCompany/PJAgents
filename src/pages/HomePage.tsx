import React from 'react';
import {
  Briefcase,
  Cpu,
  Globe,
  FolderKanban,
  ArrowUpRight,
  Users,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { useAppStore } from '../stores/appStore';

export const HomePage: React.FC = () => {
  const { auth, accounts, agents, teams, projects, taskRuns, skills, setPage, openBrowserTab, providers } =
    useAppStore();

  const connectedAccounts = accounts.filter((a) => a.status === 'connected');
  const recentRuns = taskRuns.slice(0, 4);

  return (
    <div className="p-6 pb-24 max-w-6xl mx-auto space-y-6 animate-page-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[12px] uppercase tracking-[0.14em] text-[#7F8899] mb-1">
            Escritório Digital
          </p>
          <h1 className="text-2xl font-semibold text-white tracking-tight">
            Bem-vindo, {auth.session?.username || 'Operador'}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setPage('office')}
            className="h-8 px-4 rounded-full bg-white text-[#090A0D] text-[12.5px] font-medium hover:bg-white/90 transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <Briefcase className="w-3.5 h-3.5" />
            Abrir Escritório
          </button>
          <button
            onClick={() => setPage('agents')}
            className="h-8 px-4 rounded-full bg-[#14171F] hover:bg-[#1A1E28] border border-white/[0.08] text-[#E8EBF0] text-[12.5px] font-medium transition-colors cursor-pointer"
          >
            Conectar IAs
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Contas conectadas', value: connectedAccounts.length, sub: `de ${accounts.length} configuradas`, icon: Cpu, to: 'agents' as const },
          { label: 'Agentes ativos', value: agents.length, sub: `${teams.length} equipe(s)`, icon: Users, to: 'teams' as const },
          { label: 'Projetos salvos', value: projects.length, sub: `${skills.filter((s) => s.enabled).length} skills ativas`, icon: FolderKanban, to: 'projects' as const },
          { label: 'Execuções', value: taskRuns.length, sub: 'histórico local', icon: Sparkles, to: 'history' as const },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              onClick={() => setPage(card.to)}
              className="text-left p-4 rounded-2xl bg-[#101217] hover:bg-[#13161D] border border-white/[0.07] transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between text-[#7F8899] mb-3">
                <span className="text-[12px]">{card.label}</span>
                <Icon className="w-4 h-4 text-[#6D7688] group-hover:text-white transition-colors" />
              </div>
              <div className="text-2xl font-semibold text-white mb-0.5">{card.value}</div>
              <div className="text-[11.5px] text-[#6D7688]">{card.sub}</div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-2xl bg-[#101217] border border-white/[0.07] p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[14px] font-medium text-white">Acesso Rápido — Navegador Multi-IA</h2>
            <button
              onClick={() => setPage('browser')}
              className="text-[12px] text-[#8A93A4] hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <span>Abrir navegador</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {providers.slice(0, 6).map((p) => (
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
                className="flex items-center gap-2.5 p-3 rounded-xl bg-[#14171F] hover:bg-[#191D27] border border-white/[0.06] text-left transition-colors cursor-pointer"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: p.accentColor }}
                />
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-white truncate">{p.name}</div>
                  <div className="text-[11px] text-[#7F8899] truncate">{p.vendor}</div>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-[#101217] border border-white/[0.07] p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[14px] font-medium text-white">Atividade Recente</h2>
            <button
              onClick={() => setPage('history')}
              className="text-[12px] text-[#8A93A4] hover:text-white cursor-pointer"
            >
              Ver tudo
            </button>
          </div>
          {recentRuns.length === 0 ? (
            <div className="py-8 text-center text-[12.5px] text-[#6D7688]">
              Nenhuma tarefa executada ainda. Vá ao Escritório para começar.
            </div>
          ) : (
            <div className="space-y-2.5">
              {recentRuns.map((run) => (
                <div
                  key={run.id}
                  className="p-3 rounded-xl bg-[#14171F] border border-white/[0.05]"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] uppercase tracking-wider text-[#7F8899]">
                      {run.strategy}
                    </span>
                    <span className="flex items-center gap-1 text-[11px] text-emerald-400">
                      <CheckCircle2 className="w-3 h-3" />
                      {run.status}
                    </span>
                  </div>
                  <p className="text-[12.5px] text-[#E8EBF0] line-clamp-2">{run.prompt}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
