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
test('a second click later still withdraws the vote', async () => {
  const m = await poll(); for (const expected of [[0], []]) { game.user = ann; emitted.length = 0; S.emitOrRunGM({ type: 'vote', messageId: m.id, optionIndex: 0, userId: ann.id }); await receive(gm, emitted[0], ann); assert.deepEqual(chosen(m, ann), expected); }
});
test('if the first GM leaves, the second one counts', async () => {
  gm2.active = true; gm.active = false; const m = await poll(); await receive(gm2, { type: 'vote', messageId: m.id, optionIndex: 0, userId: ann.id, gmId: gm.id }, ann); assert.deepEqual(chosen(m, ann), [0]);
});
