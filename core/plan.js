/**
 * Experiments talk to Claude through the Claude Code command line, so they use a Claude plan and never API credits.
 * It refuses to start, and stops at once, if a call would be billed to an API key.
 */
import { execFile, spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { use } from './model.js';

const BIN = JSON.parse(process.env.CLAUDE_BIN || '["claude"]');
const AT_ONCE = Number(process.env.CALLS_AT_ONCE) || 12;
const WAIT = (Number(process.env.WAIT_MINUTES) || 6) * 60e3;
/** leave something of the week for its owner */
const WEEK = (Number(process.env.STOP_AT_WEEK) || 90) / 100;
export const seen = { calls: 0, worth: 0, week: null, refused: 0 };
/** nothing may go on after this one: the plan is used up, or a call would cost money */
export class Stop extends Error {}
let stopped = null;
const stop = (why) => { stopped ??= new Stop(why); return stopped; };

/** an empty folder whose path says nothing about the game or its owner */
const EMPTY = process.platform === 'win32' ? 'C:/Users/Public/bare' : '/tmp/bare';
/** Claude Code tells every model who is signed in. that must never reach a file */
let owner = null;
const hide = (s) => (owner ? s.replaceAll(new RegExp(owner.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '[email]') : s);
/** no key, no token and no other sign-in may leak into the calls */
function env(extra = {}) {
  const e = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(ANTHROPIC|CLAUDE|AWS_BEARER|MAX_THINKING)/i.test(k)));
  return { ...e, ANTHROPIC_CONFIG_DIR: EMPTY, DISABLE_AUTOUPDATER: '1', CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
    // nothing about this computer or the day goes along, and nobody steps in for a model that refuses
    CLAUDE_CODE_DISABLE_ENVIRONMENT_INFO: '1', CLAUDE_CODE_DISABLE_CURRENT_DATE: '1', CLAUDE_CODE_DISABLE_ATTACHMENTS: '1', CLAUDE_CODE_DISABLE_REFUSAL_FALLBACK: '1', ...extra };
}

const open = new Set();
process.on('exit', () => { for (const t of open) t.close(); });

let free = AT_ONCE;
const queue = [];
const slot = async (fn) => {
  if (free > 0) free--; else await new Promise((ok) => queue.push(ok));
  try { return await fn(); } finally { const n = queue.shift(); if (n) n(); else free++; }
};

/** one conversation with one model. every message gets one answer */
class Talk {
  constructor({ model, effort, system, schema }) {
    this.model = model; this.sent = 0; this.rest = ''; this.err = '';
    const args = [...BIN.slice(1), '-p', '--safe-mode', '--strict-mcp-config', '--no-session-persistence', '--tools', '', '--system-prompt', system || ' ',
      '--model', model, '--effort', effort, '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', ...(schema ? ['--json-schema', JSON.stringify(schema)] : [])];
    this.p = spawn(BIN[0], args, { cwd: EMPTY, env: env(), windowsHide: true });
    this.p.stdin.on('error', () => {});
    this.p.stderr.on('data', (d) => { this.err = (this.err + d).slice(-400); });
    this.p.stdout.setEncoding('utf8').on('data', (d) => { const l = (this.rest + d).split('\n'); this.rest = l.pop(); for (const x of l) if (x.trim()) this.read(x); });
    this.p.on('error', (e) => this.end(e));
    this.p.on('close', () => { open.delete(this); this.end(new Error(`claude stopped: ${this.err || this.rest || 'no reason given'}`)); });
    open.add(this);
  }
  end(e, r) { const w = this.now; this.now = null; if (!w) return; clearTimeout(w.clock); if (e) w.no(e); else w.ok(r); }
  read(line) {
    let m; try { m = JSON.parse(line); } catch { return; }
    if (m.type === 'system' && m.subtype === 'init' && m.apiKeySource !== 'none') { this.close(); return this.end(stop(`this would be billed to an api key (${m.apiKeySource})`)); }
    if (m.type === 'rate_limit_event') {
      const i = m.rate_limit_info ?? {};
      if (i.isUsingOverage) { this.close(); return this.end(stop('the plan is used up and this would cost extra')); }
      if (i.utilization !== undefined) seen.week = { kind: i.rateLimitType, used: i.utilization };
      if (/seven|week/i.test(i.rateLimitType ?? '') && i.utilization / (i.utilization > 1 ? 100 : 1) >= WEEK) stop(`${Math.round(WEEK * 100)}% of the week is used`);
      if (i.status === 'rejected') stop(`the plan limit is reached (${i.rateLimitType ?? 'no name given'})`);
    }
    if (m.type === 'assistant' && this.now && m.message?.model && m.message.model !== '<synthetic>') {
      this.now.models.add(m.message.model);
      for (const b of m.message.content ?? []) if (/thinking/.test(b.type)) this.now.thought = true;
    }
    if (m.type !== 'result') return;
    seen.calls++; seen.worth += Math.max(0, (m.total_cost_usd ?? 0) - (this.cost ?? 0)); this.cost = m.total_cost_usd ?? 0;
    if (stopped) return this.end(stopped);
    const { models, thought } = this.now ?? { models: new Set() };
    const other = [...models].filter((x) => !x.startsWith(this.model));
    // another model answered in its place, or it refused: in a benchmark that is no answer
    if (other.length || m.stop_reason === 'refusal' || (m.is_error && /safeguard|safety|flagged|usage polic/i.test(String(m.result)))) { seen.refused++; return this.end(null, { text: '', stopped: 'refusal', other }); }
    if (m.is_error || m.subtype !== 'success') return this.end(/limit/i.test(String(m.result)) && /reset|usage|hit your/i.test(String(m.result)) ? stop(String(m.result).slice(0, 200)) : new Error(String(m.result ?? m.subtype).slice(0, 300)));
    this.end(null, { text: hide(m.structured_output ? JSON.stringify(m.structured_output) : String(m.result ?? '').trim()), stopped: m.stop_reason, thought: !!thought });
  }
  say(content) {
    return new Promise((ok, no) => {
      const clock = setTimeout(() => { this.close(); this.end(new Error('no answer in time')); }, WAIT);
      this.now = { ok, no, clock, models: new Set(), thought: false };
      this.sent++;
      this.p.stdin.write(JSON.stringify({ type: 'user', message: { role: 'user', content } }) + '\n');
    });
  }
  close() { open.delete(this); try { this.p.stdin.end(); this.p.kill(); } catch { /* it is gone already */ } }
}

