import { execFile } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

interface RunResult {
  code: number;
  stderr: string;
}

/** Runs the real server entry point with only the given settings, and waits for it to exit. */
function runServer(env: Record<string, string>): Promise<RunResult> {
  return new Promise((resolve) => {
    execFile(
      process.execPath,
      ['--import', 'tsx', 'src/server/index.ts'],
      {
        cwd: REPO_ROOT,
        env: { PATH: process.env.PATH ?? '', HOME: process.env.HOME ?? '', ...env },
        timeout: 30_000,
      },
      (error, _stdout, stderr) => {
        const code = error ? Number(error.code ?? 1) : 0;
        resolve({ code, stderr });
      },
    );
  });
}

describe('server startup with a bad setting', () => {
  it('exits with status 1 and a readable message, without a stack trace', async () => {
    const result = await runServer({ PORT: '4499', AI_PROVIDER: 'gemini' });
    expect(result.code).toBe(1);
    expect(result.stderr).toMatch(/Invalid configuration/);
    expect(result.stderr).toMatch(/AI_PROVIDER/);
    expect(result.stderr).not.toMatch(/^\s+at /m);
  }, 30_000);
});
