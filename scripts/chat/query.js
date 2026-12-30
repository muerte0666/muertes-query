import { MQ, QUERY_MODES } from "../utils/constants.js";
import { saveAggregateToJournal, saveQueryToJournal, summarizeAggregate, summarizeQuery } from "../utils/journal.js";

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function randomId() {
  if (typeof foundry !== "undefined" && foundry?.utils?.randomID) return foundry.utils.randomID(16);
  return Math.random().toString(36).slice(2, 18);
}

function setting(name, fallback) {
  try {
    return game.settings.get(MQ.ID, name);
  } catch (_e) {
    return fallback;
  }
}

function setUserVote(state, userId, selected) {
  if (!state.votes) state.votes = {};
  const choices = Array.isArray(selected) ? selected.filter(Number.isInteger) : [];
  // Foundry merges flags: a key that is deleted here would stay in the message, an empty list is saved.
  state.votes[userId] = choices;
}

function clamp01(value, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(1, n));
}

function hexToRgba(value, opacity) {
  const raw = String(value ?? "").trim();
  const hex = raw.startsWith("#") ? raw.slice(1) : raw;
  const full = hex.length === 3
    ? hex.split("").map((c) => `${c}${c}`).join("")
    : hex;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return `rgba(0, 0, 0, ${opacity})`;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}

async function renderMqTemplate(path, data) {
  const renderer = (typeof foundry !== "undefined" ? foundry?.applications?.handlebars?.renderTemplate : null) ?? globalThis.renderTemplate;
  return renderer(path, data);
}

export function parseQueryCommand(message) {
  const raw = String(message ?? "").replace(/\r\n/g, "\n").trim();
  const match = raw.match(/^(\/query|!mq|!query)(?=\s|$)([\s\S]*)$/i);
  if (!match) return null;

  let body = String(match[2] ?? "").trim();
  const firstLineEnd = body.indexOf("\n");
  let header = firstLineEnd >= 0 ? body.slice(0, firstLineEnd).trim() : body.trim();
  const optionBlock = firstLineEnd >= 0 ? body.slice(firstLineEnd + 1) : "";

  let mode = setting("defaultMode", QUERY_MODES.SINGLE);
  const tokens = header.split(/\s+/).filter(Boolean);
  const kept = [];
  for (const token of tokens) {
    const lower = token.toLowerCase();
    if (["-toggle", "-multi", "-multiple", "-checkbox", "-checkboxes"].includes(lower)) {
      mode = QUERY_MODES.MULTI;
      continue;
    }
    if (["-single", "-radio", "-bubble", "-bubbles"].includes(lower)) {
      mode = QUERY_MODES.SINGLE;
      continue;
    }
    kept.push(token);
  }
  header = kept.join(" ").trim();

  const options = optionBlock
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  return {
    title: header || "Query",
    options,
    mode: mode === QUERY_MODES.MULTI ? QUERY_MODES.MULTI : QUERY_MODES.SINGLE,
  };
}

export function createState(parsed) {
  const visible = setting("defaultResultsVisibility", "gm-only") === "public";
  const seriesId = parsed.seriesId || randomId();
  return {
    id: randomId(),
    seriesId,
    seriesTitle: parsed.seriesTitle || parsed.title,
    runIndex: Number(parsed.runIndex ?? 1) || 1,
    title: parsed.title,
    mode: parsed.mode,
    options: parsed.options,
    votes: {},
    revealed: visible,
    locked: false,
    saved: false,
    createdAt: Date.now(),
    createdBy: game.user?.id ?? "",
    createdByName: game.user?.name ?? "Unknown",
  };
}

export function getState(message) {
  return foundry.utils.deepClone(message?.flags?.[MQ.ID]?.[MQ.FLAG_STATE] ?? {});
}

function queryMessages() {
  const messages = game.messages?.contents ?? Array.from(game.messages ?? []);
  return messages.filter((message) => message?.flags?.[MQ.ID]?.[MQ.FLAG_STATE]);
}

