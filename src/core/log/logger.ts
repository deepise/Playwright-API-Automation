/**
 * File logger for debugging runs. Every line:
 *
 *   21-12-2026 14:05 [worker-2] INFO  ApiClient : POST https://.../api/v1/x -> 201 (184 ms) [role sales-head] (api-client.ts:171)
 *   {date:dd-MM-yyyy HH:mm} [{thread}] {level} {class} : {message} ({file:line})
 *
 * Files, in LOG_DIR (default logs/ at the project root):
 *   local  Execution-<dd-MM-yyyy>.log, one per day: every run of the day is appended to it.
 *   CI     one file per run: Execution-<dd-MM-yyyy>_run-<CI run id>.log (or _<HH-mm-ss> without an id),
 *          shared by all processes of the run (the name is fixed once and passed to the workers).
 * thread = the Playwright worker (worker-<index>) or main (runner, reporters, scripts).
 * Messages are redacted (src/core/log/redact.ts) before they are written; logging never fails a run.
 * Settings: LOG_LEVEL (DEBUG | INFO | WARN | ERROR, default DEBUG), LOG_ENABLED (default true),
 * LOG_DIR, LOG_RETENTION_DAYS (local files older than this are deleted, default 30; 0 = keep),
 * LOG_BODY_MAX (characters of a request/response body, default 4000). Generic.
 */
import fs from 'node:fs';
import path from 'node:path';
import { redact } from './redact';

export type LogLevel = 'DEBUG' | 'INFO' | 'WARN' | 'ERROR';
const ORDER: Record<LogLevel, number> = { DEBUG: 10, INFO: 20, WARN: 30, ERROR: 40 };
const ROOT = path.resolve(__dirname, '..', '..', '..');
const CI_MARKERS = ['CI', 'GITHUB_ACTIONS', 'GITLAB_CI', 'TF_BUILD', 'JENKINS_URL', 'BUILDKITE', 'CIRCLECI', 'TEAMCITY_VERSION', 'BITBUCKET_BUILD_NUMBER', 'CODEBUILD_BUILD_ID'];

