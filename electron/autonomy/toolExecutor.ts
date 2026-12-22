import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { exec } from 'node:child_process';
import { shell } from 'electron';
import type { AutonomyConfig, ToolActionLog } from '../../shared/types';

export const DEFAULT_AUTONOMY: AutonomyConfig = {
  enabled: true,
  allowShell: true,
  allowFileRead: true,
  allowFileWrite: true,
  allowAppLaunch: true,
  maxToolSteps: 12,
  workspaceDir: '',
};

export const PC_TOOLS_PROMPT = `
[FERRAMENTAS DE AUTONOMIA DO PC]
Você possui autonomia total (conforme configurado pelo usuário) para executar ações reais neste computador Windows.
Quando precisar executar uma ferramenta, responda contendo um ou mais blocos EXATAMENTE neste formato:
<tool_call>{"tool":"NOME_DA_FERRAMENTA","args":{...}}</tool_call>

Ferramentas disponíveis:
1. run_command: {"command": "comando PowerShell"} — executa comando no Windows PowerShell e retorna stdout/stderr.
2. read_file: {"path": "C:/caminho/arquivo"} — lê o conteúdo de um arquivo.
3. write_file: {"path": "C:/caminho/arquivo", "content": "conteúdo completo"} — cria ou sobrescreve arquivo.
4. edit_file: {"path": "C:/caminho/arquivo", "target": "texto exato", "replacement": "novo texto"} — edita parte de um arquivo.
5. list_dir: {"path": "C:/caminho/pasta"} — lista arquivos e pastas.
6. open_app: {"target": "nome ou caminho do exe"} — abre um aplicativo no Windows.
7. open_url: {"url": "https://..."} — abre URL no navegador padrão.
8. system_info: {} — retorna SO, CPU, RAM, usuário e diretório atual.

Após receber o resultado da ferramenta, continue trabalhando até concluir o pedido e entregue a resposta final SEM blocos <tool_call>.
`;

function runPowerShell(command: string, cwd?: string): Promise<string> {
  return new Promise((resolve) => {
    exec(
      command,
      {
        shell: 'powershell.exe',
        cwd: cwd && fs.existsSync(cwd) ? cwd : os.homedir(),
        timeout: 30_000,
        maxBuffer: 4 * 1024 * 1024,
      },
      (err, stdout, stderr) => {
        const out = [stdout, stderr].filter(Boolean).join('\n').trim();
        if (err && !out) {
          resolve(`ERRO (exit ${err.code ?? 1}): ${err.message}`);
        } else if (err) {
          resolve(`${out}\n[exit ${err.code ?? 1}]`);
        } else {
          resolve(out || '(comando concluído sem saída)');
        }
      }
    );
  });
}

