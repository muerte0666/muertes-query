import { MQ } from "./utils/constants.js";
import { registerSettings } from "./utils/settings.js";
import { registerQueryCommands } from "./chat/commands.js";
import { registerJournalQueryHandlers, registerQueryCardHandlers } from "./chat/query.js";
import { registerSocketHandlers, emitOrRunGM } from "./utils/sockets.js";
import { MQHomeApp } from "./app/home-app.js";
import { MQPreparedPollsApp } from "./app/prepared-polls-app.js";

Hooks.once("init", () => {
  registerSettings();
  Handlebars.registerHelper("eq", (a, b) => a === b);
  Handlebars.registerHelper("not", (a) => !a);
  registerQueryCardHandlers();
  registerJournalQueryHandlers();
  registerQueryCommands();
});

Hooks.once("ready", () => {
  if (!game[MQ.NS]) game[MQ.NS] = {};
  game[MQ.NS].HomeApp = MQHomeApp;
  game[MQ.NS].PreparedPollsApp = MQPreparedPollsApp;
  game[MQ.NS].openHome = () => new MQHomeApp().render(true);
  game[MQ.NS].openLibrary = () => new MQPreparedPollsApp().render(true);
  game[MQ.NS].vote = ({ messageId, optionIndex }) => emitOrRunGM({
    type: "vote",
    messageId,
    optionIndex,
    userId: game.user?.id ?? "",
  });
  game[MQ.NS].control = ({ messageId, action }) => {
    if (!game.user?.isGM) {
      ui.notifications.warn(`${MQ.ABBR}: GM only.`);
      return null;
    }
    return emitOrRunGM({
      type: "control",
      messageId,
      action,
      userId: game.user?.id ?? "",
    });
  };

  registerSocketHandlers();
  document.body?.classList?.toggle("mq-user-is-gm", Boolean(game.user?.isGM));

  maybeShowStartupSplash();
});

async function maybeShowStartupSplash() {
  try {
    if (!game.user?.isGM) return;
    const showEveryStartup = Boolean(game.settings.get(MQ.ID, "showSplashOnStartup"));
    const version = game.modules.get(MQ.ID)?.version ?? MQ.VERSION;
    const last = game.settings.get(MQ.ID, "lastSplashVersion") || "";
    if (!showEveryStartup && last === version) return;
    new MQHomeApp().render(true);
    if (last !== version) await game.settings.set(MQ.ID, "lastSplashVersion", version);
  } catch (err) {
    console.warn(`[${MQ.ABBR}] startup splash failed`, err);
  }
}
