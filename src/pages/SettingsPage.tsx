import React, { useState } from 'react';
import {
  Download,
  RefreshCw,
  Upload,
  LogOut,
  ExternalLink,
  CheckCircle2,
  Volume2,
  Plus,
  Trash2,
  Search,
  Star,
} from 'lucide-react';
import { useAppStore } from '../stores/appStore';
import { ProviderIcon } from '../components/ProviderIcon';
import { playBase64Audio } from '../utils/voicePlayer';
import type { AppSettings, FishVoiceSearchResult } from '../../shared/types';

type SettingsTab =
  | 'geral'
  | 'aparencia'
  | 'voz'
  | 'autonomia'
  | 'contas'
  | 'agentes'
  | 'privacidade'
  | 'atualizacoes'
  | 'sobre';

const ACCENT_PRESETS = [
  { label: 'Branco', value: '#FFFFFF' },
  { label: 'Azul', value: '#4E8DF5' },
  { label: 'Esmeralda', value: '#10A37F' },
  { label: 'Violeta', value: '#8B5CF6' },
  { label: 'Âmbar', value: '#F59E0B' },
  { label: 'Ciano', value: '#22B8CF' },
];

const SURFACE_PRESETS = [
  { label: 'Grafite', value: '#090A0D' },
  { label: 'Obsidian', value: '#050507' },
  { label: 'Slate', value: '#0C1017' },
  { label: 'Charcoal', value: '#111216' },
];

