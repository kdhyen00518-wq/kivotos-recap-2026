import { STUDENTS } from "../data/students.js";
import {
  STUDENTS_2026_KR_IDS,
  STUDENTS_2026_KR_META,
  RAIDS_2026,
  STORIES_2026,
  SONGS_2026,
  MEMES_2026,
  UPCOMING_NPCS,
  PICKUPS_2026,
} from "../data/recap_data_2026.js";
import { renderBentoCard, getTrophySvg, getRaidTitle } from "./cardRenderer.js";

// ==========================================
// 1. 유틸리티 · 초성 · 속성 색상 · 출처 포매터
// ==========================================
const CHOSUNG = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const $ = (sel) => document.querySelector(sel);

const ARMOR_CLASS_MAP = {
  경장갑: "armor-light",
  중장갑: "armor-heavy",
  특수장갑: "armor-special",
  탄력장갑: "armor-elastic",
};

function getChosung(str) {
  const cleaned = String(str || "").replace(/[\s()\[\]\-·•]/g, "");
  let out = "";
  for (const ch of cleaned) {
    const code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) {
      out += CHOSUNG[Math.floor((code - 0xac00) / 588)];
    } else if (/[a-zA-Z0-9]/.test(ch)) {
      out += ch.toLowerCase();
    }
  }
  return out;
}

function matchesQuery(text, preChosung, query) {
  const q = query.replace(/[\s()]/g, "").toLowerCase();
  if (!q) return true;
  const norm = String(text || "").replace(/[\s()]/g, "").toLowerCase();
  return norm.includes(q) || (preChosung || getChosung(text)).includes(q);
}

function formatAttributesHtml(raid) {
  const list =
    Array.isArray(raid.attributes) && raid.attributes.length > 0
      ? raid.attributes
      : String(raid.attribute || "")
          .split(/[,/]/)
          .map((s) => s.trim())
          .filter(Boolean);

  if (!list.length) return "";
  return list
    .map((attr) => {
      const cls = ARMOR_CLASS_MAP[attr] || "";
      return cls ? `<span class="armor-tag ${cls}">${attr}</span>` : attr;
    })
    .join(`<span class="armor-sep"> · </span>`);
}

