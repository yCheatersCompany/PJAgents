import React from 'react';
import { Loader2, ShieldCheck, ExternalLink, AlertCircle } from 'lucide-react';
import { useAppStore } from '../stores/appStore';

export const DiscordLoginGate: React.FC = () => {
  const { auth, setAuth } = useAppStore();

  const handleLogin = async () => {
    const next = await window.pjAgents.auth.login();
    setAuth(next);
  };

  return (
    <div className="flex-1 radial-canvas flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl bg-[#101217]/90 border border-white/[0.08] p-8 shadow-[0_24px_80px_rgba(0,0,0,0.65)]">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-white/[0.07] border border-white/[0.1] flex items-center justify-center">
            <span className="text-sm font-bold text-white">PJ</span>
          </div>
          <div>
            <h1 className="text-[17px] font-semibold text-white tracking-tight">
              Entrar no PJ AGENTS
            </h1>
            <p className="text-[12.5px] text-[#7F8899]">
              Autenticação via Discord OAuth2 (Hydrogen)
            </p>
          </div>
        </div>

        <p className="text-[13px] text-[#9AA3B5] leading-relaxed mb-6">
          Vincule sua conta Discord para carregar seu escritório, projetos, agentes e sessões
          protegidas localmente via criptografia do Windows.
        </p>

        {auth.status === 'error' && auth.error && (
          <div className="mb-5 p-3 rounded-xl bg-red-500/10 border border-red-500/25 flex items-start gap-2.5 text-[12.5px] text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{auth.error}</span>
          </div>
        )}

        <button
          onClick={handleLogin}
          disabled={auth.status === 'waiting_browser'}
          className="w-full h-10 rounded-full bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-70 text-white text-[13px] font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          {auth.status === 'waiting_browser' ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Aguardando autorização no navegador...</span>
            </>
          ) : (
            <>
              <ExternalLink className="w-4 h-4" />
              <span>Entrar com Discord</span>
            </>
          )}
        </button>

        <div className="mt-5 pt-4 border-t border-white/[0.06] flex items-center gap-2 text-[11.5px] text-[#6D7688]">
          <ShieldCheck className="w-4 h-4 text-emerald-400/80 shrink-0" />
          <span>
            Fluxo oficial OAuth2 sem exposição de segredos locais. Sessão protegida por DPAPI.
          </span>
        </div>
      </div>
    </div>
  );
};
