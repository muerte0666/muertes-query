import { MQ } from "./constants.js";

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function stamp(ms = Date.now()) {
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function pagesOf(journal) {
  return journal?.pages?.contents ?? journal?.pages ?? [];
}

export async function ensureQueryJournal() {
  const name = game.settings.get(MQ.ID, "journalName") || "Muerte's Queries";
  let journal = game.journal?.contents?.find((j) => j.name === name) ?? null;
  if (!journal) {
    journal = await JournalEntry.create({
      name,
      ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE },
    });
  }

  const pages = pagesOf(journal);
  if (!pages.some((p) => p.name === "Overview")) {
    await journal.createEmbeddedDocuments("JournalEntryPage", [{
      name: "Overview",
      type: "text",
      text: {
        format: 1,
        content: `<div class="mq-journal-overview"><h2>${esc(MQ.NAME)}</h2><p>Saved query results and outcomes are recorded here.</p></div>`,
      },
    }]);
  }
  return journal;
}

export function summarizeQuery(state) {
  const votes = state?.votes ?? {};
  const options = Array.isArray(state?.options) ? state.options : [];
  const rows = options.map((option, index) => {
    const voterIds = Object.entries(votes)
      .filter(([, selected]) => Array.isArray(selected) && selected.includes(index))
      .map(([userId]) => userId);
    const voters = voterIds.map((id) => game.users?.get(id)?.name ?? "Unknown");
    return { index, option, count: voterIds.length, voters };
  });
  const totalRespondents = Object.values(votes).filter((selected) => Array.isArray(selected) && selected.length).length;
  return { rows, totalRespondents };
}

export function summarizeAggregate(states = []) {
  const byOption = new Map();
  let totalRespondents = 0;

  for (const state of states) {
    const summary = summarizeQuery(state);
    totalRespondents += summary.totalRespondents;
    for (const row of summary.rows) {
      const key = String(row.option ?? "").trim().toLowerCase();
      if (!key) continue;
      const existing = byOption.get(key) ?? {
        option: row.option,
        count: 0,
        voters: [],
        runs: 0,
      };
      existing.count += row.count;
      existing.voters.push(...row.voters.map((name) => `${name} (Run ${state.runIndex ?? 1})`));
      existing.runs += row.count > 0 ? 1 : 0;
      byOption.set(key, existing);
    }
  }

  const rows = Array.from(byOption.values()).sort((a, b) => b.count - a.count || a.option.localeCompare(b.option));
  return { rows, totalRespondents, runCount: states.length };
}

