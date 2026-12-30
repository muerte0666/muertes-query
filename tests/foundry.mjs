// A small stand-in for Foundry: a GM, a second GM (offline unless a test needs one) and two players who share one chat log.
import { readFileSync } from 'node:fs';
export const ID = 'muertes-query';
export const hooks = new Map(), warnings = [], emitted = [], pages = [], dialogs = [], updates = [];
const user = (id, isGM) => ({ id, name: id, isGM, active: true });
export const gm = user('gm', true), ann = user('ann', false), bob = user('bob', false), gm2 = user('gm2', true);
const users = [gm, gm2, ann, bob];
users.get = id => users.find(u => u.id === id);
Object.defineProperty(users, 'activeGM', { get: () => users.find(u => u.isGM && u.active) ?? null });
// Foundry merges updates: keys that are missing from the update stay, arrays are replaced.
const merge = (a, b) => { for (const [k, v] of Object.entries(b)) a[k] = v && typeof v === 'object' && !Array.isArray(v) ? merge(a[k] ?? {}, v) : structuredClone(v); return a; };
const messages = [];
messages.get = id => messages.find(m => m.id === id);
Object.defineProperty(messages, 'contents', { get: () => [...messages] });
export const settings = {};
const defs = {};
let n = 0;
globalThis.game = { user: gm, users, messages, modules: new Map([[ID, { version: 'test' }]]), muertesQuery: {},
  socket: { on: (_, f) => { game.socket.handler = f; }, emit: (_, m) => emitted.push(structuredClone(m)) },
  settings: { register: (_, k, d) => { defs[k] = d; }, registerMenu() {}, get: (_, k) => settings[k] ?? defs[k]?.default, set: async (_, k, v) => { settings[k] = v; } },
  journal: { contents: [{ name: "Muerte's Queries", pages: { contents: [{ name: 'Overview' }] }, createEmbeddedDocuments: async (_, p) => { pages.push(...structuredClone(p)); return p; } }] } };
globalThis.CONST = { DOCUMENT_OWNERSHIP_LEVELS: { NONE: 0 } };
globalThis.Hooks = { on: (k, f) => hooks.set(k, [...(hooks.get(k) ?? []), f]), once() {} };
globalThis.ui = { notifications: { warn: m => warnings.push(m), info() {}, error: m => warnings.push(m) } };
globalThis.FormApplication = globalThis.Application = class {};
globalThis.Dialog = class { constructor(d) { this.d = d; dialogs.push(d); } render() {} };
// Just enough of an element: children found by the selectors the module uses, data attributes and listeners.
globalThis.HTMLElement = globalThis.Element = class {};
export class El extends HTMLElement {
  constructor(selector, dataset = {}, children = []) {
    super(); Object.assign(this, { selector, dataset, children, listeners: [], added: [], removed: false, attributes: {}, classes: new Set() });
    this.classList = { add: c => this.classes.add(c), toggle: (c, on) => on ? this.classes.add(c) : this.classes.delete(c) };
  }
  all() { return this.children.filter(c => !c.removed).flatMap(c => [c, ...c.all()]); }
  querySelectorAll(s) { return this.all().filter(c => c.selector === s); }
  querySelector(s) { return this.querySelectorAll(s)[0] ?? null; }
  closest() { return null; }
  setAttribute(k, v) { this.attributes[k] = v; }
  insertAdjacentHTML(_, html) { this.added.push(html); }
  remove() { this.removed = true; }
  addEventListener(_, f) { this.listeners.push(f); }
  click() { return Promise.all(this.listeners.map(f => f({ preventDefault() {} }))); }
}
globalThis.ChatMessage = { getSpeaker: () => ({}), create: async d => {
  const m = { ...structuredClone(d), id: `m${++n}`, async update(u) { await null; updates.push(structuredClone(u)); merge(m, u); } };
  messages.push(m); return m;
} };
const template = readFileSync(new URL('../templates/chat/query-card.hbs', import.meta.url), 'utf8');
globalThis.foundry = { utils: { deepClone: structuredClone, randomID: () => `id${++n}` },
  applications: { handlebars: { renderTemplate: async (_, d) => { await new Promise(r => setTimeout(r, 1)); return fill(template, d); } } } };
// Fills in only the lists of results, which is what the tests look at.
function fill(t, d) {
  const list = (rows, text) => t.includes(`{{#each ${rows}}}`) ? (d[rows] ?? []).map(text).join('') : '';
  return `<div class="mq-query-card">${d.options.map(o => o.label + (d.canSeeResults ? ` ${o.count}` : '') + (d.canSeeResults && o.canSeeNames ? ` ${o.voters}` : '')).join('|')}` +
    list('gmRows', r => ` GM:${r.option} ${r.count} ${r.votersText}`) + list('aggregateRows', r => ` ALL:${r.option} ${r.count} ${r.votersText}`) + `</div>`;
}
export const Q = await import('../scripts/chat/query.js');
const { registerSettings } = await import('../scripts/utils/settings.js');
export const S = await import('../scripts/utils/sockets.js');
export const J = await import('../scripts/utils/journal.js');
registerSettings();
export const poll = async (o = {}) => Q.createQueryMessage({ title: 'Which door?', options: ['Left', 'Right'], mode: 'single', ...o });
export const votes = m => Q.getState(m).votes;
export const chosen = (m, u) => votes(m)[u.id] ?? [];
export const vote = (m, u, i) => Q.applyVote({ messageId: m.id, userId: u.id, optionIndex: i });
export const reset = () => { for (const k of Object.keys(settings)) delete settings[k]; for (const a of [warnings, emitted, pages, dialogs, messages, updates]) a.length = 0; game.user = gm; users.forEach(u => { u.active = u !== gm2; }); };
reset();
export const run = (hook, ...args) => Promise.all((hooks.get(hook) ?? []).map(f => f(...args)));
export const control = (m, action, u = gm) => Q.applyControl({ messageId: m.id, action, userId: u.id });
