import { MQ, QUERY_MODES } from "../utils/constants.js";
import { createQueryMessage } from "../chat/query.js";

function randomId() {
  if (typeof foundry !== "undefined" && foundry?.utils?.randomID) return foundry.utils.randomID(16);
  return Math.random().toString(36).slice(2, 18);
}

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function rootOf(html) {
  if (html instanceof HTMLElement) return html;
  if (html?.[0] instanceof HTMLElement) return html[0];
  return null;
}

function readLibrary() {
  const value = game.settings.get(MQ.ID, "preparedPolls");
  return Array.isArray(value) ? value : [];
}

async function writeLibrary(polls) {
  await game.settings.set(MQ.ID, "preparedPolls", polls);
}

function normalizePoll(data = {}, existing = {}) {
  const options = Array.isArray(data.options)
    ? data.options
    : String(data.options ?? "").split(/\r?\n/);
  return {
    id: existing.id || data.id || randomId(),
    title: String(data.title || existing.title || "Prepared Poll").trim() || "Prepared Poll",
    mode: data.mode === QUERY_MODES.MULTI ? QUERY_MODES.MULTI : QUERY_MODES.SINGLE,
    options: options.map((option) => String(option ?? "").trim()).filter(Boolean),
    notes: String(data.notes ?? existing.notes ?? "").trim(),
    createdAt: Number(existing.createdAt || data.createdAt || Date.now()),
    updatedAt: Date.now(),
  };
}

function formValue(html, selector) {
  const root = rootOf(html);
  return root?.querySelector?.(selector)?.value ?? html?.find?.(selector)?.val?.() ?? "";
}

function downloadJson(data, filename) {
  const text = JSON.stringify(data, null, 2);
  if (typeof saveDataToFile === "function") {
    saveDataToFile(text, "application/json", filename);
    return;
  }
  new Dialog({
    title: "Prepared polls as JSON",
    content: `<div class="mq-popup-body">
      <p class="mq-popup-sentence">Copy this text and keep it. <strong>Import</strong> in Prepared Polls reads it back.</p>
      <textarea class="mq-popup-json">${esc(text)}</textarea>
    </div>`,
    buttons: { close: { label: "Close", icon: '<i class="fa-solid fa-xmark"></i>' } },
  }, { classes: ["dialog", "mq-popup", "mq-json-window"], width: 520 }).render(true);
}

function parseImportedPolls(raw) {
  const parsed = JSON.parse(String(raw ?? ""));
  if (Array.isArray(parsed)) return parsed;
  if (Array.isArray(parsed?.polls)) return parsed.polls;
  if (parsed?.poll && typeof parsed.poll === "object") return [parsed.poll];
  if (parsed?.title || parsed?.options) return [parsed];
  return [];
}

