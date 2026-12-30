import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { Q, S, J, ID, gm, ann, bob, poll, vote, votes, chosen, reset, settings, warnings, emitted, pages, dialogs } from './foundry.mjs';
beforeEach(reset);
const respondents = m => J.summarizeQuery(Q.getState(m)).totalRespondents;

test('a vote is saved', async () => { const m = await poll(); await vote(m, ann, 1); assert.deepEqual(chosen(m, ann), [1]); assert.equal(respondents(m), 1); });
test('clicking another answer moves the vote', async () => { const m = await poll(); await vote(m, ann, 0); await vote(m, ann, 1); assert.deepEqual(chosen(m, ann), [1]); });
test('clicking the chosen answer again withdraws the vote', async () => {
  const m = await poll(); await vote(m, ann, 0); await vote(m, ann, 0);
  assert.deepEqual(chosen(m, ann), []); assert.equal(respondents(m), 0);
});
test('unticking the last box withdraws the vote', async () => {
  const m = await poll({ mode: 'multi' }); await vote(m, ann, 0); await vote(m, ann, 1); await vote(m, ann, 0); await vote(m, ann, 1);
  assert.deepEqual(chosen(m, ann), []); assert.equal(respondents(m), 0);
});
test('someone who withdrew can vote again', async () => { const m = await poll(); await vote(m, ann, 0); await vote(m, ann, 0); await vote(m, ann, 0); assert.deepEqual(chosen(m, ann), [0]); });
test('votes that arrive together all count', async () => {
  const m = await poll(); await Promise.all([vote(m, ann, 0), vote(m, bob, 1), vote(m, gm, 1)]);
  assert.deepEqual([chosen(m, ann), chosen(m, bob), chosen(m, gm)], [[0], [1], [1]]);
});
test('the card counts votes that arrive together', async () => {
  settings.defaultResultsVisibility = 'public'; const m = await poll(); await Promise.all([vote(m, ann, 1), vote(m, bob, 1)]); assert.match(m.content, /Right 2/);
});
test('a vote that crosses the lock does not unlock the query', async () => {
  const m = await poll(); await Promise.all([Q.applyControl({ messageId: m.id, action: 'lock', userId: gm.id }), vote(m, ann, 0)]);
  assert.equal(Q.getState(m).locked, true); assert.deepEqual(chosen(m, ann), []);
});
test('a vote that arrives while the GM locks is not undone, and the lock holds', async () => {
  const m = await poll(); await Promise.all([vote(m, ann, 0), Q.applyControl({ messageId: m.id, action: 'lock', userId: gm.id })]);
  assert.equal(Q.getState(m).locked, true); assert.deepEqual(chosen(m, ann), [0]);
});
test('a failed update does not block later votes', async () => {
  const m = await poll(), update = m.update; m.update = async () => { throw new Error('server'); };
  await vote(m, ann, 0).catch(() => {}); m.update = update; await vote(m, bob, 1);
  assert.deepEqual(chosen(m, bob), [1]);
});
test('no votes after locking', async () => { const m = await poll(); await Q.applyControl({ messageId: m.id, action: 'lock', userId: gm.id }); await vote(m, ann, 0); assert.deepEqual(votes(m), {}); });
test('votes during the outcome window are kept', async () => {
  const m = await poll(); const done = Q.applyControl({ messageId: m.id, action: 'outcome', userId: gm.id });
  await new Promise(r => setTimeout(r, 5)); const v = vote(m, ann, 1); await new Promise(r => setTimeout(r, 10));
  assert.deepEqual(chosen(m, ann), [1], 'voting must not wait for the window');
  dialogs[0].buttons.save.callback({ querySelector: () => ({ value: 'We go right' }) }); await done; await v;
  assert.deepEqual(chosen(m, ann), [1]); assert.equal(Q.getState(m).outcome, 'We go right');
  assert.deepEqual(pages[0].flags[ID].state.votes.ann, [1]);
});
test('cancelling the outcome window saves nothing', async () => {
  const m = await poll(); const done = Q.applyControl({ messageId: m.id, action: 'outcome', userId: gm.id });
  await new Promise(r => setTimeout(r, 5)); dialogs[0].buttons.cancel.callback(); await done; assert.equal(pages.length, 0); assert.equal(Q.getState(m).saved, false);
});
test('a player\'s vote goes to the GM', () => { game.user = ann; S.emitOrRunGM({ type: 'vote', messageId: 'x', optionIndex: 0, userId: 'ann' }); assert.equal(emitted.length, 1); assert.equal(warnings.length, 0); });
test('commands are read as documented', () => {
  assert.deepEqual(Q.parseQueryCommand('/query -multi Pick rewards\nGold\n\nContacts '), { title: 'Pick rewards', options: ['Gold', 'Contacts'], mode: 'multi' });
  assert.equal(Q.parseQueryCommand('/queryx a'), null); assert.equal(Q.parseQueryCommand('hello'), null);
});
