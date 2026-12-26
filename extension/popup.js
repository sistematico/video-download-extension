"use strict";

const $ = id => document.getElementById(id);
const MODES = {ask: "Perguntar", auto: "Automático", off: "Ignorar"};
const REPLIES = {queued: "Enviado para a fila.", known: "Já baixado ou em andamento."};

function modeRow(name, value, onChange, extra = {}) {
  const label = document.createElement("label");
  const select = document.createElement("select");
  for (const [mode, text] of Object.entries({...extra, ...MODES}))
    select.add(new Option(text, mode, false, mode === value));
  select.addEventListener("change", () => onChange(select.value));
  label.append(name, select);
  $("modes").append(label);
}

async function init() {
  const [tab] = await browser.tabs.query({active: true, currentWindow: true});
  const settings = await browser.storage.local.get(DEFAULTS);

  for (const id of ["download", "force"]) {
    $(id).disabled = !/^https?:/.test(tab.url);
    $(id).addEventListener("click", async () => {
      $("result").textContent = "Enviando…";
      const reply = await browser.runtime.sendMessage({url: tab.url, force: id === "force"});
      $("result").textContent = REPLIES[reply.status] ?? reply.error;
    });
  }

  $("enabled").checked = settings.enabled;
  $("enabled").addEventListener("change", e => browser.storage.local.set({enabled: e.target.checked}));

  modeRow("Padrão", settings.fallback, fallback => browser.storage.local.set({fallback}));
  for (const site of SITES) {
    modeRow(site.name, settings.modes[site.id] ?? "", mode => {
      if (mode)
        settings.modes[site.id] = mode;
      else
        delete settings.modes[site.id];
      browser.storage.local.set({modes: settings.modes});
    }, {"": "Usar padrão"});
  }
}

init();
