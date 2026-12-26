"use strict";

const HOST = "video_down";
const SETTLE = 4000;       // tempo na página antes de agir: ignora aba aberta e fechada
const handled = new Set(); // vídeos já oferecidos/baixados nesta sessão do Firefox
const timers = new Map();  // aba -> timer
const offers = new Map();  // notificação -> url

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function send(message) {
  try {
    return await browser.runtime.sendNativeMessage(HOST, message);
  } catch (e) {
    return {status: "error", error: `Host nativo: ${e.message}`};
  }
}

function notify(message, id) {
  return browser.notifications.create(id, {
    type: "basic", iconUrl: "icons/icon.png", title: "VideoDown", message,
  });
}

// auto: não repete nada já baixado nem em andamento.
async function download(url, {force = false, auto = false} = {}) {
  const reply = await send({cmd: "download", url, force, auto});
  if (reply.status === "error")
    notify(reply.error);
  return reply;
}

// Posts de rede social podem não ter vídeo; o player também demora a surgir.
async function hasVideo(tabId) {
  for (let i = 0; i < 4; i++) {
    try {
      const [found] = await browser.tabs.executeScript(tabId, {
        code: "!!document.querySelector('video')",
      });
      if (found)
        return true;
    } catch {
      return false;
    }
    await sleep(2000);
  }
  return false;
}

async function current(tabId, video) {
  const tab = await browser.tabs.get(tabId).catch(() => null);
  return tab?.active && findVideo(tab.url)?.key === video.key ? tab : null;
}

async function consider(tabId, video) {
  const {enabled, fallback, modes} = await browser.storage.local.get(DEFAULTS);
  const mode = modes[video.site.id] ?? fallback;
  if (!enabled || mode === "off" || handled.has(video.key) || !await current(tabId, video))
    return;
  if (video.site.check && !(await hasVideo(tabId) && await current(tabId, video)))
    return;
  if (handled.has(video.key))
    return;
  handled.add(video.key);

  if (mode === "auto") {
    download(video.url, {auto: true});
    return;
  }
  const {status, error} = await send({cmd: "check", url: video.url});
  if (status === "error") {
    notify(error);
  } else if (status === "new") {
    const tab = await current(tabId, video);
    const id = `offer:${video.key}`;
    offers.set(id, video.url);
    notify(`Clique para baixar:\n${tab?.title || video.url}`, id);
  }
}

function look(tab) {
  clearTimeout(timers.get(tab.id));
  timers.delete(tab.id);
  const video = findVideo(tab.url);
  if (!video) {
    browser.pageAction.hide(tab.id);
    return;
  }
  browser.pageAction.show(tab.id);
  // Janela privada: só o ícone manual, nunca ação automática.
  if (tab.active && !tab.incognito && !handled.has(video.key))
    timers.set(tab.id, setTimeout(() => consider(tab.id, video), SETTLE));
}

// Sites de página única (YouTube, X) trocam a URL sem recarregar: também cai aqui.
browser.tabs.onUpdated.addListener((_id, _change, tab) => look(tab), {properties: ["url", "status"]});
browser.tabs.onActivated.addListener(async ({tabId}) => {
  const tab = await browser.tabs.get(tabId).catch(() => null);
  if (tab)
    look(tab);
});
browser.tabs.onRemoved.addListener(id => {
  clearTimeout(timers.get(id));
  timers.delete(id);
});

browser.pageAction.onClicked.addListener(tab => {
  const video = findVideo(tab.url);
  if (!video)
    return;
  handled.add(video.key);
  download(video.url);
});

browser.notifications.onClicked.addListener(id => {
  const url = offers.get(id);
  if (!url)
    return;
  offers.delete(id);
  browser.notifications.clear(id);
  download(url);
});
browser.notifications.onClosed.addListener(id => offers.delete(id));

browser.runtime.onMessage.addListener(({url, force}) => {
  const video = findVideo(url);
  if (video)
    handled.add(video.key);
  return download(video?.url ?? url, {force});
});
