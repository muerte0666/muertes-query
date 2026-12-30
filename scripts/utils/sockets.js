import { MQ } from "./constants.js";
import { applyVote, applyControl, voteProblem, withIntent } from "../chat/query.js";

function gmUser() {
  return game.users?.activeGM ?? game.users?.find?.((u) => u.active && u.isGM) ?? null;
}

// One GM does all the counting. With two of them, votes would be lost or counted twice.
function isCountingGM() {
  if (!game.user?.isGM) return false;
  const gm = gmUser();
  return !gm || gm.id === game.user.id;
}

export function registerSocketHandlers() {
  game.socket?.on(MQ.SOCKET, async (payload = {}, senderId = "") => {
    try {
      if (!payload?.type) return;
      if (!isCountingGM()) return;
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
  if (payload.type === "vote" && isCountingGM()) return applyVote(data);
  // Saving and new runs stay with the GM who clicked; what changes the card goes to the counting GM.
  const changesCard = ["reveal", "lock"].includes(payload.action);
  if (payload.type === "control" && game.user?.isGM && (isCountingGM() || !changesCard)) return applyControl(data);
  const problem = payload.type !== "vote" ? "" : data.gmId ? voteProblem(data) : "No GM is online to count your vote.";
  if (problem) {
    ui.notifications.warn(`${MQ.ABBR}: ${problem}`);
    return null;
  }
  game.socket?.emit(MQ.SOCKET, data);
  return null;
}
