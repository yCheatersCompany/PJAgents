import React, { useEffect, useState } from 'react';
import {
  Plus,
  Send,
  Paperclip,
  Download,
  Upload,
  Trash2,
  FolderKanban,
  Loader2,
} from 'lucide-react';
import { useAppStore } from '../stores/appStore';
import type { ProjectFile, ProjectMessage } from '../../shared/types';

export const ProjectsPage: React.FC = () => {
  const { projects, agents, skills, hydrateAll, pushToast } = useAppStore();
  const [selectedId, setSelectedId] = useState<string>(projects[0]?.id || '');
  const [messages, setMessages] = useState<ProjectMessage[]>([]);
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [selectedAgentId, setSelectedAgentId] = useState<string>(agents[0]?.id || '');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [newProjName, setNewProjName] = useState('');

  const activeProject = projects.find((p) => p.id === selectedId) || projects[0] || null;

  useEffect(() => {
    if (!activeProject) {
      setMessages([]);
      setFiles([]);
      return;
    }
    setSelectedId(activeProject.id);
    Promise.all([
      window.pjAgents.projects.messages(activeProject.id),
      window.pjAgents.projects.files(activeProject.id),
    ]).then(([msgs, fls]) => {
      setMessages(msgs);
      setFiles(fls);
    });
  }, [activeProject?.id]);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjName.trim()) return;
    const created = await window.pjAgents.projects.save({
      name: newProjName.trim(),
      description: 'Workspace persistente com memória local',
      agentIds: agents.map((a) => a.id),
      skillIds: skills.filter((s) => s.enabled).map((s) => s.id),
    });
    setNewProjName('');
    await hydrateAll();
    setSelectedId(created.id);
    pushToast(`Projeto "${created.name}" criado.`, 'success');
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject || !input.trim()) return;
    const agent = agents.find((a) => a.id === (selectedAgentId || agents[0]?.id));
    if (!agent) {
      pushToast('Crie ao menos um agente para conversar no projeto.', 'error');
      return;
    }

    const text = input.trim();
    setInput('');
    setSending(true);
    try {
      const userMsg = await window.pjAgents.projects.addMessage({
        projectId: activeProject.id,
        role: 'user',
        content: text,
      });
      setMessages((prev) => [...prev, userMsg]);

      const run = await window.pjAgents.tasks.run({
        prompt: text,
        agentId: agent.id,
        projectId: activeProject.id,
        skillIds: activeProject.skillIds,
      });

      const assistantMsg = await window.pjAgents.projects.addMessage({
        projectId: activeProject.id,
        role: 'assistant',
        agentId: agent.id,
        agentName: agent.name,
        content: run.finalOutput || 'Sem resposta.',
      });
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Erro ao enviar mensagem.', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleAttachFile = async () => {
    if (!activeProject) return;
    const f = await window.pjAgents.projects.pickFile(activeProject.id);
    if (f) {
      setFiles((prev) => [f, ...prev]);
      pushToast(`Arquivo "${f.name}" vinculado ao projeto.`, 'success');
    }
  };

  return (
    <div className="h-full flex pb-16 animate-page-in">
      {/* Left project list */}
      <div className="w-64 border-r border-white/[0.06] bg-[#0B0C10] p-4 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[13px] font-semibold text-white">Projetos</h2>
          <div className="flex items-center gap-1">
            <button
              onClick={async () => {
                const ok = await window.pjAgents.backup.export();
                if (ok) pushToast('Backup exportado com sucesso.', 'success');
              }}
              title="Exportar Backup"
              className="p-1.5 rounded-lg hover:bg-white/[0.06] text-[#8A93A4] hover:text-white cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={async () => {
                const res = await window.pjAgents.backup.import();
                if (res.imported > 0) {
                  await hydrateAll();
                  pushToast(`${res.imported} item(ns) restaurado(s).`, 'success');
                }
              }}
              title="Importar Backup"
              className="p-1.5 rounded-lg hover:bg-white/[0.06] text-[#8A93A4] hover:text-white cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <form onSubmit={handleCreateProject} className="flex gap-1.5">
          <input
            value={newProjName}
            onChange={(e) => setNewProjName(e.target.value)}
            placeholder="Novo projeto..."
            className="flex-1 h-8 px-2.5 rounded-lg bg-[#090A0D] border border-white/[0.08] text-[12px] text-white outline-none"
          />
          <button
            type="submit"
            className="w-8 h-8 rounded-lg bg-white text-[#090A0D] flex items-center justify-center cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </form>

        <div className="flex-1 overflow-y-auto space-y-1">
          {projects.map((p) => (
            <div
              key={p.id}
              onClick={() => setSelectedId(p.id)}
              className={`group flex items-center justify-between px-3 py-2 rounded-xl text-[12.5px] cursor-pointer ${
                activeProject?.id === p.id
                  ? 'bg-white/[0.08] text-white'
                  : 'text-[#8A93A4] hover:bg-white/[0.04]'
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <FolderKanban className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{p.name}</span>
              </span>
              <button
                onClick={async (e) => {
                  e.stopPropagation();
                  await window.pjAgents.projects.delete(p.id);
                  await hydrateAll();
                }}
                className="opacity-0 group-hover:opacity-100 text-[#6D7688] hover:text-red-300 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Main project workspace */}
      <div className="flex-1 flex flex-col bg-[#090A0D]">
        {!activeProject ? (
          <div className="flex-1 flex items-center justify-center text-[13px] text-[#6D7688]">
            Crie ou selecione um projeto à esquerda para manter memória e conversas contínuas.
          </div>
        ) : (
          <>
            <div className="h-14 px-5 border-b border-white/[0.06] flex items-center justify-between">
              <div>
                <h1 className="text-[15px] font-semibold text-white">{activeProject.name}</h1>
                <p className="text-[11.5px] text-[#7F8899]">
                  {messages.length} mensagens · {files.length} arquivo(s)
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={selectedAgentId || agents[0]?.id || ''}
                  onChange={(e) => setSelectedAgentId(e.target.value)}
                  className="h-8 px-3 rounded-full bg-[#101217] border border-white/[0.08] text-[12px] text-white outline-none"
                >
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
                <button
                  onClick={handleAttachFile}
                  className="h-8 px-3 rounded-full bg-[#101217] hover:bg-[#161922] border border-white/[0.08] text-[12px] text-[#C8CFDC] flex items-center gap-1.5 cursor-pointer"
                >
                  <Paperclip className="w-3.5 h-3.5" />
                  <span>Anexar</span>
                </button>
              </div>
            </div>

            {files.length > 0 && (
              <div className="px-5 py-2 border-b border-white/[0.05] flex items-center gap-2 overflow-x-auto bg-[#0B0C10]">
                {files.map((f) => (
                  <span
                    key={f.id}
                    className="text-[11px] px-2.5 py-1 rounded-full bg-[#14171F] border border-white/[0.06] text-[#C8CFDC] shrink-0"
                  >
                    {f.name}
                  </span>
                ))}
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {messages.length === 0 ? (
                <div className="py-16 text-center text-[13px] text-[#6D7688]">
                  Inicie uma conversa neste projeto. Todo o histórico fica salvo no banco local.
                </div>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`max-w-3xl rounded-2xl p-4 ${
                      m.role === 'user'
                        ? 'ml-auto bg-[#171A23] border border-white/[0.08] text-white'
                        : 'bg-[#101217] border border-white/[0.06] text-[#E8EBF0]'
                    }`}
                  >
                    <div className="text-[11px] text-[#7F8899] mb-1">
                      {m.role === 'user' ? 'Você' : m.agentName || 'Agente'}
                    </div>
                    <pre className="text-[13px] whitespace-pre-wrap font-sans leading-relaxed">
                      {m.content}
                    </pre>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleSendMessage}
              className="p-4 border-t border-white/[0.06] flex items-center gap-2"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={`Conversar no projeto ${activeProject.name}...`}
                className="flex-1 h-10 px-4 rounded-full bg-[#101217] border border-white/[0.08] text-[13px] text-white placeholder-[#6D7688] outline-none focus:border-white/20"
              />
              <button
                type="submit"
                disabled={sending}
                className="h-10 px-5 rounded-full bg-white text-[#090A0D] text-[13px] font-medium flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
              >
                {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span>Enviar</span>
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
