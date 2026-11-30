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
    title: `${MQ.NAME}: Export JSON`,
    content: `<textarea style="width:100%;height:360px;">${esc(text)}</textarea>`,
    buttons: { close: { label: "Close" } },
  }).render(true);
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
    const content = `<form class="mq-poll-form">
      <div class="form-group"><label>Title</label><input type="text" name="title" value="${esc(existing?.title ?? "")}" /></div>
      <div class="form-group"><label>Mode</label><select name="mode">
        <option value="${QUERY_MODES.SINGLE}" ${existing?.mode !== QUERY_MODES.MULTI ? "selected" : ""}>Single choice</option>
        <option value="${QUERY_MODES.MULTI}" ${existing?.mode === QUERY_MODES.MULTI ? "selected" : ""}>Multiple choice</option>
      </select></div>
      <div class="form-group stacked"><label>Options</label><textarea name="options" style="height:170px;">${esc((existing?.options ?? []).join("\n"))}</textarea></div>
      <div class="form-group stacked"><label>GM Notes</label><textarea name="notes" style="height:90px;">${esc(existing?.notes ?? "")}</textarea></div>
    </form>`;

    new Dialog({
      title: existing ? "Edit Prepared Poll" : "New Prepared Poll",
      content,
      buttons: {
        save: {
          label: "Save",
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
        cancel: { label: "Cancel" },
      },
      default: "save",
    }).render(true);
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
    const content = `<form class="mq-poll-form">
      <div class="form-group stacked"><label>Paste Poll JSON</label><textarea name="json" style="height:320px;"></textarea></div>
    </form>`;
    new Dialog({
      title: "Import Prepared Polls",
      content,
      buttons: {
        import: {
          label: "Import",
          callback: async (html) => {
            try {
              await this.importPollsFromText(formValue(html, "[name='json']"));
            } catch (err) {
              console.warn(`[${MQ.ABBR}] import failed`, err);
              ui.notifications.error(`${MQ.ABBR}: Import failed. Check the JSON format.`);
            }
          },
        },
        cancel: { label: "Cancel" },
      },
      default: "import",
    }).render(true);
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
      title: "Delete Prepared Poll",
      content: `<p>Delete <b>${esc(poll.title)}</b>?</p>`,
      buttons: {
        delete: {
          label: "Delete",
          callback: async () => {
            await writeLibrary(readLibrary().filter((item) => item.id !== id));
            this.render(false);
          },
        },
        cancel: { label: "Cancel" },
      },
      default: "cancel",
    }).render(true);
  }
}