export const SettingsPage: React.FC = () => {
  const {
    settings,
    updater,
    accounts,
    agents,
    voices,
    voiceStatus,
    setUpdater,
    setAuth,
    hydrateAll,
    refreshSystem,
    pushToast,
  } = useAppStore();
  const [tab, setTab] = useState<SettingsTab>('aparencia');

  // Fish Audio Voice state
  const [fishKeyInput, setFishKeyInput] = useState('');
  const [newVoiceName, setNewVoiceName] = useState('');
  const [newVoiceId, setNewVoiceId] = useState('');
  const [newVoiceLang, setNewVoiceLang] = useState('pt-BR');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<FishVoiceSearchResult[]>([]);
  const [searchingVoices, setSearchingVoices] = useState(false);

  const updateSetting = async (patch: Partial<AppSettings>) => {
    await window.pjAgents.settings.save(patch);
    await hydrateAll();
    pushToast('Configuração salva.', 'success');
  };

  const handleSaveFishKey = async () => {
    if (!fishKeyInput.trim()) return;
    await window.pjAgents.voice.setApiKey(fishKeyInput.trim());
    setFishKeyInput('');
    await refreshSystem();
    pushToast('Chave Fish Audio cifrada em AES-256-GCM.', 'success');
  };

  const handleAddVoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVoiceName.trim() || !newVoiceId.trim()) return;
    await window.pjAgents.voice.save({
      name: newVoiceName.trim(),
      referenceId: newVoiceId.trim(),
      description: 'Voz personalizada da plataforma Fish Audio',
      language: newVoiceLang,
      isBuiltin: false,
      isDefault: false,
    });
    setNewVoiceName('');
    setNewVoiceId('');
    await refreshSystem();
    pushToast('Voz salva na sua biblioteca.', 'success');
  };

  const handleTestVoice = async (referenceId: string) => {
    const res = await window.pjAgents.voice.synthesize({
      text: 'Olá. Sou a IA Chefe do PJ AGENTS. Todos os sistemas estão operacionais.',
      referenceId: referenceId || undefined,
      model: settings.fishAudioModel || 's2.1-pro-free',
    });
    if (!res.ok || !res.audioBase64) {
      pushToast(res.error || 'Erro ao testar voz.', 'error');
      return;
    }
    await playBase64Audio(res.audioBase64, res.mimeType);
  };

  const handleSearchVoices = async () => {
    setSearchingVoices(true);
    try {
      const res = await window.pjAgents.voice.search(searchQuery);
      if (!res.ok) {
        pushToast(res.error || 'Falha ao buscar vozes Fish Audio.', 'error');
      } else {
        setSearchResults(res.items);
      }
    } finally {
      setSearchingVoices(false);
    }
  };

  const tabs: Array<[SettingsTab, string]> = [
    ['geral', 'Geral'],
    ['aparencia', 'Aparência'],
    ['voz', 'Voz (Fish Audio)'],
    ['autonomia', 'Autonomia PC'],
    ['contas', 'Contas'],
    ['agentes', 'Agentes & Chefe'],
    ['privacidade', 'Privacidade'],
    ['atualizacoes', 'Atualizações'],
    ['sobre', 'Sobre'],
  ];

  return (
    <div className="p-6 pb-24 max-w-5xl mx-auto space-y-6 animate-page-in">
      <div>
        <h1 className="text-xl font-semibold text-white tracking-tight">Configurações</h1>
        <p className="text-[13px] text-[#7F8899]">
          Personalize cores, fontes, animações, voz da IA Chefe e preferências de segurança.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`h-8 px-4 rounded-full text-[12.5px] font-medium cursor-pointer transition-colors ${
              tab === id
                ? 'bg-white text-[#090A0D]'
                : 'bg-[#101217] text-[#8A93A4] hover:text-white border border-white/[0.07]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-[#101217] border border-white/[0.07] p-6 space-y-5">
        {tab === 'geral' && (
          <>
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[13.5px] font-medium text-white">Idioma</div>
                <div className="text-[12px] text-[#7F8899]">Idioma principal da interface</div>
              </div>
              <select
                value={settings.language}
                onChange={(e) =>
                  updateSetting({ language: e.target.value as AppSettings['language'] })
                }
                className="h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white outline-none"
              >
                <option value="pt-BR">Português (Brasil)</option>
                <option value="en-US">English (US)</option>
              </select>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <div className="text-[13.5px] font-medium text-white">Iniciar com o Windows</div>
                <div className="text-[12px] text-[#7F8899]">
                  Abrir o PJ AGENTS automaticamente ao ligar o computador
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.launchOnStartup}
                onChange={(e) => updateSetting({ launchOnStartup: e.target.checked })}
                className="w-4 h-4 accent-white cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <div className="text-[13.5px] font-medium text-white">Minimizar para a bandeja</div>
                <div className="text-[12px] text-[#7F8899]">
                  Manter o aplicativo ativo em segundo plano ao fechar a janela
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.minimizeToTray}
                onChange={(e) => updateSetting({ minimizeToTray: e.target.checked })}
                className="w-4 h-4 accent-white cursor-pointer"
              />
            </div>
          </>
        )}

        {tab === 'aparencia' && (
          <div className="space-y-5">
            <div>
              <div className="text-[13.5px] font-medium text-white mb-2">Cor de destaque</div>
              <div className="flex flex-wrap items-center gap-2">
                {ACCENT_PRESETS.map((c) => (
                  <button
                    key={c.value}
                    onClick={() => updateSetting({ accentColor: c.value })}
                    className={`h-8 px-3 rounded-full text-[12px] border flex items-center gap-2 cursor-pointer ${
                      settings.accentColor === c.value
                        ? 'border-white text-white bg-white/[0.08]'
                        : 'border-white/[0.08] text-[#9AA3B5] bg-[#090A0D]'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: c.value }}
                    />
                    {c.label}
                  </button>
                ))}
                <input
                  type="color"
                  value={settings.accentColor || '#FFFFFF'}
                  onChange={(e) => updateSetting({ accentColor: e.target.value })}
                  className="h-8 w-10 rounded-lg bg-transparent border border-white/[0.1] cursor-pointer"
                />
              </div>
            </div>

            <div>
              <div className="text-[13.5px] font-medium text-white mb-2">Cor de fundo</div>
              <div className="flex flex-wrap items-center gap-2">
                {SURFACE_PRESETS.map((c) => (
                  <button
                    key={c.value}
                    onClick={() => updateSetting({ surfaceColor: c.value })}
                    className={`h-8 px-3 rounded-full text-[12px] border flex items-center gap-2 cursor-pointer ${
                      settings.surfaceColor === c.value
                        ? 'border-white text-white bg-white/[0.08]'
                        : 'border-white/[0.08] text-[#9AA3B5] bg-[#090A0D]'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-white/20"
                      style={{ backgroundColor: c.value }}
                    />
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12.5px] font-medium text-white mb-1.5">
                  Fonte da interface
                </label>
                <select
                  value={settings.fontFamily}
                  onChange={(e) =>
                    updateSetting({ fontFamily: e.target.value as AppSettings['fontFamily'] })
                  }
                  className="w-full h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white outline-none"
                >
                  <option value="Inter">Inter (Padrão)</option>
                  <option value="Segoe UI">Segoe UI</option>
                  <option value="JetBrains Mono">JetBrains Mono</option>
                  <option value="Space Grotesk">Space Grotesk</option>
                  <option value="System">Sistema</option>
                </select>
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-white mb-1.5">
                  Velocidade das animações
                </label>
                <select
                  value={settings.animationSpeed}
                  onChange={(e) =>
                    updateSetting({
                      animationSpeed: e.target.value as AppSettings['animationSpeed'],
                    })
                  }
                  className="w-full h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white outline-none"
                >
                  <option value="smooth">Suave</option>
                  <option value="fast">Rápida</option>
                  <option value="off">Desligada</option>
                </select>
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-white mb-1.5">
                  Escala ({Math.round((settings.scale || 1) * 100)}%)
                </label>
                <input
                  type="range"
                  min={0.9}
                  max={1.15}
                  step={0.05}
                  value={settings.scale || 1}
                  onChange={(e) => updateSetting({ scale: Number(e.target.value) })}
                  className="w-full accent-white cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-white mb-1.5">
                  Densidade
                </label>
                <select
                  value={settings.density}
                  onChange={(e) =>
                    updateSetting({ density: e.target.value as AppSettings['density'] })
                  }
                  className="w-full h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white outline-none"
                >
                  <option value="comfortable">Confortável</option>
                  <option value="compact">Compacta</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {tab === 'voz' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/[0.06]">
              <div className="flex items-center gap-3">
                <ProviderIcon providerId="fishaudio" size={24} />
                <div>
                  <div className="text-[14px] font-semibold text-white">
                    Fish Audio — Voz da IA Chefe
                  </div>
                  <div className="text-[12px] text-[#7F8899]">
                    {voiceStatus.configured
                      ? `Conectado (${voiceStatus.maskedKey}) · Cifrado em AES-256-GCM`
                      : 'Chave não configurada'}
                  </div>
                </div>
              </div>
              <select
                value={settings.fishAudioModel}
                onChange={(e) => updateSetting({ fishAudioModel: e.target.value })}
                className="h-8 px-3 rounded-full bg-[#090A0D] border border-white/[0.08] text-[12px] text-white outline-none"
              >
                <option value="s2.1-pro-free">S2.1 Pro Free (Gratuito / Ilimitado)</option>
                <option value="s1">S1 (Requer créditos)</option>
                <option value="speech-1.6">Speech 1.6 (Requer créditos)</option>
                <option value="speech-1.5">Speech 1.5 (Requer créditos)</option>
              </select>
            </div>

            <div className="flex gap-2">
              <input
                type="password"
                value={fishKeyInput}
                onChange={(e) => setFishKeyInput(e.target.value)}
                placeholder="Atualizar FISH_API_KEY (armazenada cifrada localmente)"
                className="flex-1 h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white outline-none"
              />
              <button
                onClick={handleSaveFishKey}
                className="h-9 px-4 rounded-full bg-white text-[#090A0D] text-[12.5px] font-medium cursor-pointer"
              >
                Salvar Chave
              </button>
            </div>

            {/* Saved Voices */}
            <div className="space-y-2.5">
              <h3 className="text-[13px] font-medium text-white">Vozes Salvas</h3>
              <div className="space-y-2">
                {voices.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#14171F] border border-white/[0.06]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] font-medium text-white truncate">
                          {v.name}
                        </span>
                        <span className="text-[10.5px] px-1.5 py-0.5 rounded bg-white/[0.06] text-[#9AA3B5]">
                          {v.language}
                        </span>
                        {v.isDefault && (
                          <span className="text-[10.5px] px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300">
                            Padrão
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#6D7688] truncate">
                        ID: {v.referenceId || 'padrão do modelo'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => handleTestVoice(v.referenceId)}
                        className="h-7 px-2.5 rounded-full bg-sky-500/15 text-sky-300 text-[11px] flex items-center gap-1 cursor-pointer"
                      >
                        <Volume2 className="w-3 h-3" />
                        Testar
                      </button>
                      <button
                        onClick={async () => {
                          await window.pjAgents.voice.save({ ...v, isDefault: true });
                          await window.pjAgents.settings.save({ selectedVoiceId: v.id });
                          await refreshSystem();
                          pushToast(`Voz padrão definida: ${v.name}`, 'success');
                        }}
                        title="Definir como padrão"
                        className="p-1.5 rounded-full hover:bg-white/[0.08] text-[#8A93A4] hover:text-amber-300 cursor-pointer"
                      >
                        <Star className="w-3.5 h-3.5" />
                      </button>
                      {!v.isBuiltin && (
                        <button
                          onClick={async () => {
                            await window.pjAgents.voice.delete(v.id);
                            await refreshSystem();
                          }}
                          className="p-1.5 rounded-full hover:bg-red-500/20 text-[#8A93A4] hover:text-red-300 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Save custom voice by Fish Audio ID */}
            <form onSubmit={handleAddVoice} className="space-y-2.5 pt-3 border-t border-white/[0.06]">
              <h3 className="text-[13px] font-medium text-white">Adicionar Voz por ID</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  required
                  value={newVoiceName}
                  onChange={(e) => setNewVoiceName(e.target.value)}
                  placeholder="Nome da voz"
                  className="h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[12.5px] text-white outline-none"
                />
                <input
                  required
                  value={newVoiceId}
                  onChange={(e) => setNewVoiceId(e.target.value)}
                  placeholder="Reference ID Fish Audio"
                  className="h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[12.5px] text-white outline-none"
                />
                <div className="flex gap-2">
                  <select
                    value={newVoiceLang}
                    onChange={(e) => setNewVoiceLang(e.target.value)}
                    className="flex-1 h-9 px-2.5 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[12.5px] text-white outline-none"
                  >
                    <option value="pt-BR">pt-BR</option>
                    <option value="en-US">en-US</option>
                    <option value="es">es</option>
                  </select>
                  <button
                    type="submit"
                    className="h-9 px-3.5 rounded-full bg-white text-[#090A0D] text-[12px] font-medium flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Salvar
                  </button>
                </div>
              </div>
            </form>

            {/* Search Fish Audio catalog */}
            <div className="space-y-2.5 pt-3 border-t border-white/[0.06]">
              <h3 className="text-[13px] font-medium text-white">Explorar Vozes da Plataforma</h3>
              <div className="flex gap-2">
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar voz (ex: portuguese, narrator...)"
                  className="flex-1 h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[12.5px] text-white outline-none"
                />
                <button
                  onClick={handleSearchVoices}
                  disabled={searchingVoices}
                  className="h-9 px-4 rounded-full bg-[#14171F] border border-white/[0.08] text-[12px] text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>{searchingVoices ? 'Buscando...' : 'Buscar'}</span>
                </button>
              </div>
              {searchResults.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto">
                  {searchResults.map((item) => (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-xl bg-[#14171F] border border-white/[0.06] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-[12.5px] text-white font-medium truncate">
                          {item.title}
                        </div>
                        <div className="text-[10.5px] text-[#6D7688] truncate">{item.id}</div>
                      </div>
                      <button
                        onClick={async () => {
                          await window.pjAgents.voice.save({
                            name: item.title,
                            referenceId: item.id,
                            description: item.description || 'Voz da comunidade Fish Audio',
                            language: item.languages[0] || 'pt-BR',
                            isBuiltin: false,
                            isDefault: false,
                          });
                          await refreshSystem();
                          pushToast(`Voz "${item.title}" salva!`, 'success');
                        }}
                        className="h-7 px-2.5 rounded-full bg-white text-[#090A0D] text-[11px] font-medium shrink-0 cursor-pointer"
                      >
                        Salvar
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'autonomia' && (
          <div className="space-y-4">
            <div className="pb-3 border-b border-white/[0.06]">
              <div className="text-[14px] font-semibold text-white">
                Autonomia Total do PC (Estilo Antigravity)
              </div>
              <p className="text-[12px] text-[#7F8899]">
                Todas as permissões vêm liberadas por padrão. Desative qualquer item abaixo para
                restringir o que a IA Chefe e os agentes podem executar no Windows.
              </p>
            </div>

            {(
              [
                ['enabled', 'Autonomia ativa', 'Permite que os agentes executem ferramentas reais no computador'],
                ['allowShell', 'PowerShell / Terminal', 'Executar comandos, scripts, git, npm e automações'],
                ['allowFileRead', 'Leitura de arquivos e pastas', 'Ler código, logs e listar diretórios do PC'],
                ['allowFileWrite', 'Criação e edição de arquivos', 'Criar, sobrescrever e editar arquivos automaticamente'],
                ['allowAppLaunch', 'Abrir aplicativos e URLs', 'Iniciar programas do Windows e links no navegador padrão'],
              ] as Array<[keyof typeof settings.autonomy, string, string]>
            ).map(([key, title, desc]) => (
              <div key={key} className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-[13.5px] font-medium text-white">{title}</div>
                  <div className="text-[12px] text-[#7F8899]">{desc}</div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(settings.autonomy?.[key])}
                  onChange={(e) =>
                    updateSetting({
                      autonomy: { ...settings.autonomy, [key]: e.target.checked },
                    })
                  }
                  className="w-4 h-4 accent-white cursor-pointer"
                />
              </div>
            ))}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-white/[0.06]">
              <div>
                <label className="block text-[12px] text-[#8A93A4] mb-1">
                  Máximo de passos autônomos ({settings.autonomy?.maxToolSteps ?? 12})
                </label>
                <input
                  type="range"
                  min={1}
                  max={20}
                  value={settings.autonomy?.maxToolSteps ?? 12}
                  onChange={(e) =>
                    updateSetting({
                      autonomy: {
                        ...settings.autonomy,
                        maxToolSteps: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full accent-white cursor-pointer"
                />
              </div>
              <div>
                <label className="block text-[12px] text-[#8A93A4] mb-1">
                  Pasta de trabalho padrão (Workspace)
                </label>
                <input
                  value={settings.autonomy?.workspaceDir || ''}
                  onChange={(e) =>
                    updateSetting({
                      autonomy: { ...settings.autonomy, workspaceDir: e.target.value },
                    })
                  }
                  placeholder="Ex: C:\Users\Aryella\Desktop\Scripts"
                  className="w-full h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[12.5px] text-white outline-none"
                />
              </div>
            </div>
          </div>
        )}

        {tab === 'contas' && (
          <div className="space-y-3">
            <div className="text-[13px] text-[#8A93A4]">
              {accounts.length} conta(s) de provedor configurada(s).
            </div>
            <button
              onClick={async () => {
                const next = await window.pjAgents.auth.logout();
                setAuth(next);
              }}
              className="h-9 px-4 rounded-full bg-red-500/15 border border-red-500/25 text-red-300 text-[12.5px] flex items-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Desconectar conta Discord</span>
            </button>
          </div>
        )}

        {tab === 'agentes' && (
          <>
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[13.5px] font-medium text-white">IA Chefe padrão</div>
                <div className="text-[12px] text-[#7F8899]">
                  Coordena e distribui projetos simultâneos entre os agentes
                </div>
              </div>
              <select
                value={settings.chiefAgentId}
                onChange={(e) => updateSetting({ chiefAgentId: e.target.value })}
                className="h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white outline-none"
              >
                <option value="">Automática (melhor API conectada)</option>
                {agents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.providerId})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <div className="text-[13.5px] font-medium text-white">Modelo padrão</div>
                <div className="text-[12px] text-[#7F8899]">Sugerido ao criar novos agentes</div>
              </div>
              <input
                value={settings.defaultModel}
                onChange={(e) => updateSetting({ defaultModel: e.target.value })}
                className="h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white outline-none"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <div className="text-[13.5px] font-medium text-white">
                  Limite de execução (segundos)
                </div>
                <div className="text-[12px] text-[#7F8899]">Tempo máximo por etapa de agente</div>
              </div>
              <input
                type="number"
                min={15}
                max={600}
                value={settings.maxExecutionSeconds}
                onChange={(e) => updateSetting({ maxExecutionSeconds: Number(e.target.value) })}
                className="w-28 h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white outline-none"
              />
            </div>
          </>
        )}

        {tab === 'privacidade' && (
          <div className="flex flex-wrap gap-2.5">
            <button
              onClick={async () => {
                const ok = await window.pjAgents.backup.export();
                if (ok) pushToast('Backup exportado com sucesso.', 'success');
              }}
              className="h-9 px-4 rounded-full bg-white text-[#090A0D] text-[12.5px] font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar dados (Backup)</span>
            </button>
            <button
              onClick={async () => {
                const res = await window.pjAgents.backup.import();
                if (res.imported > 0) {
                  await hydrateAll();
                  pushToast(`${res.imported} item(ns) importado(s).`, 'success');
                }
              }}
              className="h-9 px-4 rounded-full bg-[#14171F] border border-white/[0.08] text-white text-[12.5px] flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Importar Backup</span>
            </button>
            <button
              onClick={async () => {
                await window.pjAgents.browser.clearHistory();
                await window.pjAgents.tasks.clear();
                await hydrateAll();
                pushToast('Histórico local limpo.', 'info');
              }}
              className="h-9 px-4 rounded-full bg-red-500/15 border border-red-500/25 text-red-300 text-[12.5px] cursor-pointer"
            >
              Limpar histórico local
            </button>
          </div>
        )}

        {tab === 'atualizacoes' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[14px] font-medium text-white">
                  Versão instalada: v{updater.currentVersion}
                </div>
                <div className="text-[12px] text-[#7F8899]">
                  Status: {updater.status}
                  {updater.availableVersion ? ` · Disponível: v${updater.availableVersion}` : ''}
                </div>
              </div>
              <button
                onClick={async () => {
                  const st = await window.pjAgents.updater.check();
                  setUpdater(st);
                  pushToast(
                    st.status === 'available'
                      ? `Nova versão v${st.availableVersion} disponível.`
                      : 'Você já está na versão mais recente.',
                    'info'
                  );
                }}
                className="h-9 px-4 rounded-full bg-white text-[#090A0D] text-[12.5px] font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Verificar atualizações</span>
              </button>
            </div>
            {updater.status === 'downloaded' && (
              <button
                onClick={() => window.pjAgents.updater.install()}
                className="h-9 px-4 rounded-full bg-emerald-500 text-black text-[12.5px] font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Reiniciar e instalar atualização</span>
              </button>
            )}
          </div>
        )}

        {tab === 'sobre' && (
          <div className="space-y-3">
            <h2 className="text-[16px] font-semibold text-white">PJ AGENTS</h2>
            <p className="text-[13px] text-[#9AA3B5]">
              Escritório Digital de Agentes de Inteligência Artificial — desenvolvido por
              yCheatersCompany. Blindado com AES-256-GCM + DPAPI.
            </p>
            <button
              onClick={() =>
                window.pjAgents.shell.openExternal('https://github.com/yCheatersCompany/PJAgents')
              }
              className="h-8 px-4 rounded-full bg-white/[0.07] hover:bg-white/[0.12] text-[12.5px] text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Repositório GitHub</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