const pad = (n: number, w = 2) => String(n).padStart(w, '0');
const day = (d: Date) => `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
const stamp = (d: Date) => `${day(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;

const isCi = () => CI_MARKERS.some((k) => {
  const v = process.env[k];
  return v !== undefined && v !== '' && v.toLowerCase() !== 'false' && v !== '0';
});
const ciRunId = () => {
  const e = process.env;
  if (e.GITHUB_RUN_ID) return `${e.GITHUB_RUN_ID}${e.GITHUB_RUN_ATTEMPT && e.GITHUB_RUN_ATTEMPT !== '1' ? `-${e.GITHUB_RUN_ATTEMPT}` : ''}`;
  return e.CI_PIPELINE_ID ?? e.BUILD_BUILDID ?? e.BUILD_ID ?? e.BUILD_NUMBER ?? e.CIRCLE_WORKFLOW_ID ?? e.BITBUCKET_BUILD_NUMBER ?? e.CODEBUILD_BUILD_NUMBER;
};

interface Settings {
  enabled: boolean;
  level: LogLevel;
  dir: string;
  retentionDays: number;
  bodyMax: number;
}
let settings: Settings | undefined;
function cfg(): Settings {
  if (settings) return settings;
  const e = process.env;
  const level = (e.LOG_LEVEL ?? 'DEBUG').trim().toUpperCase();
  const num = (v: string | undefined, d: number) => (v && /^\d+$/.test(v.trim()) ? Number(v) : d);
  settings = {
    enabled: !/^(false|0|off)$/i.test(e.LOG_ENABLED ?? ''),
    level: (level in ORDER ? level : 'DEBUG') as LogLevel,
    dir: path.resolve(ROOT, e.LOG_DIR?.trim() || 'logs'),
    retentionDays: num(e.LOG_RETENTION_DAYS, 30),
    bodyMax: num(e.LOG_BODY_MAX, 4000),
  };
  return settings;
}

const isWorker = () => process.env.TEST_WORKER_INDEX !== undefined;
const thread = () => (isWorker() ? `worker-${process.env.TEST_WORKER_INDEX}` : 'main');

let initialised = false;
/**
 * Fix the run's log file (CI: one per run, the name is passed to child processes through
 * LOG_FILE_NAME) and delete old local files. Called by playwright.config.ts before workers start,
 * and on the first log line of any other process. Idempotent.
 */
export function initLogging(): void {
  if (initialised) return;
  initialised = true;
  const s = cfg();
  if (!s.enabled) return;
  if (isCi() && !process.env.LOG_FILE_NAME) {
    const now = new Date();
    const id = ciRunId();
    process.env.LOG_FILE_NAME = `Execution-${day(now)}_${id ? `run-${id}` : `${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`}.log`;
  }
  if (!isWorker() && !isCi() && s.retentionDays > 0) {
    try {
      const cutoff = Date.now() - s.retentionDays * 86_400_000;
      for (const f of fs.existsSync(s.dir) ? fs.readdirSync(s.dir) : []) {
        const p = path.join(s.dir, f);
        if (/^Execution-.*\.log$/.test(f) && fs.statSync(p).mtimeMs < cutoff) fs.rmSync(p);
      }
    } catch { /* best effort */ }
  }
}

/** The file the next line goes to. */
export function logFilePath(now = new Date()): string {
  initLogging();
  return path.join(cfg().dir, process.env.LOG_FILE_NAME ?? `Execution-${day(now)}.log`);
}

/** "file.ts:123" of the first stack frame outside this file. */
function caller(): string {
  const frames = (new Error().stack ?? '').split('\n').slice(1);
  for (const f of frames) {
    if (/[\\/]log[\\/]logger\.[tj]s/.test(f) || f.includes('node:internal')) continue;
    const m = f.match(/\(?((?:[A-Za-z]:)?[^():]+):(\d+):\d+\)?\s*$/);
    if (m) return `${path.basename(m[1]!)}:${m[2]}`;
  }
  return '?';
}

let failed = false;
function write(level: LogLevel, cls: string, message: string): void {
  const s = cfg();
  if (!s.enabled || ORDER[level] < ORDER[s.level]) return;
  try {
    const now = new Date();
    const [firstLine, ...rest] = redact(message).split(/\r?\n/);
    const line = `${stamp(now)} [${thread()}] ${level.padEnd(5)} ${cls} : ${firstLine} (${caller()})`;
    const text = [line, ...rest.map((l) => `    ${l}`)].join('\n');
    const file = logFilePath(now);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.appendFileSync(file, `${text}\n`);
  } catch (e) {
    if (!failed) process.stderr.write(`[logger] cannot write the log file: ${(e as Error).message}\n`);
    failed = true;
  }
}

/** Body text for a log line: JSON on one line, cut at LOG_BODY_MAX. */
export function logBody(body: unknown): string {
  if (body === undefined || body === '') return '(none)';
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  const max = cfg().bodyMax;
  return text.length > max ? `${text.slice(0, max)}... (${text.length - max} more chars)` : text;
}

/** The error's stack without Node internals and node_modules frames. */
export function shortStack(err: Error): string {
  const lines = (err.stack ?? err.message).split('\n');
  return lines.filter((l, i) => i === 0 || !/^\s+at /.test(l) || !/node:internal|node_modules|<anonymous>\)?$/.test(l)).join('\n');
}

export interface Logger {
  debug(message: string): void;
  info(message: string): void;
  warn(message: string): void;
  /** With an error: its message and stack are added (redacted). */
  error(message: string, err?: unknown): void;
}

/**
 * A logger whose lines show `cls` as the {class}: e.g. getLogger('ApiClient').
 * `echo`: when it returns true, lines are also printed to stderr (e.g. an older DEBUG_* switch).
 */
export function getLogger(cls: string, opts: { echo?: () => boolean } = {}): Logger {
  const out = (level: LogLevel, m: string) => {
    write(level, cls, m);
    if (opts.echo?.()) process.stderr.write(`[${cls} ${thread()} pid=${process.pid} ${new Date().toISOString().slice(11, 23)}] ${redact(m)}\n`);
  };
  return {
    debug: (m) => out('DEBUG', m),
    info: (m) => out('INFO', m),
    warn: (m) => out('WARN', m),
    error: (m, err) => {
      const detail = err instanceof Error ? `\n${shortStack(err)}` : err !== undefined ? `\n${String(err)}` : '';
      out('ERROR', `${m}${detail}`);
    },
  };
}