export function getSeriesStates(seriesId) {
  if (!seriesId) return [];
  return queryMessages()
    .filter((message) => message.flags[MQ.ID][MQ.FLAG_STATE].seriesId === seriesId)
    .map((message) => getState(message))
    .sort((a, b) => Number(a.runIndex ?? 1) - Number(b.runIndex ?? 1) || Number(a.createdAt ?? 0) - Number(b.createdAt ?? 0));
}

function nextRunIndex(seriesId) {
  const runs = getSeriesStates(seriesId).map((state) => Number(state.runIndex ?? 1)).filter(Number.isFinite);
  return runs.length ? Math.max(...runs) + 1 : 1;
}

function nextRunIndexForState(state) {
  const fromMessages = state?.seriesId ? nextRunIndex(state.seriesId) : 1;
  const fromState = (Number(state?.runIndex ?? 1) || 1) + 1;
  return Math.max(fromMessages, fromState);
}

function resultListHtml(title, rows, extraClass = "") {
  return `<div class="mq-gm-results${extraClass}"><div class="mq-gm-results-title">${esc(title)}</div>${rows.map((row) => `
    <div class="mq-gm-result-row"><span>${esc(row.option)}</span><b>${esc(row.count)}</b><em>${esc(row.voters.join(", ") || "No votes")}</em></div>`).join("")}</div>`;
}

// Built on the GM's computer only. The chat message goes to every player, so it must not contain hidden results.
export function gmResultsHtml(state) {
  let html = resultListHtml("GM Results", summarizeQuery(state).rows);
  const runs = state.seriesId ? getSeriesStates(state.seriesId) : [];
  if (runs.length > 1) {
    const all = summarizeAggregate(runs);
    html += resultListHtml(`Overall Results - ${all.runCount} Runs / ${all.totalRespondents} Responses`, all.rows, " mq-gm-overall");
  }
  return html;
}

async function renderCardHtml(state) {
  const summary = summarizeQuery(state);
  const showPublicNames = Boolean(setting("showVoterNamesToPlayers", false));
  const canSeeResults = Boolean(state.revealed);
  const canSeeNames = Boolean(state.revealed && showPublicNames);
  const highlightWinners = Boolean(state.locked && state.revealed);
  const winningCount = highlightWinners
    ? Math.max(0, ...summary.rows.map((row) => Number(row.count) || 0))
    : 0;
  const borderColor = esc(setting("chatCardBorderColor", setting("chatCardAccentColor", "#ff7a00")));
  const tintColor = setting("chatCardTintColor", "#000000");
  const tintOpacity = clamp01(setting("chatCardTintOpacity", setting("chatCardFillOpacity", 0.14)), 0.14);
  const tintBackground = esc(hexToRgba(tintColor, tintOpacity));

  const options = state.options.map((label, index) => {
    const row = summary.rows.find((r) => r.index === index) ?? { count: 0, voters: [] };
    return {
      label,
      index,
      checked: false,
      count: row.count,
      voters: canSeeNames ? row.voters.join(", ") : "",
      canSeeNames,
      isWinner: highlightWinners && winningCount > 0 && row.count === winningCount,
    };
  });

  return renderMqTemplate(`modules/${MQ.ID}/templates/chat/query-card.hbs`, {
    state,
    moduleName: MQ.NAME,
    moduleVersion: game.modules.get(MQ.ID)?.version ?? MQ.VERSION,
    options,
    canVote: !state.locked,
    canSeeResults,
    respondentCount: summary.totalRespondents,
    modeLabel: state.mode === QUERY_MODES.MULTI ? "Multiple Choice" : "Single Choice",
    modeIcon: state.mode === QUERY_MODES.MULTI ? "fa-square-check" : "fa-circle-dot",
    borderColor,
    tintBackground,
  });
}

