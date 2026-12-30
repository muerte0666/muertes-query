import { MQ } from "./constants.js";
import { applyVote, applyControl, voteProblem } from "../chat/query.js";

function gmUser() {
  return game.users?.activeGM ?? game.users?.find?.((u) => u.active && u.isGM) ?? null;
}

function shouldHandleAsGM(payload) {
  if (!game.user?.isGM) return false;
  const gm = gmUser();
  return !gm || gm.id === game.user.id || payload?.gmId === game.user.id;
}

export function registerSocketHandlers() {
  game.socket?.on(MQ.SOCKET, async (payload = {}) => {
    try {
      if (!payload?.type) return;
      if (!shouldHandleAsGM(payload)) return;
      if (payload.type === "vote") await applyVote(payload);
      if (payload.type === "control") await applyControl(payload);
    } catch (err) {
      console.error(`[${MQ.ABBR}] socket error`, err);
    }
  });
}

export function emitOrRunGM(payload) {
  const data = { ...payload, gmId: gmUser()?.id ?? "" };
  if (game.user?.isGM) {
    if (payload.type === "vote") return applyVote(data);
    if (payload.type === "control") return applyControl(data);
  }
  const problem = payload.type !== "vote" ? "" : data.gmId ? voteProblem(data) : "No GM is online to count your vote.";
  if (problem) {
    ui.notifications.warn(`${MQ.ABBR}: ${problem}`);
    return null;
  }
  game.socket?.emit(MQ.SOCKET, data);
  return null;
}
