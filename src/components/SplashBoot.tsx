import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, WifiOff } from 'lucide-react';
import { useAppStore } from '../stores/appStore';

export const SplashBoot: React.FC = () => {
  const { updater, setUpdater, setBootDone } = useAppStore();
  const [progress, setProgress] = useState(12);
  const [statusText, setStatusText] = useState('Inicializando PJ AGENTS...');
  const [showUpdatePrompt, setShowUpdatePrompt] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      setStatusText('Inicializando PJ AGENTS...');
      setProgress(20);
      await new Promise((r) => setTimeout(r, 300));
      if (cancelled) return;

      setStatusText('Verificando atualizações...');
      setProgress(45);
      const state = await window.pjAgents.updater.check().catch(() => ({
        status: 'offline' as const,
        currentVersion: '1.0.0',
      }));
      if (cancelled) return;
      setUpdater(state);

      if (state.status === 'available') {
        setShowUpdatePrompt(true);
        setStatusText(`Nova versão v${state.availableVersion} disponível`);
        setProgress(65);
        return;
      }

      if (state.status === 'offline') {
        setStatusText('Sem internet — iniciando versão instalada...');
      } else {
        setStatusText('Verificando integridade dos arquivos...');
      }
      setProgress(75);
      await new Promise((r) => setTimeout(r, 280));
      if (cancelled) return;

      setStatusText('Preparando seu escritório...');
      setProgress(92);
      await new Promise((r) => setTimeout(r, 240));
      if (cancelled) return;

      setStatusText('Inicialização concluída.');
      setProgress(100);
      await new Promise((r) => setTimeout(r, 180));
      if (!cancelled) setBootDone(true);
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [setBootDone, setUpdater]);

  return (
    <div className="h-screen w-screen radial-canvas flex flex-col items-center justify-center p-6 select-none">
      <div className="w-full max-w-sm flex flex-col items-center text-center">
        <div className="w-14 h-14 rounded-2xl bg-[#111318] border border-white/[0.1] shadow-[0_0_40px_rgba(255,255,255,0.04)] flex items-center justify-center mb-6">
          <span className="text-lg font-bold tracking-tight text-white">PJ</span>
        </div>

        <h1 className="text-[18px] font-semibold tracking-[0.14em] text-white mb-1.5">
          PJ AGENTS
        </h1>
        <p className="text-[12.5px] text-[#7F8899] mb-7 flex items-center gap-1.5">
          {updater.status === 'offline' && <WifiOff className="w-3.5 h-3.5 text-amber-400" />}
          <span>{statusText}</span>
        </p>

        <div className="w-full h-1 rounded-full bg-white/[0.06] overflow-hidden mb-5">
          <div
            className="h-full bg-white/80 rounded-full transition-all duration-300 ease-out"
            style={{ width: `${updater.status === 'downloading' ? updater.progress ?? progress : progress}%` }}
          />
        </div>

        {showUpdatePrompt && (
          <div className="w-full rounded-2xl bg-[#111318] border border-white/[0.08] p-4 text-left space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-white">
                Atualização v{updater.availableVersion}
              </span>
              <span className="text-[11px] text-[#7F8899]">Canal estável</span>
            </div>
            {updater.releaseNotes && (
              <p className="text-[12px] text-[#9AA3B5] line-clamp-3 whitespace-pre-wrap">
                {updater.releaseNotes}
              </p>
            )}
            <div className="flex items-center gap-2 pt-1">
              {updater.status === 'downloaded' ? (
                <button
                  onClick={() => window.pjAgents.updater.install()}
                  className="flex-1 h-8 rounded-full bg-white text-[#090A0D] text-[12px] font-medium flex items-center justify-center gap-1.5 hover:bg-white/90 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Reiniciar e instalar
                </button>
              ) : (
                <button
                  onClick={() => window.pjAgents.updater.download()}
                  disabled={updater.status === 'downloading'}
                  className="flex-1 h-8 rounded-full bg-white text-[#090A0D] text-[12px] font-medium flex items-center justify-center gap-1.5 hover:bg-white/90 disabled:opacity-60 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  {updater.status === 'downloading'
                    ? `Baixando ${updater.progress ?? 0}%`
                    : 'Baixar atualização'}
                </button>
              )}
              <button
                onClick={() => setBootDone(true)}
                className="h-8 px-3.5 rounded-full bg-white/[0.06] hover:bg-white/[0.1] text-[#C8CFDC] text-[12px] cursor-pointer"
              >
                Depois
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