export async function createQueryMessage(parsed) {
  if (!parsed.options.length) {
    ui.notifications.warn(`${MQ.ABBR}: Add one option per line after the title.`);
    return null;
  }
  if (!game.user?.isGM && !setting("playersCanCreateQueries", false)) {
    ui.notifications.warn(`${MQ.ABBR}: Only the GM can create queries in this world.`);
    return null;
  }

  const state = createState(parsed);
  const content = await renderCardHtml(state);
  return ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ alias: MQ.NAME }),
    content,
    flags: { [MQ.ID]: { [MQ.FLAG_STATE]: state } },
  });
}

async function createRerunMessage(state) {
  return createNextRunFromState(state);
}

export async function createNextRunFromState(state) {
  return createQueryMessage({
    title: state.seriesTitle || state.title,
    options: Array.isArray(state.options) ? state.options.slice() : [],
    mode: state.mode,
    seriesId: state.seriesId,
    seriesTitle: state.seriesTitle || state.title,
    runIndex: nextRunIndexForState(state),
  });
}

// Writes only what changed, so another GM's action at the same moment is not undone.
async function updateMessageState(message, changes, cardState = null) {
  const update = { flags: { [MQ.ID]: { [MQ.FLAG_STATE]: changes } } };
  if (cardState) update.content = await renderCardHtml(cardState);
  await message.update(update);
}

const queues = new Map();

// Votes and GM actions on one card run one after another, so none works with an outdated state.
function inOrder(messageId, task) {
  const run = (queues.get(messageId) ?? Promise.resolve()).then(task);
  const settled = run.catch(() => {}).then(() => {
    if (queues.get(messageId) === settled) queues.delete(messageId);
  });
  queues.set(messageId, settled);
  return run;
}

// Checked on the voter's side, so the voter gets the message and not the GM.
export function voteProblem({ messageId, userId }) {
  const state = getState(game.messages?.get(messageId));
  if (state.votes?.[userId]?.length && !game.users?.get(userId)?.isGM && !setting("playersCanChangeVotes", true)) {
    return "This query does not allow changed votes.";
  }
  return "";
}

// Clicks mean "on" or "off" as the user saw the card. A double click or a message that arrives twice then does no harm.
export function withIntent(payload) {
  const state = getState(game.messages?.get(payload.messageId));
  if (payload.type === "vote") return { ...payload, on: !state.votes?.[payload.userId]?.includes(Number(payload.optionIndex)) };
  if (payload.action === "reveal") return { ...payload, on: !state.revealed };
  if (payload.action === "lock") return { ...payload, on: !state.locked };
  return payload;
}

export function applyVote(vote) {
  return inOrder(vote.messageId, () => countVote(vote));
}

async function countVote({ messageId, userId, optionIndex, on }) {
  const message = game.messages?.get(messageId);
  if (!message) return;
  const state = getState(message);
  if (!state?.id || state.locked) return;
  if (!userId) return;

  const idx = Number(optionIndex);
  if (!Number.isInteger(idx) || idx < 0 || idx >= state.options.length) return;

  const current = Array.isArray(state.votes?.[userId]) ? state.votes[userId].slice() : [];
  const voter = game.users?.get(userId);
  const canChange = voter?.isGM || setting("playersCanChangeVotes", true);
  if (!canChange && current.length) return;
  const wasOn = current.includes(idx);
  const turnOn = typeof on === "boolean" ? on : !wasOn;
  if (turnOn === wasOn) return;

  if (state.mode === QUERY_MODES.MULTI) {
    const next = turnOn
      ? current.concat(idx).sort((a, b) => a - b)
      : current.filter((n) => n !== idx);
    setUserVote(state, userId, next);
  } else {
    setUserVote(state, userId, turnOn ? [idx] : []);
  }

  state.saved = false;
  await updateMessageState(message, { votes: { [userId]: state.votes[userId] }, saved: false }, state);
}

export async function applyControl(control) {
  // The outcome window stays open for a while. Voting goes on meanwhile, so ask before taking a turn.
  if (control.action === "outcome" && !control.outcome && game.user?.isGM) {
    const state = getState(game.messages?.get(control.messageId));
    const outcome = state?.id ? await promptOutcome(state) : "";
    if (!outcome) return;
    control = { ...control, outcome };
  }
  return inOrder(control.messageId, () => runControl(control));
}

