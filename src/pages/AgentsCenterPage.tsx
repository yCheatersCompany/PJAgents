import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Globe,
  KeyRound,
  Trash2,
  RefreshCw,
  X,
} from 'lucide-react';
import { useAppStore } from '../stores/appStore';
import type { AIProviderDefinition, ProviderAccount } from '../../shared/types';

type FilterMode = 'all' | 'connected' | 'disconnected' | 'api' | 'browser';

const STATUS_BADGE: Record<
  ProviderAccount['status'],
  { label: string; cls: string }
> = {
  connected: { label: 'Conectado', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25' },
  disconnected: { label: 'Não conectado', cls: 'bg-white/[0.05] text-[#8A93A4] border-white/[0.08]' },
  auth_required: { label: 'Autenticação necessária', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/25' },
  unavailable: { label: 'Indisponível', cls: 'bg-zinc-500/15 text-zinc-400 border-zinc-500/25' },
  error: { label: 'Erro de conexão', cls: 'bg-red-500/15 text-red-300 border-red-500/25' },
};

export const AgentsCenterPage: React.FC = () => {
  const { providers, accounts, hydrateAll, openBrowserTab, pushToast } = useAppStore();
  const [filter, setFilter] = useState<FilterMode>('all');
  const [search, setSearch] = useState('');
  const [modalProvider, setModalProvider] = useState<AIProviderDefinition | null>(null);
  const [editingAccount, setEditingAccount] = useState<ProviderAccount | null>(null);

  // Modal form state
  const [label, setLabel] = useState('Conta Pessoal');
  const [authMethod, setAuthMethod] = useState<'api' | 'browser'>('api');
  const [model, setModel] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [apiBaseUrl, setApiBaseUrl] = useState('');
  const [saving, setSaving] = useState(false);

  const openConnectModal = (p: AIProviderDefinition, existing?: ProviderAccount) => {
    setModalProvider(p);
    setEditingAccount(existing || null);
    setLabel(existing?.label || `Conta ${accounts.filter((a) => a.providerId === p.id).length + 1}`);
    setAuthMethod(
      existing?.authMethod || (p.integrationMode === 'browser' ? 'browser' : 'api')
    );
    setModel(existing?.model || p.defaultModel || p.models[0] || '');
    setApiKey('');
    setApiBaseUrl(existing?.apiBaseUrl || p.apiBaseUrl || '');
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalProvider) return;
    if (authMethod === 'api' && !apiKey.trim() && !editingAccount?.hasApiKey) {
      pushToast('Informe a chave de API do provedor.', 'error');
      return;
    }

    setSaving(true);
    try {
      const saved = await window.pjAgents.accounts.save({
        id: editingAccount?.id,
        providerId: modalProvider.id,
        label: label.trim() || 'Conta Pessoal',
        authMethod,
        model: model.trim() || modalProvider.defaultModel || '',
        status: authMethod === 'browser' ? 'connected' : 'connected',
        apiKey: authMethod === 'api' && apiKey.trim() ? apiKey.trim() : undefined,
        apiBaseUrl: authMethod === 'api' ? apiBaseUrl.trim() : undefined,
      });

      if (authMethod === 'api') {
        const test = await window.pjAgents.accounts.test(saved.id);
        pushToast(
          test.ok ? `${modalProvider.name} conectado e validado.` : `Salvo, mas atenção: ${test.message}`,
          test.ok ? 'success' : 'error'
        );
      } else {
        pushToast(`Sessão isolada criada para ${modalProvider.name}.`, 'success');
      }

      await hydrateAll();
      setModalProvider(null);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Falha ao salvar conta.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDisconnect = async (acc: ProviderAccount) => {
    await window.pjAgents.browser.clearPartition(acc.partitionName).catch(() => {});
    await window.pjAgents.accounts.delete(acc.id);
    await hydrateAll();
    pushToast(`Conta "${acc.label}" desconectada.`, 'info');
  };

  const handleTest = async (acc: ProviderAccount) => {
    const res = await window.pjAgents.accounts.test(acc.id);
    await hydrateAll();
    pushToast(res.message, res.ok ? 'success' : 'error');
  };

  const filteredProviders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return providers.filter((p) => {
      if (q && !p.name.toLowerCase().includes(q) && !p.vendor.toLowerCase().includes(q)) {
        return false;
      }
      const pAccounts = accounts.filter((a) => a.providerId === p.id);
      const hasConnected = pAccounts.some((a) => a.status === 'connected');
      if (filter === 'connected') return hasConnected;
      if (filter === 'disconnected') return !hasConnected;
      if (filter === 'api') return p.integrationMode === 'api' || p.integrationMode === 'both';
      if (filter === 'browser') return p.integrationMode === 'browser' || p.integrationMode === 'both';
      return true;
    });
  }, [providers, accounts, filter, search]);

  return (
    <div className="p-6 pb-24 max-w-6xl mx-auto space-y-6 animate-page-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-white tracking-tight">
            Central de Inteligências Artificiais
          </h1>
          <p className="text-[13px] text-[#7F8899]">
            Conecte múltiplas contas por API ou sessões isoladas de navegador.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-[#6D7688] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar provedor..."
            className="w-full h-9 pl-9 pr-3 rounded-full bg-[#101217] border border-white/[0.08] text-[13px] text-white placeholder-[#6D7688] outline-none focus:border-white/20"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            ['all', 'Todos'],
            ['connected', 'Conectados'],
            ['disconnected', 'Desconectados'],
            ['api', 'API'],
            ['browser', 'Navegador'],
          ] as Array<[FilterMode, string]>
        ).map(([id, text]) => (
          <button
            key={id}
            onClick={() => setFilter(id)}
            className={`h-7 px-3.5 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
              filter === id
                ? 'bg-white text-[#090A0D]'
                : 'bg-[#101217] text-[#8A93A4] hover:text-white border border-white/[0.07]'
            }`}
          >
            {text}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredProviders.map((p) => {
          const pAccounts = accounts.filter((a) => a.providerId === p.id);
          const primary = pAccounts[0];
          const status = primary ? primary.status : 'disconnected';
          const badge = STATUS_BADGE[status];

          return (
            <div
              key={p.id}
              className="rounded-2xl bg-[#101217] border border-white/[0.07] p-4 flex flex-col justify-between gap-4 hover:border-white/[0.12] transition-colors"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center border border-white/[0.08] bg-[#14171F] font-semibold text-[13px]"
                      style={{ color: p.accentColor }}
                    >
                      {p.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="text-[14px] font-semibold text-white">{p.name}</h3>
                      <span className="text-[11.5px] text-[#7F8899]">{p.vendor}</span>
                    </div>
                  </div>
                  <span className={`text-[10.5px] px-2 py-0.5 rounded-full border ${badge.cls}`}>
                    {badge.label}
                  </span>
                </div>

                <p className="text-[12.5px] text-[#8A93A4] leading-relaxed mb-3">
                  {p.description}
                </p>

                <div className="flex items-center gap-2 text-[11px] text-[#7F8899] mb-3">
                  <span className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.06]">
                    {p.integrationMode === 'both'
                      ? 'API + Navegador'
                      : p.integrationMode === 'api'
                        ? 'API Oficial'
                        : 'Navegador'}
                  </span>
                  {primary && (
                    <span className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.06] truncate max-w-[140px]">
                      {primary.model}
                    </span>
                  )}
                </div>

                {pAccounts.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-white/[0.06]">
                    {pAccounts.map((acc) => (
                      <div
                        key={acc.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#14171F] border border-white/[0.05] text-[12px]"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {acc.authMethod === 'api' ? (
                            <KeyRound className="w-3.5 h-3.5 text-[#8A93A4] shrink-0" />
                          ) : (
                            <Globe className="w-3.5 h-3.5 text-[#8A93A4] shrink-0" />
                          )}
                          <span className="text-[#E8EBF0] truncate">{acc.label}</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {acc.authMethod === 'browser' ? (
                            <button
                              onClick={() =>
                                openBrowserTab({
                                  url: p.webUrl,
                                  title: `${p.name} (${acc.label})`,
                                  providerId: p.id,
                                  accountId: acc.id,
                                  partition: acc.partitionName,
                                })
                              }
                              className="px-2 py-0.5 rounded bg-white/[0.07] hover:bg-white/[0.12] text-[11px] text-white cursor-pointer"
                            >
                              Abrir
                            </button>
                          ) : (
                            <button
                              onClick={() => handleTest(acc)}
                              title="Testar conexão"
                              className="p-1 rounded hover:bg-white/[0.08] text-[#8A93A4] hover:text-white cursor-pointer"
                            >
                              <RefreshCw className="w-3 h-3" />
                            </button>
                          )}
                          <button
                            onClick={() => openConnectModal(p, acc)}
                            className="px-1.5 py-0.5 rounded hover:bg-white/[0.08] text-[11px] text-[#8A93A4] hover:text-white cursor-pointer"
                          >
                            Config
                          </button>
                          <button
                            onClick={() => handleDisconnect(acc)}
                            title="Desconectar"
                            className="p-1 rounded hover:bg-red-500/20 text-[#8A93A4] hover:text-red-300 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={() => openConnectModal(p)}
                  className="flex-1 h-8 rounded-full bg-white/[0.08] hover:bg-white text-white hover:text-[#090A0D] text-[12px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{pAccounts.length > 0 ? 'Adicionar conta' : 'Conectar'}</span>
                </button>
                <button
                  onClick={() =>
                    openBrowserTab({
                      url: p.webUrl,
                      title: p.name,
                      providerId: p.id,
                      partition: primary?.partitionName || `persist:pj_${p.id}`,
                    })
                  }
                  title="Abrir no Navegador Multi-IA"
                  className="h-8 px-3 rounded-full bg-[#14171F] hover:bg-[#1B1F2A] border border-white/[0.07] text-[#C8CFDC] text-[12px] flex items-center gap-1.5 cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Web</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {modalProvider && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveAccount}
            className="w-full max-w-md rounded-2xl bg-[#111318] border border-white/[0.1] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-semibold text-white">
                {editingAccount ? `Configurar ${modalProvider.name}` : `Conectar ${modalProvider.name}`}
              </h2>
              <button
                type="button"
                onClick={() => setModalProvider(null)}
                className="text-[#8A93A4] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-[12px] text-[#8A93A4] mb-1">Nome da conta</label>
              <input
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                required
                className="w-full h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white outline-none focus:border-white/25"
                placeholder="Ex: Conta Pessoal / Trabalho"
              />
            </div>

            {modalProvider.integrationMode === 'both' && (
              <div>
                <label className="block text-[12px] text-[#8A93A4] mb-1">
                  Método de integração
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAuthMethod('api')}
                    className={`h-9 rounded-xl text-[12.5px] font-medium border cursor-pointer ${
                      authMethod === 'api'
                        ? 'bg-white text-[#090A0D] border-white'
                        : 'bg-[#090A0D] text-[#8A93A4] border-white/[0.08]'
                    }`}
                  >
                    API Oficial
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthMethod('browser')}
                    className={`h-9 rounded-xl text-[12.5px] font-medium border cursor-pointer ${
                      authMethod === 'browser'
                        ? 'bg-white text-[#090A0D] border-white'
                        : 'bg-[#090A0D] text-[#8A93A4] border-white/[0.08]'
                    }`}
                  >
                    Navegador (Sessão)
                  </button>
                </div>
              </div>
            )}

            <div>
              <label className="block text-[12px] text-[#8A93A4] mb-1">Modelo padrão</label>
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white outline-none"
              >
                {modalProvider.models.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            {authMethod === 'api' && (
              <>
                <div>
                  <label className="block text-[12px] text-[#8A93A4] mb-1">
                    Chave de API {editingAccount?.hasApiKey ? `(atual: ${editingAccount.maskedApiKey})` : ''}
                  </label>
                  <input
                    type="password"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder={
                      editingAccount?.hasApiKey
                        ? 'Deixe em branco para manter a chave atual'
                        : 'Cole sua API Key aqui'
                    }
                    className="w-full h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white outline-none focus:border-white/25"
                  />
                </div>
                <div>
                  <label className="block text-[12px] text-[#8A93A4] mb-1">Endpoint Base</label>
                  <input
                    value={apiBaseUrl}
                    onChange={(e) => setApiBaseUrl(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white outline-none focus:border-white/25"
                  />
                </div>
              </>
            )}

            {authMethod === 'browser' && (
              <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] text-[12px] text-[#9AA3B5] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  Será criada uma partição persistente exclusiva para esta conta. Você fará login
                  manualmente no site oficial sem compartilhar cookies com outras contas.
                </span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalProvider(null)}
                className="h-9 px-4 rounded-full bg-white/[0.06] text-[#C8CFDC] text-[12.5px] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 px-5 rounded-full bg-white text-[#090A0D] text-[12.5px] font-medium hover:bg-white/90 disabled:opacity-60 flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{saving ? 'Validando...' : 'Salvar e Conectar'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
