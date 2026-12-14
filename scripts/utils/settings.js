import { MQHomeApp, MQCommandsApp } from "../app/home-app.js";
import { MQ, QUERY_MODES } from "./constants.js";

export function registerSettings() {
  game.settings.registerMenu(MQ.ID, "home", {
    name: "Home / Splash", label: "Open Home", icon: "fas fa-square-poll-horizontal",
    hint: "Open Query's home, update highlights, and command help.",
    type: MQHomeApp, restricted: false,
  });
  game.settings.registerMenu(MQ.ID, "commands", {
    name: "Commands / Getting Started", label: "Open Commands", icon: "fas fa-book-open",
    hint: "Learn how to format questions, vote, and save results.",
    type: MQCommandsApp, restricted: false,
  });
  const version = game.modules.get(MQ.ID)?.version ?? MQ.VERSION;

  game.settings.register(MQ.ID, "defaultMode", {
    name: `${MQ.NAME} (v${version}) - Defaults: Query mode`,
    hint: "Default selection style when /query does not include an inline mode option.",
    scope: "world",
    config: true,
    type: String,
    choices: {
      [QUERY_MODES.SINGLE]: "Single choice (bubble)",
      [QUERY_MODES.MULTI]: "Multiple choice (checkbox)",
    },
    default: QUERY_MODES.SINGLE,
  });

  game.settings.register(MQ.ID, "defaultResultsVisibility", {
    name: "Defaults: Results visibility",
    hint: "Controls whether results start hidden, visible only to the GM, or visible to everyone.",
    scope: "world",
    config: true,
    type: String,
    choices: {
      "gm-only": "GM only until revealed",
      public: "Public immediately",
    },
    default: "gm-only",
  });

  game.settings.register(MQ.ID, "playersCanCreateQueries", {
    name: "Access: Players can create queries",
    hint: "If disabled, only GMs can create /query query cards.",
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
  });

  game.settings.register(MQ.ID, "playersCanChangeVotes", {
    name: "Access: Players can change votes before lock",
    hint: "If disabled, a player's first response is final unless the GM resets or creates a new query.",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
  });

  game.settings.register(MQ.ID, "showVoterNamesToPlayers", {
    name: "Reveal: Show voter names to players",
    hint: "If disabled, revealed public results show counts only. GMs always see names.",
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
  });

  game.settings.register(MQ.ID, "journalName", {
    name: "Journal: Query log name",
    hint: "Journal entry used when saving query results and outcomes.",
    scope: "world",
    config: true,
    type: String,
    default: "Muerte's Queries",
  });

  game.settings.register(MQ.ID, "autoSaveOnLock", {
    name: "Journal: Auto-save when locked",
    hint: "When enabled, locking a query automatically writes the result to the query journal.",
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
  });

  game.settings.register(MQ.ID, "showSplashOnStartup", {
    name: "Home/Splash: Show every startup",
    hint: "If enabled, shows the home/splash window every startup. If disabled, it only appears when this module's version changes.",
    scope: "client",
    config: true,
    type: Boolean,
    default: false,
  });

  game.settings.register(MQ.ID, "lastSplashVersion", {
    name: "Home/Splash: Last shown version",
    hint: "Internal client-side version marker for the startup home/splash window.",
    scope: "client",
    config: false,
    type: String,
    default: "",
  });

  game.settings.register(MQ.ID, "preparedPolls", {
    name: "Prepared poll library",
    hint: "Internal GM poll templates used by the prepared polls window.",
    scope: "world",
    config: false,
    type: Object,
    default: [],
  });

  game.settings.register(MQ.ID, "chatCardBorderColor", {
    name: "Chat Card: Border color",
    hint: "Outer border and primary icon color used on query chat cards.",
    scope: "world",
    config: true,
    type: String,
    default: "#ff7a00",
  });

  game.settings.register(MQ.ID, "chatCardTintColor", {
    name: "Chat Card: Inner tint color",
    hint: "Inner background tint color used inside query chat cards.",
    scope: "world",
    config: true,
    type: String,
    default: "#000000",
  });

  game.settings.register(MQ.ID, "chatCardTintOpacity", {
    name: "Chat Card: Inner tint opacity",
    hint: "Opacity of the query card inner tint.",
    scope: "world",
    config: true,
    type: Number,
    range: { min: 0, max: 1, step: 0.05 },
    default: 0.14,
  });
}