async function runControl({ messageId, action, outcome = "", userId = "", on }) {
  const message = game.messages?.get(messageId);
  if (!message) return;
  const state = getState(message);
  if (!state?.id) return;
  const requestingUser = userId ? game.users?.get(userId) : game.user;
  if (!game.user?.isGM || !requestingUser?.isGM) {
    ui.notifications.warn(`${MQ.ABBR}: GM only.`);
    return;
  }

  if (action === "reveal") {
    state.revealed = on ?? !state.revealed;
    await updateMessageState(message, { revealed: state.revealed }, state);
  }
  if (action === "lock") {
    if (on === state.locked) return;
    state.locked = on ?? !state.locked;
    if (state.locked && setting("autoSaveOnLock", false) && !state.saved) {
      state.saved = true;
      await saveQueryToJournal(state);
    }
    await updateMessageState(message, { locked: state.locked, saved: state.saved }, state);
  }
  if (action === "save") {
    state.saved = true;
    await saveQueryToJournal(state);
    await updateMessageState(message, { saved: true });
  }
  if (action === "outcome") {
    if (outcome) {
      state.saved = true;
      state.outcome = outcome;
      await saveQueryToJournal(state, { outcome });
      await updateMessageState(message, { saved: true, outcome });
    }
  }
  if (action === "rerun") {
    await createRerunMessage(state);
  }
  if (action === "aggregate") {
    await saveAggregateToJournal(getSeriesStates(state.seriesId));
  }
}

async function promptOutcome(state) {
  return new Promise((resolve) => {
    const content = `<form class="mq-outcome-form mq-popup-body">
      <p class="mq-popup-sentence">What came of the poll <strong>${esc(state.title)}</strong>?</p>
      <label class="mq-popup-field"><span>Outcome</span><textarea name="outcome" class="mq-popup-notes" placeholder="Final outcome or GM note"></textarea></label>
      <p class="mq-popup-note">It is saved with the results in the poll's journal page.</p>
    </form>`;
    new Dialog({
      title: "Poll outcome",
      content,
      buttons: {
        save: {
          label: "Save outcome",
          icon: '<i class="fa-solid fa-floppy-disk"></i>',
          callback: (html) => resolve(html.find?.("[name='outcome']")?.val?.() ?? html.querySelector?.("[name='outcome']")?.value ?? ""),
        },
        cancel: {
          label: "Cancel",
          icon: '<i class="fa-solid fa-xmark"></i>',
          callback: () => resolve(""),
        },
      },
      default: "save",
      close: () => resolve(""),
    }, { classes: ["dialog", "mq-popup", "mq-outcome-window"], width: 440 }).render(true);
  });
}

function rootOf(html) {
  if (html instanceof HTMLElement) return html;
  if (html?.[0] instanceof HTMLElement) return html[0];
  return null;
}

function pagesOfJournal(journal) {
  return journal?.pages?.contents ?? journal?.pages ?? [];
}

function stateFromJournalPage(page) {
  return foundry.utils.deepClone(page?.flags?.[MQ.ID]?.state ?? page?.getFlag?.(MQ.ID, "state") ?? {});
}

function findJournalQueryState(queryId, app) {
  const document = app?.document;
  if (document?.documentName === "JournalEntryPage") {
    const state = stateFromJournalPage(document);
    if (state?.id === queryId) return state;
  }

  const journals = [];
  if (document?.documentName === "JournalEntry") journals.push(document);
  if (document?.parent?.documentName === "JournalEntry") journals.push(document.parent);
  journals.push(...(game.journal?.contents ?? []));

  for (const journal of journals) {
    for (const page of pagesOfJournal(journal)) {
      const state = stateFromJournalPage(page);
      if (state?.id === queryId) return state;
    }
  }
  return null;
}

