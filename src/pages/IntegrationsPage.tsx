import React from 'react';
import { ShieldCheck, Globe, KeyRound, LogOut } from 'lucide-react';
import { useAppStore } from '../stores/appStore';

export const IntegrationsPage: React.FC = () => {
  const { auth, accounts, providers, setPage, setAuth, pushToast } = useAppStore();

  const apiAccounts = accounts.filter((a) => a.authMethod === 'api');
  const browserAccounts = accounts.filter((a) => a.authMethod === 'browser');

  return (
    <div className="p-6 pb-24 max-w-5xl mx-auto space-y-6 animate-page-in">
      <div>
        <h1 className="text-xl font-semibold text-white tracking-tight">Integrações e Adaptadores</h1>
        <p className="text-[13px] text-[#7F8899]">
          Arquitetura modular de provedores, autenticação Discord e isolamento de sessões.
        </p>
      </div>

      {/* Discord OAuth2 Status */}
      <div className="rounded-2xl bg-[#101217] border border-white/[0.07] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          {auth.session?.avatarUrl ? (
            <img
              src={auth.session.avatarUrl}
              alt={auth.session.username}
              className="w-11 h-11 rounded-full border border-white/10"
            />
          ) : (
            <div className="w-11 h-11 rounded-full bg-[#5865F2]/20 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-[#5865F2]" />
            </div>
          )}
          <div>
            <h2 className="text-[14px] font-semibold text-white">
              Discord OAuth2 — {auth.session?.username || 'Não conectado'}
            </h2>
            <p className="text-[12px] text-[#7F8899]">
              ID: {auth.session?.userId || '—'} · Integração HydrogenV2 ativa com DPAPI
            </p>
          </div>
        </div>
        <button
          onClick={async () => {
            const next = await window.pjAgents.auth.logout();
            setAuth(next);
            pushToast('Sessão Discord encerrada.', 'info');
          }}
          className="h-8 px-4 rounded-full bg-red-500/15 hover:bg-red-500/25 border border-red-500/25 text-red-300 text-[12px] font-medium flex items-center gap-1.5 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Encerrar sessão</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-[#101217] border border-white/[0.07] p-5 space-y-3">
          <div className="flex items-center gap-2 text-white font-medium text-[14px]">
            <KeyRound className="w-4 h-4 text-emerald-400" />
            <span>Adaptadores via API ({apiAccounts.length})</span>
          </div>
          <p className="text-[12.5px] text-[#8A93A4]">
            Suporte nativo a OpenAI-compatible, Anthropic Messages e Google Gemini REST APIs, com
            chaves cifradas em `safeStorage`.
          </p>
          <button
            onClick={() => setPage('agents')}
            className="h-8 px-4 rounded-full bg-white/[0.07] hover:bg-white/[0.12] text-[12px] text-white cursor-pointer"
          >
            Gerenciar chaves de API
          </button>
        </div>

        <div className="rounded-2xl bg-[#101217] border border-white/[0.07] p-5 space-y-3">
          <div className="flex items-center gap-2 text-white font-medium text-[14px]">
            <Globe className="w-4 h-4 text-blue-400" />
            <span>Adaptadores via Navegador ({browserAccounts.length})</span>
          </div>
          <p className="text-[12.5px] text-[#8A93A4]">
            {providers.length} provedores suportados com partições persistentes isoladas (`persist:`)
            e sandbox estrito sem acesso local.
          </p>
          <button
            onClick={() => setPage('browser')}
            className="h-8 px-4 rounded-full bg-white/[0.07] hover:bg-white/[0.12] text-[12px] text-white cursor-pointer"
          >
            Abrir Navegador Multi-IA
          </button>
        </div>
      </div>
    </div>
  );
};
