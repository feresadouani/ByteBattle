import { Injectable } from '@nestjs/common';
import { spawn } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

const RUN_TIMEOUT_MS = 5000;
const MAX_OUTPUT = 512 * 1024; // 512 KB

export interface RunResult {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  timedOut: boolean;
  error?: string;
}

@Injectable()
export class CodeRunnerService {
  /**
   * Execute user code with optional stdin. Supports javascript and python.
   */
  async run(language: string, code: string, stdin?: string): Promise<RunResult> {
    const lang = (language || 'javascript').toLowerCase();
    if (lang === 'javascript' || lang === 'js' || lang === 'node') {
      return this.runJavaScript(code, stdin);
    }
    if (lang === 'python' || lang === 'py') {
      return this.runPython(code, stdin);
    }
    return {
      stdout: '',
      stderr: '',
      exitCode: null,
      timedOut: false,
      error: `Language "${language}" is not supported for run. Use JavaScript or Python.`,
    };
  }

  private runJavaScript(code: string, stdin?: string): Promise<RunResult> {
    return new Promise((resolve) => {
      const child = spawn('node', ['-e', code], {
        stdio: ['pipe', 'pipe', 'pipe'],
        shell: false,
      });

      let stdout = '';
      let stderr = '';
      const timeout = setTimeout(() => {
        child.kill('SIGKILL');
        resolve({
          stdout: stdout.slice(0, MAX_OUTPUT),
          stderr: stderr.slice(0, MAX_OUTPUT) + '\n(Execution timed out after 5s)',
          exitCode: null,
          timedOut: true,
        });
      }, RUN_TIMEOUT_MS);

      child.stdout?.on('data', (chunk: Buffer) => {
        stdout += chunk.toString();
        if (stdout.length > MAX_OUTPUT) child.kill('SIGKILL');
      });
      child.stderr?.on('data', (chunk: Buffer) => {
        stderr += chunk.toString();
        if (stderr.length > MAX_OUTPUT) child.kill('SIGKILL');
      });
      child.on('error', (err) => {
        clearTimeout(timeout);
        resolve({
          stdout,
          stderr,
          exitCode: null,
          timedOut: false,
          error: err.message,
        });
      });
      child.on('close', (code, signal) => {
        clearTimeout(timeout);
        resolve({
          stdout: stdout.slice(0, MAX_OUTPUT),
          stderr: stderr.slice(0, MAX_OUTPUT),
          exitCode: code,
          timedOut: signal === 'SIGKILL',
        });
      });

      if (stdin != null && stdin !== '') {
        child.stdin?.write(stdin, () => child.stdin?.end());
      } else {
        child.stdin?.end();
      }
    });
  }

  private runPython(code: string, stdin?: string): Promise<RunResult> {
    const tmpDir = os.tmpdir();
    const tmpFile = path.join(tmpDir, `run_${Date.now()}_${Math.random().toString(36).slice(2)}.py`);
    return new Promise((resolve) => {
      try {
        fs.writeFileSync(tmpFile, code, 'utf8');
      } catch (err) {
        resolve({
          stdout: '',
          stderr: '',
          exitCode: null,
          timedOut: false,
          error: (err as Error).message,
        });
        return;
      }

      const pyCmd = process.platform === 'win32' ? 'python' : 'python3';
      const child = spawn(pyCmd, [tmpFile], {
        stdio: ['pipe', 'pipe', 'pipe'],
        shell: false,
      }).on('spawn', () => {
        try { fs.unlinkSync(tmpFile); } catch { /* ignore */ }
      });

      let stdout = '';
      let stderr = '';
      const timeout = setTimeout(() => {
        child.kill('SIGKILL');
        try { fs.unlinkSync(tmpFile); } catch { /* ignore */ }
        resolve({
          stdout: stdout.slice(0, MAX_OUTPUT),
          stderr: stderr.slice(0, MAX_OUTPUT) + '\n(Execution timed out after 5s)',
          exitCode: null,
          timedOut: true,
        });
      }, RUN_TIMEOUT_MS);

      child.stdout?.on('data', (chunk: Buffer) => {
        stdout += chunk.toString();
        if (stdout.length > MAX_OUTPUT) child.kill('SIGKILL');
      });
      child.stderr?.on('data', (chunk: Buffer) => {
        stderr += chunk.toString();
        if (stderr.length > MAX_OUTPUT) child.kill('SIGKILL');
      });
      child.on('error', (err) => {
        clearTimeout(timeout);
        try { fs.unlinkSync(tmpFile); } catch { /* ignore */ }
        resolve({
          stdout,
          stderr,
          exitCode: null,
          timedOut: false,
          error: err.message,
        });
      });
      child.on('close', (code, signal) => {
        clearTimeout(timeout);
        try { fs.unlinkSync(tmpFile); } catch { /* ignore */ }
        resolve({
          stdout: stdout.slice(0, MAX_OUTPUT),
          stderr: stderr.slice(0, MAX_OUTPUT),
          exitCode: code,
          timedOut: signal === 'SIGKILL',
        });
      });

      if (stdin != null && stdin !== '') {
        child.stdin?.write(stdin, () => child.stdin?.end());
      } else {
        child.stdin?.end();
      }
    });
  }
}
