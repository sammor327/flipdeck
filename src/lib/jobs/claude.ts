// Headless Claude Code invocation for AI job steps. Runs `claude -p` as a
// child process with the prompt piped through stdin (transcripts routinely
// blow past the Windows 32K argv limit), cwd at the repo root so the TES
// skills under .claude/skills are in scope, and the response constrained to a
// fenced JSON block we zod-validate. One retry, with the validator's
// complaints appended, before the job fails.

import { spawn } from "child_process";
import type { z } from "zod";

export interface ClaudeRunOptions {
  /** Tools the headless session may use without prompting (e.g. WebSearch). */
  allowedTools?: string[];
  timeoutMs?: number;
  cwd?: string;
}

const DEFAULT_TIMEOUT_MS = 20 * 60 * 1000;

function claudeBin(): string {
  return process.env.CLAUDE_BIN || "claude";
}

/** Kill the whole tree — on Windows a bare child.kill() strands cmd-shim descendants. */
function killTree(pid: number | undefined): void {
  if (!pid) return;
  if (process.platform === "win32") {
    spawn("taskkill", ["/pid", String(pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    try {
      process.kill(-pid, "SIGKILL");
    } catch {
      try {
        process.kill(pid, "SIGKILL");
      } catch {
        /* already gone */
      }
    }
  }
}

async function runOnce(prompt: string, opts: ClaudeRunOptions): Promise<string> {
  const args = ["-p", "--output-format", "json"];
  if (opts.allowedTools?.length) args.push("--allowedTools", opts.allowedTools.join(","));

  return new Promise<string>((resolvePromise, reject) => {
    const child = spawn(claudeBin(), args, {
      cwd: opts.cwd ?? process.cwd(),
      shell: process.platform === "win32", // resolves the claude.cmd npm shim
      stdio: ["pipe", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    let settled = false;
    const timeout = setTimeout(() => {
      if (settled) return;
      settled = true;
      killTree(child.pid);
      reject(new Error(`claude timed out after ${opts.timeoutMs ?? DEFAULT_TIMEOUT_MS}ms`));
    }, opts.timeoutMs ?? DEFAULT_TIMEOUT_MS);

    child.stdout.on("data", (d) => (stdout += d));
    child.stderr.on("data", (d) => (stderr += d));
    child.on("error", (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      reject(new Error(`failed to spawn ${claudeBin()}: ${err.message}`));
    });
    child.on("close", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      if (code !== 0) {
        reject(new Error(`claude exited ${code}: ${stderr.slice(-2000) || stdout.slice(-2000)}`));
        return;
      }
      resolvePromise(stdout);
    });

    child.stdin.write(prompt);
    child.stdin.end();
  });
}

/** `--output-format json` wraps the reply in an envelope; the text lives in `.result`. */
function resultText(stdout: string): string {
  try {
    const envelope = JSON.parse(stdout) as { result?: string; is_error?: boolean; subtype?: string };
    if (envelope.is_error) throw new Error(`claude reported an error result (${envelope.subtype})`);
    if (typeof envelope.result === "string") return envelope.result;
  } catch (err) {
    if (err instanceof SyntaxError) return stdout; // older CLI or plain text — fall through
    throw err;
  }
  return stdout;
}

/** Last fenced ```json block wins; bare outermost-braces object as a fallback. */
export function extractJsonBlock(text: string): string {
  const fences = [...text.matchAll(/```(?:json)?\s*\n([\s\S]*?)\n```/g)];
  if (fences.length > 0) return fences[fences.length - 1][1];
  const first = text.indexOf("{");
  const last = text.lastIndexOf("}");
  if (first >= 0 && last > first) return text.slice(first, last + 1);
  throw new Error("no JSON block found in claude output");
}

export async function runClaudeJson<T>(
  schema: z.ZodType<T>,
  prompt: string,
  opts: ClaudeRunOptions = {}
): Promise<T> {
  let lastIssues = "";
  for (let attempt = 1; attempt <= 2; attempt++) {
    const fullPrompt =
      attempt === 1
        ? prompt
        : `${prompt}\n\nYour previous attempt failed schema validation:\n${lastIssues}\nRespond again with ONLY a single \`\`\`json code block that satisfies the schema.`;
    const raw = await runOnce(fullPrompt, opts);
    let candidate: unknown;
    try {
      candidate = JSON.parse(extractJsonBlock(resultText(raw)));
    } catch (err) {
      lastIssues = (err as Error).message;
      continue;
    }
    const parsed = schema.safeParse(candidate);
    if (parsed.success) return parsed.data;
    lastIssues = parsed.error.issues
      .map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("\n");
  }
  throw new Error(`claude output failed validation twice:\n${lastIssues}`);
}
