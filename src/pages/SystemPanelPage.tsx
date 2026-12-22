import React, { useState } from 'react';
import {
  Activity,
  ShieldCheck,
  RefreshCw,
  Save,
  TrendingUp,
  Layers,
  Lock,
} from 'lucide-react';
import { useAppStore } from '../stores/appStore';
import { ProviderIcon } from '../components/ProviderIcon';
import type { ProviderTokenLimit } from '../../shared/types';

function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

export const SystemPanelPage: React.FC = () => {
  const {
    telemetry,
    limits,
    providers,
    securityStatus,
    settings,
    refreshSystem,
    hydrateAll,
    pushToast,
  } = useAppStore();

  const [baselineDays, setBaselineDays] = useState(settings.projectionBaselineDays || 7);
  const [editingLimit, setEditingLimit] = useState<Record<string, ProviderTokenLimit>>({});

  const maxDaily = Math.max(
    1,
    ...(telemetry?.dailySeries.map((d) => d.tokens) || [1])
  );

  const handleSaveBaseline = async (days: number) => {
    setBaselineDays(days);
    await window.pjAgents.settings.save({ projectionBaselineDays: days });
    await refreshSystem(days);
    pushToast(`Janela de estimativa ajustada para ${days} dia(s).`, 'success');
  };

  const getLimitDraft = (providerId: string): ProviderTokenLimit => {
    if (editingLimit[providerId]) return editingLimit[providerId];
    return (
      limits.find((l) => l.providerId === providerId) || {
        providerId,
        dailyLimitTokens: 200_000,
        monthlyLimitTokens: 5_000_000,
        costPer1MTokensUsd: 1.0,
      }
    );
  };

  const handleSaveLimit = async (providerId: string) => {
    const draft = getLimitDraft(providerId);
    await window.pjAgents.system.saveLimit(draft);
    await refreshSystem(baselineDays);
    pushToast(`Limites de ${providerId} atualizados.`, 'success');
  };

  return (
    <div className="p-6 pb-24 max-w-6xl mx-auto space-y-6 animate-page-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Activity className="w-4 h-4 text-[var(--pj-accent)]" />
            <span className="text-[11px] uppercase tracking-[0.14em] text-[#7F8899]">
              Telemetria Nativa
            </span>
          </div>
          <h1 className="text-xl font-semibold text-white tracking-tight">
            PJ System — Tokens, Sessões e Segurança
          </h1>
          <p className="text-[13px] text-[#7F8899]">
            Monitoramento real de consumo, projeções configuráveis e proteção AES-256-GCM.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={baselineDays}
            onChange={(e) => handleSaveBaseline(Number(e.target.value))}
            className="h-8 px-3 rounded-full bg-[#101217] border border-white/[0.08] text-[12px] text-white outline-none"
          >
            <option value={1}>Base: último 1 dia</option>
            <option value={7}>Base: últimos 7 dias</option>
            <option value={14}>Base: últimos 14 dias</option>
            <option value={30}>Base: últimos 30 dias</option>
          </select>
          <button
            onClick={() => {
              refreshSystem(baselineDays);
              pushToast('Telemetria atualizada.', 'info');
            }}
            className="h-8 px-3.5 rounded-full bg-white text-[#090A0D] text-[12px] font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Atualizar</span>
          </button>
        </div>
      </div>

      {/* Security Banner */}
      <div className="rounded-2xl bg-[#101217] border border-emerald-500/20 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/15 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <div className="text-[13.5px] font-medium text-white flex items-center gap-2">
              <span>{securityStatus?.encryption || 'AES-256-GCM + PBKDF2-SHA512'}</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300">
                ATIVO
              </span>
            </div>
            <p className="text-[12px] text-[#8A93A4]">
              Banco SQLite cifrado em repouso · Chaves DPAPI vinculadas à máquina (MachineGuid) ·
              DevTools desativados no executável final.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-[11.5px] text-emerald-300 shrink-0">
          <Lock className="w-3.5 h-3.5" />
          <span>{securityStatus?.dpapiAvailable ? 'DPAPI Hardware/OS' : 'AES-256 Local'}</span>
        </div>
      </div>

      {/* KPI Cards: Sessions + 7d + 30d + 1y */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-[#101217] border border-white/[0.07]">
          <div className="flex items-center justify-between text-[12px] text-[#7F8899] mb-2">
            <span>Sessões Ativas</span>
            <Layers className="w-4 h-4 text-[#6D7688]" />
          </div>
          <div className="text-2xl font-semibold text-white">
            {telemetry?.activeSessionsCount ?? 0}
          </div>
          <div className="text-[11.5px] text-[#6D7688]">
            {telemetry?.totalCallsCount ?? 0} chamadas registradas
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#101217] border border-white/[0.07]">
          <div className="flex items-center justify-between text-[12px] text-[#7F8899] mb-2">
            <span>Últimos 7 dias</span>
            <TrendingUp className="w-4 h-4 text-emerald-400/80" />
          </div>
          <div className="text-2xl font-semibold text-white">
            {formatTokens(telemetry?.totalUsed7d ?? 0)}
          </div>
          <div className="text-[11.5px] text-[#8A93A4]">
            Est.: {formatTokens(telemetry?.projected7d ?? 0)} · $
            {(telemetry?.estimatedCost7dUsd ?? 0).toFixed(2)}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#101217] border border-white/[0.07]">
          <div className="flex items-center justify-between text-[12px] text-[#7F8899] mb-2">
            <span>Estimativa 1 mês</span>
            <TrendingUp className="w-4 h-4 text-blue-400/80" />
          </div>
          <div className="text-2xl font-semibold text-white">
            {formatTokens(telemetry?.projected30d ?? 0)}
          </div>
          <div className="text-[11.5px] text-[#8A93A4]">
            Real 30d: {formatTokens(telemetry?.totalUsed30d ?? 0)} · Est. $
            {(telemetry?.estimatedCost30dUsd ?? 0).toFixed(2)}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#101217] border border-white/[0.07]">
          <div className="flex items-center justify-between text-[12px] text-[#7F8899] mb-2">
            <span>Estimativa 1 ano</span>
            <TrendingUp className="w-4 h-4 text-purple-400/80" />
          </div>
          <div className="text-2xl font-semibold text-white">
            {formatTokens(telemetry?.projected365d ?? 0)}
          </div>
          <div className="text-[11.5px] text-[#8A93A4]">
            Est. ${(telemetry?.estimatedCost365dUsd ?? 0).toFixed(2)} / ano
          </div>
        </div>
      </div>

      {/* 14-day Minimalist Bar Chart */}
      <div className="rounded-2xl bg-[#101217] border border-white/[0.07] p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-[14px] font-medium text-white">Consumo Diário (14 dias)</h2>
          <span className="text-[11.5px] text-[#7F8899]">
            Hoje: {formatTokens(telemetry?.totalUsedToday ?? 0)} tokens
          </span>
        </div>
        <div className="h-40 flex items-end gap-2">
          {(telemetry?.dailySeries || []).map((d) => {
            const pct = Math.max(3, Math.round((d.tokens / maxDaily) * 100));
            return (
              <div
                key={d.date}
                className="flex-1 flex flex-col items-center gap-1.5 group"
                title={`${d.date}: ${d.tokens.toLocaleString('pt-BR')} tokens (${d.calls} chamadas)`}
              >
                <div className="w-full h-32 flex items-end">
                  <div
                    className="w-full rounded-t-md transition-all"
                    style={{
                      height: `${pct}%`,
                      backgroundColor: d.tokens > 0 ? 'var(--pj-accent)' : 'rgba(255,255,255,0.06)',
                      opacity: d.tokens > 0 ? 0.85 : 1,
                    }}
                  />
                </div>
                <span className="text-[10px] text-[#6D7688] truncate">{d.date.slice(0, 5)}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Configurable Limits per AI Provider */}
      <div className="rounded-2xl bg-[#101217] border border-white/[0.07] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-[14px] font-medium text-white">
              Disponibilidade e Limites por IA (usado pela IA Chefe)
            </h2>
            <p className="text-[12px] text-[#7F8899]">
              A IA Chefe consulta estas cotas em tempo real antes de distribuir tarefas simultâneas.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12.5px]">
            <thead>
              <tr className="text-[#7F8899] border-b border-white/[0.06]">
                <th className="py-2 pr-3 font-medium">Provedor</th>
                <th className="py-2 px-3 font-medium">Hoje / Uso</th>
                <th className="py-2 px-3 font-medium">Limite Diário</th>
                <th className="py-2 px-3 font-medium">Custo / 1M (USD)</th>
                <th className="py-2 px-3 font-medium">Custo 30d</th>
                <th className="py-2 pl-3 font-medium text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {providers.map((p) => {
                const stat = telemetry?.byProvider.find((x) => x.providerId === p.id);
                const draft = getLimitDraft(p.id);
                return (
                  <tr key={p.id} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2.5">
                        <ProviderIcon providerId={p.id} size={18} />
                        <span className="text-white font-medium">{p.name}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        <span className="text-[#E8EBF0] w-14">
                          {formatTokens(stat?.usedToday ?? 0)}
                        </span>
                        <div className="w-20 h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${stat?.utilizationPct ?? 0}%`,
                              backgroundColor:
                                (stat?.utilizationPct ?? 0) > 85 ? '#F87171' : p.accentColor,
                            }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <input
                        type="number"
                        value={draft.dailyLimitTokens}
                        onChange={(e) =>
                          setEditingLimit((prev) => ({
                            ...prev,
                            [p.id]: { ...draft, dailyLimitTokens: Number(e.target.value) },
                          }))
                        }
                        className="w-28 h-7 px-2 rounded-lg bg-[#090A0D] border border-white/[0.08] text-[12px] text-white outline-none"
                      />
                    </td>
                    <td className="py-2.5 px-3">
                      <input
                        type="number"
                        step="0.05"
                        value={draft.costPer1MTokensUsd}
                        onChange={(e) =>
                          setEditingLimit((prev) => ({
                            ...prev,
                            [p.id]: { ...draft, costPer1MTokensUsd: Number(e.target.value) },
                          }))
                        }
                        className="w-20 h-7 px-2 rounded-lg bg-[#090A0D] border border-white/[0.08] text-[12px] text-white outline-none"
                      />
                    </td>
                    <td className="py-2.5 px-3 text-[#9AA3B5]">
                      ${(stat?.cost30dUsd ?? 0).toFixed(2)}
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      <button
                        onClick={() => handleSaveLimit(p.id)}
                        className="h-7 px-2.5 rounded-full bg-white/[0.07] hover:bg-white text-white hover:text-[#090A0D] text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Save className="w-3 h-3" />
                        <span>Salvar</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
