// Commands typed in the chat, and the windows they open.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { El, gm, ann, run, reset, warnings } from './foundry.mjs';
const listeners = {}, opened = [];
let parsedHtml = 0;
globalThis.HTMLFormElement = class {};
globalThis.InputEvent = class {};
globalThis.document = {
  addEventListener: (type, f) => { listeners[type] = f; },
  createElement: () => ({ set innerHTML(v) { parsedHtml++; this.textContent = v.replace(/<[^>]*>/g, ''); } }),
};
const { registerQueryCommands } = await import('../scripts/chat/commands.js');
registerQueryCommands();
beforeEach(() => { reset(); opened.length = 0; parsedHtml = 0; game.muertesQuery = { openHome: () => opened.push('home'), openLibrary: () => opened.push('library') }; });
// Presses Enter in the chat box. Returns the text left in the box and whether the key was taken.
const type = async text => {
  const input = new El('textarea'); let taken = false;
  Object.assign(input, { value: text, dispatchEvent() {}, closest: s => s.includes('textarea') ? input : new El('form') });
  listeners.keydown({ key: 'Enter', target: input, preventDefault: () => { taken = true; }, stopImmediatePropagation() {} });
  await new Promise(r => setTimeout(r, 5)); return { left: input.value, taken };
};
const posted = (content, author) => { const m = { content, author, deleted: 0, delete: async () => { m.deleted++; } }; return run('createChatMessage', m).then(() => m); };

test('a poll typed in the chat box makes one card and empties the box', async () => { assert.deepEqual(await type('/query Which?\na\nb'), { left: '', taken: true }); assert.equal(game.messages.length, 1); });
test('normal text and other commands stay with Foundry', async () => { for (const t of ['hello', '/roll 1d20', '/queryx']) assert.deepEqual(await type(t), { left: t, taken: false }); });
test('!mq typed in the chat box opens Home', async () => { await type('!mq'); assert.deepEqual([opened, warnings], [['home'], []]); });
test('!mqlib, !mq library and !mq prep typed in the chat box open the prepared polls', async () => {
  for (const t of ['!mqlib', '!mq library', ' !MQ prep ']) await type(t); assert.deepEqual([opened, warnings], [['library', 'library', 'library'], []]);
});
test('a poll may be called "library"', async () => { await type('!mq library\na\nb'); assert.deepEqual([opened.length, game.messages.length], [0, 1]); });
test('the same commands work through Foundry\'s chat hook', async () => {
  for (const t of ['!mq', '!mq prep', '/query T\na']) await run('chatMessage', null, t, {});
  await new Promise(r => setTimeout(r, 5)); assert.deepEqual(opened, ['home', 'library']); assert.equal(game.messages.length, 1);
});
test('a poll typed while the sidebar is collapsed keeps its lines', async () => {
  // Foundry 14 keeps the chat box in #chat-notifications then, and the hook gets the HTML of its editor.
  const chatRoot = s => s.includes('#chat-notifications') ? new El('div') : null;
  const input = new El('div'); let taken = false;
  Object.assign(input, { textContent: '/query Which?\na\nb', innerText: '/query Which?\na\nb', dispatchEvent() {}, closest: s => s.includes('textarea') ? input : chatRoot(s) });
  delete input.value;
  listeners.keydown({ key: 'Enter', target: input, preventDefault: () => { taken = true; }, stopImmediatePropagation() {} });
  await new Promise(r => setTimeout(r, 5)); assert.equal(taken, true); assert.equal(game.messages.length, 1);
});
test('Foundry\'s chat hook also gets polls as HTML', async () => {
  await run('chatMessage', null, '<p>/query Which door?<br>Left</p><p>Right</p>', {});
  await new Promise(r => setTimeout(r, 5));
  assert.equal(game.messages.length, 1); assert.match(JSON.stringify(game.messages), /"Left".*"Right"/s);
});
test('a posted !mq opens the window for its author only', async () => {
  for (const [content, name] of [['!mq', 'home'], ['<p>!mqlib</p>', 'library']]) {
    opened.length = 0; game.user = ann; assert.equal((await posted(content, gm)).deleted, 0); assert.deepEqual(opened, []);
    game.user = gm; assert.equal((await posted(content, gm)).deleted, 1); assert.deepEqual(opened, [name]);
  }
});
test('chat cards are not parsed again just to look for a command', async () => { await posted('<div>damage card</div>', gm); await posted('<p>!mq</p>', ann); assert.equal(parsedHtml, 0); });