function readFileAsText(file) {
  if (typeof readTextFromFile === "function") return readTextFromFile(file);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

export class MQPreparedPollsApp extends Application {
  static get defaultOptions() {
    const merge = (typeof foundry !== "undefined" && foundry?.utils?.mergeObject)
      ? foundry.utils.mergeObject
      : Object.assign;
    return merge(super.defaultOptions, {
      id: "mq-prepared-polls",
      title: `${MQ.NAME}: Prepared Polls`,
      template: `modules/${MQ.ID}/templates/mq-prepared-polls.hbs`,
      width: 760,
      height: 680,
      resizable: true,
      classes: ["mq-app"],
    });
  }

  getData() {
    const version = game.modules.get(MQ.ID)?.version ?? MQ.VERSION;
    const polls = readLibrary()
      .map((poll) => ({
        ...poll,
        optionCount: Array.isArray(poll.options) ? poll.options.length : 0,
        modeLabel: poll.mode === QUERY_MODES.MULTI ? "Multiple" : "Single",
        optionsText: Array.isArray(poll.options) ? poll.options.join("\n") : "",
      }))
      .sort((a, b) => String(a.title).localeCompare(String(b.title)));
    return { isGM: game.user?.isGM, polls, count: polls.length, version };
  }

  activateListeners(html) {
    super.activateListeners(html);
    const root = rootOf(html);
    if (!root) return;

    root.querySelector("[data-action='new']")?.addEventListener("click", () => this.editPoll());
    root.querySelector("[data-action='import']")?.addEventListener("click", () => {
      const input = root.querySelector("[data-mq-import-file]");
      if (input) input.click();
      else this.importPolls();
    });
    root.querySelector("[data-action='export-all']")?.addEventListener("click", () => this.exportAll());
    root.querySelector("[data-mq-import-file]")?.addEventListener("change", async (event) => {
      const file = event.currentTarget?.files?.[0];
      event.currentTarget.value = "";
      if (!file) return;
      try {
        await this.importPollsFromText(await readFileAsText(file));
      } catch (err) {
        console.warn(`[${MQ.ABBR}] import failed`, err);
        ui.notifications.error(`${MQ.ABBR}: Import failed. Check the JSON file.`);
      }
    });

    root.querySelectorAll("[data-action='run']").forEach((el) => el.addEventListener("click", () => this.runPoll(el.dataset.pollId)));
    root.querySelectorAll("[data-action='edit']").forEach((el) => el.addEventListener("click", () => this.editPoll(el.dataset.pollId)));
    root.querySelectorAll("[data-action='duplicate']").forEach((el) => el.addEventListener("click", () => this.duplicatePoll(el.dataset.pollId)));
    root.querySelectorAll("[data-action='export']").forEach((el) => el.addEventListener("click", () => this.exportPoll(el.dataset.pollId)));
    root.querySelectorAll("[data-action='delete']").forEach((el) => el.addEventListener("click", () => this.deletePoll(el.dataset.pollId)));
  }

  async runPoll(id) {
    if (!game.user?.isGM) return ui.notifications.warn(`${MQ.ABBR}: GM only.`);
    const poll = readLibrary().find((item) => item.id === id);
    if (!poll) return;
    await createQueryMessage({
      title: poll.title,
      options: Array.isArray(poll.options) ? poll.options.slice() : [],
      mode: poll.mode,
    });
  }

  editPoll(id = "") {
    if (!game.user?.isGM) return ui.notifications.warn(`${MQ.ABBR}: GM only.`);
    const existing = readLibrary().find((item) => item.id === id) ?? null;
    const content = `<form class="mq-poll-form mq-popup-body">
      <p class="mq-popup-sentence">${existing ? `Change the prepared poll <strong>${esc(existing.title)}</strong>.` : "Prepare a poll to run later from this list."}</p>
      <label class="mq-popup-field"><span>Title</span><input type="text" name="title" value="${esc(existing?.title ?? "")}" /></label>
      <label class="mq-popup-field"><span>Players may pick</span><select name="mode">
        <option value="${QUERY_MODES.SINGLE}" ${existing?.mode !== QUERY_MODES.MULTI ? "selected" : ""}>Single choice</option>
        <option value="${QUERY_MODES.MULTI}" ${existing?.mode === QUERY_MODES.MULTI ? "selected" : ""}>Multiple choice</option>
      </select></label>
      <label class="mq-popup-field"><span>Options</span><textarea name="options" class="mq-popup-options">${esc((existing?.options ?? []).join("\n"))}</textarea><small>One option per line.</small></label>
      <label class="mq-popup-field"><span>GM notes</span><textarea name="notes" class="mq-popup-notes">${esc(existing?.notes ?? "")}</textarea><small>Only the GM sees these.</small></label>
    </form>`;

    new Dialog({
      title: existing ? "Edit prepared poll" : "New prepared poll",
      content,
      buttons: {
        save: {
          label: "Save poll",
          icon: '<i class="fa-solid fa-floppy-disk"></i>',
          callback: async (html) => {
            const poll = normalizePoll({
              id: existing?.id,
              title: formValue(html, "[name='title']"),
              mode: formValue(html, "[name='mode']"),
              options: formValue(html, "[name='options']"),
              notes: formValue(html, "[name='notes']"),
            }, existing ?? {});
            if (!poll.options.length) return ui.notifications.warn(`${MQ.ABBR}: Add at least one option.`);
            const polls = readLibrary().filter((item) => item.id !== poll.id);
            polls.push(poll);
            await writeLibrary(polls);
            this.render(false);
          },
        },
        cancel: { label: "Cancel", icon: '<i class="fa-solid fa-xmark"></i>' },
      },
      default: "save",
    }, { classes: ["dialog", "mq-popup", "mq-poll-edit-window"], width: 460 }).render(true);
  }

  async duplicatePoll(id) {
    const poll = readLibrary().find((item) => item.id === id);
    if (!poll) return;
    const copy = normalizePoll({ ...poll, id: randomId(), title: `${poll.title} Copy` });
    await writeLibrary(readLibrary().concat(copy));
    this.render(false);
  }

  exportPoll(id) {
    const poll = readLibrary().find((item) => item.id === id);
    if (!poll) return;
    downloadJson({ module: MQ.ID, version: 1, poll }, `${MQ.ID}-${poll.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.json`);
  }

  exportAll() {
    downloadJson({ module: MQ.ID, version: 1, polls: readLibrary() }, `${MQ.ID}-prepared-polls.json`);
  }

  importPolls() {
    if (!game.user?.isGM) return ui.notifications.warn(`${MQ.ABBR}: GM only.`);
    const content = `<form class="mq-poll-form mq-popup-body">
      <p class="mq-popup-sentence">Paste the JSON of one or more exported polls. They are added to the list; nothing is replaced.</p>
      <label class="mq-popup-field"><span>Poll JSON</span><textarea name="json" class="mq-popup-json"></textarea></label>
    </form>`;
    new Dialog({
      title: "Import prepared polls",
      content,
      buttons: {
        import: {
          label: "Import polls",
          icon: '<i class="fa-solid fa-file-import"></i>',
          callback: async (html) => {
            try {
              await this.importPollsFromText(formValue(html, "[name='json']"));
            } catch (err) {
              console.warn(`[${MQ.ABBR}] import failed`, err);
              ui.notifications.error(`${MQ.ABBR}: Import failed. Check the JSON format.`);
            }
          },
        },
        cancel: { label: "Cancel", icon: '<i class="fa-solid fa-xmark"></i>' },
      },
      default: "import",
    }, { classes: ["dialog", "mq-popup", "mq-poll-import-window"], width: 520 }).render(true);
  }

  async importPollsFromText(text) {
    const imported = parseImportedPolls(text);
    if (!imported.length) return ui.notifications.warn(`${MQ.ABBR}: No polls found in JSON.`);
    const current = readLibrary();
    const existingIds = new Set(current.map((poll) => poll.id));
    const normalized = imported
      .map((poll) => {
        const next = normalizePoll(poll);
        if (existingIds.has(next.id)) next.id = randomId();
        existingIds.add(next.id);
        return next;
      })
      .filter((poll) => poll.options.length);
    await writeLibrary(current.concat(normalized));
    ui.notifications.info(`${MQ.ABBR}: Imported ${normalized.length} prepared poll(s).`);
    this.render(false);
    return normalized;
  }

  deletePoll(id) {
    const poll = readLibrary().find((item) => item.id === id);
    if (!poll) return;
    new Dialog({
      title: "Delete prepared poll",
      content: `<div class="mq-popup-body">
        <p class="mq-popup-sentence">Delete the prepared poll <strong>${esc(poll.title)}</strong>?</p>
        <p class="mq-popup-fact"><i class="fa-solid fa-list-ul"></i> ${(poll.options ?? []).length} option(s)</p>
        <p class="mq-popup-note">It goes from this list only. Polls already posted in chat or saved in journals stay.</p>
      </div>`,
      buttons: {
        delete: {
          label: "Delete poll",
          icon: '<i class="fa-solid fa-trash"></i>',
          callback: async () => {
            await writeLibrary(readLibrary().filter((item) => item.id !== id));
            this.render(false);
          },
        },
        cancel: { label: "Keep poll", icon: '<i class="fa-solid fa-xmark"></i>' },
      },
      default: "cancel",
    }, { classes: ["dialog", "mq-popup", "mq-poll-delete-window"], width: 420 }).render(true);
  }
}