const talks = new WeakMap();
/** a web server gets every request as new objects. there a conversation is found again by its words */
let again = null;
const words = (system, messages) => JSON.stringify([system, ...messages.map((m) => m.content.trim())]);
export async function claude({ job, model: name, system, messages, effort = 'low', schema, think = true }) {
  if (stopped) throw stopped;
  const [model, own] = name.split('@');
  if (own === 'off' || !think) throw new Stop('thinking cannot be turned off on this route');
  if (own) effort = own;
  const turns = messages.filter((m) => m.role === 'user').length;
  return slot(async () => {
    if (stopped) throw stopped;
    const before = again && words(system, messages.slice(0, -1));
    let talk = talks.get(messages) ?? again?.get(before);
    if (!talk) { talk = new Talk({ model, effort, system, schema }); talks.set(messages, talk); }
    again?.delete(before);
    if (talk.sent !== turns - 1) { talk.close(); throw new Error('this conversation cannot be picked up in the middle'); }
    try {
      const out = await talk.say(messages[messages.length - 1].content);
      if (again && job === 'reply') { again.set(words(system, [...messages, { content: out.text }]), talk); clearTimeout(talk.idle); talk.idle = setTimeout(() => talk.close(), 600e3).unref(); }
      return out;
    } catch (e) { talk.close(); throw e; } finally { if (job !== 'reply') talk.close(); }
  });
}
claude.finish = (messages) => { talks.get(messages)?.close(); talks.delete(messages); };

/** call this first in every experiment. server: the messages come from web requests */
export async function onPlan(server = false) {
  again = server ? new Map() : null;
  mkdirSync(EMPTY, { recursive: true });
  const status = await new Promise((ok) => execFile(BIN[0], [...BIN.slice(1), 'auth', 'status'], { env: env(), cwd: EMPTY }, (e, out) => { try { ok(JSON.parse(out)); } catch { ok({}); } }));
  if (!status.loggedIn || status.authMethod !== 'claude.ai') throw new Stop('claude code is not signed in to a plan here. run "claude auth login", or add --api to use an api key');
  owner = status.email ?? null;
  use(claude);
  return status.subscriptionType ?? 'a plan';
}

/** for the other scripts: the plan, unless somebody asks for the API in so many words */
export async function route() {
  if (process.argv.includes('--api')) return console.log('using the API. this costs money.');
  console.log(`on your claude plan (${await onPlan()}), no api credits`);
}
