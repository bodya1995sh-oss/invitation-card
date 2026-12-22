/**
 * Інтерактивна логіка листівки-запрошення (Cyberpunk 32.0):
 * - Кібер-конверт із голографічною печаткою + Web Audio unlock-сигнал
 * - Вбудований атмосферний synthwave-арпеджіатор (або власний MP3)
 * - Scroll-анімації, прогрес-бар, легкий паралакс
 * - Live countdown (дні : години : хвилини : секунди)
 * - Міні-квіз «Твоя роль на 32.0»
 * - Опитування треку для DJ (localStorage)
 * - Опитувальник + RSVP (ім'я, буду/не буду, перелік напоїв, гості, примітки)
 *   з опційною відправкою у Google Таблицю через Apps Script та генерацією .ics
 */
(() => {
  "use strict";

  const cfg = window.EVENT_CONFIG;
  if (!cfg) return;

  const STORAGE_KEYS = {
    djTracks: "cyber32_dj_tracks_v1",
    rsvp: "cyber32_rsvp_v1",
    role: "cyber32_role_v1",
  };

  /* ------------------------------------------------------------------------
     1. Підстановка конфігурації
     ------------------------------------------------------------------------ */
  const setTextAll = (attr, value) => {
    document.querySelectorAll(`[data-config="${attr}"]`).forEach((el) => {
      el.textContent = value;
    });
  };

  setTextAll("protocolTag", cfg.protocolTag);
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
     2. Web Audio API: легкий кіберпанк synthwave-движок (або MP3)
     ------------------------------------------------------------------------ */
  const musicBtn = document.getElementById("music-toggle");
  const musicLabel = document.getElementById("music-toggle-label");

  const MusicPlayer = (() => {
    let isPlaying = false;
    let audioEl = null;
    let ctx = null;
    let masterGain = null;
    let filter = null;
    let loopTimer = null;
    let step = 0;

    // Fm -> Db -> Eb -> Cm нічний synthwave-грув
    const bassRoots = [43.65, 34.65, 38.89, 32.7];
    const arps = [
      [174.61, 207.65, 261.63, 311.13],
      [138.59, 174.61, 207.65, 277.18],
      [155.56, 196.0, 233.08, 311.13],
      [130.81, 155.56, 196.0, 233.08],
    ];

    function ensureContext() {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!ctx) {
        ctx = new AudioCtx();
        filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 920;
        filter.Q.value = 2.2;

        masterGain = ctx.createGain();
        masterGain.gain.value = 0.0001;

        filter.connect(masterGain);
        masterGain.connect(ctx.destination);
      }
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      return ctx;
    }

    function playUnlockSweep() {
      try {
        const audioCtx = ensureContext();
        if (!audioCtx) return;
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.24);
        const lp = audioCtx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(1800, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.045, now + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
        osc.connect(lp);
        lp.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.45);
      } catch (_) {}
    }

    function tickSynth() {
      if (!isPlaying || !ctx || !filter) return;
      const now = ctx.currentTime;
      const bar = Math.floor(step / 8) % 4;
      const sub = step % 8;

      // Глибокий бас на старті такту
      if (sub === 0) {
        const bass = ctx.createOscillator();
        const bg = ctx.createGain();
        bass.type = "sawtooth";
        bass.frequency.setValueAtTime(bassRoots[bar], now);
        bg.gain.setValueAtTime(0.0001, now);
        bg.gain.linearRampToValueAtTime(0.14, now + 0.08);
        bg.gain.exponentialRampToValueAtTime(0.0001, now + 2.3);
        bass.connect(bg);
        bg.connect(filter);
        bass.start(now);
        bass.stop(now + 2.4);
      }

      // Неоновий арпеджіо-пульс
      const arpNotes = arps[bar];
      const freq = arpNotes[sub % arpNotes.length] * (sub >= 4 ? 2 : 1);
      const osc = ctx.createOscillator();
      const eg = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now);
      eg.gain.setValueAtTime(0.0001, now);
      eg.gain.linearRampToValueAtTime(0.055, now + 0.02);
      eg.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
      osc.connect(eg);
      eg.connect(filter);
      osc.start(now);
      osc.stop(now + 0.35);

      step += 1;
      loopTimer = window.setTimeout(tickSynth, 285);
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
          audioEl.volume = 0.45;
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
      masterGain.gain.exponentialRampToValueAtTime(0.45, now + 0.7);
      tickSynth();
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
        masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
      }
    }

    return { start, stop, toggle: () => (isPlaying ? stop() : start()), playUnlockSweep };
  })();

  musicBtn?.addEventListener("click", () => MusicPlayer.toggle());

  /* ------------------------------------------------------------------------
     3. Кібер-конверт (відкриття та згортання)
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
    window.setTimeout(() => MusicPlayer.start(), 300);
    envelopeScreen.classList.add("is-opening");

    window.setTimeout(() => {
      envelopeScreen.classList.add("is-dismissed");
      document.body.classList.remove("envelope-locked");
      window.scrollTo({ top: 0, behavior: "instant" });
      revealAboveFold();
      isOpening = false;
    }, 1180);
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
     4. Scroll-анімації, прогрес-бар і паралакс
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
        parallaxImg.style.transform = `scale(1.05) translateY(${Math.min(26, top * 0.048)}px)`;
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
     6. Копіювання локації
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
     7. Інтерактив 1: Міні-квіз «Твоя роль на 32.0»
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
    if (savedRole && cfg.quizRoles[savedRole]) {
      showQuizRole(savedRole);
    } else {
      renderQuizStep();
    }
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
    const info = cfg.quizRoles[roleKey] || cfg.quizRoles.diplomat;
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
    if (quizIndex < cfg.quiz.length) {
      renderQuizStep();
    } else {
      const winner = Object.entries(roleScores).sort((a, b) => b[1] - a[1])[0]?.[0] || "diplomat";
      try { localStorage.setItem(STORAGE_KEYS.role, winner); } catch (_) {}
      showQuizRole(winner);
      showToast(`Статус розблоковано: ${cfg.quizRoles[winner].badge}`);
    }
  });

  copyRoleBtn?.addEventListener("click", () => {
    if (!unlockedRoleBadge) return;
    copyText(`Моя роль на дні народження Богдана 32.0: ${unlockedRoleBadge}`, "Статус скопійовано");
  });

  restartQuizBtn?.addEventListener("click", () => {
    quizIndex = 0;
    roleScores = {};
    try { localStorage.removeItem(STORAGE_KEYS.role); } catch (_) {}
    renderQuizStep();
  });

  /* ------------------------------------------------------------------------
     8. Інтерактив 2: DJ Terminal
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
    showToast("Трек додано в плейлист");
  });

  renderVibes();
  renderTracks();

  /* ------------------------------------------------------------------------
     9. Опитувальник + RSVP (ім'я, статус, перелік напоїв, гості, примітки)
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
          <button
            type="button"
            class="drink-chip ${selected ? "is-selected" : ""}"
            data-drink-label="${escapeHtml(drink.label)}"
            aria-pressed="${selected}"
          >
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
    if (selectedDrinkLabels.has(label)) {
      selectedDrinkLabels.delete(label);
    } else {
      selectedDrinkLabels.add(label);
    }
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
    return `PASS // #ZT-${hash}`;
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
        syncNote.textContent = "✓ Записано в Google Таблицю організатора";
        syncNote.hidden = false;
      } else if (cfg.rsvpEndpoint) {
        syncNote.textContent = "Збережено на пристрої (перевір з'єднання для таблиці)";
        syncNote.hidden = false;
      } else {
        syncNote.textContent = "Збережено локально · Google Таблицю буде підключено";
        syncNote.hidden = false;
      }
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
    if (rsvpStatus === "yes" && customDrink) {
      drinks.push(customDrink);
    }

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
      rsvpSubmitBtn.textContent = "Передаємо дані…";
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

  // Відновлення збереженої відповіді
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
            if (cfg.drinks.some((item) => item.label === d)) {
              selectedDrinkLabels.add(d);
            } else if (customDrinkInput) {
              customDrinkInput.value = d;
            }
          });
        }
        renderDrinks();
        syncStatusUi();
        syncGuestUi();
        showConfirmation(data, false);
      }
    }
  } catch (_) {}

  // Завантаження події у календар (.ics)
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
      "PRODID:-//Bohdan 32.0//UK",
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
    a.download = cal.filename || "event.ics";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("Подію збережено (.ics)");
  });

  renderDrinks();
  syncStatusUi();
  syncGuestUi();
})();
