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

// Foundry's chat hook gets the HTML of the editor. The lines of a poll are its answers, so they must survive.
function typedText(message) {
  const raw = String(message ?? "");
  if (!raw.includes("<") || !/!mq|!query|\/query/i.test(raw)) return raw;
  return plainText(raw.replace(/<br\s*\/?>|<\/p>\s*<p[^>]*>/gi, "\n"));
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

  const chatRoot = input.closest("#chat-form, form.chat-form, #chat, #chat-notifications, [data-tab='chat'], [data-application-part='chat']");
  return chatRoot ? input : null;
}

function windowFor(raw) {
  const command = String(raw ?? "").trim().toLowerCase();
  if (command === "!mq") return openHome;
  if (["!mqlib", "!mq library", "!mq prep"].includes(command)) return openLibrary;
  return null;
}

function isCommand(raw) {
  return Boolean(windowFor(raw) ?? parseQueryCommand(raw));
}

function handleCommand(raw) {
  const open = windowFor(raw);
  if (open) {
    open();
    return true;
  }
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
  if (!isCommand(raw)) return;

  event.preventDefault();
  event.stopImmediatePropagation();
  clearElementText(input);
  handleCommand(raw);
}

function interceptQueryChatSubmit(event) {
  const form = event.target instanceof HTMLFormElement ? event.target : null;
  if (!form?.matches?.("#chat-form, form.chat-form")) return;
  const input = form.querySelector("textarea, input, [contenteditable='true'], .ProseMirror");
  const raw = elementText(input);
  if (!isCommand(raw)) return;

  event.preventDefault();
  event.stopImmediatePropagation();
  clearElementText(input);
  handleCommand(raw);
}

function registerChatInputInterceptor() {
  document.addEventListener("keydown", interceptQueryChatInput, true);
  document.addEventListener("submit", interceptQueryChatSubmit, true);
}

export function registerQueryCommands() {
  registerChatInputInterceptor();

  Hooks.on("chatMessage", (_chatLog, message, _data) => {
    if (handleCommand(typedText(message))) return false;
  });

  Hooks.on("createChatMessage", async (message) => {
    try {
      if ((message?.author?.id ?? message?.author) !== game.user?.id) return;
      if (!/!mq/i.test(message.content ?? "")) return;
      const open = windowFor(plainText(message?.content));
      if (!open) return;
      open();
      await message.delete();
    } catch (_e) {}
  });
}
