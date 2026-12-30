// Several browsers at once: who counts a vote, and who may send what.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { Q, S, ID, gm, gm2, ann, bob, poll, vote, votes, chosen, reset, settings, emitted, updates, pages } from './foundry.mjs';
S.registerSocketHandlers();
beforeEach(reset);
// Foundry hands the sender's id to the handler, next to the message.
const receive = (receiver, payload, sender) => { game.user = receiver; return game.socket.handler(payload, sender.id); };
const flags = () => updates.at(-1).flags[ID].queryState;

test('a vote counts for the player who sent it, whatever the message says', async () => {
  const m = await poll(); await receive(gm, { type: 'vote', messageId: m.id, optionIndex: 0, userId: bob.id, gmId: gm.id }, ann); assert.deepEqual(votes(m), { ann: [0] });
});
test('a player cannot reveal or lock by pretending to be the GM', async () => {
  const m = await poll(); for (const action of ['reveal', 'lock', 'save']) await receive(gm, { type: 'control', action, messageId: m.id, userId: gm.id, gmId: gm.id }, ann);
  const s = Q.getState(m); assert.deepEqual([s.revealed, s.locked, pages.length], [false, false, 0]);
});
test('players\' browsers do not count votes', async () => { const m = await poll(); await receive(bob, { type: 'vote', messageId: m.id, optionIndex: 0, userId: ann.id, gmId: gm.id }, ann); assert.deepEqual(votes(m), {}); });
test('a double click on an answer votes once and does not withdraw it', async () => {
  for (const mode of ['single', 'multi']) {
    const m = await poll({ mode }); game.user = ann; emitted.length = 0; for (let i = 0; i < 2; i++) S.emitOrRunGM({ type: 'vote', messageId: m.id, optionIndex: 1, userId: ann.id });
    for (const e of [...emitted]) await receive(gm, e, ann); assert.deepEqual(chosen(m, ann), [1], mode);
  }
});
test('a double click on the lock locks once', async () => {
  const m = await poll(), click = () => S.emitOrRunGM({ type: 'control', action: 'lock', messageId: m.id, userId: gm.id });
  await Promise.all([click(), click()]); assert.equal(Q.getState(m).locked, true); await click(); assert.equal(Q.getState(m).locked, false);
});
test('a second click later still withdraws the vote', async () => {
  const m = await poll(); for (const expected of [[0], []]) { game.user = ann; emitted.length = 0; S.emitOrRunGM({ type: 'vote', messageId: m.id, optionIndex: 0, userId: ann.id }); await receive(gm, emitted[0], ann); assert.deepEqual(chosen(m, ann), expected); }
});
test('a vote that arrives twice counts once', async () => {
  const m = await poll(); game.user = ann; S.emitOrRunGM({ type: 'vote', messageId: m.id, optionIndex: 0, userId: ann.id });
  await receive(gm, emitted[0], ann); await receive(gm, emitted[0], ann); assert.deepEqual(chosen(m, ann), [0]);
});
test('withdrawing an answer that was already changed keeps the new one', async () => {
  const m = await poll(); await vote(m, ann, 0); game.user = ann; S.emitOrRunGM({ type: 'vote', messageId: m.id, optionIndex: 0, userId: ann.id });
  await vote(m, ann, 1); await receive(gm, emitted[0], ann); assert.deepEqual(chosen(m, ann), [1]);
});
test('with two GMs online, votes, reveal and lock of the second one go to the first', async () => {
  gm2.active = true; const m = await poll(); game.user = gm2;
  await S.emitOrRunGM({ type: 'vote', messageId: m.id, optionIndex: 0, userId: gm2.id });
  for (const action of ['reveal', 'lock']) await S.emitOrRunGM({ type: 'control', action, messageId: m.id, userId: gm2.id });
  assert.equal(updates.length, 0, 'the second GM must not write'); assert.equal(emitted.length, 3);
  for (const e of [...emitted]) await receive(gm, e, gm2);
  const s = Q.getState(m); assert.deepEqual([s.votes, s.revealed, s.locked], [{ gm2: [0] }, true, true]);
});
test('only one of two GMs handles a vote, also if the player meant the other one', async () => {
  gm2.active = true; const m = await poll(), message = { type: 'vote', messageId: m.id, optionIndex: 0, userId: ann.id, gmId: gm2.id };
  await receive(gm2, message, ann); assert.equal(updates.length, 0); await receive(gm, message, ann); assert.equal(updates.length, 1);
});
test('if the first GM leaves, the second one counts', async () => {
  gm2.active = true; gm.active = false; const m = await poll(); await receive(gm2, { type: 'vote', messageId: m.id, optionIndex: 0, userId: ann.id, gmId: gm.id }, ann); assert.deepEqual(chosen(m, ann), [0]);
});
test('a second GM who saves writes only that, not votes, lock or card', async () => {
  gm2.active = true; const m = await poll(); await vote(m, ann, 0); updates.length = 0; game.user = gm2;
  await S.emitOrRunGM({ type: 'control', action: 'save', messageId: m.id, userId: gm2.id }); assert.equal(pages.length, 1);
  assert.deepEqual(updates, [{ flags: { [ID]: { queryState: { saved: true } } } }]);
});
test('a vote writes only that player\'s vote', async () => {
  const m = await poll(); await vote(m, ann, 0); await vote(m, bob, 1); assert.deepEqual(flags(), { votes: { bob: [1] }, saved: false });
});
test('a new run and overall results do not write to the old card', async () => {
  const m = await poll(); for (const action of ['rerun', 'aggregate']) await Q.applyControl({ messageId: m.id, action, userId: gm.id }); assert.equal(updates.length, 0);
});
