"use strict";

const byId = id => document.getElementById(id);
const form = byId("form");
const title = byId("title");
const content = byId("content");
const pin = byId("pin");
const dateFormat = new Intl.DateTimeFormat("ru", { day: "numeric", month: "long" });
let selectedId = null;
let pinnedOnly = false;
let loadVersion = 0;
let busy = false;
let noticeTimer;

byId("today").textContent = new Intl.DateTimeFormat("ru", {
  day: "numeric", month: "long", year: "numeric"
}).format(new Date());

function showError(id, message = "") {
  byId(id).textContent = message;
  byId(id).hidden = !message;
}

function announce(message) {
  clearTimeout(noticeTimer);
  byId("notice").textContent = message;
  noticeTimer = setTimeout(() => { byId("notice").textContent = ""; }, 2500);
}

async function request(path, options) {
  const response = await fetch(path, options);
  if (!response.ok) {
    const problem = await response.json().catch(() => ({}));
    throw new Error(problem.errors?.title?.[0] || problem.detail ||
      (response.status === 404 ? "Заметка уже удалена." : "Не удалось выполнить запрос."));
  }
  if (response.status !== 204) return response.json();
}

function setEditor(note) {
  selectedId = note?.id ?? null;
  title.value = note?.title ?? "";
  title.setCustomValidity("");
  content.value = note?.content ?? "";
  pin.checked = note?.isPinned ?? false;
  byId("editor-heading").textContent = note ? "Редактирование" : "Новая заметка";
  byId("new").hidden = !note;
  byId("delete").hidden = !note;
  showError("form-error");
  for (const card of byId("list").children) {
    card.setAttribute("aria-current", String(card.dataset.id === selectedId));
  }
}

function noteCard(note) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "note";
  button.dataset.id = note.id;
  button.setAttribute("aria-current", String(note.id === selectedId));
  const meta = document.createElement("small");
  meta.textContent = dateFormat.format(new Date(note.createdAt)) + (note.isPinned ? " · Закреплена" : "");
  const heading = document.createElement("strong");
  heading.textContent = note.title;
  button.append(meta, heading);
  if (note.content) {
    const preview = document.createElement("span");
    preview.textContent = note.content;
    button.append(preview);
  }
  button.addEventListener("click", () => {
    if (busy) return;
    setEditor(note);
    title.focus();
  });
  return button;
}

async function loadNotes() {
  const version = ++loadVersion;
  try {
    const notes = await request(pinnedOnly ? "/notes?pinned=true" : "/notes");
    if (version !== loadVersion) return;
    notes.sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || b.createdAt.localeCompare(a.createdAt));
    byId("list").replaceChildren(...notes.map(noteCard));
    byId("count").textContent = notes.length;
    byId("empty").hidden = notes.length > 0;
    byId("empty-title").textContent = pinnedOnly ? "Нет закреплённых заметок" : "Заметок пока нет";
    byId("empty-help").textContent = pinnedOnly ? "Закрепите заметку в редакторе и сохраните её." : "Добавьте первую запись в редакторе.";
    showError("list-error");
  } catch (error) {
    if (version === loadVersion) showError("list-error", error.message);
  }
}

function filter(pinned) {
  pinnedOnly = pinned;
  byId("all").setAttribute("aria-pressed", String(!pinned));
  byId("pinned").setAttribute("aria-pressed", String(pinned));
  loadNotes();
}

async function mutate(method) {
  if (busy) return;
  busy = true;
  const controls = [...form.elements, byId("new")];
  controls.forEach(control => { control.disabled = true; });
  showError("form-error");
  try {
    const options = { method };
    if (method !== "DELETE") {
      options.headers = { "Content-Type": "application/json" };
      options.body = JSON.stringify({ title: title.value, content: content.value, isPinned: pin.checked });
    }
    const note = await request(selectedId ? "/notes/" + selectedId : "/notes", options);
    setEditor(note);
    await loadNotes();
    announce(method === "DELETE" ? "Заметка удалена" : "Заметка сохранена");
  } catch (error) {
    showError("form-error", error.message);
  } finally {
    controls.forEach(control => { control.disabled = false; });
    busy = false;
  }
}

byId("all").onclick = () => filter(false);
byId("pinned").onclick = () => filter(true);
byId("new").onclick = () => { setEditor(null); title.focus(); };
title.oninput = () => title.setCustomValidity("");
form.onsubmit = event => {
  event.preventDefault();
  if (!title.value.trim()) {
    title.setCustomValidity("Укажите непустой заголовок.");
    title.reportValidity();
    return;
  }
  mutate(selectedId ? "PUT" : "POST");
};
byId("delete").onclick = () => {
  if (window.confirm("Удалить эту заметку?")) mutate("DELETE");
};
loadNotes();