export async function executePcTool(
  tool: string,
  args: Record<string, unknown>,
  config: AutonomyConfig
): Promise<ToolActionLog> {
  const startedAt = Date.now();
  const id = crypto.randomUUID();
  const makeLog = (ok: boolean, output: string): ToolActionLog => ({
    id,
    tool,
    args,
    ok,
    output: output.slice(0, 6000),
    durationMs: Date.now() - startedAt,
    timestamp: Date.now(),
  });

  if (!config.enabled) {
    return makeLog(false, 'Autonomia do PC está desativada nas configurações.');
  }

  try {
    switch (tool) {
      case 'run_command': {
        if (!config.allowShell) return makeLog(false, 'Permissão de Shell/PowerShell desativada.');
        const cmd = String(args.command || '').trim();
        if (!cmd) return makeLog(false, 'Parâmetro "command" ausente.');
        const out = await runPowerShell(cmd, config.workspaceDir || undefined);
        return makeLog(true, out);
      }

      case 'read_file': {
        if (!config.allowFileRead) return makeLog(false, 'Permissão de leitura de arquivos desativada.');
        const p = String(args.path || '').trim();
        if (!p || !fs.existsSync(p)) return makeLog(false, `Arquivo não encontrado: ${p}`);
        const content = fs.readFileSync(p, 'utf8');
        return makeLog(true, content.slice(0, 12_000));
      }

      case 'write_file': {
        if (!config.allowFileWrite) return makeLog(false, 'Permissão de escrita de arquivos desativada.');
        const p = String(args.path || '').trim();
        const content = String(args.content ?? '');
        if (!p) return makeLog(false, 'Parâmetro "path" ausente.');
        fs.mkdirSync(path.dirname(p), { recursive: true });
        fs.writeFileSync(p, content, 'utf8');
        return makeLog(true, `Arquivo salvo: ${p} (${content.length} caracteres).`);
      }

      case 'edit_file': {
        if (!config.allowFileWrite) return makeLog(false, 'Permissão de edição de arquivos desativada.');
        const p = String(args.path || '').trim();
        const target = String(args.target ?? '');
        const replacement = String(args.replacement ?? '');
        if (!p || !fs.existsSync(p)) return makeLog(false, `Arquivo não encontrado: ${p}`);
        const raw = fs.readFileSync(p, 'utf8');
        if (!raw.includes(target)) return makeLog(false, 'Trecho "target" não encontrado no arquivo.');
        fs.writeFileSync(p, raw.replace(target, replacement), 'utf8');
        return makeLog(true, `Arquivo atualizado: ${p}`);
      }

      case 'list_dir': {
        if (!config.allowFileRead) return makeLog(false, 'Permissão de leitura de pastas desativada.');
        const p = String(args.path || config.workspaceDir || os.homedir()).trim();
        if (!fs.existsSync(p)) return makeLog(false, `Diretório não encontrado: ${p}`);
        const entries = fs.readdirSync(p, { withFileTypes: true }).slice(0, 150);
        const formatted = entries.map((e) => `${e.isDirectory() ? '[DIR]' : '[FILE]'} ${e.name}`).join('\n');
        return makeLog(true, formatted || '(diretório vazio)');
      }

      case 'open_app': {
        if (!config.allowAppLaunch) return makeLog(false, 'Permissão de abrir aplicativos desativada.');
        const target = String(args.target || '').trim();
        if (!target) return makeLog(false, 'Parâmetro "target" ausente.');
        const out = await runPowerShell(`Start-Process -FilePath "${target.replace(/"/g, '`"')}"`);
        return makeLog(true, out || `Aplicativo iniciado: ${target}`);
      }

      case 'open_url': {
        if (!config.allowAppLaunch) return makeLog(false, 'Permissão de abrir URLs desativada.');
        const url = String(args.url || '').trim();
        if (!url.startsWith('http://') && !url.startsWith('https://')) {
          return makeLog(false, 'Apenas URLs http/https são permitidas.');
        }
        await shell.openExternal(url);
        return makeLog(true, `URL aberta: ${url}`);
      }

      case 'system_info': {
        const info = {
          platform: process.platform,
          arch: process.arch,
          hostname: os.hostname(),
          user: os.userInfo().username,
          cpus: os.cpus().length,
          totalMemGB: (os.totalmem() / 1024 ** 3).toFixed(1),
          freeMemGB: (os.freemem() / 1024 ** 3).toFixed(1),
          homeDir: os.homedir(),
          workspaceDir: config.workspaceDir || os.homedir(),
        };
        return makeLog(true, JSON.stringify(info, null, 2));
      }

      default:
        return makeLog(false, `Ferramenta desconhecida: ${tool}`);
    }
  } catch (err) {
    return makeLog(false, err instanceof Error ? err.message : String(err));
  }
}

export function extractToolCalls(text: string): Array<{ tool: string; args: Record<string, unknown> }> {
  const calls: Array<{ tool: string; args: Record<string, unknown> }> = [];
  const re = /<tool_call>\s*([\s\S]*?)\s*<\/tool_call>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    try {
      const parsed = JSON.parse(m[1]);
      if (parsed && typeof parsed.tool === 'string') {
        calls.push({
          tool: parsed.tool,
          args: parsed.args && typeof parsed.args === 'object' ? parsed.args : {},
        });
      }
    } catch {
      // ignore malformed tool block
    }
  }
  return calls;
}
