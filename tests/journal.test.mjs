// Saved polls in the journal.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { Q, J, El, ID, ann, poll, vote, control, run, reset, pages, dialogs } from './foundry.mjs';
Q.registerJournalQueryHandlers();
beforeEach(reset);
const savedPage = async () => { const m = await poll(); await control(m, 'save'); return { documentName: 'JournalEntryPage', flags: pages[0].flags }; };
const sheet = page => { const button = new El('[data-mq-journal-rerun]', { queryId: page.flags[ID].state.id }); return { button, root: new El('div', {}, [button]) }; };

test('players do not get the Run Again button', async () => {
  const page = await savedPage(), { button, root } = sheet(page); game.user = ann; await run('renderJournalEntryPageSheet', { document: page }, root); assert.equal(button.removed, true);
});
const outcome = async (m, value) => {
  const done = control(m, 'outcome'); await new Promise(r => setTimeout(r, 5));
  dialogs.at(-1).buttons.save.callback({ querySelector: () => ({ value }) }); await done;
};
