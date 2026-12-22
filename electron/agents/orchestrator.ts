import crypto from 'node:crypto';
import type { BrowserWindow } from 'electron';
import type {
  AgentDefinition,
  AutonomyConfig,
  TaskRun,
  TaskStepResult,
  TeamDefinition,
  TeamStrategy,
  ToolActionLog,
} from '../../shared/types';
import {
  getSettings,
  getTokenTelemetry,
  listAgents,
  listProjectMessages,
  listProviderAccounts,
  listSkills,
  listTeams,
  saveTaskRun,
} from '../database/db';
import { executeProviderCompletion } from '../providers/adapter';
import {
  DEFAULT_AUTONOMY,
  executePcTool,
  extractToolCalls,
  PC_TOOLS_PROMPT,
} from '../autonomy/toolExecutor';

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
  signal: AbortSignal,
  projectId?: string,
  reason?: string,
  autonomy?: AutonomyConfig,
  allowTools = true
): Promise<TaskStepResult> {
  const startedAt = Date.now();
  const accounts = listProviderAccounts();
  const account = accounts.find((a) => a.id === agent.accountId);
  const autoCfg = autonomy || DEFAULT_AUTONOMY;
  const useTools = Boolean(allowTools && autoCfg.enabled);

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
      reason,
      error: `Nenhuma conta conectada vinculada ao agente "${agent.name}".`,
      startedAt,
      finishedAt: Date.now(),
      durationMs: Date.now() - startedAt,
    };
  }

  try {
    const toolLogs: ToolActionLog[] = [];
    let currentPrompt = input;
    let finalContent = '';
    let finalModel = agent.model || account.model;
    let totalPromptTokens = 0;
    let totalCompletionTokens = 0;
    const maxSteps = useTools ? Math.max(1, Math.min(20, autoCfg.maxToolSteps || 12)) : 1;
    const fullSystem = `${agent.systemPrompt}${extraSystem}${useTools ? `\n\n${PC_TOOLS_PROMPT}` : ''}`.trim();

    for (let iter = 0; iter < maxSteps; iter++) {
      if (signal.aborted) break;
      const res = await executeProviderCompletion({
        account,
        model: agent.model || account.model,
        systemPrompt: fullSystem,
        userPrompt: currentPrompt,
        agentId: agent.id,
        projectId,
        temperature: agent.temperature,
        maxTokens: agent.maxTokens,
        signal,
      });
      finalModel = res.model;
      totalPromptTokens += res.promptTokens;
      totalCompletionTokens += res.completionTokens;

      const calls = useTools ? extractToolCalls(res.content) : [];
      if (calls.length === 0) {
        finalContent = res.content.replace(/<tool_call>[\s\S]*?<\/tool_call>/g, '').trim();
        break;
      }

      const resultsText: string[] = [];
      for (const call of calls) {
        if (signal.aborted) break;
        const log = await executePcTool(call.tool, call.args, autoCfg);
        toolLogs.push(log);
        resultsText.push(
          `[RESULTADO ${call.tool} | ok=${log.ok}]:\n${log.output}`
        );
      }

      finalContent = res.content.replace(/<tool_call>[\s\S]*?<\/tool_call>/g, '').trim();
      currentPrompt =
        `Tarefa original:\n${input}\n\n` +
        `Resultados das ferramentas executadas no PC:\n${resultsText.join('\n\n')}\n\n` +
        `Se ainda precisar executar mais ações no PC, emita novos blocos <tool_call>. Caso contrário, responda de forma final e clara SEM blocos <tool_call>.`;
    }

    const finishedAt = Date.now();
    return {
      id: crypto.randomUUID(),
      agentId: agent.id,
      agentName: agent.name,
      providerId: agent.providerId,
      model: finalModel,
      role,
      status: signal.aborted ? 'cancelled' : 'completed',
      input,
      output: finalContent || (toolLogs.length > 0 ? 'Ações no PC concluídas com sucesso.' : ''),
      reason,
      toolLogs: toolLogs.length > 0 ? toolLogs : undefined,
      promptTokens: totalPromptTokens,
      completionTokens: totalCompletionTokens,
      totalTokens: totalPromptTokens + totalCompletionTokens,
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
        reason,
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
      reason,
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

interface ChiefAssignment {
  agentId: string;
  subtask: string;
  reason: string;
}

function parseChiefPlan(
  rawText: string,
  candidates: AgentDefinition[]
): ChiefAssignment[] {
  try {
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]) as { assignments?: ChiefAssignment[] };
      if (Array.isArray(parsed.assignments) && parsed.assignments.length > 0) {
        const valid = parsed.assignments
          .filter(
            (a) =>
              a &&
              typeof a.subtask === 'string' &&
              candidates.some((c) => c.id === a.agentId)
          )
          .map((a) => ({
            agentId: a.agentId,
            subtask: a.subtask,
            reason: a.reason || 'Selecionado pela IA Chefe por especialidade e tokens.',
          }));
        if (valid.length > 0) return valid;
      }
    }
  } catch {
    // Fallback below
  }

  return candidates.map((c) => ({
    agentId: c.id,
    subtask: `Atue na sua especialidade (${c.specialty}) para contribuir com este projeto.`,
    reason: 'Delegação automática simultânea por especialidade.',
  }));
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
  const accounts = listProviderAccounts();
  const settings = getSettings();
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
    totalTokens: 0,
    createdAt: Date.now(),
  };

  const emit = () => {
    run.totalTokens = run.steps.reduce((acc, s) => acc + (s.totalTokens || 0), 0);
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
    } else if (strategy === 'chief_auto') {
      targetAgents = allAgents;
    } else if (params.agentId) {
      const found = allAgents.find((a) => a.id === params.agentId);
      if (found) targetAgents = [found];
    }

    if (targetAgents.length === 0) {
      throw new Error('Nenhum agente válido selecionado para esta tarefa.');
    }

    if (strategy === 'chief_auto') {
      // Pick the Chief AI agent (settings.chiefAgentId > team.leadAgentId > first API-connected agent)
      const chiefAgent =
        allAgents.find((a) => a.id === settings.chiefAgentId) ||
        (team?.leadAgentId ? allAgents.find((a) => a.id === team.leadAgentId) : undefined) ||
        targetAgents.find((a) => {
          const acc = accounts.find((x) => x.id === a.accountId);
          return acc && acc.authMethod === 'api';
        }) ||
        targetAgents[0];

      const telemetry = getTokenTelemetry();
      const workerPool = targetAgents.filter((a) => {
        const acc = accounts.find((x) => x.id === a.accountId);
        return Boolean(acc);
      });

      const rosterSummary = workerPool.map((a) => {
        const stat = telemetry.byProvider.find((p) => p.providerId === a.providerId);
        const acc = accounts.find((x) => x.id === a.accountId);
        return {
          agentId: a.id,
          name: a.name,
          provider: a.providerId,
          model: a.model,
          specialty: a.specialty,
          mode: acc?.authMethod || 'api',
          availableTokensToday: stat?.availableToday ?? 0,
          utilizationPct: stat?.utilizationPct ?? 0,
        };
      });

      const planningPrompt =
        `Você é a IA Chefe do PJ AGENTS. Analise o pedido do usuário e distribua subtarefas simultâneas entre os agentes disponíveis considerando: (1) qualidade/especialidade de cada IA e (2) tokens disponíveis hoje (evite agentes saturados acima de 90%).\n\n` +
        `Agentes disponíveis (JSON):\n${JSON.stringify(rosterSummary, null, 2)}\n\n` +
        `Projeto / Pedido:\n${params.prompt}\n\n` +
        `Responda EXCLUSIVAMENTE com um JSON válido no formato:\n` +
        `{"assignments":[{"agentId":"...","subtask":"instrução objetiva","reason":"por que esta IA foi escolhida"}]}`;

      const planStep = await runAgentStep(
        chiefAgent,
        planningPrompt,
        'chief',
        extraSystem,
        controller.signal,
        params.projectId,
        'Planejamento inteligente e distribuição por especialidade + disponibilidade de tokens',
        settings.autonomy,
        false
      );
      run.steps.push(planStep);
      emit();

      if (!controller.signal.aborted) {
        const assignments = parseChiefPlan(planStep.output, workerPool);

        // Execute ALL delegated subtasks simultaneously on the same project!
        const workerResults = await Promise.all(
          assignments.map((asgn) => {
            const ag = workerPool.find((x) => x.id === asgn.agentId)!;
            const fullInput = `Projeto principal:\n${params.prompt}\n\nSua subtarefa delegada pela IA Chefe:\n${asgn.subtask}`;
            return runAgentStep(
              ag,
              fullInput,
              'worker',
              extraSystem,
              controller.signal,
              params.projectId,
              asgn.reason,
              settings.autonomy,
              true
            );
          })
        );
        run.steps.push(...workerResults);
        emit();

        if (!controller.signal.aborted) {
          const synthPrompt =
            `Você é a IA Chefe consolidando o trabalho simultâneo da sua equipe para o projeto:\n${params.prompt}\n\n` +
            `Entregas da equipe:\n` +
            workerResults
              .map(
                (r) =>
                  `### ${r.agentName} (${r.providerId} · ${r.model})\nMotivo: ${r.reason || '-'}\n${r.output || r.error || ''}`
              )
              .join('\n\n---\n\n') +
            `\n\nIntegre tudo em uma entrega final coesa, clara e pronta para uso.`;

          const synthStep = await runAgentStep(
            chiefAgent,
            synthPrompt,
            'chief',
            extraSystem,
            controller.signal,
            params.projectId,
            'Síntese final executiva da IA Chefe',
            settings.autonomy,
            true
          );
          run.steps.push(synthStep);
          run.finalOutput = synthStep.output || synthStep.error || '';
          run.status = synthStep.status === 'completed' ? 'completed' : 'failed';
        }
      }
    } else if (strategy === 'individual' || targetAgents.length === 1) {
      const step = await runAgentStep(
        targetAgents[0],
        params.prompt,
        'participant',
        extraSystem,
        controller.signal,
        params.projectId
      );
      run.steps.push(step);
      run.finalOutput = step.output || step.error || '';
      run.status = step.status;
    } else if (strategy === 'parallel' || strategy === 'compare') {
      const results = await Promise.all(
        targetAgents.map((ag) =>
          runAgentStep(
            ag,
            params.prompt,
            'participant',
            extraSystem,
            controller.signal,
            params.projectId
          )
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
          controller.signal,
          params.projectId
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
          runAgentStep(
            ag,
            params.prompt,
            'worker',
            extraSystem,
            controller.signal,
            params.projectId
          )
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
          controller.signal,
          params.projectId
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
