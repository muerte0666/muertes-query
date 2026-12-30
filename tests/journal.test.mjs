// Saved polls in the journal.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { Q, J, El, ID, ann, poll, vote, control, run, reset, pages, dialogs } from './foundry.mjs';
Q.registerJournalQueryHandlers();
beforeEach(reset);
const savedPage = async () => { const m = await poll(); await control(m, 'save'); return { documentName: 'JournalEntryPage', flags: pages[0].flags }; };
const sheet = page => { const button = new El('[data-mq-journal-rerun]', { queryId: page.flags[ID].state.id }); return { button, root: new El('div', {}, [button]) }; };

test('Run Again in the journal makes one new run, also after the page is drawn several times', async () => {
  const page = await savedPage(), { button, root } = sheet(page), app = { document: page };
  // Foundry calls the hooks of a sheet's parent classes too, and the journal redraws around a page that stays.
  await run('renderJournalEntryPageSheet', app, root); await run('renderJournalEntrySheet', { document: { documentName: 'JournalEntry', pages: { contents: [page] } } }, root);
  await run('renderJournalEntryPageSheet', app, root); await button.click();
  assert.equal(game.messages.length, 2); assert.equal(Q.getState(game.messages[1]).runIndex, 2);
});
test('players do not get the Run Again button', async () => {
  const page = await savedPage(), { button, root } = sheet(page); game.user = ann; await run('renderJournalEntryPageSheet', { document: page }, root); assert.equal(button.removed, true);
});
const outcome = async (m, value) => {
  const done = control(m, 'outcome'); await new Promise(r => setTimeout(r, 5));
  dialogs.at(-1).buttons.save.callback({ querySelector: () => ({ value }) }); await done;
};
test('a poll saved again after its outcome was noted still shows the outcome', async () => {
  const m = await poll(); await outcome(m, 'We go right'); await vote(m, ann, 1); await control(m, 'save');
  assert.equal(pages.length, 2); for (const p of pages) assert.match(p.text.content, /<h3>Outcome<\/h3><p>We go right/);
});
test('an outcome of several lines keeps its lines', async () => { const m = await poll(); await outcome(m, 'Right <b>\nthen down'); assert.match(pages[0].text.content, /Right &lt;b&gt;<br>then down/); });