function ensureJournalRerunButton(app, root) {
  if (!game.user?.isGM) return;
  const query = root.querySelector(".mq-journal-query");
  if (!query || query.querySelector("[data-mq-journal-rerun]")) return;

  const state = app?.document?.documentName === "JournalEntryPage" ? stateFromJournalPage(app.document) : null;
  if (!state?.id) return;

  const action = document.createElement("p");
  action.innerHTML = `<button type="button" data-mq-journal-rerun data-query-id="${esc(state.id)}">
    <i class="fas fa-repeat"></i> Run Again
  </button>`;
  query.querySelector("h2")?.after(action);
}

// Foundry reports one page several times: for each class of its sheet, and again whenever the journal redraws around it.
const rerunButtons = new WeakSet();

function attachJournalRerunHandlers(app, html) {
  const root = rootOf(html);
  if (!root) return;
  ensureJournalRerunButton(app, root);
  root.querySelectorAll("[data-mq-journal-rerun]").forEach((el) => {
    if (!game.user?.isGM) {
      el.remove();
      return;
    }
    if (rerunButtons.has(el)) return;
    rerunButtons.add(el);

    el.addEventListener("click", async (event) => {
      event.preventDefault();
      const queryId = el.dataset.mqJournalRerun || el.dataset.queryId || "";
      const state = findJournalQueryState(queryId, app);
      if (!state?.id) return ui.notifications.warn(`${MQ.ABBR}: Could not find saved query state.`);
      await createNextRunFromState(state);
      ui.notifications.info(`${MQ.ABBR}: Next run created.`);
    });
  });
}

function syncActiveVoteIndicators(message, card) {
  const state = getState(message);
  const userId = game.user?.id ?? "";
  const selectedByMe = Array.isArray(state?.votes?.[userId]) ? state.votes[userId] : [];
  const isMulti = state?.mode === QUERY_MODES.MULTI;

  card.querySelectorAll("[data-mq-vote]").forEach((el) => {
    const optionIndex = Number(el.dataset.mqVote);
    const selected = selectedByMe.includes(optionIndex);
    el.classList.toggle("is-selected", selected);
    el.setAttribute("aria-pressed", String(selected));

    const icon = el.querySelector(".mq-choice-icon i");
    if (!icon) return;
    icon.classList.toggle("fa-square-check", isMulti && selected);
    icon.classList.toggle("fa-square", isMulti && !selected);
    icon.classList.toggle("fa-circle-dot", !isMulti && selected);
    icon.classList.toggle("fa-circle", !isMulti && !selected);
  });
}

export function registerQueryCardHandlers() {
  Hooks.on("renderChatMessageHTML", (message, html) => {
    const root = rootOf(html);
    const card = root?.querySelector?.(".mq-query-card");
    if (!card) return;
    root?.classList?.add("mq-chat-message");
    card.closest?.(".chat-message")?.classList?.add("mq-chat-message");
    syncActiveVoteIndicators(message, card);
    if (game.user?.isGM) {
      // Cards from older versions carry their own copy.
      card.querySelectorAll(".mq-gm-results").forEach((el) => el.remove());
      card.querySelector(".mq-card-actions")?.insertAdjacentHTML("afterbegin", gmResultsHtml(getState(message)));
    }
    const messageId = message.id;

    card.querySelectorAll("[data-mq-vote]").forEach((el) => {
      el.addEventListener("click", (event) => {
        event.preventDefault();
        const optionIndex = Number(el.dataset.mqVote);
        game[MQ.NS]?.vote?.({ messageId, optionIndex });
      });
    });

    card.querySelectorAll("[data-mq-control]").forEach((el) => {
      el.addEventListener("click", (event) => {
        event.preventDefault();
        const action = el.dataset.mqControl;
        game[MQ.NS]?.control?.({ messageId, action });
      });
    });

  });
}

export function registerJournalQueryHandlers() {
  Hooks.on("renderJournalEntrySheet", attachJournalRerunHandlers);
  Hooks.on("renderJournalEntryPageSheet", attachJournalRerunHandlers);
  Hooks.on("renderJournalTextPageSheet", attachJournalRerunHandlers);
}
