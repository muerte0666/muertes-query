import { MQ } from "../utils/constants.js";
import { MQHomeApp } from "../app/home-app.js";
import { MQPreparedPollsApp } from "../app/prepared-polls-app.js";
import { parseQueryCommand, createQueryMessage } from "./query.js";

function openHome() {
  try {
    const opener = game[MQ.NS]?.openHome;
    if (typeof opener === "function") return opener();
    return new MQHomeApp().render(true);
  } catch (err) {
    console.warn(`[${MQ.ABBR}] home splash failed`, err);
    return null;
  }
}

function openLibrary() {
  try {
    const opener = game[MQ.NS]?.openLibrary;
    if (typeof opener === "function") return opener();
    return new MQPreparedPollsApp().render(true);
  } catch (err) {
    console.warn(`[${MQ.ABBR}] prepared polls failed`, err);
    return null;
  }
}

function plainText(content) {
  const raw = String(content ?? "").trim();
  if (!raw.includes("<")) return raw;
  const div = document.createElement("div");
  div.innerHTML = raw;
  return (div.textContent || div.innerText || "").trim();
}

function isEnterSend(event) {
  return event.key === "Enter" && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey;
}

function elementText(element) {
  if (!element) return "";
  if ("value" in element) return String(element.value ?? "");
  return String(element.innerText || element.textContent || "");
}

function clearElementText(element) {
  if (!element) return;
  if ("value" in element) {
    element.value = "";
    element.dispatchEvent(new Event("input", { bubbles: true }));
    return;
  }

  element.textContent = "";
  element.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "deleteContentBackward" }));
}

function chatInputFromTarget(target) {
  const element = target instanceof Element ? target : null;
  if (!element) return null;

  const input = element.closest("textarea, input, [contenteditable='true'], .ProseMirror");
  if (!input) return null;

  const chatRoot = input.closest("#chat-form, form.chat-form, #chat, [data-tab='chat'], [data-application-part='chat']");
  return chatRoot ? input : null;
}

function handleInlineQueryCommand(raw) {
  const parsed = parseQueryCommand(raw);
  if (!parsed) return false;
  createQueryMessage(parsed);
  return true;
}

function interceptQueryChatInput(event) {
  if (!isEnterSend(event)) return;
  const input = chatInputFromTarget(event.target);
  if (!input) return;

  const raw = elementText(input);
  if (!parseQueryCommand(raw)) return;

  event.preventDefault();
  event.stopImmediatePropagation();
  clearElementText(input);
  handleInlineQueryCommand(raw);
}

function interceptQueryChatSubmit(event) {
  const form = event.target instanceof HTMLFormElement ? event.target : null;
  if (!form?.matches?.("#chat-form, form.chat-form")) return;
  const input = form.querySelector("textarea, input, [contenteditable='true'], .ProseMirror");
  const raw = elementText(input);
  if (!parseQueryCommand(raw)) return;

  event.preventDefault();
  event.stopImmediatePropagation();
  clearElementText(input);
  handleInlineQueryCommand(raw);
}

function registerChatInputInterceptor() {
  document.addEventListener("keydown", interceptQueryChatInput, true);
  document.addEventListener("submit", interceptQueryChatSubmit, true);
}

export function registerQueryCommands() {
  registerChatInputInterceptor();

  Hooks.on("chatMessage", (_chatLog, message, _data) => {
    const command = String(message ?? "").trim().toLowerCase();
    if (command === "!mq") {
      openHome();
      return false;
    }
    if (command === "!mqlib" || command === "!mq library" || command === "!mq prep") {
      openLibrary();
      return false;
    }

    const parsed = parseQueryCommand(message);
    if (!parsed) return;
    handleInlineQueryCommand(message);
    return false;
  });

  Hooks.on("createChatMessage", async (message) => {
    try {
      const content = plainText(message?.content).toLowerCase();
      if (content === "!mq") openHome();
      else if (content === "!mqlib" || content === "!mq library" || content === "!mq prep") openLibrary();
      else return;
      const authorId = message?.author?.id ?? message?.user?.id ?? message?.user;
      if (authorId && authorId === game.user?.id) await message.delete();
    } catch (_e) {}
  });
}
