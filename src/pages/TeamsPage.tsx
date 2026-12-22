import React, { useState } from 'react';
import { Plus, Trash2, Users, Cpu, X, Edit2 } from 'lucide-react';
import { useAppStore } from '../stores/appStore';
import { ProviderIcon } from '../components/ProviderIcon';
import type { AgentDefinition, TeamDefinition, TeamStrategy } from '../../shared/types';

export const TeamsPage: React.FC = () => {
  const { agents, teams, accounts, providers, hydrateAll, pushToast } = useAppStore();
  const [tab, setTab] = useState<'agents' | 'teams'>('agents');

  // Agent modal
  const [agentModal, setAgentModal] = useState(false);
  const [editingAgent, setEditingAgent] = useState<AgentDefinition | null>(null);
  const [agName, setAgName] = useState('');
  const [agDesc, setAgDesc] = useState('');
  const [agSpec, setAgSpec] = useState('');
  const [agAccountId, setAgAccountId] = useState('');
  const [agModel, setAgModel] = useState('');
  const [agPrompt, setAgPrompt] = useState('');

  // Team modal
  const [teamModal, setTeamModal] = useState(false);
  const [editingTeam, setEditingTeam] = useState<TeamDefinition | null>(null);
  const [tmName, setTmName] = useState('');
  const [tmDesc, setTmDesc] = useState('');
  const [tmStrategy, setTmStrategy] = useState<TeamStrategy>('parallel');
  const [tmMembers, setTmMembers] = useState<string[]>([]);
  const [tmReviewer, setTmReviewer] = useState('');

  const openAgentModal = (a?: AgentDefinition) => {
    setEditingAgent(a || null);
    setAgName(a?.name || '');
    setAgDesc(a?.description || '');
    setAgSpec(a?.specialty || '');
    const defaultAcc = a?.accountId || accounts[0]?.id || '';
    setAgAccountId(defaultAcc);
    const accObj = accounts.find((x) => x.id === defaultAcc);
    setAgModel(a?.model || accObj?.model || '');
    setAgPrompt(a?.systemPrompt || '');
    setAgentModal(true);
  };

  const saveAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    const acc = accounts.find((x) => x.id === agAccountId);
    if (!acc) {
      pushToast('Selecione uma conta conectada em Agentes primeiro.', 'error');
      return;
    }
    await window.pjAgents.agents.save({
      id: editingAgent?.id,
      name: agName.trim(),
      description: agDesc.trim(),
      avatar: agName.trim().slice(0, 2).toUpperCase(),
      specialty: agSpec.trim() || 'Geral',
      providerId: acc.providerId,
      accountId: acc.id,
      model: agModel.trim() || acc.model,
      systemPrompt: agPrompt.trim(),
      temperature: 0.4,
      maxTokens: 2048,
    });
    await hydrateAll();
    setAgentModal(false);
    pushToast('Agente salvo com sucesso.', 'success');
  };

  const openTeamModal = (t?: TeamDefinition) => {
    setEditingTeam(t || null);
    setTmName(t?.name || '');
    setTmDesc(t?.description || '');
    setTmStrategy(t?.strategy || 'parallel');
    setTmMembers(t?.memberAgentIds || []);
    setTmReviewer(t?.reviewerAgentId || '');
    setTeamModal(true);
  };

  const saveTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (tmMembers.length === 0) {
      pushToast('Selecione ao menos um agente para a equipe.', 'error');
      return;
    }
    await window.pjAgents.teams.save({
      id: editingTeam?.id,
      name: tmName.trim(),
      description: tmDesc.trim(),
      strategy: tmStrategy,
      memberAgentIds: tmMembers,
      reviewerAgentId: tmReviewer || undefined,
    });
    await hydrateAll();
    setTeamModal(false);
    pushToast('Equipe salva com sucesso.', 'success');
  };

  return (
    <div className="p-6 pb-24 max-w-6xl mx-auto space-y-6 animate-page-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-white tracking-tight">
            Agentes e Equipes
          </h1>
          <p className="text-[13px] text-[#7F8899]">
            Configure especialistas com instruções próprias e organize fluxos colaborativos.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center bg-[#101217] p-1 rounded-full border border-white/[0.07]">
            <button
              onClick={() => setTab('agents')}
              className={`h-7 px-3.5 rounded-full text-[12px] font-medium flex items-center gap-1.5 cursor-pointer ${
                tab === 'agents' ? 'bg-white text-[#090A0D]' : 'text-[#8A93A4]'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              <span>Meus Agentes ({agents.length})</span>
            </button>
            <button
              onClick={() => setTab('teams')}
              className={`h-7 px-3.5 rounded-full text-[12px] font-medium flex items-center gap-1.5 cursor-pointer ${
                tab === 'teams' ? 'bg-white text-[#090A0D]' : 'text-[#8A93A4]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Equipes ({teams.length})</span>
            </button>
          </div>

          <button
            onClick={() => (tab === 'agents' ? openAgentModal() : openTeamModal())}
            className="h-8 px-4 rounded-full bg-white text-[#090A0D] text-[12.5px] font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{tab === 'agents' ? 'Novo Agente' : 'Nova Equipe'}</span>
          </button>
        </div>
      </div>

      {tab === 'agents' ? (
        agents.length === 0 ? (
          <div className="rounded-2xl bg-[#101217] border border-white/[0.07] p-10 text-center text-[13px] text-[#7F8899]">
            Nenhum agente criado. Clique em "Novo Agente" para criar seu primeiro especialista.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {agents.map((a) => {
              const prov = providers.find((p) => p.id === a.providerId);
              return (
                <div
                  key={a.id}
                  className="rounded-2xl bg-[#101217] border border-white/[0.07] p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-[#14171F] border border-white/[0.08] flex items-center justify-center">
                          <ProviderIcon providerId={a.providerId} size={20} />
                        </div>
                        <div>
                          <h3 className="text-[14px] font-semibold text-white">{a.name}</h3>
                          <span className="text-[11.5px] text-[#7F8899]">
                            {prov?.name || a.providerId} · {a.model}
                          </span>
                        </div>
                      </div>
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/[0.05] text-[#C8CFDC]">
                        {a.specialty}
                      </span>
                    </div>
                    <p className="text-[12.5px] text-[#8A93A4] line-clamp-2">{a.description}</p>
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/[0.06]">
                    <button
                      onClick={() => openAgentModal(a)}
                      className="h-7 px-3 rounded-full bg-white/[0.06] hover:bg-white/[0.1] text-[12px] text-[#E8EBF0] flex items-center gap-1 cursor-pointer"
                    >
                      <Edit2 className="w-3 h-3" />
                      <span>Editar</span>
                    </button>
                    <button
                      onClick={async () => {
                        await window.pjAgents.agents.delete(a.id);
                        await hydrateAll();
                      }}
                      className="h-7 px-2.5 rounded-full hover:bg-red-500/20 text-[#8A93A4] hover:text-red-300 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : teams.length === 0 ? (
        <div className="rounded-2xl bg-[#101217] border border-white/[0.07] p-10 text-center text-[13px] text-[#7F8899]">
          Nenhuma equipe criada. Agrupe seus agentes em equipes como "Desenvolvimento" ou
          "Pesquisa".
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {teams.map((t) => (
            <div
              key={t.id}
              className="rounded-2xl bg-[#101217] border border-white/[0.07] p-5 space-y-3"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-[15px] font-semibold text-white">{t.name}</h3>
                  <p className="text-[12.5px] text-[#7F8899]">{t.description}</p>
                </div>
                <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-white/[0.06] text-[#C8CFDC]">
                  {t.strategy}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {t.memberAgentIds.map((id) => {
                  const ag = agents.find((x) => x.id === id);
                  return (
                    <span
                      key={id}
                      className="text-[11.5px] px-2.5 py-1 rounded-lg bg-[#14171F] border border-white/[0.06] text-[#E8EBF0]"
                    >
                      {ag?.name || 'Agente removido'}
                    </span>
                  );
                })}
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/[0.06]">
                <button
                  onClick={() => openTeamModal(t)}
                  className="h-7 px-3 rounded-full bg-white/[0.06] text-[12px] text-[#E8EBF0] cursor-pointer"
                >
                  Editar
                </button>
                <button
                  onClick={async () => {
                    await window.pjAgents.teams.delete(t.id);
                    await hydrateAll();
                  }}
                  className="h-7 px-2.5 rounded-full hover:bg-red-500/20 text-[#8A93A4] hover:text-red-300 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {agentModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={saveAgent}
            className="w-full max-w-lg rounded-2xl bg-[#111318] border border-white/[0.1] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-semibold text-white">
                {editingAgent ? 'Editar Agente' : 'Novo Agente'}
              </h2>
              <button
                type="button"
                onClick={() => setAgentModal(false)}
                className="text-[#8A93A4] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] text-[#8A93A4] mb-1">Nome</label>
                <input
                  required
                  value={agName}
                  onChange={(e) => setAgName(e.target.value)}
                  placeholder="Ex: Agente Programador"
                  className="w-full h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-[12px] text-[#8A93A4] mb-1">Especialidade</label>
                <input
                  value={agSpec}
                  onChange={(e) => setAgSpec(e.target.value)}
                  placeholder="Ex: Engenharia / Revisão"
                  className="w-full h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] text-[#8A93A4] mb-1">Conta conectada</label>
              <select
                value={agAccountId}
                onChange={(e) => {
                  setAgAccountId(e.target.value);
                  const acc = accounts.find((x) => x.id === e.target.value);
                  if (acc) setAgModel(acc.model);
                }}
                className="w-full h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white outline-none"
              >
                {accounts.length === 0 && <option value="">Nenhuma conta conectada</option>}
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.providerId} — {acc.label} ({acc.authMethod})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[12px] text-[#8A93A4] mb-1">Modelo</label>
              <input
                value={agModel}
                onChange={(e) => setAgModel(e.target.value)}
                className="w-full h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white outline-none"
              />
            </div>

            <div>
              <label className="block text-[12px] text-[#8A93A4] mb-1">Descrição</label>
              <input
                value={agDesc}
                onChange={(e) => setAgDesc(e.target.value)}
                placeholder="Breve resumo da função"
                className="w-full h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white outline-none"
              />
            </div>

            <div>
              <label className="block text-[12px] text-[#8A93A4] mb-1">Instruções de Sistema</label>
              <textarea
                rows={4}
                value={agPrompt}
                onChange={(e) => setAgPrompt(e.target.value)}
                placeholder="Defina comportamento, tom, critérios de qualidade..."
                className="w-full p-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white outline-none resize-none"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAgentModal(false)}
                className="h-9 px-4 rounded-full bg-white/[0.06] text-[#C8CFDC] text-[12.5px] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="h-9 px-5 rounded-full bg-white text-[#090A0D] text-[12.5px] font-medium cursor-pointer"
              >
                Salvar Agente
              </button>
            </div>
          </form>
        </div>
      )}

      {teamModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={saveTeam}
            className="w-full max-w-lg rounded-2xl bg-[#111318] border border-white/[0.1] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-semibold text-white">
                {editingTeam ? 'Editar Equipe' : 'Nova Equipe'}
              </h2>
              <button
                type="button"
                onClick={() => setTeamModal(false)}
                className="text-[#8A93A4] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-[12px] text-[#8A93A4] mb-1">Nome da Equipe</label>
              <input
                required
                value={tmName}
                onChange={(e) => setTmName(e.target.value)}
                placeholder="Ex: Desenvolvimento"
                className="w-full h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white outline-none"
              />
            </div>

            <div>
              <label className="block text-[12px] text-[#8A93A4] mb-1">Descrição</label>
              <input
                value={tmDesc}
                onChange={(e) => setTmDesc(e.target.value)}
                className="w-full h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white outline-none"
              />
            </div>

            <div>
              <label className="block text-[12px] text-[#8A93A4] mb-1">Estratégia padrão</label>
              <select
                value={tmStrategy}
                onChange={(e) => setTmStrategy(e.target.value as TeamStrategy)}
                className="w-full h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white outline-none"
              >
                <option value="parallel">Paralela</option>
                <option value="sequential">Sequencial</option>
                <option value="compare">Comparação</option>
                <option value="review">Revisão entre agentes</option>
              </select>
            </div>

            <div>
              <label className="block text-[12px] text-[#8A93A4] mb-1.5">Membros</label>
              <div className="flex flex-wrap gap-1.5">
                {agents.map((a) => {
                  const selected = tmMembers.includes(a.id);
                  return (
                    <button
                      type="button"
                      key={a.id}
                      onClick={() =>
                        setTmMembers((prev) =>
                          prev.includes(a.id) ? prev.filter((x) => x !== a.id) : [...prev, a.id]
                        )
                      }
                      className={`px-3 py-1 rounded-full text-[12px] border cursor-pointer ${
                        selected
                          ? 'bg-white text-[#090A0D] border-white font-medium'
                          : 'bg-[#090A0D] text-[#8A93A4] border-white/[0.08]'
                      }`}
                    >
                      {a.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {tmStrategy === 'review' && (
              <div>
                <label className="block text-[12px] text-[#8A93A4] mb-1">Agente Revisor</label>
                <select
                  value={tmReviewer}
                  onChange={(e) => setTmReviewer(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white outline-none"
                >
                  <option value="">Último agente da lista</option>
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTeamModal(false)}
                className="h-9 px-4 rounded-full bg-white/[0.06] text-[#C8CFDC] text-[12.5px] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="h-9 px-5 rounded-full bg-white text-[#090A0D] text-[12.5px] font-medium cursor-pointer"
              >
                Salvar Equipe
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