export function buildJournalHtml(state, { outcome = state?.outcome ?? "" } = {}) {
  const summary = summarizeQuery(state);
  const rows = summary.rows.map((row) => `<tr>
    <td>${esc(row.option)}</td>
    <td style="text-align:right;">${esc(row.count)}</td>
    <td>${esc(row.voters.join(", ") || "-")}</td>
  </tr>`).join("");

  const created = state?.createdAt ? stamp(state.createdAt) : stamp();
  const locked = state?.locked ? "Yes" : "No";
  const revealed = state?.revealed ? "Yes" : "No";
  const mode = state?.mode === "multi" ? "Multiple choice" : "Single choice";
  const runInfo = state?.seriesId
    ? `<b>Series:</b> ${esc(state.seriesTitle ?? state.title ?? "Query")}<br>
    <b>Run:</b> ${esc(state.runIndex ?? 1)}<br>`
    : "";
  const outcomeHtml = outcome
    ? `<h3>Outcome</h3><p>${esc(outcome).replace(/\r?\n/g, "<br>")}</p>`
    : "";

  return `<div class="mq-journal-query">
    <h2>${esc(state?.title ?? "Query")}</h2>
    <p><button type="button" data-mq-journal-rerun data-query-id="${esc(state?.id ?? "")}">
      <i class="fas fa-repeat"></i> Run Again
    </button></p>
    <p><b>Created:</b> ${esc(created)}<br>
    <b>Created by:</b> ${esc(state?.createdByName ?? "Unknown")}<br>
    ${runInfo}
    <b>Mode:</b> ${esc(mode)}<br>
    <b>Respondents:</b> ${esc(summary.totalRespondents)}<br>
    <b>Locked:</b> ${esc(locked)}<br>
    <b>Revealed:</b> ${esc(revealed)}</p>
    ${outcomeHtml}
    <h3>Results</h3>
    <table class="mq-journal-table" style="width:100%;border-collapse:collapse;">
      <thead><tr><th style="text-align:left;">Option</th><th style="text-align:right;">Votes</th><th style="text-align:left;">Voters</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="3">No options recorded.</td></tr>`}</tbody>
    </table>
    <details style="margin-top:8px;">
      <summary>Stored query JSON</summary>
      <textarea style="width:100%;height:220px;">${esc(JSON.stringify(state, null, 2))}</textarea>
    </details>
  </div>`;
}

export function buildAggregateJournalHtml(states = []) {
  const first = states[0] ?? {};
  const aggregate = summarizeAggregate(states);
  const rows = aggregate.rows.map((row) => `<tr>
    <td>${esc(row.option)}</td>
    <td style="text-align:right;">${esc(row.count)}</td>
    <td style="text-align:right;">${esc(row.runs)}</td>
    <td>${esc(row.voters.join(", ") || "-")}</td>
  </tr>`).join("");

  const runRows = states.map((state) => {
    const summary = summarizeQuery(state);
    const parts = summary.rows.map((row) => `${row.option}: ${row.count}`).join("; ");
    return `<tr>
      <td style="text-align:right;">${esc(state.runIndex ?? 1)}</td>
      <td>${esc(stamp(state.createdAt ?? Date.now()))}</td>
      <td style="text-align:right;">${esc(summary.totalRespondents)}</td>
      <td>${esc(parts || "No votes")}</td>
    </tr>`;
  }).join("");

  return `<div class="mq-journal-aggregate">
    <h2>${esc(first.seriesTitle ?? first.title ?? "Query")} - Overall Results</h2>
    <p><b>Runs:</b> ${esc(aggregate.runCount)}<br>
    <b>Total responses across runs:</b> ${esc(aggregate.totalRespondents)}<br>
    <b>Series id:</b> ${esc(first.seriesId ?? "")}</p>
    <h3>Overall Totals</h3>
    <table class="mq-journal-table" style="width:100%;border-collapse:collapse;">
      <thead><tr><th style="text-align:left;">Option</th><th style="text-align:right;">Votes</th><th style="text-align:right;">Runs With Votes</th><th style="text-align:left;">Voters</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="4">No votes recorded.</td></tr>`}</tbody>
    </table>
    <h3>Run Ledger</h3>
    <table class="mq-journal-table" style="width:100%;border-collapse:collapse;">
      <thead><tr><th style="text-align:right;">Run</th><th style="text-align:left;">Created</th><th style="text-align:right;">Respondents</th><th style="text-align:left;">Results</th></tr></thead>
      <tbody>${runRows || `<tr><td colspan="4">No runs recorded.</td></tr>`}</tbody>
    </table>
    <details style="margin-top:8px;">
      <summary>Stored aggregate JSON</summary>
      <textarea style="width:100%;height:220px;">${esc(JSON.stringify(states, null, 2))}</textarea>
    </details>
  </div>`;
}

export async function saveQueryToJournal(state, { outcome = state?.outcome ?? "" } = {}) {
  if (!game.user?.isGM) {
    ui.notifications.warn(`${MQ.ABBR}: Only the GM can save query results.`);
    return null;
  }
  const journal = await ensureQueryJournal();
  const when = state?.createdAt ? stamp(state.createdAt) : stamp();
  const title = `${when} - ${state?.title ?? "Query"}`.slice(0, 90);
  const created = await journal.createEmbeddedDocuments("JournalEntryPage", [{
    name: title,
    type: "text",
    text: { format: 1, content: buildJournalHtml(state, { outcome }) },
    flags: { [MQ.ID]: { type: "query", queryId: state?.id ?? "", state } },
  }]);
  ui.notifications.info(`${MQ.ABBR}: Query saved to ${journal.name}.`);
  return created?.[0] ?? null;
}

export async function saveAggregateToJournal(states = []) {
  if (!game.user?.isGM) {
    ui.notifications.warn(`${MQ.ABBR}: Only the GM can save overall query results.`);
    return null;
  }
  const usable = states.filter((state) => state?.id);
  if (!usable.length) return null;
  const journal = await ensureQueryJournal();
  const first = usable[0];
  const title = `${stamp()} - Overall - ${first.seriesTitle ?? first.title ?? "Query"}`.slice(0, 90);
  const created = await journal.createEmbeddedDocuments("JournalEntryPage", [{
    name: title,
    type: "text",
    text: { format: 1, content: buildAggregateJournalHtml(usable) },
    flags: { [MQ.ID]: { type: "query-aggregate", seriesId: first.seriesId ?? "", states: usable } },
  }]);
  ui.notifications.info(`${MQ.ABBR}: Overall results saved to ${journal.name}.`);
  return created?.[0] ?? null;
}
