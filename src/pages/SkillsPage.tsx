import React, { useState } from 'react';
import { Plus, Trash2, Upload, X, Sparkles } from 'lucide-react';
import { useAppStore } from '../stores/appStore';
import type { SkillDefinition } from '../../shared/types';

export const SkillsPage: React.FC = () => {
  const { skills, hydrateAll, pushToast } = useAppStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SkillDefinition | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Engenharia');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');

  const openModal = (s?: SkillDefinition) => {
    setEditing(s || null);
    setName(s?.name || '');
    setCategory(s?.category || 'Engenharia');
    setDescription(s?.description || '');
    setInstructions(s?.instructions || '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await window.pjAgents.skills.save({
      id: editing?.id,
      name: name.trim(),
      description: description.trim(),
      instructions: instructions.trim(),
      category: category.trim() || 'Geral',
      compatibleProviders: ['claude', 'chatgpt', 'gemini', 'deepseek'],
      enabled: editing?.enabled ?? true,
      isBuiltin: editing?.isBuiltin ?? false,
    });
    await hydrateAll();
    setModalOpen(false);
    pushToast('Skill salva com sucesso.', 'success');
  };

  const handleToggle = async (s: SkillDefinition) => {
    await window.pjAgents.skills.save({ ...s, enabled: !s.enabled });
    await hydrateAll();
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed.name || !parsed.instructions || typeof parsed.instructions !== 'string') {
        throw new Error('JSON inválido: campos "name" e "instructions" são obrigatórios.');
      }
      await window.pjAgents.skills.save({
        name: String(parsed.name).slice(0, 80),
        description: String(parsed.description || '').slice(0, 240),
        instructions: String(parsed.instructions).slice(0, 4000),
        category: String(parsed.category || 'Importada').slice(0, 40),
        compatibleProviders: Array.isArray(parsed.compatibleProviders)
          ? parsed.compatibleProviders.map(String)
          : [],
        enabled: true,
        isBuiltin: false,
      });
      await hydrateAll();
      pushToast(`Skill "${parsed.name}" importada após validação.`, 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Falha ao importar Skill.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="p-6 pb-24 max-w-6xl mx-auto space-y-6 animate-page-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-white tracking-tight">Biblioteca de Skills</h1>
          <p className="text-[13px] text-[#7F8899]">
            Habilidades modulares injetadas nas instruções dos agentes.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="h-8 px-3.5 rounded-full bg-[#101217] hover:bg-[#161922] border border-white/[0.08] text-[12.5px] text-[#E8EBF0] flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>Importar JSON</span>
            <input type="file" accept=".json" onChange={handleImportJson} className="hidden" />
          </label>
          <button
            onClick={() => openModal()}
            className="h-8 px-4 rounded-full bg-white text-[#090A0D] text-[12.5px] font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nova Skill</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {skills.map((s) => (
          <div
            key={s.id}
            className="rounded-2xl bg-[#101217] border border-white/[0.07] p-4 flex flex-col justify-between gap-3"
          >
            <div>
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#9AA3B5]" />
                  <h3 className="text-[14px] font-semibold text-white">{s.name}</h3>
                </div>
                <button
                  onClick={() => handleToggle(s)}
                  className={`h-5 w-9 rounded-full transition-colors p-0.5 cursor-pointer ${
                    s.enabled ? 'bg-emerald-500/80' : 'bg-white/[0.1]'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full bg-white transition-transform ${
                      s.enabled ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
              <span className="inline-block text-[10.5px] px-2 py-0.5 rounded-full bg-white/[0.05] text-[#9AA3B5] mb-2">
                {s.category}
              </span>
              <p className="text-[12.5px] text-[#8A93A4] line-clamp-2">{s.description}</p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/[0.06]">
              <button
                onClick={() => openModal(s)}
                className="h-7 px-3 rounded-full bg-white/[0.06] text-[12px] text-[#E8EBF0] cursor-pointer"
              >
                Editar
              </button>
              {!s.isBuiltin && (
                <button
                  onClick={async () => {
                    await window.pjAgents.skills.delete(s.id);
                    await hydrateAll();
                  }}
                  className="h-7 px-2.5 rounded-full hover:bg-red-500/20 text-[#8A93A4] hover:text-red-300 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg rounded-2xl bg-[#111318] border border-white/[0.1] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-semibold text-white">
                {editing ? 'Editar Skill' : 'Nova Skill'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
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
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-[12px] text-[#8A93A4] mb-1">Categoria</label>
                <input
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] text-[#8A93A4] mb-1">Descrição</label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full h-9 px-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white outline-none"
              />
            </div>

            <div>
              <label className="block text-[12px] text-[#8A93A4] mb-1">Instruções</label>
              <textarea
                required
                rows={5}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                className="w-full p-3 rounded-xl bg-[#090A0D] border border-white/[0.08] text-[13px] text-white outline-none resize-none"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-9 px-4 rounded-full bg-white/[0.06] text-[#C8CFDC] text-[12.5px] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="h-9 px-5 rounded-full bg-white text-[#090A0D] text-[12.5px] font-medium cursor-pointer"
              >
                Salvar Skill
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
