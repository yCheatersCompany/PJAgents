import React, { useState } from 'react';
import {
  Play,
  Square,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Clock,
  Globe,
  Users,
  Cpu,
  Crown,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAppStore } from '../stores/appStore';
import { ProviderIcon } from '../components/ProviderIcon';
import { playBase64Audio, stopVoicePlayback } from '../utils/voicePlayer';
import type { TaskRun, TeamStrategy } from '../../shared/types';

export const OfficePage: React.FC = () => {
  const {
    agents,
    teams,
    skills,
    projects,
    taskRuns,
    providers,
    voices,
    settings,
    voiceStatus,
    setPage,
    openBrowserTab,
    hydrateAll,
    refreshSystem,
    pushToast,
  } = useAppStore();

  const [mode, setMode] = useState<'chief' | 'agent' | 'team'>('chief');
  const [selectedAgentId, setSelectedAgentId] = useState(agents[0]?.id || '');
  const [selectedTeamId, setSelectedTeamId] = useState(teams[0]?.id || '');
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [strategy, setStrategy] = useState<TeamStrategy>('parallel');
  const [selectedSkillIds, setSelectedSkillIds] = useState<string[]>(
    skills.filter((s) => s.enabled).map((s) => s.id)
  );
  const [prompt, setPrompt] = useState('');
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  const activeRun: TaskRun | undefined = activeRunId
    ? taskRuns.find((r) => r.id === activeRunId)
    : taskRuns[0];

  const activeVoice =
    voices.find((v) => v.id === settings.selectedVoiceId) ||
    voices.find((v) => v.isDefault) ||
    voices[0];

  const speakText = async (text: string) => {
    if (!text.trim()) return;
    if (!voiceStatus.configured) {
      pushToast('Configure a chave Fish Audio em Configurações > Voz.', 'error');
      return;
    }
    setSpeaking(true);
    try {
      const res = await window.pjAgents.voice.synthesize({
        text,
        referenceId: activeVoice?.referenceId || undefined,
        model: settings.fishAudioModel || 's2.1-pro-free',
      });
      if (!res.ok || !res.audioBase64) {
        pushToast(res.error || 'Falha ao gerar voz.', 'error');
        setSpeaking(false);
        return;
      }
      await playBase64Audio(res.audioBase64, res.mimeType);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Erro ao reproduzir áudio.', 'error');
    } finally {
      setSpeaking(false);
    }
  };

  const handleToggleVoiceMode = async () => {
    const next = !settings.voiceEnabled;
    await window.pjAgents.settings.save({ voiceEnabled: next });
    await hydrateAll();
    pushToast(next ? 'Modo Voz da IA Chefe ativado.' : 'Modo Voz desativado.', 'info');
    if (!next) stopVoicePlayback();
  };

  const handleRun = async () => {
    if (!prompt.trim()) {
      pushToast('Descreva o projeto ou tarefa para executar.', 'error');
      return;
    }
    if (agents.length === 0) {
      pushToast('Crie ao menos um agente em Equipes antes de executar.', 'error');
      return;
    }

    setRunning(true);
    try {
      const run = await window.pjAgents.tasks.run({
        prompt: prompt.trim(),
        agentId: mode === 'agent' ? selectedAgentId || agents[0]?.id : undefined,
        teamId: mode === 'team' ? selectedTeamId || teams[0]?.id : undefined,
        projectId: selectedProjectId || undefined,
        skillIds: selectedSkillIds,
        strategyOverride:
          mode === 'chief' ? 'chief_auto' : mode === 'team' ? strategy : 'individual',
      });
      setActiveRunId(run.id);
      await refreshSystem();
      if (mode === 'chief' && settings.voiceEnabled && run.finalOutput) {
        speakText(run.finalOutput);
      }
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Erro ao executar tarefa.', 'error');
    } finally {
      setRunning(false);
    }
  };

  const handleCancel = async () => {
    if (!activeRun) return;
    await window.pjAgents.tasks.cancel(activeRun.id);
    pushToast('Execução cancelada.', 'info');
  };

  const toggleSkill = (id: string) => {
    setSelectedSkillIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="p-6 pb-24 max-w-6xl mx-auto space-y-6 animate-page-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-white tracking-tight">
            Escritório de Agentes
          </h1>
          <p className="text-[13px] text-[#7F8899]">
            Peça à IA Chefe para distribuir o projeto simultaneamente entre suas IAs ou execute
            por agente/equipe.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleToggleVoiceMode}
            title="Modo Voz Fish Audio (IA Chefe)"
            className={`h-9 px-3.5 rounded-full text-[12px] font-medium border flex items-center gap-1.5 cursor-pointer transition-colors ${
              settings.voiceEnabled
                ? 'bg-sky-500/20 text-sky-300 border-sky-500/35'
                : 'bg-[#101217] text-[#8A93A4] border-white/[0.08] hover:text-white'
            }`}
          >
            {settings.voiceEnabled ? (
              <Volume2 className="w-3.5 h-3.5" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
            <span>{settings.voiceEnabled ? 'Voz Ativa' : 'Modo Voz'}</span>
          </button>

          <div className="flex items-center gap-1 bg-[#101217] p-1 rounded-full border border-white/[0.07]">
            <button
              onClick={() => setMode('chief')}
              className={`h-7 px-3 rounded-full text-[12px] font-medium flex items-center gap-1.5 cursor-pointer ${
                mode === 'chief' ? 'bg-white text-[#090A0D]' : 'text-[#8A93A4] hover:text-white'
              }`}
            >
              <Crown className="w-3.5 h-3.5" />
              <span>IA Chefe</span>
            </button>
            <button
              onClick={() => setMode('agent')}
              className={`h-7 px-3 rounded-full text-[12px] font-medium flex items-center gap-1.5 cursor-pointer ${
                mode === 'agent' ? 'bg-white text-[#090A0D]' : 'text-[#8A93A4] hover:text-white'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              <span>Agente</span>
            </button>
            <button
              onClick={() => setMode('team')}
              className={`h-7 px-3 rounded-full text-[12px] font-medium flex items-center gap-1.5 cursor-pointer ${
                mode === 'team' ? 'bg-white text-[#090A0D]' : 'text-[#8A93A4] hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Equipe</span>
            </button>
          </div>
        </div>
      </div>

      {agents.length === 0 ? (
        <div className="rounded-2xl bg-[#101217] border border-white/[0.07] p-8 text-center space-y-3">
          <p className="text-[14px] text-white font-medium">Nenhum agente configurado ainda</p>
          <p className="text-[13px] text-[#7F8899] max-w-md mx-auto">
            Conecte provedores na aba Agentes e crie seus especialistas na aba Equipes para ativar
            a IA Chefe.
          </p>
          <div className="flex items-center justify-center gap-2 pt-2">
            <button
              onClick={() => setPage('agents')}
              className="h-8 px-4 rounded-full bg-white text-[#090A0D] text-[12.5px] font-medium cursor-pointer"
            >
              Conectar Provedor
            </button>
            <button
              onClick={() => setPage('teams')}
              className="h-8 px-4 rounded-full bg-[#14171F] border border-white/[0.08] text-white text-[12.5px] cursor-pointer"
            >
              Criar Agente
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Task Composer */}
          <div className="lg:col-span-1 rounded-2xl bg-[#101217] border border-white/[0.07] p-5 space-y-4 h-fit">
            {mode === 'chief' && (
              <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.07] space-y-2">
                <div className="flex items-center gap-2 text-[12.5px] font-medium text-white">
                  <Crown className="w-4 h-4 text-amber-400" />
                  <span>Orquestração Inteligente</span>
                </div>
                <p className="text-[11.5px] text-[#8A93A4] leading-relaxed">
                  A IA Chefe avalia especialidade e tokens disponíveis de cada IA hoje, divide o
                  projeto em subtarefas simultâneas e consolida a entrega final.
                </p>
                <div>
                  <label className="block text-[11px] text-[#7F8899] mb-1">
                    Voz da IA Chefe (Fish Audio)
                  </label>
                  <select
                    value={activeVoice?.id || ''}
                    onChange={async (e) => {
                      await window.pjAgents.settings.save({ selectedVoiceId: e.target.value });
                      await hydrateAll();
                    }}
                    className="w-full h-8 px-2.5 rounded-lg bg-[#090A0D] border border-white/[0.08] text-[12px] text-white outline-none"
                  >
                    {voices.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.language})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {mode === 'agent' && (
              <div>
                <label className="block text-[12px] text-[#8A93A4] mb-1.5">Agente</label>
                <select
                  value={selectedAgentId || agents[0]?.id || ''}
                  onChange={(e) => setSelectedAgentId(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white outline-none"
                >
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.providerId})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {mode === 'team' && (
              <>
                <div>
                  <label className="block text-[12px] text-[#8A93A4] mb-1.5">Equipe</label>
                  <select
                    value={selectedTeamId || teams[0]?.id || ''}
                    onChange={(e) => setSelectedTeamId(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white outline-none"
                  >
                    {teams.length === 0 && <option value="">Nenhuma equipe criada</option>}
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.memberAgentIds.length} agentes)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] text-[#8A93A4] mb-1.5">Estratégia</label>
                  <select
                    value={strategy}
                    onChange={(e) => setStrategy(e.target.value as TeamStrategy)}
                    className="w-full h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white outline-none"
                  >
                    <option value="chief_auto">IA Chefe (Automático + Tokens)</option>
                    <option value="parallel">Execução paralela simultânea</option>
                    <option value="sequential">Execução sequencial</option>
                    <option value="compare">Comparação de respostas</option>
                    <option value="review">Revisão entre agentes</option>
                  </select>
                </div>
              </>
            )}

            <div>
              <label className="block text-[12px] text-[#8A93A4] mb-1.5">
                Projeto (memória compartilhada)
              </label>
              <select
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="w-full h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white outline-none"
              >
                <option value="">Sem projeto vinculado</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[12px] text-[#8A93A4] mb-1.5">Skills injetadas</label>
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                {skills
                  .filter((s) => s.enabled)
                  .map((s) => {
                    const active = selectedSkillIds.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => toggleSkill(s.id)}
                        className={`text-[11px] px-2.5 py-1 rounded-full border cursor-pointer transition-colors ${
                          active
                            ? 'bg-white text-[#090A0D] border-white font-medium'
                            : 'bg-[#090A0D] text-[#8A93A4] border-white/[0.08]'
                        }`}
                      >
                        {s.name}
                      </button>
                    );
                  })}
              </div>
            </div>

            <div>
              <label className="block text-[12px] text-[#8A93A4] mb-1.5">
                {mode === 'chief' ? 'Descreva o projeto para a IA Chefe' : 'Tarefa'}
              </label>
              <textarea
                rows={5}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Ex: Construa um sistema completo de autenticação com backend API, UI dark e revisão de segurança..."
                className="w-full p-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white placeholder-[#6D7688] outline-none focus:border-white/25 resize-none"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleRun}
                disabled={running}
                className="flex-1 h-9 rounded-full bg-white text-[#090A0D] text-[13px] font-medium hover:bg-white/90 disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
              >
                {running ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Executando...</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>{mode === 'chief' ? 'Delegar Projeto' : 'Executar'}</span>
                  </>
                )}
              </button>
              {running && (
                <button
                  onClick={handleCancel}
                  className="h-9 px-3.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/30 text-[12px] flex items-center gap-1 cursor-pointer"
                >
                  <Square className="w-3 h-3" />
                  <span>Parar</span>
                </button>
              )}
            </div>
          </div>

          {/* Live Execution Monitor & Result */}
          <div className="lg:col-span-2 space-y-4">
            {!activeRun ? (
              <div className="rounded-2xl bg-[#101217] border border-white/[0.07] p-10 text-center text-[13px] text-[#6D7688]">
                Envie um projeto ao lado para acompanhar a delegação simultânea e o consumo de
                tokens em tempo real.
              </div>
            ) : (
              <>
                <div className="rounded-2xl bg-[#101217] border border-white/[0.07] p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] font-semibold text-white">
                        Fluxo da Execução
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/[0.06] text-[#9AA3B5]">
                        {activeRun.strategy}
                      </span>
                      {(activeRun.totalTokens || 0) > 0 && (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                          {activeRun.totalTokens?.toLocaleString('pt-BR')} tokens
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-[12px] text-[#7F8899]">
                      {activeRun.durationMs !== undefined && (
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {(activeRun.durationMs / 1000).toFixed(2)}s
                        </span>
                      )}
                      <button
                        onClick={() => {
                          setPrompt(activeRun.prompt);
                          handleRun();
                        }}
                        className="flex items-center gap-1 text-[#C8CFDC] hover:text-white cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reexecutar</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {activeRun.steps.map((step) => (
                      <div
                        key={step.id}
                        className="p-3.5 rounded-xl bg-[#14171F] border border-white/[0.06] space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {step.status === 'completed' && (
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                            )}
                            {step.status === 'running' && (
                              <Loader2 className="w-4 h-4 text-blue-400 animate-spin shrink-0" />
                            )}
                            {(step.status === 'failed' || step.status === 'cancelled') && (
                              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                            )}
                            {step.status === 'manual_required' && (
                              <Globe className="w-4 h-4 text-amber-400 shrink-0" />
                            )}
                            <ProviderIcon providerId={step.providerId} size={16} />
                            <span className="text-[13px] font-medium text-white truncate">
                              {step.agentName}
                            </span>
                            {step.role === 'chief' && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-medium">
                                IA CHEFE
                              </span>
                            )}
                            <span className="text-[11px] text-[#7F8899] truncate">
                              {step.model}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 text-[11px] text-[#6D7688]">
                            {(step.totalTokens || 0) > 0 && (
                              <span>{step.totalTokens} tok</span>
                            )}
                            {step.durationMs !== undefined && (
                              <span>{(step.durationMs / 1000).toFixed(2)}s</span>
                            )}
                          </div>
                        </div>

                        {step.reason && (
                          <p className="text-[11.5px] text-[#8A93A4] italic">{step.reason}</p>
                        )}

                        {step.error && step.status !== 'manual_required' && (
                          <p className="text-[12px] text-red-300">{step.error}</p>
                        )}

                        {step.status === 'manual_required' && (
                          <div className="flex items-center justify-between gap-2 text-[12px] text-amber-200">
                            <span>{step.output}</span>
                            <button
                              onClick={() => {
                                const p = providers.find((x) => x.id === step.providerId);
                                if (p) {
                                  openBrowserTab({
                                    url: p.webUrl,
                                    title: p.name,
                                    providerId: p.id,
                                    partition: `persist:pj_${p.id}`,
                                  });
                                }
                              }}
                              className="px-3 py-1 rounded-full bg-amber-400/20 text-amber-200 border border-amber-400/30 shrink-0 cursor-pointer"
                            >
                              Abrir no Navegador
                            </button>
                          </div>
                        )}

                        {step.output && step.status === 'completed' && (
                          <pre className="text-[12.5px] text-[#D2D7E2] whitespace-pre-wrap font-sans leading-relaxed max-h-60 overflow-y-auto">
                            {step.output}
                          </pre>
                        )}

                        {step.toolLogs && step.toolLogs.length > 0 && (
                          <div className="pt-2 border-t border-white/[0.06] space-y-1.5">
                            <div className="text-[11px] uppercase tracking-wider text-[#7F8899]">
                              Ações no PC ({step.toolLogs.length})
                            </div>
                            {step.toolLogs.map((tl) => (
                              <div
                                key={tl.id}
                                className="p-2 rounded-lg bg-[#0B0C10] border border-white/[0.05] text-[11.5px]"
                              >
                                <div className="flex items-center justify-between text-[#C8CFDC] mb-0.5">
                                  <span className="font-mono font-medium">
                                    {tl.ok ? '✓' : '✕'} {tl.tool}
                                  </span>
                                  <span className="text-[10.5px] text-[#6D7688]">
                                    {tl.durationMs}ms
                                  </span>
                                </div>
                                <pre className="text-[11px] text-[#8A93A4] whitespace-pre-wrap font-mono max-h-24 overflow-y-auto">
                                  {tl.output}
                                </pre>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {activeRun.finalOutput && (
                  <div className="rounded-2xl bg-[#101217] border border-white/[0.07] p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[13px] font-semibold text-white">
                        Resultado Consolidado
                      </h3>
                      <div className="flex items-center gap-2">
                        {speaking ? (
                          <button
                            onClick={() => {
                              stopVoicePlayback();
                              setSpeaking(false);
                            }}
                            className="h-7 px-3 rounded-full bg-red-500/20 text-red-300 text-[11.5px] flex items-center gap-1 cursor-pointer"
                          >
                            <Square className="w-3 h-3" />
                            <span>Parar voz</span>
                          </button>
                        ) : (
                          <button
                            onClick={() => speakText(activeRun.finalOutput)}
                            className="h-7 px-3 rounded-full bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/25 text-[11.5px] flex items-center gap-1.5 cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>Ouvir IA Chefe</span>
                          </button>
                        )}
                      </div>
                    </div>
                    <pre className="text-[13px] text-[#E8EBF0] whitespace-pre-wrap font-sans leading-relaxed">
                      {activeRun.finalOutput}
                    </pre>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
