"use strict";

// Páginas de vídeo reconhecidas, nos mesmos sites do normalize_url() do script.
// url: endereço limpo enviado ao script (sem playlist nem rastreadores).
// check: a página pode não ter vídeo (post só de texto/foto); confere antes.
const SITES = [
  {id: "youtube", name: "YouTube", hosts: ["youtube.com", "youtu.be"], find(u) {
    const id = u.hostname.endsWith("youtu.be") ? u.pathname.slice(1)
      : u.pathname === "/watch" ? u.searchParams.get("v")
        : u.pathname.match(/^\/shorts\/([^/]+)/)?.[1];
    return /^[\w-]{11}$/.test(id ?? "") && {key: id, url: `https://www.youtube.com/watch?v=${id}`};
  }},
  {id: "vimeo", name: "Vimeo", hosts: ["vimeo.com"], find: byPath(/^\/(\d+)/)},
  {id: "dailymotion", name: "Dailymotion", hosts: ["dailymotion.com"], find: byPath(/^\/video\/(\w+)/)},
  {id: "twitter", name: "X / Twitter", hosts: ["x.com", "twitter.com"], check: true,
    find: byPath(/^\/[^/]+\/status\/(\d+)/)},
  {id: "instagram", name: "Instagram", hosts: ["instagram.com"], check: true,
    find: byPath(/^\/(?:[^/]+\/)?(?:p|reels?)\/([\w-]+)/, m => `https://www.instagram.com/reel/${m[1]}/`)},
  {id: "tiktok", name: "TikTok", hosts: ["tiktok.com"], find: byPath(/^\/@[^/]*\/video\/(\d+)/)},
  {id: "facebook", name: "Facebook", hosts: ["facebook.com", "fb.watch"], check: true, find(u) {
    const id = u.pathname === "/watch/" || u.pathname === "/watch" ? u.searchParams.get("v")
      : u.pathname.match(/^\/(?:reel|share\/[vr]|[^/]+\/videos(?:\/[^/]+)?)\/([\w-]+)/)?.[1];
    if (!id)
      return false;
    return {key: id, url: u.pathname.startsWith("/watch")
      ? `https://www.facebook.com/watch/?v=${id}` : u.origin + u.pathname};
  }},
  {id: "pornhub", name: "Pornhub", hosts: ["pornhub.com"], find(u) {
    const id = u.pathname === "/view_video.php" ? u.searchParams.get("viewkey")
      : u.pathname.match(/\/shorties\/(\w+)/)?.[1];
    return /^\w+$/.test(id ?? "") && {key: id, url: `https://www.pornhub.com/view_video.php?viewkey=${id}`};
  }},
  {id: "xhamster", name: "xHamster", hosts: ["xhamster.com"], find: byPath(/^\/(?:videos|movies)\/([\w-]+)/)},
  {id: "xvideos", name: "XVideos", hosts: ["xvideos.com"], find: byPath(/^\/video\.?(\w+)/)},
];

function byPath(regex, build) {
  return u => {
    const m = u.pathname.match(regex);
    return m && {key: m[1], url: build ? build(m) : u.origin + u.pathname};
  };
}

// -> {site, key, url} ou null
function findVideo(address) {
  let u;
  try {
    u = new URL(address);
  } catch {
    return null;
  }
  if (!/^https?:$/.test(u.protocol))
    return null;
  const site = SITES.find(s => s.hosts.some(h => u.hostname === h || u.hostname.endsWith(`.${h}`)));
  const hit = site?.find(u);
  return hit ? {site, key: `${site.id}:${hit.key}`, url: hit.url} : null;
}

// modes[site]: "ask" | "auto" | "off"; sem entrada vale "fallback".
const DEFAULTS = {enabled: true, fallback: "ask", modes: {}};
