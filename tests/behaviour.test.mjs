// Behaviour that already works and has to stay that way.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Q, J, El, ID, ann, bob, poll, vote, votes, chosen, control, run, reset, settings, warnings, pages } from './foundry.mjs';
const { MQPreparedPollsApp } = await import('../scripts/app/prepared-polls-app.js');
Q.registerQueryCardHandlers();
beforeEach(reset);
const NASTY = '<img src=x onerror=alert(1)>"&';
const card = () => {
  const actions = new El('.mq-card-actions'), old = new El('.mq-gm-results');
  const buttons = [0, 1].map(i => new El('[data-mq-vote]', { mqVote: String(i) }));
  buttons.forEach(b => { b.querySelector = () => null; });
  return { root: new El('li', {}, [new El('.mq-query-card', {}, [...buttons, old, actions])]), actions, old, buttons };
};
const app = () => Object.assign(new MQPreparedPollsApp(), { render() {} });
// Collects what the card template is given.
const watchCards = async task => {
  const seen = [], h = foundry.applications.handlebars, real = h.renderTemplate;
  h.renderTemplate = (p, d) => { seen.push(d); return real(p, d); };
  try { await task(() => seen.at(-1).options.map(o => o.isWinner)); } finally { h.renderTemplate = real; }
};

test('invalid answers are ignored', async () => {
  const m = await poll(); for (const i of [-1, 2, 0.5, 'x', undefined]) await vote(m, ann, i); assert.deepEqual(votes(m), {});
});
test('a vote for a deleted card is ignored', async () => { await vote({ id: 'gone' }, ann, 0); assert.equal(warnings.length, 0); });
test('several answers stay in the order of the options', async () => {
  const m = await poll({ mode: 'multi', options: ['a', 'b', 'c'] }); for (const i of [2, 0, 1]) await vote(m, ann, i); assert.deepEqual(chosen(m, ann), [0, 1, 2]);
});
test('one player with several answers is one respondent', async () => {
  const m = await poll({ mode: 'multi' }); await vote(m, ann, 0); await vote(m, ann, 1); assert.equal(J.summarizeQuery(Q.getState(m)).totalRespondents, 1);
});
test('unlocking allows votes again', async () => { const m = await poll(); await control(m, 'lock'); await control(m, 'lock'); await vote(m, ann, 0); assert.deepEqual(chosen(m, ann), [0]); });
test('hiding results again takes them off the card', async () => {
  const m = await poll(); await vote(m, ann, 1); await control(m, 'reveal'); assert.match(m.content, /Right 1/); await control(m, 'reveal'); assert.doesNotMatch(m.content, /\d/);
});
test('players cannot use the GM controls', async () => {
  const m = await poll(); game.user = ann; await control(m, 'reveal', ann); assert.equal(Q.getState(m).revealed, false); assert.equal(warnings.length, 1);
});
test('players create polls only if the setting allows it', async () => {
  game.user = ann; assert.equal(await poll(), null); settings.playersCanCreateQueries = true; assert.ok(await poll());
});
test('a vote stays when the voter goes offline; a deleted user is "Unknown"', async () => {
  const m = await poll(); await vote(m, ann, 0); ann.active = false; const s = Q.getState(m);
  assert.deepEqual(J.summarizeQuery(s).rows[0].voters, ['ann']); s.votes.gone = [0]; assert.deepEqual(J.summarizeQuery(s).rows[0].voters, ['ann', 'Unknown']);
});
test('a tie marks all winners, but only when locked and revealed', () => watchCards(async winners => {
  const m = await poll({ options: ['a', 'b', 'c'] }); await vote(m, ann, 0); await vote(m, bob, 1); await control(m, 'reveal');
  assert.deepEqual(winners(), [false, false, false]); await control(m, 'lock'); assert.deepEqual(winners(), [true, true, false]);
}));
test('nobody wins without votes', () => watchCards(async winners => {
  const m = await poll(); await control(m, 'reveal'); await control(m, 'lock'); assert.deepEqual(winners(), [false, false]);
}));
test('the templates never insert text unescaped', () => {
  for (const f of ['chat/query-card', 'mq-prepared-polls', 'mq-home']) assert.doesNotMatch(readFileSync(new URL(`../templates/${f}.hbs`, import.meta.url), 'utf8'), /\{\{\{|\{\{&/);
});
test('journal pages and GM results escape titles, options, names and the outcome', async t => {
  ann.name = NASTY; t.after(() => { ann.name = 'ann'; });
  const m = await poll({ title: NASTY, options: [NASTY, 'b'] }); await vote(m, ann, 0); const s = Q.getState(m);
  for (const html of [J.buildJournalHtml(s, { outcome: NASTY }), J.buildAggregateJournalHtml([s]), Q.gmResultsHtml(s)]) { assert.match(html, /&lt;img/); assert.doesNotMatch(html, /<img/); }
});
test('the GM gets the results on the card, a player only the own choice', async () => {
  const m = await poll(); await vote(m, ann, 1); let c = card(); await run('renderChatMessageHTML', m, c.root);
  assert.equal(c.old.removed, true); assert.match(c.actions.added[0], /ann/);
  game.user = ann; c = card(); await run('renderChatMessageHTML', m, c.root);
  assert.equal(c.actions.added.length, 0); assert.deepEqual(c.buttons.map(b => b.attributes['aria-pressed']), ['false', 'true']);
});
test('other chat messages are left alone', async () => { const root = new El('li'); await run('renderChatMessageHTML', { id: 'x' }, root); assert.equal(root.classes.size, 0); });
test('overall results add up equal answers and count the runs', async () => {
  const m = await poll(); await vote(m, ann, 0); await control(m, 'rerun'); const second = game.messages[1]; await vote(second, ann, 0); await vote(second, bob, 1);
  assert.equal(Q.getState(second).runIndex, 2); const all = J.summarizeAggregate(Q.getSeriesStates(Q.getState(m).seriesId));
  assert.deepEqual([all.runCount, all.totalRespondents, all.rows[0].count, all.rows[0].runs, all.rows[1].count], [2, 3, 2, 2, 1]);
  await control(second, 'aggregate'); assert.equal(pages[0].flags[ID].states.length, 2);
});
test('a new run starts without votes, lock or outcome', async () => {
  const m = await poll(); await vote(m, ann, 0); await control(m, 'lock'); await control(m, 'rerun'); const s = Q.getState(game.messages[1]);
  assert.deepEqual([s.votes, s.locked, s.saved, s.outcome], [{}, false, false, undefined]);
});
test('prepared polls survive export and import, with new ids where needed', async () => {
  const a = app(); await a.importPollsFromText(JSON.stringify({ polls: [{ id: 'p1', title: 'One', mode: 'multi', options: ['a', ' ', 'b'], notes: 'n' }] }));
  await a.importPollsFromText(JSON.stringify({ poll: settings.preparedPolls[0] })); const [x, y] = settings.preparedPolls;
  assert.deepEqual([x.title, x.mode, x.options, x.notes], [y.title, y.mode, y.options, y.notes]); assert.deepEqual(x.options, ['a', 'b']); assert.notEqual(x.id, y.id);
});
test('import refuses text that is not JSON and keeps the list', async () => {
  settings.preparedPolls = [{ id: 'p', title: 't', options: ['a'] }]; await assert.rejects(app().importPollsFromText('nope')); assert.equal(settings.preparedPolls.length, 1);
});
test('a prepared poll runs as a new card each time', async () => {
  settings.preparedPolls = [{ id: 'p', title: 't', mode: 'multi', options: ['a'] }]; await app().runPoll('p'); await app().runPoll('p');
  const [a, b] = game.messages.contents.map(Q.getState); assert.deepEqual([a.title, a.mode], ['t', 'multi']); assert.notEqual(a.seriesId, b.seriesId);
});
test('mode flags, prefixes and line breaks of commands', () => {
  settings.defaultMode = 'multi'; assert.equal(Q.parseQueryCommand('/QUERY T\r\na').mode, 'multi');
  assert.deepEqual(Q.parseQueryCommand('!mq T -Radio x\r\na\r\nb'), { title: 'T x', options: ['a', 'b'], mode: 'single' }); assert.equal(Q.parseQueryCommand('/p T\na'), null);
});
test('drawing a card copies only the polls of its own series', async () => {
  for (let i = 0; i < 20; i++) await poll(); const m = await poll(); await control(m, 'rerun');
  const real = foundry.utils.deepClone; let copies = 0; foundry.utils.deepClone = v => { copies++; return real(v); };
  try { await run('renderChatMessageHTML', m, card().root); } finally { foundry.utils.deepClone = real; }
  assert.ok(copies <= 4, `${copies} copies`);
});
