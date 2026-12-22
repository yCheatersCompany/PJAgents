import crypto from 'node:crypto';
import type { BrowserWindow } from 'electron';
import type {
  AgentDefinition,
  TaskRun,
  TaskStepResult,
  TeamDefinition,
  TeamStrategy,
} from '../../shared/types';
import {
  listAgents,
  listProjectMessages,
  listProviderAccounts,
  listSkills,
  listTeams,
  saveTaskRun,
} from '../database/db';
import { executeProviderCompletion } from '../providers/adapter';

const activeControllers = new Map<string, AbortController>();

function buildSkillContext(skillIds?: string[]): string {
  const allSkills = listSkills().filter((s) => s.enabled);
  const selected =
    skillIds && skillIds.length > 0
      ? allSkills.filter((s) => skillIds.includes(s.id))
      : [];
  if (selected.length === 0) return '';
  return (
    '\n\n[SKILLS ATIVAS]\n' +
    selected.map((s) => `- ${s.name}: ${s.instructions}`).join('\n')
  );
}

function buildProjectContext(projectId?: string): string {
  if (!projectId) return '';
  const history = listProjectMessages(projectId).slice(-8);
  if (history.length === 0) return '';
  return (
    '\n\n[CONTEXTO RECENTE DO PROJETO]\n' +
    history
      .map((m) => `${m.role === 'user' ? 'Usuário' : m.agentName || 'Agente'}: ${m.content}`)
      .join('\n')
  );
}

async function runAgentStep(
  agent: AgentDefinition,
  input: string,
  role: TaskStepResult['role'],
  extraSystem: string,
  signal: AbortSignal
): Promise<TaskStepResult> {
  const startedAt = Date.now();
  const accounts = listProviderAccounts();
  const account = accounts.find((a) => a.id === agent.accountId);

  if (!account) {
    return {
      id: crypto.randomUUID(),
      agentId: agent.id,
      agentName: agent.name,
      providerId: agent.providerId,
      model: agent.model,
      role,
      status: 'failed',
      input,
      output: '',
      error: `Nenhuma conta conectada vinculada ao agente "${agent.name}".`,
      startedAt,
      finishedAt: Date.now(),
      durationMs: Date.now() - startedAt,
    };
  }

  try {
    const res = await executeProviderCompletion({
      account,
      model: agent.model || account.model,
      systemPrompt: `${agent.systemPrompt}${extraSystem}`.trim(),
      userPrompt: input,
      temperature: agent.temperature,
      maxTokens: agent.maxTokens,
      signal,
    });
    const finishedAt = Date.now();
    return {
      id: crypto.randomUUID(),
      agentId: agent.id,
      agentName: agent.name,
      providerId: agent.providerId,
      model: res.model,
      role,
      status: 'completed',
      input,
      output: res.content,
      startedAt,
      finishedAt,
      durationMs: finishedAt - startedAt,
    };
  } catch (err) {
    const finishedAt = Date.now();
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.startsWith('MANUAL_BROWSER_REQUIRED:')) {
      return {
        id: crypto.randomUUID(),
        agentId: agent.id,
        agentName: agent.name,
        providerId: agent.providerId,
        model: agent.model,
        role,
        status: 'manual_required',
        input,
        output: `Este agente utiliza sessão manual no navegador (${agent.providerId}). Abra a aba dedicada no Navegador Multi-IA para concluir esta etapa.`,
        error: msg,
        startedAt,
        finishedAt,
        durationMs: finishedAt - startedAt,
      };
    }
    return {
      id: crypto.randomUUID(),
      agentId: agent.id,
      agentName: agent.name,
      providerId: agent.providerId,
      model: agent.model,
      role,
      status: signal.aborted ? 'cancelled' : 'failed',
      input,
      output: '',
      error: msg,
      startedAt,
      finishedAt,
      durationMs: finishedAt - startedAt,
    };
  }
}

export function cancelTaskRun(runId: string): boolean {
  const ctrl = activeControllers.get(runId);
  if (!ctrl) return false;
  ctrl.abort();
  activeControllers.delete(runId);
  return true;
}

