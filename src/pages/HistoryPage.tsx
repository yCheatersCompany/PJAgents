import React, { useState } from 'react';
import { Trash2, Clock, ChevronDown, ChevronRight } from 'lucide-react';
import { useAppStore } from '../stores/appStore';

export const HistoryPage: React.FC = () => {
  const { taskRuns, hydrateAll, pushToast } = useAppStore();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <div className="p-6 pb-24 max-w-5xl mx-auto space-y-6 animate-page-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-white tracking-tight">Histórico de Execuções</h1>
          <p className="text-[13px] text-[#7F8899]">
            Registro persistente de tarefas executadas no escritório.
          </p>
        </div>
        {taskRuns.length > 0 && (
          <button
            onClick={async () => {
              await window.pjAgents.tasks.clear();
              await hydrateAll();
              pushToast('Histórico limpo.', 'info');
            }}
            className="h-8 px-3.5 rounded-full bg-[#101217] hover:bg-red-500/15 border border-white/[0.08] text-[12px] text-[#C8CFDC] hover:text-red-300 flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Limpar histórico</span>
          </button>
        )}
      </div>

      {taskRuns.length === 0 ? (
        <div className="rounded-2xl bg-[#101217] border border-white/[0.07] p-12 text-center text-[13px] text-[#6D7688]">
          Nenhuma execução registrada até o momento.
        </div>
      ) : (
        <div className="space-y-3">
          {taskRuns.map((run) => {
            const open = expandedId === run.id;
            return (
              <div
                key={run.id}
                className="rounded-2xl bg-[#101217] border border-white/[0.07] overflow-hidden"
              >
                <button
                  onClick={() => setExpandedId(open ? null : run.id)}
                  className="w-full p-4 flex items-center justify-between gap-4 text-left hover:bg-white/[0.02] cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {open ? (
                      <ChevronDown className="w-4 h-4 text-[#8A93A4] shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-[#8A93A4] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-medium text-white truncate">{run.prompt}</p>
                      <p className="text-[11.5px] text-[#7F8899]">
                        {new Date(run.createdAt).toLocaleString('pt-BR')} · Estratégia: {run.strategy} ·{' '}
                        {run.steps.length} etapa(s)
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {run.durationMs !== undefined && (
                      <span className="text-[11.5px] text-[#7F8899] flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {(run.durationMs / 1000).toFixed(2)}s
                      </span>
                    )}
                    <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-white/[0.06] text-[#E8EBF0]">
                      {run.status}
                    </span>
                  </div>
                </button>
                {open && (
                  <div className="px-4 pb-4 pt-2 border-t border-white/[0.06] space-y-3">
                    {run.steps.map((s) => (
                      <div key={s.id} className="p-3 rounded-xl bg-[#14171F] space-y-1">
                        <div className="flex items-center justify-between text-[12px]">
                          <span className="font-medium text-white">
                            {s.agentName} ({s.model})
                          </span>
                          <span className="text-[#7F8899]">{s.status}</span>
                        </div>
                        <pre className="text-[12px] text-[#C8CFDC] whitespace-pre-wrap font-sans">
                          {s.output || s.error}
                        </pre>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
