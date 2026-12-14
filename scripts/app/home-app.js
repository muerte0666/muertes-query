import { MQ } from "../utils/constants.js";
import { ensureQueryJournal } from "../utils/journal.js";
import { MQPreparedPollsApp } from "./prepared-polls-app.js";

export class MQHomeApp extends FormApplication {
  async _updateObject() {}

  static get defaultOptions() {
    const merge = (typeof foundry !== "undefined" && foundry?.utils?.mergeObject)
      ? foundry.utils.mergeObject
      : Object.assign;
    return merge(super.defaultOptions, {
      id: "mq-home-splash",
      title: MQ.NAME,
      template: `modules/${MQ.ID}/templates/mq-home.hbs`,
      width: 780,
      height: 720,
      resizable: true,
      classes: ["mq-app"],
    });
  }

  getData() {
    const version = game.modules.get(MQ.ID)?.version ?? MQ.VERSION;
    const journalName = game.settings.get(MQ.ID, "journalName") || "Muerte's Queries";
    const journal = game.journal?.contents?.find((j) => j.name === journalName) ?? null;
    return {
      version,
      system: game.system?.id ?? "unknown",
      isGM: game.user?.isGM,
      journalName,
      journalExists: Boolean(journal),
      defaultMode: game.settings.get(MQ.ID, "defaultMode"),
      resultsVisibility: game.settings.get(MQ.ID, "defaultResultsVisibility"),
      playersCanCreate: game.settings.get(MQ.ID, "playersCanCreateQueries"),
      playersCanChange: game.settings.get(MQ.ID, "playersCanChangeVotes"),
      authorUrl: "https://startplaying.games/gm/muerte",
      discordUrl: "https://discord.gg/e3HCrdY5XN",
      patreonUrl: "https://www.patreon.com/c/Muerte0666",
    };
  }

  activateListeners(html) {
    super.activateListeners(html);
    html.find?.("[data-action='settings']").on("click", () => game.settings.sheet?.render(true));
    html.find?.("[data-action='library']").on("click", () => new MQPreparedPollsApp().render(true));
    html.find?.("[data-action='commands']").on("click", () => new MQCommandsApp().render(true));
    html.find?.("[data-action='close']").on("click", () => this.close());
    html.find?.("[data-action='journal']").on("click", async () => {
      if (!game.user?.isGM) return ui.notifications.warn(`${MQ.ABBR}: GM only.`);
      const journal = await ensureQueryJournal();
      journal.sheet?.render(true);
      this.render(false);
    });
  }
}

export class MQCommandsApp extends FormApplication {
  async _updateObject() {}

  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      id: "mq-commands", title: `${MQ.NAME}: Commands`,
      template: `modules/${MQ.ID}/templates/mq-commands.hbs`,
      width: 720, height: 680, resizable: true, classes: ["mq-app"],
    }, { inplace: false });
  }
}
