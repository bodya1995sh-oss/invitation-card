/**
 * Інтерактивна кіберпанк-листівка (Богдан Шифрук — 32 роки):
 * - Кібер-конверт із голографічною печаткою + сигнал запуску
 * - Активний драйвовий електронний біт 128 ударів/хв (Web Audio API)
 * - Міні-гра «Захист вечірки»: літачок проти хвиль прибульців
 * - Міні-квіз «Твоя роль на святі»
 * - Плейлист вечірки з голосуванням (localStorage)
 * - Опитувальник + перелік напоїв + календарний файл
 */
(() => {
  "use strict";

  const cfg = window.EVENT_CONFIG;
  if (!cfg) return;

  const STORAGE_KEYS = {
    djTracks: "cyber32_uk_tracks_v2",
    rsvp: "cyber32_uk_rsvp_v2",
    role: "cyber32_uk_role_v2",
    gameBest: "cyber32_uk_game_best_v1",
  };

  /* ------------------------------------------------------------------------
     1. Підстановка даних
     ------------------------------------------------------------------------ */
  const setTextAll = (attr, value) => {
    document.querySelectorAll(`[data-config="${attr}"]`).forEach((el) => {
      el.textContent = value;
    });
  };

  setTextAll("protocolTag", cfg.protocolTag);
  setTextAll("envelopeTag", cfg.envelopeTag);
  setTextAll("eyebrow", cfg.eyebrow);
  setTextAll("firstName", cfg.host.firstName);
  setTextAll("lastName", cfg.host.lastName);
  setTextAll("age", cfg.host.age);
  setTextAll("monogram", cfg.host.monogram);
  setTextAll("dateLabel", cfg.dateLabel);
  setTextAll("dateShort", cfg.dateShort);
  setTextAll("dateFooter", cfg.dateFooter);
  setTextAll("rsvpDeadline", cfg.rsvpDeadline);
  setTextAll("inviteLine", cfg.inviteLine);
  setTextAll("envelopeHint", cfg.envelopeHint);
  setTextAll("locationName", cfg.location.name);
  setTextAll("locationCoords", cfg.location.coords);
  setTextAll("locationAddress", cfg.location.address);
  setTextAll("dressCodeTitle", cfg.dressCode.title);
  setTextAll("dressCodeNote", cfg.dressCode.note);

  const mapsLink = document.getElementById("maps-link");
  if (mapsLink) mapsLink.href = cfg.location.mapsUrl;

  const googleFormLink = document.getElementById("google-form-link");
  if (googleFormLink && cfg.googleFormUrl) {
    googleFormLink.href = cfg.googleFormUrl;
    googleFormLink.hidden = false;
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (ch) => {
      const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
      return map[ch];
    });
  }

  const toastEl = document.getElementById("toast");
  let toastTimer = null;
  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove("is-visible"), 2600);
  }

  // Таймлайн
  const timelineList = document.getElementById("timeline-list");
  if (timelineList) {
    timelineList.innerHTML = cfg.timeline
      .map(
        (item) => `
        <li class="timeline-item">
          <span class="timeline-time">${escapeHtml(item.time)}</span>
          <span class="timeline-dot-wrap" aria-hidden="true"><span class="timeline-dot"></span></span>
          <div class="timeline-content">
            <h3>${escapeHtml(item.title)}</h3>
            <p>${escapeHtml(item.detail)}</p>
          </div>
        </li>`
      )
      .join("");
  }

  // Палітра дрес-коду
  const swatchRow = document.getElementById("swatch-row");
  if (swatchRow) {
    swatchRow.innerHTML = cfg.dressCode.palette
      .map(
        (sw) => `
        <li class="swatch-item">
          <span class="swatch-circle" style="background-color:${escapeHtml(sw.color)};" title="${escapeHtml(sw.label)}"></span>
          <span class="swatch-label">${escapeHtml(sw.label)}</span>
        </li>`
      )
      .join("");
  }

  /* ------------------------------------------------------------------------
     2. Драйвовий електронний біт 128 ударів/хв (Web Audio API)
     ------------------------------------------------------------------------ */
  const musicBtn = document.getElementById("music-toggle");
  const musicLabel = document.getElementById("music-toggle-label");

  const MusicPlayer = (() => {
    let isPlaying = false;
    let audioEl = null;
    let ctx = null;
    let masterGain = null;
    let noiseBuffer = null;
    let loopTimer = null;
    let step = 0;

    // 16-ті ноти для 128 ударів/хв (~117 мс на крок)
    const stepMs = 117;
    // Енергійна прогресія: ля мінор -> фа мажор -> до мажор -> соль мажор
    const bassPattern = [
      55, 55, 110, 55, 55, 110, 55, 110,
      43.65, 43.65, 87.31, 43.65, 43.65, 87.31, 43.65, 87.31,
      65.41, 65.41, 130.81, 65.41, 65.41, 130.81, 65.41, 130.81,
      49, 49, 98, 49, 49, 98, 49, 98,
    ];
    const leadPattern = [
      220, 0, 261.63, 329.63, 0, 261.63, 392, 329.63,
      174.61, 0, 220, 261.63, 0, 329.63, 261.63, 220,
      261.63, 0, 329.63, 392, 0, 329.63, 523.25, 392,
      196, 0, 246.94, 293.66, 0, 392, 329.63, 293.66,
    ];

    function ensureContext() {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!ctx) {
        ctx = new AudioCtx();
        masterGain = ctx.createGain();
        masterGain.gain.value = 0.0001;
        masterGain.connect(ctx.destination);

        // Короткий шум для хай-хетів і робочого барабана
        const buf = ctx.createBuffer(1, ctx.sampleRate * 0.25, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
        noiseBuffer = buf;
      }
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      return ctx;
    }

    function playKick(time) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(155, time);
      osc.frequency.exponentialRampToValueAtTime(42, time + 0.13);
      gain.gain.setValueAtTime(0.45, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(time);
      osc.stop(time + 0.24);
    }

    function playSnare(time) {
      if (!noiseBuffer) return;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = "bandpass";
      hp.frequency.setValueAtTime(1600, time);
      hp.Q.value = 0.8;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.22, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.12);
      src.connect(hp);
      hp.connect(gain);
      gain.connect(masterGain);
      src.start(time);
      src.stop(time + 0.13);
    }

    function playHat(time, accent) {
      if (!noiseBuffer) return;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.setValueAtTime(6500, time);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(accent ? 0.085 : 0.04, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + (accent ? 0.07 : 0.035));
      src.connect(hp);
      hp.connect(gain);
      gain.connect(masterGain);
      src.start(time);
      src.stop(time + 0.08);
    }

    function playBass(time, freq) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq, time);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(520, time);
      filter.frequency.exponentialRampToValueAtTime(160, time + 0.16);
      filter.Q.value = 3.2;
      gain.gain.setValueAtTime(0.18, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.19);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);
      osc.start(time);
      osc.stop(time + 0.2);
    }

    function playLead(time, freq) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(freq, time);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(2200, time);
      filter.frequency.exponentialRampToValueAtTime(750, time + 0.11);
      gain.gain.setValueAtTime(0.06, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);
      osc.start(time);
      osc.stop(time + 0.15);
    }

    function tick() {
      if (!isPlaying || !ctx) return;
      const now = ctx.currentTime + 0.015;
      const idx = step % 32;
      const inBar = step % 16;

      // Пряма бочка (4/4)
      if (inBar % 4 === 0) playKick(now);
      // Хлопок / робочий барабан на 2 і 4 долю
      if (inBar === 4 || inBar === 12) playSnare(now);
      // Ритмічний хай-хет
      if (inBar % 2 === 1) playHat(now, inBar % 4 === 2);
      else playHat(now, false);

      // Качовий бас на кожну 8-му ноту
      if (step % 2 === 0) playBass(now, bassPattern[idx]);
      // Яскравий риф
      const lead = leadPattern[idx];
      if (lead > 0) playLead(now, lead);

      step += 1;
      loopTimer = window.setTimeout(tick, stepMs);
    }

    function playUnlockSweep() {
      try {
        const audioCtx = ensureContext();
        if (!audioCtx) return;
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(980, now + 0.22);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.06, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.36);
      } catch (_) {}
    }

    function playLaser() {
      try {
        if (!ctx || !isPlaying) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(880, now);
        osc.frequency.exponentialRampToValueAtTime(240, now + 0.07);
        gain.gain.setValueAtTime(0.04, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.08);
      } catch (_) {}
    }

    function playBoom() {
      try {
        if (!ctx || !isPlaying || !noiseBuffer) return;
        const now = ctx.currentTime;
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(900, now);
        lp.frequency.exponentialRampToValueAtTime(140, now + 0.16);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        src.connect(lp);
        lp.connect(gain);
        gain.connect(ctx.destination);
        src.start(now);
        src.stop(now + 0.19);
      } catch (_) {}
    }

    function updateUi() {
      if (!musicBtn) return;
      musicBtn.classList.toggle("is-playing", isPlaying);
      musicBtn.setAttribute("aria-pressed", String(isPlaying));
      const label = isPlaying ? "Вимкнути музику" : "Увімкнути музику";
      musicBtn.setAttribute("aria-label", label);
      if (musicLabel) musicLabel.textContent = label;
    }

    function start() {
      if (isPlaying) return;
      if (cfg.audioUrl) {
        if (!audioEl) {
          audioEl = new Audio(cfg.audioUrl);
          audioEl.loop = true;
          audioEl.volume = 0.5;
        }
        audioEl.play().then(() => { isPlaying = true; updateUi(); }).catch(() => {});
        return;
      }
      const audioCtx = ensureContext();
      if (!audioCtx || !masterGain) return;
      isPlaying = true;
      updateUi();
      const now = audioCtx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(Math.max(masterGain.gain.value, 0.0001), now);
      masterGain.gain.exponentialRampToValueAtTime(0.62, now + 0.35);
      tick();
    }

    function stop() {
      if (!isPlaying) return;
      isPlaying = false;
      updateUi();
      window.clearTimeout(loopTimer);
      if (audioEl) { audioEl.pause(); return; }
      if (ctx && masterGain) {
        const now = ctx.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(Math.max(masterGain.gain.value, 0.0001), now);
        masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
      }
    }

    return {
      start,
      stop,
      toggle: () => (isPlaying ? stop() : start()),
      playUnlockSweep,
      playLaser,
      playBoom,
    };
  })();

  musicBtn?.addEventListener("click", () => MusicPlayer.toggle());

  /* ------------------------------------------------------------------------
     3. Кібер-конверт
     ------------------------------------------------------------------------ */
  const envelopeScreen = document.getElementById("envelope-screen");
  const sealBtn = document.getElementById("wax-seal");
  const hintBtn = document.getElementById("envelope-hint-btn");
  const replayBtn = document.getElementById("replay-envelope-btn");
  let isOpening = false;

  function revealAboveFold() {
    document.querySelectorAll("#hero .reveal").forEach((el) => el.classList.add("is-visible"));
  }

  function openEnvelope() {
    if (!envelopeScreen || isOpening) return;
    isOpening = true;
    MusicPlayer.playUnlockSweep();
    window.setTimeout(() => MusicPlayer.start(), 260);
    envelopeScreen.classList.add("is-opening");

    window.setTimeout(() => {
      envelopeScreen.classList.add("is-dismissed");
      document.body.classList.remove("envelope-locked");
      window.scrollTo({ top: 0, behavior: "instant" });
      revealAboveFold();
      isOpening = false;
    }, 1150);
  }

  function closeEnvelope() {
    if (!envelopeScreen) return;
    envelopeScreen.classList.remove("is-opening", "is-dismissed");
    document.body.classList.add("envelope-locked");
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  sealBtn?.addEventListener("click", openEnvelope);
  hintBtn?.addEventListener("click", openEnvelope);
  replayBtn?.addEventListener("click", closeEnvelope);

  /* ------------------------------------------------------------------------
     4. Прокрутка, прогрес-бар, паралакс
     ------------------------------------------------------------------------ */
  const reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14, rootMargin: "0px 0px -32px 0px" }
    );
    reveals.forEach((el) => obs.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("is-visible"));
  }

  const progressBar = document.getElementById("scroll-progress");
  const parallaxImg = document.getElementById("hero-parallax-img");
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let ticking = false;

  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(() => {
      const top = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (progressBar && max > 0) {
        progressBar.style.transform = `scaleX(${Math.min(1, Math.max(0, top / max))})`;
      }
      if (parallaxImg && !prefersReduced && top < 900) {
        parallaxImg.style.transform = `scale(1.05) translateY(${Math.min(26, top * 0.045)}px)`;
      }
      ticking = false;
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ------------------------------------------------------------------------
     5. Зворотний відлік
     ------------------------------------------------------------------------ */
  const cdDays = document.getElementById("cd-days");
  const cdHours = document.getElementById("cd-hours");
  const cdMinutes = document.getElementById("cd-minutes");
  const cdSeconds = document.getElementById("cd-seconds");
  const targetMs = new Date(cfg.calendar.startIso).getTime();

  function updateCountdown() {
    if (Number.isNaN(targetMs)) return;
    const diff = Math.max(0, targetMs - Date.now());
    const d = Math.floor(diff / 86400000);
    const h = Math.floor((diff / 3600000) % 24);
    const m = Math.floor((diff / 60000) % 60);
    const s = Math.floor((diff / 1000) % 60);
    if (cdDays) cdDays.textContent = String(d);
    if (cdHours) cdHours.textContent = String(h).padStart(2, "0");
    if (cdMinutes) cdMinutes.textContent = String(m).padStart(2, "0");
    if (cdSeconds) cdSeconds.textContent = String(s).padStart(2, "0");
  }
  updateCountdown();
  window.setInterval(updateCountdown, 1000);

  /* ------------------------------------------------------------------------
     6. Копіювання тексту
     ------------------------------------------------------------------------ */
  async function copyText(text, successMsg) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const tmp = document.createElement("textarea");
        tmp.value = text;
        tmp.style.position = "fixed";
        tmp.style.opacity = "0";
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand("copy");
        tmp.remove();
      }
      showToast(successMsg);
    } catch (_) {
      showToast("Не вдалося скопіювати");
    }
  }

  document.getElementById("copy-address-btn")?.addEventListener("click", () => {
    copyText(cfg.location.address, "Локацію скопійовано");
  });

  /* ------------------------------------------------------------------------
     7. Міні-гра «Захист вечірки» (літачок проти прибульців)
     ------------------------------------------------------------------------ */
  (() => {
    const canvas = document.getElementById("game-canvas");
    if (!canvas) return;
    const g = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;

    const scoreEl = document.getElementById("game-score");
    const waveEl = document.getElementById("game-wave");
    const livesEl = document.getElementById("game-lives");
    const bestEl = document.getElementById("game-best");
    const overlay = document.getElementById("game-overlay");
    const overlayTag = document.getElementById("game-overlay-tag");
    const overlayTitle = document.getElementById("game-overlay-title");
    const overlayText = document.getElementById("game-overlay-text");
    const startBtn = document.getElementById("game-start-btn");
    const leftBtn = document.getElementById("game-left-btn");
    const rightBtn = document.getElementById("game-right-btn");
    const pauseBtn = document.getElementById("game-pause-btn");

    let bestScore = 0;
    try { bestScore = Number(localStorage.getItem(STORAGE_KEYS.gameBest)) || 0; } catch (_) {}
    if (bestEl) bestEl.textContent = String(bestScore);

    let running = false;
    let paused = false;
    let rafId = null;
    let lastTime = 0;

    let score = 0;
    let wave = 1;
    let lives = 3;
    let shootCd = 0;
    let spawnCd = 0;
    let hitFlash = 0;

    const player = { x: W / 2, y: H - 36, speed: 300, w: 34 };
    const bullets = [];
    const aliens = [];
    const particles = [];
    const stars = Array.from({ length: 44 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: Math.random() * 1.4 + 0.5,
      s: Math.random() * 34 + 18,
    }));

    const keys = { left: false, right: false };

    function updateHud() {
      if (scoreEl) scoreEl.textContent = String(score);
      if (waveEl) waveEl.textContent = String(wave);
      if (livesEl) livesEl.textContent = "♥".repeat(Math.max(0, lives)) + "♡".repeat(Math.max(0, 3 - lives));
      if (bestEl) bestEl.textContent = String(bestScore);
    }

    function spawnAlien() {
      const roll = Math.random();
      let type = "scout";
      let hp = 1;
      let speed = 58 + wave * 11;
      let radius = 14;
      let color = "#ff2a7a";
      let pts = 10;

      if (wave >= 2 && roll > 0.72) {
        type = "heavy";
        hp = 2;
        speed = 46 + wave * 7;
        radius = 18;
        color = "#f5a623";
        pts = 25;
      } else if (roll < 0.25) {
        type = "zig";
        speed = 68 + wave * 12;
        radius = 13;
        color = "#19e3ff";
        pts = 15;
      }

      aliens.push({
        x: Math.random() * (W - 60) + 30,
        y: -26,
        vx: type === "zig" ? (Math.random() > 0.5 ? 78 : -78) : 0,
        speed,
        hp,
        maxHp: hp,
        r: radius,
        type,
        color,
        pts,
      });
    }

    function burst(x, y, color, count = 12) {
      for (let i = 0; i < count; i += 1) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const spd = Math.random() * 130 + 40;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0.42 + Math.random() * 0.22,
          color,
          size: Math.random() * 2.5 + 1.5,
        });
      }
    }

    function drawJet(x, y) {
      // Полум'я двигуна
      g.fillStyle = "rgba(25, 227, 255, 0.85)";
      g.beginPath();
      g.moveTo(x - 6, y + 12);
      g.lineTo(x, y + 23 + Math.random() * 6);
      g.lineTo(x + 6, y + 12);
      g.closePath();
      g.fill();

      // Крила
      g.fillStyle = "#122136";
      g.strokeStyle = "#19e3ff";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x, y - 16);
      g.lineTo(x + 19, y + 11);
      g.lineTo(x + 6, y + 8);
      g.lineTo(x + 4, y + 14);
      g.lineTo(x - 4, y + 14);
      g.lineTo(x - 6, y + 8);
      g.lineTo(x - 19, y + 11);
      g.closePath();
      g.fill();
      g.stroke();

      // Кабіна
      g.fillStyle = "#ff2a7a";
      g.beginPath();
      g.moveTo(x, y - 7);
      g.lineTo(x + 4, y + 3);
      g.lineTo(x - 4, y + 3);
      g.closePath();
      g.fill();
    }

    function drawAlien(a) {
      g.save();
      g.translate(a.x, a.y);
      g.strokeStyle = a.color;
      g.fillStyle = "rgba(17, 23, 36, 0.9)";
      g.lineWidth = 2;

      if (a.type === "heavy") {
        // Броньована тарілка
        g.beginPath();
        g.moveTo(0, -a.r);
        g.lineTo(a.r, -2);
        g.lineTo(a.r * 0.72, a.r * 0.8);
        g.lineTo(-a.r * 0.72, a.r * 0.8);
        g.lineTo(-a.r, -2);
        g.closePath();
        g.fill();
        g.stroke();
      } else {
        // Класичний неоновий прибулець
        g.beginPath();
        g.ellipse(0, 0, a.r, a.r * 0.62, 0, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.fillStyle = a.color;
        g.beginPath();
        g.arc(-5, -1, 2.3, 0, Math.PI * 2);
        g.arc(5, -1, 2.3, 0, Math.PI * 2);
        g.fill();
      }

      if (a.maxHp > 1 && a.hp < a.maxHp) {
        g.fillStyle = "#ffffff";
        g.fillRect(-10, -a.r - 6, 20 * (a.hp / a.maxHp), 3);
      }
      g.restore();
    }

    function endGame() {
      running = false;
      paused = false;
      if (rafId) cancelAnimationFrame(rafId);
      if (score > bestScore) {
        bestScore = score;
        try { localStorage.setItem(STORAGE_KEYS.gameBest, String(bestScore)); } catch (_) {}
      }
      updateHud();
      if (overlay && overlayTag && overlayTitle && overlayText && startBtn) {
        overlayTag.textContent = "ГРУ ЗАВЕРШЕНО";
        overlayTitle.textContent = `Твій рахунок: ${score}`;
        overlayText.textContent = `Рекорд: ${bestScore}. Хвиля: ${wave}. Спробуєш побити?`;
        startBtn.textContent = "Зіграти ще раз";
        overlay.hidden = false;
      }
    }

    function frame(ts) {
      if (!running || paused) return;
      const dt = Math.min(0.05, (ts - lastTime) / 1000 || 0.016);
      lastTime = ts;

      // Оновлення зірок
      for (const s of stars) {
        s.y += s.s * dt;
        if (s.y > H) { s.y = 0; s.x = Math.random() * W; }
      }

      // Рух літачка
      if (keys.left) player.x -= player.speed * dt;
      if (keys.right) player.x += player.speed * dt;
      player.x = Math.max(24, Math.min(W - 24, player.x));

      // Автоматична стрільба
      shootCd -= dt;
      if (shootCd <= 0) {
        bullets.push({ x: player.x - 8, y: player.y - 12 });
        bullets.push({ x: player.x + 8, y: player.y - 12 });
        shootCd = 0.24;
        MusicPlayer.playLaser();
      }

      // Поява прибульців
      wave = Math.floor(score / 120) + 1;
      spawnCd -= dt;
      if (spawnCd <= 0) {
        spawnAlien();
        spawnCd = Math.max(0.42, 1.25 - wave * 0.11);
      }

      // Кулі
      for (let i = bullets.length - 1; i >= 0; i -= 1) {
        bullets[i].y -= 470 * dt;
        if (bullets[i].y < -12) bullets.splice(i, 1);
      }

      // Прибульці і зіткнення
      for (let i = aliens.length - 1; i >= 0; i -= 1) {
        const a = aliens[i];
        a.y += a.speed * dt;
        if (a.type === "zig") {
          a.x += a.vx * dt;
          if (a.x < 22 || a.x > W - 22) a.vx *= -1;
        }

        // Перевірка влучання
        let destroyed = false;
        for (let j = bullets.length - 1; j >= 0; j -= 1) {
          const b = bullets[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          if (dx * dx + dy * dy < (a.r + 6) * (a.r + 6)) {
            bullets.splice(j, 1);
            a.hp -= 1;
            burst(b.x, b.y, a.color, 5);
            if (a.hp <= 0) {
              score += a.pts;
              burst(a.x, a.y, a.color, 14);
              MusicPlayer.playBoom();
              aliens.splice(i, 1);
              destroyed = true;
              break;
            }
          }
        }
        if (destroyed) continue;

        // Зіткнення з літачком або прорив лінії оборони
        const pdx = player.x - a.x;
        const pdy = player.y - a.y;
        if (pdx * pdx + pdy * pdy < (a.r + 14) * (a.r + 14) || a.y > H + 12) {
          burst(a.x, Math.min(H - 12, a.y), "#ff2a7a", 16);
          aliens.splice(i, 1);
          lives -= 1;
          hitFlash = 0.28;
          MusicPlayer.playBoom();
          if (lives <= 0) {
            render();
            endGame();
            return;
          }
        }
      }

      // Частинки вибухів
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      if (hitFlash > 0) hitFlash = Math.max(0, hitFlash - dt);
      updateHud();
      render();
      rafId = requestAnimationFrame(frame);
    }

    function render() {
      g.fillStyle = hitFlash > 0 ? "rgba(60, 10, 26, 0.9)" : "#060a12";
      g.fillRect(0, 0, W, H);

      // Зірки
      g.fillStyle = "rgba(180, 225, 255, 0.65)";
      for (const s of stars) g.fillRect(s.x, s.y, s.r, s.r);

      // Лазерні постріли
      g.fillStyle = "#19e3ff";
      for (const b of bullets) g.fillRect(b.x - 1.5, b.y - 10, 3, 12);

      // Прибульці
      for (const a of aliens) drawAlien(a);

      // Частинки
      for (const p of particles) {
        g.globalAlpha = Math.max(0, p.life * 2);
        g.fillStyle = p.color;
        g.fillRect(p.x, p.y, p.size, p.size);
      }
      g.globalAlpha = 1;

      // Літачок
      drawJet(player.x, player.y);
    }

    function startGame() {
      score = 0;
      wave = 1;
      lives = 3;
      bullets.length = 0;
      aliens.length = 0;
      particles.length = 0;
      player.x = W / 2;
      shootCd = 0.08;
      spawnCd = 0.4;
      paused = false;
      running = true;
      if (pauseBtn) pauseBtn.textContent = "Пауза";
      if (overlay) overlay.hidden = true;
      updateHud();
      lastTime = performance.now();
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(frame);
    }

    function togglePause() {
      if (!running) return;
      paused = !paused;
      if (pauseBtn) pauseBtn.textContent = paused ? "Далі" : "Пауза";
      if (!paused) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(frame);
      }
    }

    // Початковий кадр
    render();
    updateHud();

    startBtn?.addEventListener("click", startGame);
    pauseBtn?.addEventListener("click", togglePause);

    // Сенсорне / мишаче перетягування по полю
    function moveByPointer(clientX) {
      if (!running || paused) return;
      const rect = canvas.getBoundingClientRect();
      const ratio = W / rect.width;
      player.x = Math.max(24, Math.min(W - 24, (clientX - rect.left) * ratio));
    }

    canvas.addEventListener("pointerdown", (e) => moveByPointer(e.clientX));
    canvas.addEventListener("pointermove", (e) => {
      if (e.buttons > 0 || e.pointerType === "touch") moveByPointer(e.clientX);
    });

    // Екранні кнопки для телефону
    const bindHold = (btn, dir) => {
      if (!btn) return;
      btn.addEventListener("pointerdown", () => { keys[dir] = true; });
      btn.addEventListener("pointerup", () => { keys[dir] = false; });
      btn.addEventListener("pointerleave", () => { keys[dir] = false; });
      btn.addEventListener("pointercancel", () => { keys[dir] = false; });
    };
    bindHold(leftBtn, "left");
    bindHold(rightBtn, "right");

    // Клавіатура (стрілки + українські літери Ф / В + англійські A / D)
    window.addEventListener("keydown", (e) => {
      if (!running) return;
      const k = e.key.toLowerCase();
      if (k === "arrowleft" || k === "a" || k === "ф") { keys.left = true; }
      if (k === "arrowright" || k === "d" || k === "в") { keys.right = true; }
    });
    window.addEventListener("keyup", (e) => {
      const k = e.key.toLowerCase();
      if (k === "arrowleft" || k === "a" || k === "ф") { keys.left = false; }
      if (k === "arrowright" || k === "d" || k === "в") { keys.right = false; }
    });
  })();

  /* ------------------------------------------------------------------------
     8. Міні-квіз «Твоя роль на святі»
     ------------------------------------------------------------------------ */
  const quizBox = document.getElementById("quiz-box");
  const quizResult = document.getElementById("quiz-result");
  const quizFill = document.getElementById("quiz-progress-fill");
  const quizStepLabel = document.getElementById("quiz-step-label");
  const quizQuestion = document.getElementById("quiz-question");
  const quizOptions = document.getElementById("quiz-options");
  const quizBadgeTitle = document.getElementById("quiz-badge-title");
  const quizBadgeDesc = document.getElementById("quiz-badge-desc");
  const copyRoleBtn = document.getElementById("copy-role-btn");
  const restartQuizBtn = document.getElementById("restart-quiz-btn");

  let quizIndex = 0;
  let roleScores = {};
  let unlockedRoleBadge = "";

  try {
    const savedRole = localStorage.getItem(STORAGE_KEYS.role);
    if (savedRole && cfg.quizRoles[savedRole]) showQuizRole(savedRole);
    else renderQuizStep();
  } catch (_) {
    renderQuizStep();
  }

  function renderQuizStep() {
    if (!quizBox || !quizResult || !cfg.quiz?.length) return;
    const item = cfg.quiz[quizIndex];
    quizBox.hidden = false;
    quizResult.hidden = true;
    if (quizFill) quizFill.style.width = `${((quizIndex + 1) / cfg.quiz.length) * 100}%`;
    if (quizStepLabel) quizStepLabel.textContent = `КРОК ${quizIndex + 1} / ${cfg.quiz.length}`;
    if (quizQuestion) quizQuestion.textContent = item.question;
    if (quizOptions) {
      quizOptions.innerHTML = item.options
        .map((opt) => `<button type="button" class="quiz-opt-btn" data-role="${escapeHtml(opt.role)}">${escapeHtml(opt.label)}</button>`)
        .join("");
    }
  }

  function showQuizRole(roleKey) {
    const info = cfg.quizRoles[roleKey] || cfg.quizRoles.captain;
    unlockedRoleBadge = info.badge;
    if (quizBox) quizBox.hidden = true;
    if (quizResult) quizResult.hidden = false;
    if (quizBadgeTitle) quizBadgeTitle.textContent = info.badge;
    if (quizBadgeDesc) quizBadgeDesc.textContent = info.desc;
  }

  quizOptions?.addEventListener("click", (e) => {
    const btn = e.target.closest(".quiz-opt-btn");
    if (!btn) return;
    const role = btn.dataset.role;
    roleScores[role] = (roleScores[role] || 0) + 1;
    quizIndex += 1;
    if (quizIndex < cfg.quiz.length) renderQuizStep();
    else {
      const winner = Object.entries(roleScores).sort((a, b) => b[1] - a[1])[0]?.[0] || "captain";
      try { localStorage.setItem(STORAGE_KEYS.role, winner); } catch (_) {}
      showQuizRole(winner);
      showToast(`Твій статус: ${cfg.quizRoles[winner].badge}`);
    }
  });

  copyRoleBtn?.addEventListener("click", () => {
    if (!unlockedRoleBadge) return;
    copyText(`Моя роль на 32-річчі Богдана: ${unlockedRoleBadge}`, "Статус скопійовано");
  });

  restartQuizBtn?.addEventListener("click", () => {
    quizIndex = 0;
    roleScores = {};
    try { localStorage.removeItem(STORAGE_KEYS.role); } catch (_) {}
    renderQuizStep();
  });

  /* ------------------------------------------------------------------------
     9. Плейлист вечірки
     ------------------------------------------------------------------------ */
  const vibeContainer = document.getElementById("vibe-chips");
  const djForm = document.getElementById("dj-form");
  const djInput = document.getElementById("dj-track-input");
  const djError = document.getElementById("dj-error");
  const trackList = document.getElementById("track-list");

  let selectedVibe = cfg.djPoll.vibes[0];
  let tracks = (() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.djTracks);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch (_) {}
    return cfg.djPoll.seedTracks.map((t) => ({ ...t }));
  })();

  function saveTracks() {
    try { localStorage.setItem(STORAGE_KEYS.djTracks, JSON.stringify(tracks)); } catch (_) {}
  }

  function renderVibes() {
    if (!vibeContainer) return;
    vibeContainer.innerHTML = cfg.djPoll.vibes
      .map((vibe) => {
        const active = vibe === selectedVibe;
        return `<button type="button" class="vibe-chip ${active ? "is-active" : ""}" data-vibe="${escapeHtml(vibe)}" aria-pressed="${active}">${escapeHtml(vibe)}</button>`;
      })
      .join("");
  }

  function renderTracks() {
    if (!trackList) return;
    trackList.innerHTML = tracks
      .map(
        (t) => `
        <li class="track-item">
          <div class="track-meta">
            <p class="track-name">${escapeHtml(t.track)}</p>
            <p class="track-vibe">${escapeHtml(t.vibe)}</p>
          </div>
          <button type="button" class="vote-btn ${t.liked ? "is-liked" : ""}" data-track-id="${escapeHtml(t.id)}" aria-pressed="${t.liked}">
            <span aria-hidden="true">${t.liked ? "♥" : "♡"}</span>
            <span>${t.votes}</span>
          </button>
        </li>`
      )
      .join("");
  }

  vibeContainer?.addEventListener("click", (e) => {
    const btn = e.target.closest(".vibe-chip");
    if (!btn) return;
    selectedVibe = btn.dataset.vibe;
    renderVibes();
  });

  trackList?.addEventListener("click", (e) => {
    const btn = e.target.closest(".vote-btn");
    if (!btn) return;
    const id = btn.dataset.trackId;
    tracks = tracks.map((t) => {
      if (t.id !== id) return t;
      const liked = !t.liked;
      return { ...t, liked, votes: t.votes + (liked ? 1 : -1) };
    });
    saveTracks();
    renderTracks();
  });

  djForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = (djInput?.value || "").trim();
    if (val.length < 3) {
      if (djError) djError.textContent = "Введи виконавця або назву треку.";
      djInput?.focus();
      return;
    }
    if (djError) djError.textContent = "";
    if (tracks.some((t) => t.track.toLowerCase() === val.toLowerCase())) {
      showToast("Цей трек уже у списку");
      return;
    }
    tracks.unshift({ id: `guest-${Date.now()}`, track: val, vibe: selectedVibe, votes: 1, liked: true });
    saveTracks();
    renderTracks();
    if (djInput) djInput.value = "";
    showToast("Трек додано до плейлиста");
  });

  renderVibes();
  renderTracks();

  /* ------------------------------------------------------------------------
     10. Опитувальник + вибір напоїв
     ------------------------------------------------------------------------ */
  const drinksGrid = document.getElementById("drinks-grid");
  const customDrinkInput = document.getElementById("rsvp-drink-custom");
  const rsvpForm = document.getElementById("rsvp-form");
  const rsvpName = document.getElementById("rsvp-name");
  const rsvpNameError = document.getElementById("rsvp-name-error");
  const rsvpNotes = document.getElementById("rsvp-notes");
  const statusYesBtn = document.getElementById("status-yes-btn");
  const statusNoBtn = document.getElementById("status-no-btn");
  const attendingFields = document.getElementById("attending-fields");
  const guestsDec = document.getElementById("guests-dec");
  const guestsInc = document.getElementById("guests-inc");
  const guestsCountEl = document.getElementById("guests-count");
  const rsvpSubmitBtn = document.getElementById("rsvp-submit-btn");

  const rsvpConfirm = document.getElementById("rsvp-confirmation");
  const passIdEl = document.getElementById("pass-id");
  const confirmTitle = document.getElementById("confirm-title");
  const confirmText = document.getElementById("confirm-text");
  const passDrinks = document.getElementById("pass-drinks");
  const syncNote = document.getElementById("sync-note");
  const downloadIcsBtn = document.getElementById("download-ics-btn");
  const editRsvpBtn = document.getElementById("edit-rsvp-btn");

  let rsvpStatus = "yes";
  let guestCount = 1;
  let selectedDrinkLabels = new Set();

  function renderDrinks() {
    if (!drinksGrid) return;
    drinksGrid.innerHTML = cfg.drinks
      .map((drink) => {
        const selected = selectedDrinkLabels.has(drink.label);
        return `
          <button type="button" class="drink-chip ${selected ? "is-selected" : ""}" data-drink-label="${escapeHtml(drink.label)}" aria-pressed="${selected}">
            <span class="drink-check" aria-hidden="true">${selected ? "✓" : ""}</span>
            <span>${escapeHtml(drink.label)}</span>
          </button>`;
      })
      .join("");
  }

  drinksGrid?.addEventListener("click", (e) => {
    const btn = e.target.closest(".drink-chip");
    if (!btn) return;
    const label = btn.dataset.drinkLabel;
    if (selectedDrinkLabels.has(label)) selectedDrinkLabels.delete(label);
    else selectedDrinkLabels.add(label);
    renderDrinks();
  });

  function syncStatusUi() {
    const yes = rsvpStatus === "yes";
    statusYesBtn?.classList.toggle("is-active", yes);
    statusYesBtn?.setAttribute("aria-pressed", String(yes));
    statusNoBtn?.classList.toggle("is-active", !yes);
    statusNoBtn?.setAttribute("aria-pressed", String(!yes));
    if (attendingFields) attendingFields.hidden = !yes;
  }

  function syncGuestUi() {
    if (guestsCountEl) guestsCountEl.textContent = String(guestCount);
    if (guestsDec) guestsDec.disabled = guestCount <= 1;
    if (guestsInc) guestsInc.disabled = guestCount >= 4;
  }

  function makePassId(name) {
    let hash = 3200;
    for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) % 9000 + 1000;
    return `ПЕРЕПУСТКА // #ЖТ-${hash}`;
  }

  function showConfirmation(data, syncedRemote) {
    if (!rsvpForm || !rsvpConfirm) return;
    rsvpForm.hidden = true;
    rsvpConfirm.hidden = false;
    if (passIdEl) passIdEl.textContent = makePassId(data.name);

    const first = data.name.split(/\s+/)[0];
    if (data.status === "yes") {
      if (confirmTitle) confirmTitle.textContent = `Доступ підтверджено, ${first}`;
      const gw = data.guests === 1 ? "1 гість" : `${data.guests} ${data.guests < 5 ? "гості" : "гостей"}`;
      if (confirmText) confirmText.textContent = `Чекаємо 23 жовтня 2027 у Житомирі (${gw}).`;
      if (downloadIcsBtn) downloadIcsBtn.hidden = false;
      if (passDrinks) {
        if (data.drinks?.length) {
          passDrinks.innerHTML = data.drinks.map((d) => `<span class="pass-drink-tag">${escapeHtml(d)}</span>`).join("");
          passDrinks.hidden = false;
        } else {
          passDrinks.hidden = true;
        }
      }
    } else {
      if (confirmTitle) confirmTitle.textContent = `Дякуємо за відповідь, ${first}`;
      if (confirmText) confirmText.textContent = "Шкода, що цього разу без тебе — триматимемо зв'язок!";
      if (downloadIcsBtn) downloadIcsBtn.hidden = true;
      if (passDrinks) passDrinks.hidden = true;
    }

    if (syncNote) {
      if (syncedRemote === true) {
        syncNote.textContent = "✓ Записано в таблицю організатора";
      } else if (cfg.rsvpEndpoint) {
        syncNote.textContent = "Збережено на пристрої (перевір з'єднання)";
      } else {
        syncNote.textContent = "Збережено локально · таблицю можна підключити пізніше";
      }
      syncNote.hidden = false;
    }
  }

  statusYesBtn?.addEventListener("click", () => { rsvpStatus = "yes"; syncStatusUi(); });
  statusNoBtn?.addEventListener("click", () => { rsvpStatus = "no"; syncStatusUi(); });
  guestsDec?.addEventListener("click", () => { guestCount = Math.max(1, guestCount - 1); syncGuestUi(); });
  guestsInc?.addEventListener("click", () => { guestCount = Math.min(4, guestCount + 1); syncGuestUi(); });

  editRsvpBtn?.addEventListener("click", () => {
    if (rsvpConfirm) rsvpConfirm.hidden = true;
    if (rsvpForm) rsvpForm.hidden = false;
    rsvpName?.focus();
  });

  rsvpForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = (rsvpName?.value || "").trim();
    if (name.length < 2) {
      if (rsvpNameError) rsvpNameError.textContent = "Будь ласка, вкажи своє ім'я.";
      rsvpName?.focus();
      return;
    }
    if (rsvpNameError) rsvpNameError.textContent = "";

    const drinks = Array.from(selectedDrinkLabels);
    const customDrink = (customDrinkInput?.value || "").trim();
    if (rsvpStatus === "yes" && customDrink) drinks.push(customDrink);

    const payload = {
      name,
      status: rsvpStatus,
      guests: rsvpStatus === "yes" ? guestCount : 0,
      drinks: rsvpStatus === "yes" ? drinks : [],
      role: unlockedRoleBadge || "",
      notes: (rsvpNotes?.value || "").trim(),
      submittedAt: new Date().toISOString(),
    };

    if (rsvpSubmitBtn) {
      rsvpSubmitBtn.disabled = true;
      rsvpSubmitBtn.textContent = "Надсилаємо…";
    }

    let syncedRemote = false;
    if (cfg.rsvpEndpoint) {
      try {
        await fetch(cfg.rsvpEndpoint, {
          method: "POST",
          mode: "no-cors",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(payload),
        });
        syncedRemote = true;
      } catch (_) {
        showToast("Збережено на пристрої");
      }
    }

    try { localStorage.setItem(STORAGE_KEYS.rsvp, JSON.stringify(payload)); } catch (_) {}

    if (rsvpSubmitBtn) {
      rsvpSubmitBtn.disabled = false;
      rsvpSubmitBtn.textContent = "Надіслати відповідь";
    }

    showConfirmation(payload, syncedRemote);
  });

  try {
    const saved = localStorage.getItem(STORAGE_KEYS.rsvp);
    if (saved) {
      const data = JSON.parse(saved);
      if (data?.name) {
        if (rsvpName) rsvpName.value = data.name;
        if (rsvpNotes) rsvpNotes.value = data.notes || "";
        rsvpStatus = data.status === "no" ? "no" : "yes";
        guestCount = Math.min(4, Math.max(1, Number(data.guests) || 1));
        if (Array.isArray(data.drinks)) {
          data.drinks.forEach((d) => {
            if (cfg.drinks.some((item) => item.label === d)) selectedDrinkLabels.add(d);
            else if (customDrinkInput) customDrinkInput.value = d;
          });
        }
        renderDrinks();
        syncStatusUi();
        syncGuestUi();
        showConfirmation(data, false);
      }
    }
  } catch (_) {}

  function toIcsUtc(iso) {
    return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  }
  function escapeIcs(text) {
    return String(text).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  }

  downloadIcsBtn?.addEventListener("click", () => {
    const cal = cfg.calendar;
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Bohdan 32//UK",
      "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      `UID:${Date.now()}@bohdan-32`,
      `DTSTAMP:${toIcsUtc(new Date().toISOString())}`,
      `DTSTART:${toIcsUtc(cal.startIso)}`,
      `DTEND:${toIcsUtc(cal.endIso)}`,
      `SUMMARY:${escapeIcs(cal.title)}`,
      `DESCRIPTION:${escapeIcs(cal.description)}`,
      `LOCATION:${escapeIcs(cal.location)}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = cal.filename || "podia.ics";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("Подію додано у файл календаря");
  });

  renderDrinks();
  syncStatusUi();
  syncGuestUi();
})();
