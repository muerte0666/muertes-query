import { MQ } from "./constants.js";
import { applyVote, applyControl, voteProblem, withIntent } from "../chat/query.js";

function gmUser() {
  return game.users?.activeGM ?? game.users?.find?.((u) => u.active && u.isGM) ?? null;
}

function shouldHandleAsGM(payload) {
  if (!game.user?.isGM) return false;
  const gm = gmUser();
  return !gm || gm.id === game.user.id || payload?.gmId === game.user.id;
}

export function registerSocketHandlers() {
  game.socket?.on(MQ.SOCKET, async (payload = {}, senderId = "") => {
    try {
      if (!payload?.type) return;
      if (!shouldHandleAsGM(payload)) return;
      // Foundry names the sender. The user id inside the message could be anyone's.
      const request = { ...payload, userId: senderId };
      if (payload.type === "vote") await applyVote(request);
      if (payload.type === "control" && game.users?.get(senderId)?.isGM) await applyControl(request);
    } catch (err) {
      console.error(`[${MQ.ABBR}] socket error`, err);
    }
  });
}

export function emitOrRunGM(payload) {
  const data = { ...withIntent(payload), gmId: gmUser()?.id ?? "" };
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