export async function executeTaskRun(
  win: BrowserWindow | null,
  params: {
    prompt: string;
    agentId?: string;
    teamId?: string;
    projectId?: string;
    skillIds?: string[];
    strategyOverride?: TeamStrategy;
  }
): Promise<TaskRun> {
  const runId = crypto.randomUUID();
  const controller = new AbortController();
  activeControllers.set(runId, controller);

  const allAgents = listAgents();
  const team: TeamDefinition | undefined = params.teamId
    ? listTeams().find((t) => t.id === params.teamId)
    : undefined;

  const strategy: TeamStrategy =
    params.strategyOverride || team?.strategy || 'individual';

  const run: TaskRun = {
    id: runId,
    projectId: params.projectId,
    teamId: params.teamId,
    agentId: params.agentId,
    strategy,
    prompt: params.prompt,
    status: 'running',
    steps: [],
    finalOutput: '',
    createdAt: Date.now(),
  };

  const emit = () => {
    saveTaskRun(run);
    win?.webContents.send('task:progress', { ...run });
  };

  const extraSystem =
    buildSkillContext(params.skillIds) + buildProjectContext(params.projectId);

  try {
    emit();

    let targetAgents: AgentDefinition[] = [];
    if (team) {
      targetAgents = team.memberAgentIds
        .map((id) => allAgents.find((a) => a.id === id))
        .filter((a): a is AgentDefinition => Boolean(a));
    } else if (params.agentId) {
      const found = allAgents.find((a) => a.id === params.agentId);
      if (found) targetAgents = [found];
    }

    if (targetAgents.length === 0) {
      throw new Error('Nenhum agente válido selecionado para esta tarefa.');
    }

    if (strategy === 'individual' || targetAgents.length === 1) {
      const step = await runAgentStep(
        targetAgents[0],
        params.prompt,
        'participant',
        extraSystem,
        controller.signal
      );
      run.steps.push(step);
      run.finalOutput = step.output || step.error || '';
      run.status = step.status;
    } else if (strategy === 'parallel' || strategy === 'compare') {
      const results = await Promise.all(
        targetAgents.map((ag) =>
          runAgentStep(ag, params.prompt, 'participant', extraSystem, controller.signal)
        )
      );
      run.steps.push(...results);
      run.finalOutput = results
        .map((r) => `### ${r.agentName} (${r.model})\n${r.output || r.error || ''}`)
        .join('\n\n---\n\n');
      run.status = results.some((r) => r.status === 'completed') ? 'completed' : 'failed';
    } else if (strategy === 'sequential') {
      let currentInput = params.prompt;
      for (const ag of targetAgents) {
        if (controller.signal.aborted) break;
        const step = await runAgentStep(
          ag,
          currentInput,
          'worker',
          extraSystem,
          controller.signal
        );
        run.steps.push(step);
        emit();
        if (step.status !== 'completed') {
          run.status = step.status;
          break;
        }
        currentInput = `Tarefa original:\n${params.prompt}\n\nResultado da etapa anterior (${ag.name}):\n${step.output}\n\nContinue e refine a entrega.`;
        run.finalOutput = step.output;
      }
      if (run.status === 'running') run.status = 'completed';
    } else if (strategy === 'review') {
      const reviewer =
        (team?.reviewerAgentId && allAgents.find((a) => a.id === team.reviewerAgentId)) ||
        targetAgents[targetAgents.length - 1];
      const workers = targetAgents.filter((a) => a.id !== reviewer.id);
      const activeWorkers = workers.length > 0 ? workers : [targetAgents[0]];

      const workerResults = await Promise.all(
        activeWorkers.map((ag) =>
          runAgentStep(ag, params.prompt, 'worker', extraSystem, controller.signal)
        )
      );
      run.steps.push(...workerResults);
      emit();

      if (!controller.signal.aborted) {
        const reviewPrompt =
          `Tarefa original:\n${params.prompt}\n\nRespostas dos agentes:\n` +
          workerResults
            .map((r) => `[${r.agentName}]:\n${r.output || r.error || ''}`)
            .join('\n\n') +
          '\n\nRevise, aponte inconsistências e produza a resposta final consolidada.';
        const reviewStep = await runAgentStep(
          reviewer,
          reviewPrompt,
          'reviewer',
          extraSystem,
          controller.signal
        );
        run.steps.push(reviewStep);
        run.finalOutput = reviewStep.output || reviewStep.error || '';
        run.status = reviewStep.status;
      }
    }
  } catch (err) {
    run.status = controller.signal.aborted ? 'cancelled' : 'failed';
    run.finalOutput = err instanceof Error ? err.message : String(err);
  } finally {
    run.finishedAt = Date.now();
    run.durationMs = run.finishedAt - run.createdAt;
    activeControllers.delete(runId);
    emit();
  }

  return run;
}
