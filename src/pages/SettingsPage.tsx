import React, { useState } from 'react';
import {
  Download,
  RefreshCw,
  Upload,
  LogOut,
  ExternalLink,
  CheckCircle2,
} from 'lucide-react';
import { useAppStore } from '../stores/appStore';
import type { AppSettings } from '../../shared/types';

type SettingsTab =
  | 'geral'
  | 'aparencia'
  | 'contas'
  | 'agentes'
  | 'privacidade'
  | 'atualizacoes'
  | 'sobre';

export const SettingsPage: React.FC = () => {
  const { settings, updater, accounts, setUpdater, setAuth, hydrateAll, pushToast } =
    useAppStore();
  const [tab, setTab] = useState<SettingsTab>('geral');

  const updateSetting = async (patch: Partial<AppSettings>) => {
    await window.pjAgents.settings.save(patch);
    await hydrateAll();
    pushToast('Configuração salva.', 'success');
  };

  const tabs: Array<[SettingsTab, string]> = [
    ['geral', 'Geral'],
    ['aparencia', 'Aparência'],
    ['contas', 'Contas'],
    ['agentes', 'Agentes'],
    ['privacidade', 'Privacidade'],
    ['atualizacoes', 'Atualizações'],
    ['sobre', 'Sobre'],
  ];

  return (
    <div className="p-6 pb-24 max-w-5xl mx-auto space-y-6 animate-page-in">
      <div>
        <h1 className="text-xl font-semibold text-white tracking-tight">Configurações</h1>
        <p className="text-[13px] text-[#7F8899]">
          Preferências locais vinculadas ao seu perfil autenticado.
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
          <>
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[13.5px] font-medium text-white">Densidade da interface</div>
                <div className="text-[12px] text-[#7F8899]">Espaçamento entre cards e listas</div>
              </div>
              <select
                value={settings.density}
                onChange={(e) =>
                  updateSetting({ density: e.target.value as AppSettings['density'] })
                }
                className="h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white outline-none"
              >
                <option value="comfortable">Confortável</option>
                <option value="compact">Compacta</option>
              </select>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <div className="text-[13.5px] font-medium text-white">Animações suaves</div>
                <div className="text-[12px] text-[#7F8899]">Transições de página e microinterações</div>
              </div>
              <input
                type="checkbox"
                checked={settings.animations}
                onChange={(e) => updateSetting({ animations: e.target.checked })}
                className="w-4 h-4 accent-white cursor-pointer"
              />
            </div>
          </>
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
              yCheatersCompany.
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