function escapeHtml(str) {
  return String(str || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function buildSourceHtml(item) {
  const name = (item?.sourceName || "").trim();
  const url = (item?.sourceUrl || "").trim();
  if (!name && !url) return "";

  const label = escapeHtml(name || "출처 링크");
  if (url) {
    return `<span class="inline-source">이미지 출처: <a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${label} ↗</a></span>`;
  }
  return `<span class="inline-source">이미지 출처: ${label}</span>`;
}

function renderMemeCreditsFooter() {
  const box = $("#meme-credits-box");
  const listEl = $("#meme-credits-list");
  const countEl = $("#meme-credits-count");
  if (!box || !listEl) return;

  const credited = MEMES_2026.filter((m) => m.sourceName || m.sourceUrl);
  if (!credited.length) {
    box.style.display = "none";
    return;
  }

  box.style.display = "block";
  if (countEl) countEl.textContent = String(credited.length);

  listEl.innerHTML = credited
    .map((m) => {
      const label = escapeHtml(m.sourceName || "출처 링크");
      const right = m.sourceUrl
        ? `<a class="credits-source-link" href="${escapeHtml(m.sourceUrl)}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`
        : `<span class="credits-source-text">${label}</span>`;
      return `<li><span class="credits-meme-title">${escapeHtml(m.title)}</span>${right}</li>`;
    })
    .join("");
}

// ==========================================
// 1-2. 모바일 브라우저 주소창 숨김용 Fullscreen API 헬퍼
// ==========================================
const fullscreenHelper = (() => {
  const isTouchMobile = () =>
    window.matchMedia("(pointer: coarse)").matches || window.innerWidth <= 960;

  function getEl() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }

  function isSupported() {
    const el = document.documentElement;
    return Boolean(el.requestFullscreen || el.webkitRequestFullscreen);
  }

  function enter() {
    if (getEl() || !isSupported()) return;
    const el = document.documentElement;
    try {
      const p = el.requestFullscreen ? el.requestFullscreen() : el.webkitRequestFullscreen();
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch {}
  }

  function exit() {
    if (!getEl()) return;
    try {
      const p = document.exitFullscreen
        ? document.exitFullscreen()
        : document.webkitExitFullscreen?.();
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch {}
  }

  function toggle() {
    if (getEl()) exit();
    else enter();
  }

  function syncButton() {
    const btn = $("#btn-memorial-fullscreen");
    if (!btn) return;
    if (!isSupported()) {
      btn.style.display = "none";
      return;
    }
    btn.textContent = getEl() ? "창모드" : "전체화면";
  }

  document.addEventListener("fullscreenchange", syncButton);
  document.addEventListener("webkitfullscreenchange", syncButton);

  return { enter, exit, toggle, syncButton, isTouchMobile };
})();

// ==========================================
// 2. 통합 YouTube + 로컬 오디오 컨트롤러 (최소화 오디오 바)
// ==========================================
const mediaPlayer = (() => {
  const localAudio = new Audio();
  localAudio.preload = "auto";

  let ytApiPromise = null;
  let ytPlayer = null;
  let ytReady = false;
  let pendingTrack = null;

  let currentTrack = null;
  let isMuted = false;
  let isPlaying = false;
  let isVideoOpen = false;
  let fadeRaf = null;
  let onStatusChange = null;

  function loadYouTubeApi() {
    if (window.YT && window.YT.Player) return Promise.resolve();
    if (ytApiPromise) return ytApiPromise;

    ytApiPromise = new Promise((resolve) => {
      const prevReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (typeof prevReady === "function") prevReady();
        resolve();
      };
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(tag);
    });
    return ytApiPromise;
  }

  function ensureYtPlayer() {
    if (ytPlayer) return;
    loadYouTubeApi().then(() => {
      if (ytPlayer) return;
      const mount = $("#yt-iframe-mount");
      if (!mount) return;

      const playerVars = {
        autoplay: 0,
        controls: 1,
        rel: 0,
        playsinline: 1,
        modestbranding: 1,
      };
      if (window.location.protocol.startsWith("http")) {
        playerVars.origin = window.location.origin;
      }

      ytPlayer = new window.YT.Player("yt-iframe-mount", {
        width: "240",
        height: "135",
        playerVars,
        events: {
          onReady: () => {
            ytReady = true;
            if (isMuted) ytPlayer.mute();
            if (pendingTrack) {
              const t = pendingTrack;
              pendingTrack = null;
              startYouTubeTrack(t);
            }
          },
          onStateChange: (e) => {
            const S = window.YT?.PlayerState;
            if (!S) return;
            if (e.data === S.PLAYING) {
              isPlaying = true;
              fadeInYouTube();
              updateBarUI("재생 중");
            } else if (e.data === S.PAUSED) {
              isPlaying = false;
              updateBarUI("일시정지");
            } else if (e.data === S.ENDED) {
              if (currentTrack?.loop) {
                ytPlayer.seekTo(currentTrack.startSec || 0, true);
                ytPlayer.playVideo();
              } else {
                isPlaying = false;
                resetTriggerButtons();
                updateBarUI("재생 완료");
              }
            }
          },
          onError: (e) => {
            isPlaying = false;
            resetTriggerButtons();
            const blocked = e.data === 101 || e.data === 150;
            const msg = blocked ? "외부 재생 제한 · ↗에서 열기" : "유튜브 재생 오류 · ↗에서 열기";
            updateBarUI(msg, true);
            if (onStatusChange) onStatusChange(msg, true);
          },
        },
      });
    });
  }

  function fadeInYouTube() {
    cancelAnimationFrame(fadeRaf);
    if (!ytPlayer || !ytReady || isMuted) return;
    const start = performance.now();
    const target = 65;
    try {
      ytPlayer.unMute();
      ytPlayer.setVolume(0);
    } catch {}

    const step = (now) => {
      const p = Math.min((now - start) / 550, 1);
      try {
        if (!isMuted && ytPlayer) ytPlayer.setVolume(Math.round(target * p));
      } catch {}
      if (p < 1) fadeRaf = requestAnimationFrame(step);
    };
    fadeRaf = requestAnimationFrame(step);
  }

  function startYouTubeTrack(track) {
    if (!ytReady || !ytPlayer) {
      pendingTrack = track;
      ensureYtPlayer();
      updateBarUI("유튜브 불러오는 중...");
      return;
    }
    try {
      if (isMuted) ytPlayer.mute();
      else ytPlayer.unMute();
      ytPlayer.loadVideoById({
        videoId: track.youtubeId,
        startSeconds: track.startSec || 0,
      });
    } catch {
      updateBarUI("유튜브 재생 실패", true);
    }
  }

  function resetTriggerButtons() {
    document.querySelectorAll(".tile-preview-btn.is-playing, .slide-audio-btn.is-playing").forEach((b) => {
      b.classList.remove("is-playing");
      b.textContent = b.dataset.defaultLabel || "▶";
    });
  }

  function updateBarUI(statusText = "", isError = false) {
    const bar = $("#yt-audio-bar");
    if (!bar) return;

    document.body.classList.toggle("has-active-audio", Boolean(currentTrack));

    if (!currentTrack) {
      bar.classList.remove("is-visible", "is-video-open");
      bar.setAttribute("aria-hidden", "true");
      isVideoOpen = false;
      return;
    }

    bar.classList.add("is-visible");
    bar.setAttribute("aria-hidden", "false");
    bar.classList.toggle("is-video-open", isVideoOpen && currentTrack.kind === "youtube");

    $("#yt-bar-title").textContent = currentTrack.title || "BGM";
    const statusEl = $("#yt-bar-status");
    statusEl.textContent = statusText || (isPlaying ? "재생 중" : "일시정지");
    statusEl.classList.toggle("is-error", isError);

    $("#yt-bar-toggle").textContent = isPlaying ? "❚❚" : "▶";
    $("#yt-bar-mute").textContent = isMuted ? "음소거됨" : "음량";
    $("#yt-bar-mute").classList.toggle("is-active", isMuted);

    const videoBtn = $("#yt-bar-video");
    const linkEl = $("#yt-bar-link");
    const isYt = currentTrack.kind === "youtube";

    videoBtn.style.display = isYt ? "inline-flex" : "none";
    videoBtn.classList.toggle("is-active", isVideoOpen);
    linkEl.style.display = isYt ? "inline-flex" : "none";
    if (isYt) {
      const tParam = currentTrack.startSec ? `?t=${currentTrack.startSec}` : "";
      linkEl.href = `https://youtu.be/${currentTrack.youtubeId}${tParam}`;
    }
  }

  localAudio.addEventListener("playing", () => {
    isPlaying = true;
    updateBarUI("재생 중");
  });
  localAudio.addEventListener("pause", () => {
    isPlaying = false;
    if (currentTrack?.kind === "local") updateBarUI("일시정지");
  });
  localAudio.addEventListener("ended", () => {
    if (!currentTrack?.loop) {
      isPlaying = false;
      resetTriggerButtons();
      updateBarUI("재생 완료");
    }
  });

  function playTrack(track, triggerBtn = null) {
    const key = track.youtubeId
      ? `yt:${track.youtubeId}:${track.startSec || 0}`
      : track.src
      ? `local:${track.src}`
      : "";
    if (!key) return;

    if (triggerBtn && currentTrack?.key === key && isPlaying) {
      stop();
      return;
    }
    if (!triggerBtn && currentTrack?.youtubeId && currentTrack.youtubeId === track.youtubeId) {
      currentTrack.title = track.title || currentTrack.title;
      updateBarUI(isPlaying ? "재생 중" : "대기 중");
      return;
    }

    resetTriggerButtons();
    cancelAnimationFrame(fadeRaf);
    localAudio.pause();
    localAudio.currentTime = 0;

    if (ytReady && ytPlayer && !track.youtubeId) {
      try { ytPlayer.pauseVideo(); } catch {}
    }

    currentTrack = {
      key,
      kind: track.youtubeId ? "youtube" : "local",
      youtubeId: track.youtubeId || "",
      startSec: Number(track.startSec) || 0,
      src: track.src || "",
      title: track.title || "BGM",
      loop: Boolean(track.loop),
    };

    if (triggerBtn) {
      triggerBtn.classList.add("is-playing");
      triggerBtn.textContent = triggerBtn.dataset.playingLabel || "■";
    }

    if (currentTrack.kind === "youtube") {
      startYouTubeTrack(currentTrack);
    } else {
      localAudio.loop = currentTrack.loop;
      localAudio.src = currentTrack.src;
      localAudio.volume = isMuted ? 0 : 0.65;
      localAudio.play().catch(() => updateBarUI("오디오 재생 실패", true));
    }

    updateBarUI("불러오는 중...");
  }

  function togglePlayPause() {
    if (!currentTrack) return;
    if (currentTrack.kind === "youtube") {
      if (!ytReady || !ytPlayer) return;
      if (isPlaying) ytPlayer.pauseVideo();
      else ytPlayer.playVideo();
    } else {
      if (isPlaying) localAudio.pause();
      else localAudio.play().catch(() => {});
    }
  }

  function toggleMute() {
    isMuted = !isMuted;
    localAudio.volume = isMuted ? 0 : 0.65;
    if (ytReady && ytPlayer) {
      try {
        if (isMuted) ytPlayer.mute();
        else {
          ytPlayer.unMute();
          ytPlayer.setVolume(65);
        }
      } catch {}
    }
    updateBarUI();
    return isMuted;
  }

  function toggleVideoBox() {
    isVideoOpen = !isVideoOpen;
    updateBarUI();
  }

  function stop() {
    cancelAnimationFrame(fadeRaf);
    pendingTrack = null;
    localAudio.pause();
    localAudio.currentTime = 0;
    if (ytReady && ytPlayer) {
      try { ytPlayer.stopVideo(); } catch {}
    }
    currentTrack = null;
    isPlaying = false;
    isVideoOpen = false;
    resetTriggerButtons();
    updateBarUI();
  }

  function bindBarEvents() {
    $("#yt-bar-toggle")?.addEventListener("click", togglePlayPause);
    $("#yt-bar-mute")?.addEventListener("click", () => {
      const muted = toggleMute();
      const memMute = $("#btn-memorial-mute");
      if (memMute) memMute.textContent = muted ? "음소거 해제" : "음소거";
    });
    $("#yt-bar-video")?.addEventListener("click", toggleVideoBox);
    $("#yt-bar-close")?.addEventListener("click", stop);
  }

  return {
    playTrack,
    toggleMute,
    stop,
    bindBarEvents,
    preloadApi: ensureYtPlayer,
    hasActiveTrack: () => Boolean(currentTrack),
    setStatusListener: (fn) => { onStatusChange = fn; },
  };
})();

// ==========================================
// 3. 학생 · 스토리 · 노래 · 밈 풀 구성
// ==========================================
const released2026Ids = new Set(
  STUDENTS_2026_KR_META.filter((m) => m.isReleased).map((m) => String(m.id))
);
const unreleased2026Ids = new Set(
  STUDENTS_2026_KR_META.filter((m) => !m.isReleased).map((m) => String(m.id))
);

const KR_ALL_STUDENTS = STUDENTS.filter(
  (s) => s.released?.KR === true || released2026Ids.has(String(s.id))
).map((s) => ({ ...s, badge: s.school, isFuture: false }));

const FUTURE_2027_STUDENTS_ONLY = (() => {
  const seen = new Set();
  const list = [];
  for (const s of STUDENTS) {
    const sid = String(s.id);
    const isJpAhead = s.released?.JP === true && s.released?.KR === false;
    const isMarkedUnreleased = unreleased2026Ids.has(sid);
    if ((isJpAhead || isMarkedUnreleased) && !seen.has(sid)) {
      seen.add(sid);
      list.push({ ...s, isNpc: false, badge: "2027 미래시", isFuture: true });
    }
  }
  return list;
})();

const UPCOMING_2027_POOL = (() => {
  const seen = new Set(FUTURE_2027_STUDENTS_ONLY.map((s) => String(s.id)));
  const list = [...FUTURE_2027_STUDENTS_ONLY];
  for (const npc of UPCOMING_NPCS) {
    const nid = String(npc.id);
    if (!seen.has(nid)) {
      seen.add(nid);
      list.push({ ...npc, isNpc: true, badge: "미실장 NPC", isFuture: true });
    }
  }
  return list;
})();

const UNEXPECTED_2026_2027_POOL = (() => {
  const seen = new Set();
  const list = [];
  const target2026Ids =
    released2026Ids.size > 0 ? released2026Ids : new Set(STUDENTS_2026_KR_IDS.map(String));

  for (const s of STUDENTS) {
    const sid = String(s.id);
    if (target2026Ids.has(sid) && !seen.has(sid)) {
      seen.add(sid);
      list.push({ ...s, badge: "2026 실장", isFuture: false });
    }
  }
  for (const u of FUTURE_2027_STUDENTS_ONLY) {
    const uid = String(u.id);
    if (!seen.has(uid)) {
      seen.add(uid);
      list.push(u);
    }
  }
  return list;
})();

const allEntitiesById = new Map([
  ...STUDENTS.map((s) => [String(s.id), s]),
  ...UPCOMING_2027_POOL.map((u) => [String(u.id), u]),
]);

const MAIN_STORIES = STORIES_2026.filter((s) => s.category === "메인스토리");
const NON_EVENT_STORY_CATEGORIES = new Set(["메인스토리", "외부행사", "오프라인"]);
const EVENT_STORIES = STORIES_2026.filter((s) => !NON_EVENT_STORY_CATEGORIES.has(s.category));

// ==========================================
// 4. 앱 상태 & 픽업 유틸리티
// ==========================================
const state = {
  nickname: "",
  enabled: {
    students: true,
    gacha: true,
    raids: true,
    story: true,
    song: true,
    meme: true,
    wish: true,
  },
  students: {
    favorite: null,
    unexpected: null,
    mvp: null,
  },
  gacha: {
    sparkCount: 3,
    luckyPick: null,
    painPick: null,
  },
  raidTiers: Object.fromEntries(RAIDS_2026.map((r) => [r.id, "skip"])),
  story: {
    bestMainId: "",
    bestEventId: "",
  },
  song: {
    selectedId: "",
    customText: "",
  },
  meme: {
    selectedId: "",
    customText: "",
  },
  wishId: null,
  skin: "arona",
  slideIndex: 0,
};

let modalContext = null;
let modalPickupMode = false;

function getBannerBadgeClass(type) {
  if (type === "페스") return "fes";
  if (type === "한정" || type === "콜라보") return "limited";
  if (type === "복각") return "rerun";
  return "";
}

function getGroupedPickups() {
  const map = new Map();
  for (const p of PICKUPS_2026) {
    const key = `${p.startDate || "미정"}~${p.endDate || ""}`;
    if (!map.has(key)) {
      map.set(key, {
        startDate: p.startDate,
        endDate: p.endDate,
        dateLabel: p.startDate
          ? `${p.startDate.replaceAll("-", ".")}${p.endDate ? ` ~ ${p.endDate.slice(5).replaceAll("-", ".")}` : ""}`
          : "날짜 미정",
        notes: new Set(),
        entries: [],
      });
    }
    const grp = map.get(key);
    if (p.note) grp.notes.add(p.note);
    for (const sid of p.studentIds) {
      const st = allEntitiesById.get(String(sid));
      if (!st) continue;
      grp.entries.push({ student: st, bannerType: p.bannerType || "" });
    }
  }
  return Array.from(map.values());
}

function getPickupsForStory(story) {
  if (!story.startDate || !PICKUPS_2026.length) return [];
  const sStart = story.startDate;
  const sEnd = story.endDate || "";

  const matched = PICKUPS_2026.filter((p) => {
    if (!p.startDate) return false;
    const pStart = p.startDate;
    const pEnd = p.endDate || "";

    if (sEnd && pEnd) return pStart < sEnd && pEnd > sStart;
    if (!sEnd && pEnd) return pStart <= sStart && sStart < pEnd;
    if (sEnd && !pEnd) return pStart >= sStart && pStart < sEnd;
    return pStart === sStart;
  });

  const seen = new Set();
  const list = [];
  for (const p of matched) {
    for (const sid of p.studentIds) {
      const key = String(sid);
      if (seen.has(key)) continue;
      const st = allEntitiesById.get(key);
      if (!st) continue;
      seen.add(key);
      list.push({ student: st, bannerType: p.bannerType || "", note: p.note || "" });
    }
  }
  return list;
}

function getNickname() {
  const raw = state.nickname.trim();
  if (!raw) return "샬레 선생님";
  return raw.endsWith("선생님") ? raw : `${raw} 선생님`;
}

function getRaidCounts() {
  const counts = { platinum: 0, gold: 0, silver: 0, skip: 0 };
  for (const r of RAIDS_2026) {
    const tier = state.raidTiers[r.id] || "skip";
    counts[tier] = (counts[tier] || 0) + 1;
  }
  return counts;
}

function getSelectedSong() {
  const custom = state.song.customText.trim();
  const found = SONGS_2026.find((s) => s.id === state.song.selectedId);
  if (custom) {
    return {
      id: "custom",
      title: custom,
      artist: "",
      image: found?.image || "",
      audioFile: found?.audioFile || "",
      youtubeId: found?.youtubeId || "",
      startSec: found?.startSec || 0,
    };
  }
  return (
    found || { id: "", title: "", artist: "", image: "", audioFile: "", youtubeId: "", startSec: 0 }
  );
}

function getSelectedMeme() {
  const custom = state.meme.customText.trim();
  const found = MEMES_2026.find((m) => m.id === state.meme.selectedId);
  if (custom) {
    return {
      id: "custom",
      title: custom,
      desc: "",
      image: found?.image || "",
      startDate: "",
      sourceName: found?.sourceName || "",
      sourceUrl: found?.sourceUrl || "",
    };
  }
  return (
    found || {
      id: "",
      title: "",
      desc: "",
      image: "",
      startDate: "",
      sourceName: "",
      sourceUrl: "",
    }
  );
}

function buildRenderPayload() {
  return {
    nickname: getNickname(),
    skin: state.skin,
    enabled: { ...state.enabled },
    students: {
      favorite: state.students.favorite ? allEntitiesById.get(String(state.students.favorite)) : null,
      unexpected: state.students.unexpected ? allEntitiesById.get(String(state.students.unexpected)) : null,
      mvp: state.students.mvp ? allEntitiesById.get(String(state.students.mvp)) : null,
    },
    gacha: {
      sparkCount: state.gacha.sparkCount,
      luckyPick: state.gacha.luckyPick ? allEntitiesById.get(String(state.gacha.luckyPick)) : null,
      painPick: state.gacha.painPick ? allEntitiesById.get(String(state.gacha.painPick)) : null,
    },
    raidCounts: getRaidCounts(),
    story: {
      bestMain: STORIES_2026.find((s) => s.id === state.story.bestMainId) || null,
      bestEvent: STORIES_2026.find((s) => s.id === state.story.bestEventId) || null,
    },
    song: getSelectedSong(),
    meme: getSelectedMeme(),
    wish: state.wishId ? allEntitiesById.get(String(state.wishId)) : null,
  };
}

function switchView(viewId) {
  if (viewId !== "view-memorial") memorialController.stop();
  else mediaPlayer.preloadApi();

  if (viewId === "view-form" || viewId === "view-card") {
    mediaPlayer.stop();
  }

  document.querySelectorAll(".view").forEach((v) => v.classList.remove("is-active"));
  document.getElementById(viewId).classList.add("is-active");

  const isFullscreen = viewId === "view-recap" || viewId === "view-memorial";
  $(".app-shell").classList.toggle("is-fullscreen", isFullscreen);
  document.body.classList.toggle("is-fullscreen-mode", isFullscreen);
  document.body.classList.toggle("is-memorial-active", viewId === "view-memorial");

  window.scrollTo({ top: 0, behavior: "instant" });
}

function syncInputs() {
  state.nickname = $("#input-nickname")?.value.trim() || "";
  state.gacha.sparkCount = Math.max(0, parseInt($("#input-spark")?.value, 10) || 0);
  state.song.customText = $("#input-custom-song")?.value.trim() || "";
  state.meme.customText = $("#input-custom-meme")?.value.trim() || "";
}

function hasAnyEnabledModule() {
  return Object.values(state.enabled).some(Boolean);
}

// ==========================================
// 5. 시각 슬롯 갱신 & 총력전 이미지 목록
// ==========================================
function setVisualSlot(bgId, labelId, imgSrc, labelText, fallbackLabel) {
  const bg = document.getElementById(bgId);
  const lb = document.getElementById(labelId);
  if (bg) bg.style.backgroundImage = imgSrc ? `url("${imgSrc}")` : "none";
  if (lb) lb.textContent = labelText || fallbackLabel;
}

function updateRaidCounters() {
  const c = getRaidCounts();
  $("#cnt-platinum").textContent = c.platinum;
  $("#cnt-gold").textContent = c.gold;
  $("#cnt-silver").textContent = c.silver;
  $("#cnt-skip").textContent = c.skip;
}

function renderRaidList() {
  const container = $("#raid-list");
  if (RAIDS_2026.length === 0) {
    container.innerHTML = `<p style="padding:12px;font-size:12.5px;color:#52657e;">raids_2026 데이터가 없습니다.</p>`;
    updateRaidCounters();
    return;
  }

  const tiers = [
    { key: "platinum", label: "플래" },
    { key: "gold", label: "골드" },
    { key: "silver", label: "실버" },
    { key: "skip", label: "유기" },
  ];

  container.innerHTML = RAIDS_2026.map((r) => {
    const current = state.raidTiers[r.id] || "skip";
    const isGrand = r.type === "대결전";
    const attrHtml = formatAttributesHtml(r);
    const metaHtml = [r.terrain ? `<span>${r.terrain}</span>` : "", attrHtml]
      .filter(Boolean)
      .join(`<span class="meta-sep"> · </span>`);

    return `
      <div class="raid-row" data-raid-id="${r.id}">
        <div class="raid-thumb">
          ${
            r.image
              ? `<img src="${r.image}" alt="${r.boss}" loading="lazy" onerror="this.style.display='none'" />`
              : `<div class="raid-thumb-fallback">${r.boss}</div>`
          }
          <span class="raid-type-badge ${isGrand ? "is-grand" : ""}">${r.type}</span>
        </div>
        <div class="raid-info">
          <div class="raid-boss">${r.boss}</div>
          <div class="raid-meta">${metaHtml || r.type}</div>
        </div>
        <div class="raid-tiers">
          ${tiers
            .map(
              (t) => `
            <button type="button" class="raid-tier-btn ${current === t.key ? "is-active" : ""}"
              data-raid-id="${r.id}" data-tier="${t.key}">${t.label}</button>
          `
            )
            .join("")}
        </div>
      </div>
    `;
  }).join("");

  updateRaidCounters();
}

// ==========================================
// 6. 통합 비주얼 갤러리 모달 (학생 / 날짜별 픽업 / 스토리 / 노래 / 밈)
// ==========================================
function openPickerModal(context, title) {
  mediaPlayer.stop();
  modalContext = context;
  $("#modal-title").textContent = title;
  $("#modal-search-input").value = "";

  if (context.kind === "song") {
    mediaPlayer.preloadApi();
  }

  const isGachaSlot =
    context.kind === "student" && (context.slot === "luckyPick" || context.slot === "painPick");
  const modeBtn = $("#modal-pickup-mode");

  if (isGachaSlot && PICKUPS_2026.length > 0) {
    modalPickupMode = true;
    if (modeBtn) {
      modeBtn.style.display = "inline-block";
      modeBtn.textContent = "전체 학생 보기";
    }
  } else {
    modalPickupMode = false;
    if (modeBtn) modeBtn.style.display = "none";
  }

  renderPickerModal("");
  $("#picker-modal").classList.add("is-open");
  $("#picker-modal").setAttribute("aria-hidden", "false");
  $(".modal-scroll").scrollTop = 0;
  setTimeout(() => $("#modal-search-input").focus(), 20);
}

function closePickerModal() {
  mediaPlayer.stop();
  $("#picker-modal").classList.remove("is-open");
  $("#picker-modal").setAttribute("aria-hidden", "true");
  modalContext = null;
  modalPickupMode = false;
}

function getItemsForModal(ctx) {
  if (ctx.kind === "student") {
    if (ctx.slot === "unexpected") return UNEXPECTED_2026_2027_POOL;
    if (ctx.slot === "nextWish") return UPCOMING_2027_POOL;
    return KR_ALL_STUDENTS;
  }
  if (ctx.kind === "story-main") return MAIN_STORIES;
  if (ctx.kind === "story-event") return EVENT_STORIES;
  if (ctx.kind === "song") return SONGS_2026;
  if (ctx.kind === "meme") return MEMES_2026;
  return [];
}

function renderPickerModal(query) {
  if (!modalContext) return;
  const grid = $("#modal-grid");

  if (modalPickupMode) {
    grid.className = "modal-grid mode-pickup-groups";
    const groups = getGroupedPickups();
    const q = query.trim().toLowerCase();

    const html = groups
      .map((g) => {
        const notesArr = Array.from(g.notes);
        const groupMatches =
          !q ||
          g.dateLabel.toLowerCase().includes(q) ||
          notesArr.some((n) => matchesQuery(n, "", query));

        const matchedEntries = groupMatches
          ? g.entries
          : g.entries.filter((e) => matchesQuery(e.student.name, e.student.chosung, query));

        if (!matchedEntries.length) return "";

        const tilesHtml = matchedEntries
          .map(
            ({ student: s, bannerType }) => `
            <button type="button" class="pick-tile" data-pick-id="${s.id}">
              ${s.img ? `<img src="${s.img}" alt="${escapeHtml(s.name)}" loading="lazy" onerror="this.style.display='none'" />` : ""}
              <div class="pick-tile-scrim"></div>
              ${bannerType ? `<span class="pick-tile-badge ${getBannerBadgeClass(bannerType)}">${escapeHtml(bannerType)}</span>` : ""}
              <span class="pick-tile-title">${escapeHtml(s.name)}</span>
            </button>
          `
          )
          .join("");

        return `
          <div class="pickup-group">
            <div class="pickup-group-head">
              <span class="pickup-group-date">${escapeHtml(g.dateLabel)}</span>
              ${notesArr.map((n) => `<span class="pickup-group-note">${escapeHtml(n)}</span>`).join("")}
            </div>
            <div class="pickup-group-grid">${tilesHtml}</div>
          </div>
        `;
      })
      .filter(Boolean)
      .join("");

    grid.innerHTML =
      html ||
      `<p style="padding:12px;font-size:13px;color:#52657e;">일치하는 2026 픽업 기록이 없습니다. 우측 상단 [전체 학생 보기]를 눌러 보세요.</p>`;
    return;
  }

  grid.className = `modal-grid ${modalContext.kind === "student" ? "mode-portrait" : "mode-banner"}`;
  const rawList = getItemsForModal(modalContext);

  const filtered = rawList
    .filter((item) => {
      const label = item.name || item.title || "";
      const sub = item.artist || "";
      return matchesQuery(label, item.chosung, query) || (sub && matchesQuery(sub, "", query));
    })
    .slice(0, 140);

  if (filtered.length === 0) {
    grid.innerHTML = `<p style="grid-column:1/-1;padding:12px;font-size:13px;color:#52657e;">검색 결과가 없습니다.</p>`;
    return;
  }

  grid.innerHTML = filtered
    .map((item) => {
      const id = item.id;
      const title = item.name || item.title;
      const img = item.img || item.image || "";
      const badge =
        modalContext.kind === "student"
          ? item.badge || item.school
          : modalContext.kind === "song"
          ? item.artist || ""
          : "";
      const badgeCls = item.isFuture ? "future" : "";

      const hasPlayable = modalContext.kind === "song" && (item.youtubeId || item.audioFile);
      const previewBtn = hasPlayable
        ? `<span class="tile-preview-btn" role="button"
            data-yt-id="${escapeHtml(item.youtubeId || "")}"
            data-yt-start="${item.startSec || 0}"
            data-preview-src="${escapeHtml(item.audioFile || "")}"
            data-track-title="${escapeHtml(title)}"
            data-default-label="▶" data-playing-label="■">▶</span>`
        : "";

      const memeSourceBtn =
        modalContext.kind === "meme" && item.sourceUrl
          ? `<span class="tile-preview-btn tile-source-btn" role="link" data-source-url="${escapeHtml(item.sourceUrl)}" title="${escapeHtml(item.sourceName || "출처 열기")}">출처 ↗</span>`
          : "";

      return `
        <button type="button" class="pick-tile" data-pick-id="${id}">
          ${img ? `<img src="${img}" alt="${escapeHtml(title)}" loading="lazy" onerror="this.style.display='none'" />` : ""}
          <div class="pick-tile-scrim"></div>
          ${badge ? `<span class="pick-tile-badge ${badgeCls}">${escapeHtml(badge)}</span>` : ""}
          ${previewBtn}${memeSourceBtn}
          <span class="pick-tile-title">${escapeHtml(title)}</span>
        </button>
      `;
    })
    .join("");
}

function applyModalPick(rawId) {
  if (!modalContext) return;

  if (modalContext.kind === "student") {
    const slot = modalContext.slot;
    const entity = rawId ? allEntitiesById.get(String(rawId)) : null;

    if (["favorite", "unexpected", "mvp"].includes(slot)) {
      state.students[slot] = rawId;
    } else if (["luckyPick", "painPick"].includes(slot)) {
      state.gacha[slot] = rawId;
    } else if (slot === "nextWish") {
      state.wishId = rawId;
    }

    const fallbackMap = {
      favorite: "선택",
      unexpected: "26~27 학생",
      mvp: "선택",
      luckyPick: "픽업 선택",
      painPick: "픽업 선택",
      nextWish: "미래시 · NPC 선택",
    };
    setVisualSlot(`bg-${slot}`, `label-${slot}`, entity?.img || "", entity?.name || "", fallbackMap[slot]);
  } else if (modalContext.kind === "story-main") {
    state.story.bestMainId = rawId || "";
    const item = MAIN_STORIES.find((s) => s.id === state.story.bestMainId);
    setVisualSlot("bg-bestMain", "label-bestMain", item?.image || "", item?.title || "", "메인 스토리 선택");
  } else if (modalContext.kind === "story-event") {
    state.story.bestEventId = rawId || "";
    const item = EVENT_STORIES.find((s) => s.id === state.story.bestEventId);
    setVisualSlot("bg-bestEvent", "label-bestEvent", item?.image || "", item?.title || "", "이벤트 선택");
  } else if (modalContext.kind === "song") {
    state.song.selectedId = rawId || "";
    const item = SONGS_2026.find((s) => s.id === state.song.selectedId);
    setVisualSlot("bg-song", "label-song", item?.image || "", item?.title || "", "노래 선택");
  } else if (modalContext.kind === "meme") {
    state.meme.selectedId = rawId || "";
    const item = MEMES_2026.find((m) => m.id === state.meme.selectedId);
    setVisualSlot("bg-meme", "label-meme", item?.image || "", item?.title || "", "밈 선택");
  }
}

// ==========================================
// 7. 개인 결산 슬라이드 (풀스크린)
// ==========================================
function buildDynamicSlides() {
  const p = buildRenderPayload();
  const slides = [
    {
      kicker: "2026 SCHALE ANNUAL REPORT · KR",
      bgImage: p.students.favorite?.img || p.story.bestEvent?.image || "",
      html: `
        <h2 class="slide-title">${escapeHtml(p.nickname)},<br>2026년도 수고 많으셨습니다.</h2>
        <div class="slide-glass-panel">
          <div style="font-size:13px;font-weight:800;color:#38bdf8;">SCHALE REPORT TARGET</div>
          <div style="font-size:36px;font-weight:900;margin-top:6px;">${escapeHtml(p.nickname)}</div>
        </div>
      `,
    },
  ];

  if (p.enabled.students) {
    const poster = (tag, st, pink = false) => `
      <div class="slide-poster-card portrait">
        ${st?.img ? `<img src="${st.img}" alt="${escapeHtml(st.name)}" onerror="this.style.display='none'" />` : ""}
        <div class="slide-poster-overlay">
          <span class="slot-tag ${pink ? "pink" : ""}" style="position:static;align-self:flex-start;">${tag}</span>
          <div style="font-size:22px;font-weight:900;">${escapeHtml(st?.name || "미선택")}</div>
        </div>
      </div>
    `;
    slides.push({
      kicker: "01 · TOP 3 STUDENTS",
      bgImage: p.students.favorite?.img || "",
      html: `
        <h2 class="slide-title">올해의 학생 TOP 3</h2>
        <div class="slide-visual-grid-3">
          ${poster("올해의 최애", p.students.favorite)}
          ${poster("의외의 입덕", p.students.unexpected, true)}
          ${poster("최고 일꾼", p.students.mvp)}
        </div>
      `,
    });
  }

  if (p.enabled.gacha) {
    const gachaCard = (tag, st, pink = false) => `
      <div class="slide-poster-card hero">
        ${st?.img ? `<img src="${st.img}" alt="${escapeHtml(st.name)}" onerror="this.style.display='none'" />` : ""}
        <div class="slide-poster-overlay">
          <span class="slot-tag ${pink ? "pink" : ""}" style="position:static;align-self:flex-start;">${tag}</span>
          <div style="font-size:24px;font-weight:900;">${escapeHtml(st?.name || "-")}</div>
        </div>
      </div>
    `;
    slides.push({
      kicker: "02 · GACHA REPORT",
      bgImage: p.gacha.luckyPick?.img || p.gacha.painPick?.img || "",
      html: `
        <h2 class="slide-title">올해 천장 ${p.gacha.sparkCount}회</h2>
        <div class="slide-visual-grid-2">
          ${gachaCard("최고 비틱", p.gacha.luckyPick)}
          ${gachaCard("최고 폭사", p.gacha.painPick, true)}
        </div>
      `,
    });
  }

  if (p.enabled.raids) {
    const c = p.raidCounts;
    const raidBadge = getRaidTitle(c);
    const badgeHtml = raidBadge
      ? `<span style="display:inline-block;align-self:flex-start;margin-bottom:10px;padding:4px 10px;font-size:13px;font-weight:800;color:#ffffff;background:${raidBadge.color};">${raidBadge.label}</span>`
      : "";
    const trophyHtml = [
      ...Array(c.platinum).fill("platinum"),
      ...Array(c.gold).fill("gold"),
      ...Array(c.silver).fill("silver"),
    ]
      .map((tier) => getTrophySvg(tier))
      .join("");

    slides.push({
      kicker: "03 · TOTAL & GRAND ASSAULT",
      bgImage: RAIDS_2026.find((r) => r.image)?.image || "",
      html: `
        ${badgeHtml}
        <h2 class="slide-title">플래 ${c.platinum} · 골드 ${c.gold} · 실버 ${c.silver}</h2>
        <div class="slide-glass-panel">
          <div style="font-size:13px;font-weight:800;color:#94a3b8;">2026 트로피 컬렉션 (유기 ${c.skip}회)</div>
          <div class="trophy-wall">${trophyHtml || '<span style="font-size:14px;color:#94a3b8;">획득 트로피 없음</span>'}</div>
        </div>
      `,
    });
  }

  if (p.enabled.story) {
    const storyCard = (tag, st, pink = false) => `
      <div class="slide-poster-card banner">
        ${st?.image ? `<img src="${st.image}" alt="${escapeHtml(st.title)}" onerror="this.style.display='none'" />` : ""}
        <div class="slide-poster-overlay">
          <span class="slot-tag ${pink ? "pink" : ""}" style="position:static;align-self:flex-start;">${tag}</span>
          <div style="font-size:22px;font-weight:900;">${escapeHtml(st?.title || "선택 안 함")}</div>
        </div>
      </div>
    `;
    slides.push({
      kicker: "04 · BEST STORY",
      bgImage: p.story.bestEvent?.image || p.story.bestMain?.image || "",
      html: `
        <h2 class="slide-title">올해의 스토리</h2>
        <div class="slide-visual-grid-2">
          ${storyCard("메인 스토리", p.story.bestMain)}
          ${storyCard("이벤트 스토리", p.story.bestEvent, true)}
        </div>
      `,
    });
  }

  if (p.enabled.song) {
    const hasPlayable = Boolean(p.song.youtubeId || p.song.audioFile);
    const playBtn = hasPlayable
      ? `<button type="button" class="chip-btn dark slide-audio-btn"
          data-yt-id="${escapeHtml(p.song.youtubeId || "")}"
          data-yt-start="${p.song.startSec || 0}"
          data-preview-src="${escapeHtml(p.song.audioFile || "")}"
          data-track-title="${escapeHtml(p.song.title || "")}"
          data-default-label="▶ 곡 재생" data-playing-label="■ 정지"
          style="align-self:flex-end;">▶ 곡 재생</button>`
      : "";
    slides.push({
      kicker: "05 · SONG OF THE YEAR",
      bgImage: p.song.image || "",
      html: `
        <h2 class="slide-title">2026 올해의 노래</h2>
        <div class="slide-poster-card banner">
          ${p.song.image ? `<img src="${p.song.image}" alt="${escapeHtml(p.song.title)}" onerror="this.style.display='none'" />` : ""}
          <div class="slide-poster-overlay">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <span class="slot-tag" style="position:static;">SONG</span>
              ${playBtn}
            </div>
            <div>
              <div style="font-size:28px;font-weight:900;">${escapeHtml(p.song.title || "선택 안 함")}</div>
              ${p.song.artist ? `<div style="font-size:15px;color:#cbd5e1;margin-top:6px;">${escapeHtml(p.song.artist)}</div>` : ""}
            </div>
          </div>
        </div>
      `,
    });
  }

  if (p.enabled.meme) {
    slides.push({
      kicker: "06 · MEME OF THE YEAR",
      bgImage: p.meme.image || "",
      html: `
        <h2 class="slide-title">2026 최고의 밈</h2>
        <div class="slide-poster-card banner">
          ${p.meme.image ? `<img src="${p.meme.image}" alt="${escapeHtml(p.meme.title)}" onerror="this.style.display='none'" />` : ""}
          <div class="slide-poster-overlay">
            <span class="slot-tag pink" style="position:static;align-self:flex-start;">MEME</span>
            <div>
              <div style="font-size:28px;font-weight:900;">${escapeHtml(p.meme.title || "선택 안 함")}</div>
              ${p.meme.desc ? `<div style="font-size:15px;color:#cbd5e1;margin-top:6px;">${escapeHtml(p.meme.desc)}</div>` : ""}
              ${buildSourceHtml(p.meme)}
            </div>
          </div>
        </div>
      `,
    });
  }

  if (p.enabled.wish) {
    slides.push({
      kicker: "07 · WAITING FOR 2027",
      bgImage: p.wish?.img || "",
      html: `
        <h2 class="slide-title">2027 제일 기다리는 학생</h2>
        <div class="slide-poster-card hero">
          ${p.wish?.img ? `<img src="${p.wish.img}" alt="${escapeHtml(p.wish.name)}" onerror="this.style.display='none'" />` : ""}
          <div class="slide-poster-overlay">
            <span class="slot-tag" style="position:static;align-self:flex-start;">${escapeHtml(p.wish?.school || "2027")}</span>
            <div style="font-size:32px;font-weight:900;">${escapeHtml(p.wish?.name || "선택 안 함")}</div>
          </div>
        </div>
      `,
    });
  }

  return slides;
}

function renderCurrentSlide() {
  mediaPlayer.stop();
  const slides = buildDynamicSlides();
  state.slideIndex = Math.min(state.slideIndex, slides.length - 1);
  const idx = state.slideIndex;
  const current = slides[idx];

  $("#slide-bg-layer").style.backgroundImage = current.bgImage ? `url("${current.bgImage}")` : "none";
  $("#recap-progress").innerHTML = slides
    .map((_, i) => `<div class="seg-track ${i < idx ? "is-done" : i === idx ? "is-current" : ""}"><div class="seg-fill"></div></div>`)
    .join("");
  $("#recap-step-label").textContent = `${String(idx + 1).padStart(2, "0")} / ${String(slides.length).padStart(2, "0")}`;

  const body = $("#recap-body");
  body.style.animation = "none";
  void body.offsetWidth;
  body.style.animation = "";
  body.innerHTML = `<div class="slide-kicker">${current.kicker}</div>${current.html}`;

  $("#btn-prev-slide").disabled = idx === 0;
  $("#btn-next-slide").textContent = idx === slides.length - 1 ? "요약 카드 발급" : "다음";
}

// ==========================================
// 8. Canvas 요약 카드 & PNG 저장
// ==========================================
async function openSummaryCardView() {
  switchView("view-card");
  const canvas = $("#summary-canvas");
  await renderBentoCard(canvas, buildRenderPayload());
  const preview = $("#fallback-preview");
  preview.src = canvas.toDataURL("image/png");
  preview.style.display = "block";
}

function downloadPng() {
  const canvas = $("#summary-canvas");
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `schale_recap_2026_${state.skin}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, "image/png");
}

// ==========================================
// 9. 2026 한 해 돌아보기 메모리얼 (진행 바 · 단축키 · 모바일 터치/전체화면)
// ==========================================
const memorialController = (() => {
  const DEFAULT_SLIDE_SEC = 10;
  let items = [];
  let idx = 0;
  let isPlaying = true;
  let coreOnly = true;
  let elapsedMs = 0;
  let lastTick = 0;
  let rafId = null;
  let flashTimer = null;

  let slideSec = (() => {
    try {
      const saved = Number(localStorage.getItem("memorial_slide_sec"));
      if (saved >= 2 && saved <= 30) return saved;
    } catch {}
    return DEFAULT_SLIDE_SEC;
  })();

  function updateSpeedUI() {
    const valEl = $("#memorial-speed-val");
    if (valEl) valEl.textContent = `${slideSec}초`;
    $("#memorial-bg")?.style.setProperty("--memorial-duration", `${slideSec}s`);
  }

  function updateTimerBar() {
    const fill = $("#memorial-timer-fill");
    const text = $("#memorial-timer-text");
    const wrap = $("#memorial-timer-wrap");
    const totalMs = slideSec * 1000;
    const progress = Math.min(1, Math.max(0, elapsedMs / totalMs));
    const remainSec = Math.max(0, (totalMs - elapsedMs) / 1000);

    if (fill) fill.style.transform = `scaleX(${progress.toFixed(4)})`;
    if (text) text.textContent = isPlaying ? `${remainSec.toFixed(1)}초` : "일시정지";
    if (wrap) wrap.classList.toggle("is-paused", !isPlaying);
  }

  function flashTapHint(side) {
    const el = side === "left" ? $("#memorial-tap-left") : $("#memorial-tap-right");
    if (!el) return;
    clearTimeout(flashTimer);
    $("#memorial-tap-left")?.classList.remove("is-flash");
    $("#memorial-tap-right")?.classList.remove("is-flash");
    el.classList.add("is-flash");
    flashTimer = setTimeout(() => el.classList.remove("is-flash"), 240);
  }

  function tick(now) {
    if (!isPlaying || !items.length) return;
    const dt = lastTick ? Math.min(now - lastTick, 250) : 0;
    lastTick = now;
    elapsedMs += dt;

    if (elapsedMs >= slideSec * 1000) {
      idx = (idx + 1) % items.length;
      elapsedMs = 0;
      render();
    }

    updateTimerBar();
    rafId = requestAnimationFrame(tick);
  }

  function startTimer(reset = false) {
    cancelAnimationFrame(rafId);
    if (reset) elapsedMs = 0;
    lastTick = 0;
    updateTimerBar();
    if (isPlaying && items.length) {
      rafId = requestAnimationFrame(tick);
    }
  }

  function buildTimeline() {
    const storyItems = STORIES_2026.map((s) => ({
      id: s.id,
      kind: "story",
      badge: s.category,
      title: s.title,
      dateText: s.endDate ? `${s.startDate} ~ ${s.endDate}` : s.startDate || "2026",
      sortDate: s.startDate || "2026-12-31",
      image: s.image,
      bgmFile: s.bgmFile || "",
      bgmYoutubeId: s.bgmYoutubeId || "",
      bgmStartSec: s.bgmStartSec || 0,
      bgmTitle: s.bgmTitle || s.title,
      subHtml: "",
      pickups: s.category === "외부행사" || s.category === "오프라인" ? [] : getPickupsForStory(s),
    }));

    const songItems = SONGS_2026.map((s) => ({
      id: s.id,
      kind: "song",
      badge: "노래 · OST",
      title: s.title,
      dateText: s.uploadDate || "2026",
      sortDate: s.sortDate || "2026-12-31",
      image: s.image,
      bgmFile: s.audioFile || "",
      bgmYoutubeId: s.youtubeId || "",
      bgmStartSec: s.startSec || 0,
      bgmTitle: s.title,
      subHtml: escapeHtml(s.artist || ""),
      pickups: [],
    }));

    if (coreOnly) {
      return [...storyItems, ...songItems].sort((a, b) => a.sortDate.localeCompare(b.sortDate));
    }

    const raidItems = RAIDS_2026.map((r) => ({
      id: r.id,
      kind: "raid",
      badge: r.type,
      title: `${r.type} · ${r.boss}`,
      dateText: r.endDate ? `${r.startDate} ~ ${r.endDate}` : r.startDate || "2026",
      sortDate: r.startDate || "2026-12-31",
      image: r.image,
      bgmFile: r.bgmFile || "",
      bgmYoutubeId: r.bgmYoutubeId || "",
      bgmStartSec: r.bgmStartSec || 0,
      bgmTitle: r.bgmTitle || `${r.boss} BGM`,
      subHtml: [r.terrain ? escapeHtml(r.terrain) : "", formatAttributesHtml(r)].filter(Boolean).join(" · "),
      pickups: [],
    }));

    const memeItems = MEMES_2026.map((m) => ({
      id: m.id,
      kind: "meme",
      badge: "2026 밈",
      title: m.title,
      dateText: m.startDate || "2026",
      sortDate: m.sortDate || "2026-12-31",
      image: m.image,
      bgmFile: "",
      bgmYoutubeId: "",
      bgmStartSec: 0,
      bgmTitle: "",
      subHtml: [m.desc ? escapeHtml(m.desc) : "", buildSourceHtml(m)].filter(Boolean).join("<br>"),
      pickups: [],
    }));

    return [...storyItems, ...songItems, ...raidItems, ...memeItems].sort((a, b) =>
      a.sortDate.localeCompare(b.sortDate)
    );
  }

  function isUserPick(item) {
    if (item.id === state.story.bestMainId) return "★ 최고의 메인스토리";
    if (item.id === state.story.bestEventId) return "★ 최고의 이벤트";
    if (item.id === state.song.selectedId) return "★ 최고의 노래";
    if (item.id === state.meme.selectedId) return "★ 최고의 밈";
    return "";
  }

  function render() {
    if (!items.length) {
      $("#memorial-center").innerHTML = `<h2 class="memorial-title">표시할 2026년 기록이 없습니다.</h2>`;
      return;
    }

    const item = items[idx];
    const pickTag = isUserPick(item);

    const bg = $("#memorial-bg");
    bg.classList.remove("is-animating");
    bg.classList.toggle("is-paused", !isPlaying);
    bg.style.setProperty("--memorial-duration", `${slideSec}s`);
    bg.style.backgroundImage = item.image ? `url("${item.image}")` : "none";
    void bg.offsetWidth;
    bg.classList.add("is-animating");

    if (item.bgmYoutubeId || item.bgmFile) {
      mediaPlayer.playTrack({
        youtubeId: item.bgmYoutubeId,
        startSec: item.bgmStartSec,
        src: item.bgmFile,
        title: item.bgmTitle || item.title,
        loop: true,
      });
      $("#memorial-bgm-label").textContent = `♪ ${item.bgmTitle || item.title}`;
    } else if (!mediaPlayer.hasActiveTrack()) {
      $("#memorial-bgm-label").textContent = "BGM 미등록";
    }

    const tierMap = { platinum: "플래티넘", gold: "골드", silver: "실버", skip: "유기" };
    const extraSubHtml =
      item.kind === "raid"
        ? `${item.subHtml ? `${item.subHtml} · ` : ""}내 기록: ${tierMap[state.raidTiers[item.id] || "skip"]}`
        : item.subHtml;

    const pickupsHtml =
      item.kind === "story" && item.pickups?.length
        ? `
          <div class="memorial-pickups">
            <div class="memorial-pickups-label">당시 진행 픽업</div>
            <div class="memorial-pickup-strip">
              ${item.pickups
                .map(({ student: st, bannerType }) => {
                  const sid = String(st.id);
                  const isLucky = state.gacha.luckyPick && String(state.gacha.luckyPick) === sid;
                  const isPain = state.gacha.painPick && String(state.gacha.painPick) === sid;
                  const stateCls = isLucky ? "is-lucky" : isPain ? "is-pain" : "";
                  const subText = [
                    bannerType,
                    isLucky ? "★ 내 비틱" : isPain ? "★ 내 폭사" : "",
                  ]
                    .filter(Boolean)
                    .join(" · ");

                  return `
                    <div class="memorial-pickup-card ${stateCls}">
                      ${st.img ? `<img src="${st.img}" alt="${escapeHtml(st.name)}" onerror="this.style.display='none'" />` : ""}
                      <div class="memorial-pickup-info">
                        <span class="memorial-pickup-name">${escapeHtml(st.name)}</span>
                        ${subText ? `<span class="memorial-pickup-sub">${escapeHtml(subText)}</span>` : ""}
                      </div>
                    </div>
                  `;
                })
                .join("")}
            </div>
          </div>
        `
        : "";

    $("#memorial-center").innerHTML = `
      <div>
        <span class="memorial-date">${escapeHtml(item.dateText)} · ${escapeHtml(item.badge)}</span>
        ${pickTag ? `<span class="memorial-highlight">${pickTag}</span>` : ""}
      </div>
      <h2 class="memorial-title">${escapeHtml(item.title)}</h2>
      ${extraSubHtml ? `<p class="memorial-sub">${extraSubHtml}</p>` : ""}
      ${pickupsHtml}
    `;

    $("#memorial-timeline").innerHTML = items
      .map(
        (it, i) => `
        <button type="button" class="timeline-dot ${i === idx ? "is-current" : ""} ${isUserPick(it) ? "is-fav" : ""}"
          data-m-idx="${i}" title="${escapeHtml(it.title)}"></button>
      `
      )
      .join("");
  }

  mediaPlayer.setStatusListener((msg, isError) => {
    if (isError && $("#view-memorial").classList.contains("is-active")) {
      $("#memorial-bgm-label").textContent = `♪ ${msg}`;
    }
  });

  // 모바일 좌우 터치 & 스와이프 바인딩 (픽업 가로 스크롤 영역은 자동 제외)
  function bindTouchNavigation() {
    const stage = $("#memorial-stage") || $(".memorial-stage");
    if (!stage) return;

    let touchStartX = 0;
    let touchStartY = 0;
    let touchStartTime = 0;
    let ignoreTouch = false;

    stage.addEventListener(
      "touchstart",
      (e) => {
        if (e.touches.length !== 1) {
          ignoreTouch = true;
          return;
        }
        const target = e.target;
        ignoreTouch = Boolean(
          target.closest(
            "button, a, input, select, .memorial-top, .memorial-bottom, .memorial-pickup-strip, .yt-audio-bar"
          )
        );
        if (ignoreTouch) return;

        const t = e.touches[0];
        touchStartX = t.clientX;
        touchStartY = t.clientY;
        touchStartTime = Date.now();
      },
      { passive: true }
    );

    stage.addEventListener(
      "touchend",
      (e) => {
        if (ignoreTouch || e.changedTouches.length !== 1) return;
        const t = e.changedTouches[0];
        const dx = t.clientX - touchStartX;
        const dy = t.clientY - touchStartY;
        const dt = Date.now() - touchStartTime;

        // 1) 좌우 스와이프
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          if (dx < 0) {
            flashTapHint("right");
            api.next();
          } else {
            flashTapHint("left");
            api.prev();
          }
          return;
        }

        // 2) 좌우 터치(탭): 왼쪽 절반 = 이전, 오른쪽 절반 = 다음
        if (Math.abs(dx) < 16 && Math.abs(dy) < 16 && dt < 350) {
          const rect = stage.getBoundingClientRect();
          const relX = (t.clientX - rect.left) / Math.max(1, rect.width);
          if (relX < 0.5) {
            flashTapHint("left");
            api.prev();
          } else {
            flashTapHint("right");
            api.next();
          }
        }
      },
      { passive: true }
    );
  }

  const api = {
    open() {
      items = buildTimeline();
      idx = 0;
      isPlaying = true;
      $("#btn-memorial-play").textContent = "일시정지";
      $("#btn-memorial-filter").textContent = coreOnly ? "스토리·노래만" : "전체 기록";
      updateSpeedUI();
      switchView("view-memorial");
      render();
      startTimer(true);
      fullscreenHelper.syncButton();
      if (fullscreenHelper.isTouchMobile()) fullscreenHelper.enter();
    },
    next() {
      if (!items.length) return;
      idx = (idx + 1) % items.length;
      render();
      startTimer(true);
    },
    prev() {
      if (!items.length) return;
      idx = (idx - 1 + items.length) % items.length;
      render();
      startTimer(true);
    },
    jumpTo(i) {
      if (!items.length) return;
      idx = i;
      render();
      startTimer(true);
    },
    changeDuration(delta) {
      slideSec = Math.max(2, Math.min(30, slideSec + delta));
      try { localStorage.setItem("memorial_slide_sec", String(slideSec)); } catch {}
      elapsedMs = Math.min(elapsedMs, Math.max(0, slideSec * 1000 - 150));
      updateSpeedUI();
      updateTimerBar();
    },
    togglePlay() {
      isPlaying = !isPlaying;
      $("#btn-memorial-play").textContent = isPlaying ? "일시정지" : "자동 재생";
      $("#memorial-bg")?.classList.toggle("is-paused", !isPlaying);
      if (isPlaying) {
        startTimer(false);
      } else {
        cancelAnimationFrame(rafId);
        updateTimerBar();
      }
    },
    toggleFilter() {
      coreOnly = !coreOnly;
      items = buildTimeline();
      idx = 0;
      $("#btn-memorial-filter").textContent = coreOnly ? "스토리·노래만" : "전체 기록";
      render();
      startTimer(true);
    },
    toggleMute() {
      const muted = mediaPlayer.toggleMute();
      $("#btn-memorial-mute").textContent = muted ? "음소거 해제" : "음소거";
    },
    stop() {
      cancelAnimationFrame(rafId);
      mediaPlayer.stop();
      fullscreenHelper.exit();
    },
    bindTouchNavigation,
  };

  return api;
})();

// ==========================================
// 10. 이벤트 바인딩 & 초기화
// ==========================================
function playFromButton(btn) {
  const ytId = btn.dataset.ytId || "";
  const ytStart = Number(btn.dataset.ytStart) || 0;
  const src = btn.dataset.previewSrc || "";
  const title = btn.dataset.trackTitle || "미리듣기";
  if (!ytId && !src) return;
  mediaPlayer.playTrack({ youtubeId: ytId, startSec: ytStart, src, title, loop: false }, btn);
}

function bindEvents() {
  mediaPlayer.bindBarEvents();
  memorialController.bindTouchNavigation();
  fullscreenHelper.syncButton();

  document.querySelectorAll("[data-toggle-module]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.toggleModule;
      state.enabled[key] = !state.enabled[key];
      document.querySelector(`.block[data-module="${key}"]`).classList.toggle("is-skipped", !state.enabled[key]);
      btn.textContent = state.enabled[key] ? "스킵" : "포함";
    });
  });

  const sparkInput = $("#input-spark");
  $("#btn-spark-minus").addEventListener("click", () => {
    sparkInput.value = Math.max(0, (parseInt(sparkInput.value, 10) || 0) - 1);
  });
  $("#btn-spark-plus").addEventListener("click", () => {
    sparkInput.value = Math.min(99, (parseInt(sparkInput.value, 10) || 0) + 1);
  });

  document.querySelectorAll(".visual-slot").forEach((btn) => {
    btn.addEventListener("click", () => {
      const kind = btn.dataset.picker;
      const tagText = btn.querySelector(".slot-tag")?.textContent || "항목";
      openPickerModal({ kind, slot: btn.dataset.slot }, `${tagText} 선택`);
    });
  });

  $("#modal-backdrop").addEventListener("click", closePickerModal);
  $("#modal-close").addEventListener("click", closePickerModal);
  $("#modal-search-input").addEventListener("input", (e) => renderPickerModal(e.target.value));
  $("#modal-clear-slot").addEventListener("click", () => {
    applyModalPick(null);
    closePickerModal();
  });
  $("#modal-pickup-mode")?.addEventListener("click", (e) => {
    modalPickupMode = !modalPickupMode;
    e.target.textContent = modalPickupMode ? "전체 학생 보기" : "2026 픽업 일정";
    renderPickerModal($("#modal-search-input").value);
    $(".modal-scroll").scrollTop = 0;
  });

  $("#modal-grid").addEventListener("click", (e) => {
    const sourceBtn = e.target.closest(".tile-source-btn");
    if (sourceBtn) {
      e.stopPropagation();
      const url = sourceBtn.dataset.sourceUrl;
      if (url) window.open(url, "_blank", "noopener,noreferrer");
      return;
    }
    const previewBtn = e.target.closest(".tile-preview-btn");
    if (previewBtn) {
      e.stopPropagation();
      playFromButton(previewBtn);
      return;
    }
    const tile = e.target.closest(".pick-tile");
    if (!tile) return;
    applyModalPick(tile.dataset.pickId);
    closePickerModal();
  });

  $("#recap-body").addEventListener("click", (e) => {
    const btn = e.target.closest(".slide-audio-btn");
    if (!btn) return;
    playFromButton(btn);
  });

  document.querySelectorAll("[data-bulk-raid]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tier = btn.dataset.bulkRaid;
      RAIDS_2026.forEach((r) => { state.raidTiers[r.id] = tier; });
      renderRaidList();
    });
  });
  $("#raid-list").addEventListener("click", (e) => {
    const btn = e.target.closest(".raid-tier-btn");
    if (!btn) return;
    state.raidTiers[btn.dataset.raidId] = btn.dataset.tier;
    const row = btn.closest(".raid-row");
    row.querySelectorAll(".raid-tier-btn").forEach((b) => b.classList.remove("is-active"));
    btn.classList.add("is-active");
    updateRaidCounters();
  });
  $("#btn-toggle-raid-expand").addEventListener("click", (e) => {
    const expanded = $("#raid-list").classList.toggle("is-expanded");
    e.target.textContent = expanded ? "접기" : "펼치기";
  });

  $("#btn-start-slides").addEventListener("click", () => {
    if (!hasAnyEnabledModule()) return alert("최소 1개 이상의 항목을 포함해 주세요.");
    syncInputs();
    mediaPlayer.preloadApi();
    state.slideIndex = 0;
    renderCurrentSlide();
    switchView("view-recap");
  });
  $("#btn-direct-card").addEventListener("click", async () => {
    if (!hasAnyEnabledModule()) return alert("최소 1개 이상의 항목을 포함해 주세요.");
    syncInputs();
    await openSummaryCardView();
  });

  $("#btn-prev-slide").addEventListener("click", () => {
    if (state.slideIndex > 0) {
      state.slideIndex -= 1;
      renderCurrentSlide();
    }
  });
  $("#btn-next-slide").addEventListener("click", async () => {
    const total = buildDynamicSlides().length;
    if (state.slideIndex < total - 1) {
      state.slideIndex += 1;
      renderCurrentSlide();
    } else {
      await openSummaryCardView();
    }
  });
  $("#btn-back-form").addEventListener("click", () => switchView("view-form"));
  $("#btn-skip-to-card").addEventListener("click", openSummaryCardView);

  // 키보드 단축키
  window.addEventListener("keydown", (e) => {
    const activeTag = document.activeElement?.tagName;
    if (activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT") {
      if (e.key === "Escape" && $("#picker-modal").classList.contains("is-open")) {
        closePickerModal();
      }
      return;
    }

    if ($("#picker-modal").classList.contains("is-open")) {
      if (e.key === "Escape") closePickerModal();
      return;
    }

    if ($("#view-recap").classList.contains("is-active")) {
      if (e.key === "ArrowRight") $("#btn-next-slide").click();
      else if (e.key === "ArrowLeft") $("#btn-prev-slide").click();
      return;
    }

    if ($("#view-memorial").classList.contains("is-active")) {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        memorialController.next();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        memorialController.prev();
      } else if (e.code === "Space" || e.key === " ") {
        e.preventDefault();
        memorialController.togglePlay();
      } else if (e.key.toLowerCase() === "m") {
        memorialController.toggleMute();
      } else if (e.key === "ArrowUp" || e.key === "+" || e.key === "=") {
        e.preventDefault();
        memorialController.changeDuration(1);
      } else if (e.key === "ArrowDown" || e.key === "-") {
        e.preventDefault();
        memorialController.changeDuration(-1);
      } else if (e.key === "Escape") {
        e.preventDefault();
        $("#btn-memorial-close").click();
      }
    }
  });

  $("#skin-bar").addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-skin]");
    if (!btn) return;
    state.skin = btn.dataset.skin;
    $("#skin-bar").querySelectorAll("button").forEach((b) => b.classList.remove("is-selected"));
    btn.classList.add("is-selected");
    await openSummaryCardView();
  });
  $("#btn-download-png").addEventListener("click", downloadPng);
  $("#btn-replay-slides").addEventListener("click", () => {
    state.slideIndex = 0;
    renderCurrentSlide();
    switchView("view-recap");
  });
  $("#btn-edit-again").addEventListener("click", () => switchView("view-form"));

  // 메모리얼 제어
  $("#btn-open-memorial").addEventListener("click", () => memorialController.open());
  $("#btn-open-memorial-direct").addEventListener("click", () => {
    syncInputs();
    memorialController.open();
  });
  $("#btn-memorial-fullscreen")?.addEventListener("click", () => fullscreenHelper.toggle());
  $("#btn-memorial-prev").addEventListener("click", () => memorialController.prev());
  $("#btn-memorial-next").addEventListener("click", () => memorialController.next());
  $("#btn-memorial-play").addEventListener("click", () => memorialController.togglePlay());
  $("#btn-memorial-sec-down")?.addEventListener("click", () => memorialController.changeDuration(-1));
  $("#btn-memorial-sec-up")?.addEventListener("click", () => memorialController.changeDuration(1));
  $("#btn-memorial-filter").addEventListener("click", () => memorialController.toggleFilter());
  $("#btn-memorial-mute").addEventListener("click", () => memorialController.toggleMute());
  $("#btn-memorial-close").addEventListener("click", () => {
    memorialController.stop();
    switchView(hasAnyEnabledModule() ? "view-card" : "view-form");
  });
  $("#memorial-timeline").addEventListener("click", (e) => {
    const dot = e.target.closest("[data-m-idx]");
    if (!dot) return;
    memorialController.jumpTo(Number(dot.dataset.mIdx));
  });
}

renderRaidList();
renderMemeCreditsFooter();
bindEvents();
