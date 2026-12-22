/**
 * Інтерактивна логіка листівки-запрошення:
 * - Конверт із сургучною печаткою (3D відкриття + легкий звук паперу/дзвіночка)
 * - Вбудована ніжна мелодія на Web Audio API (або власний MP3 з event-config.js)
 * - Плавні scroll-анімації, прогрес-бар, легкий паралакс
 * - Зворотний відлік до події
 * - Копіювання адреси з тостом
 * - Опитування треку для DJ (чіпи настрою + власний трек + лайки у localStorage)
 * - Форма RSVP (валідація, статус, кількість гостей, .ics-календар)
 */
(() => {
  "use strict";

  const cfg = window.EVENT_CONFIG;
  if (!cfg) return;

  const STORAGE_KEYS = {
    djTracks: "invite_dj_tracks_v1",
    rsvp: "invite_rsvp_v1",
  };

  /* ------------------------------------------------------------------------
     1. Підстановка даних з event-config.js
     ------------------------------------------------------------------------ */
  const setTextAll = (attr, value) => {
    document.querySelectorAll(`[data-config="${attr}"]`).forEach((el) => {
      el.textContent = value;
    });
  };

  setTextAll("eyebrow", cfg.eyebrow);
  setTextAll("firstName", cfg.names.first);
  setTextAll("separator", cfg.names.separator);
  setTextAll("secondName", cfg.names.second);
  setTextAll("monogram", cfg.names.monogram);
  setTextAll("dateLabel", cfg.dateLabel);
  setTextAll("dateShort", cfg.dateShort);
  setTextAll("dateFooter", cfg.dateFooter);
  setTextAll("rsvpDeadline", cfg.rsvpDeadline);
  setTextAll("inviteLine", cfg.inviteLine);
  setTextAll("envelopeHint", cfg.envelopeHint);
  setTextAll("locationName", cfg.location.name);
  setTextAll("locationArea", cfg.location.area);
  setTextAll("locationAddress", cfg.location.address);
  setTextAll("dressCodeTitle", cfg.dressCode.title);
  setTextAll("dressCodeNote", cfg.dressCode.note);

  const mapsLink = document.getElementById("maps-link");
  if (mapsLink) mapsLink.href = cfg.location.mapsUrl;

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
        (swatch) => `
        <li class="swatch-item">
          <span class="swatch-circle" style="background-color: ${escapeHtml(swatch.color)};" title="${escapeHtml(swatch.label)}"></span>
          <span class="swatch-label">${escapeHtml(swatch.label)}</span>
        </li>`
      )
      .join("");
  }

  /* ------------------------------------------------------------------------
     2. Утиліти: escapeHtml та тост
     ------------------------------------------------------------------------ */
  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (ch) => {
      const map = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      };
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
    toastTimer = window.setTimeout(() => {
      toastEl.classList.remove("is-visible");
    }, 2600);
  }

  /* ------------------------------------------------------------------------
     3. Аудіо-рушій: легка вбудована мелодія (Web Audio API) або MP3
     ------------------------------------------------------------------------ */
  const musicBtn = document.getElementById("music-toggle");
  const musicLabel = document.getElementById("music-toggle-label");

  const MusicPlayer = (() => {
    let isPlaying = false;
    let audioEl = null;
    let ctx = null;
    let masterGain = null;
    let loopTimer = null;
    let chordIndex = 0;

    // Теплі акорди в F major (романтична фортепіанно-арфова фактура)
    const chords = [
      [174.61, 220.0, 261.63, 329.63, 440.0], // Fmaj7
      [146.83, 220.0, 261.63, 349.23, 392.0], // Dm7add11
      [116.54, 174.61, 220.0, 293.66, 349.23], // Bbmaj7
      [130.81, 196.0, 220.0, 293.66, 329.63], // C6add9
    ];

    function ensureContext() {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!ctx) {
        ctx = new AudioCtx();
        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 1450;
        filter.Q.value = 0.7;

        masterGain = ctx.createGain();
        masterGain.gain.value = 0.0001;

        filter.connect(masterGain);
        masterGain.connect(ctx.destination);
        masterGain._filter = filter;
      }
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }

    function playOpenChime() {
      try {
        const audioCtx = ensureContext();
        if (!audioCtx) return;
        const now = audioCtx.currentTime;
        const notes = [523.25, 659.25, 783.99];
        notes.forEach((freq, i) => {
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(freq, now + i * 0.09);
          gain.gain.setValueAtTime(0.0001, now + i * 0.09);
          gain.gain.exponentialRampToValueAtTime(0.05, now + i * 0.09 + 0.04);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 1.1);
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start(now + i * 0.09);
          osc.stop(now + i * 0.09 + 1.2);
        });
      } catch (_) {
        // Аудіо може бути вимкнене браузером
      }
    }

    function scheduleChord() {
      if (!isPlaying || !ctx || !masterGain) return;
      const now = ctx.currentTime;
      const notes = chords[chordIndex % chords.length];
      chordIndex += 1;

      notes.forEach((freq, i) => {
        const start = now + i * 0.28;
        const osc = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const env = ctx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, start);
        overtone.type = "triangle";
        overtone.frequency.setValueAtTime(freq * 2, start);

        const overGain = ctx.createGain();
        overGain.gain.value = 0.08;

        env.gain.setValueAtTime(0.0001, start);
        env.gain.linearRampToValueAtTime(i === 0 ? 0.12 : 0.075, start + 0.09);
        env.gain.exponentialRampToValueAtTime(0.0001, start + 4.1);

        osc.connect(env);
        overtone.connect(overGain);
        overGain.connect(env);
        env.connect(masterGain._filter);

        osc.start(start);
        overtone.start(start);
        osc.stop(start + 4.25);
        overtone.stop(start + 4.25);
      });

      loopTimer = window.setTimeout(scheduleChord, 3800);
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
        audioEl
          .play()
          .then(() => {
            isPlaying = true;
            updateUi();
          })
          .catch(() => {
            isPlaying = false;
            updateUi();
          });
        return;
      }

      const audioCtx = ensureContext();
      if (!audioCtx || !masterGain) return;
      isPlaying = true;
      updateUi();

      const now = audioCtx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(Math.max(masterGain.gain.value, 0.0001), now);
      masterGain.gain.exponentialRampToValueAtTime(0.42, now + 0.85);
      scheduleChord();
    }

    function stop() {
      if (!isPlaying) return;
      isPlaying = false;
      updateUi();
      window.clearTimeout(loopTimer);

      if (audioEl) {
        audioEl.pause();
        return;
      }

      if (ctx && masterGain) {
        const now = ctx.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(Math.max(masterGain.gain.value, 0.0001), now);
        masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      }
    }

    function toggle() {
      if (isPlaying) {
        stop();
      } else {
        start();
      }
    }

    return { start, stop, toggle, playOpenChime };
  })();

  if (musicBtn) {
    musicBtn.addEventListener("click", () => MusicPlayer.toggle());
  }

  /* ------------------------------------------------------------------------
     4. Відкриття / згортання конверта
     ------------------------------------------------------------------------ */
  const envelopeScreen = document.getElementById("envelope-screen");
  const waxSealBtn = document.getElementById("wax-seal");
  const envelopeHintBtn = document.getElementById("envelope-hint-btn");
  const replayEnvelopeBtn = document.getElementById("replay-envelope-btn");

  let isOpening = false;

  function revealAboveFold() {
    document.querySelectorAll("#hero .reveal").forEach((el) => {
      el.classList.add("is-visible");
    });
  }

  function openEnvelope() {
    if (!envelopeScreen || isOpening) return;
    isOpening = true;

    // Легкий дзвіночок та старт ніжної мелодії на жест користувача
    MusicPlayer.playOpenChime();
    window.setTimeout(() => MusicPlayer.start(), 320);

    envelopeScreen.classList.add("is-opening");

    window.setTimeout(() => {
      envelopeScreen.classList.add("is-dismissed");
      document.body.classList.remove("envelope-locked");
      window.scrollTo({ top: 0, behavior: "instant" });
      revealAboveFold();
      isOpening = false;
    }, 1220);
  }

  function closeEnvelope() {
    if (!envelopeScreen) return;
    envelopeScreen.classList.remove("is-opening", "is-dismissed");
    document.body.classList.add("envelope-locked");
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  if (waxSealBtn) waxSealBtn.addEventListener("click", openEnvelope);
  if (envelopeHintBtn) envelopeHintBtn.addEventListener("click", openEnvelope);
  if (replayEnvelopeBtn) replayEnvelopeBtn.addEventListener("click", closeEnvelope);

  /* ------------------------------------------------------------------------
     5. Плавна scroll-анімація, прогрес-бар і легкий паралакс
     ------------------------------------------------------------------------ */
  const reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14, rootMargin: "0px 0px -36px 0px" }
    );
    reveals.forEach((el) => observer.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("is-visible"));
  }

  const progressBar = document.getElementById("scroll-progress");
  const parallaxImg = document.getElementById("hero-parallax-img");
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let ticking = false;
  function handleScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(() => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (progressBar && docHeight > 0) {
        progressBar.style.transform = `scaleX(${Math.min(1, Math.max(0, scrollTop / docHeight))})`;
      }
      if (parallaxImg && !prefersReducedMotion && scrollTop < 900) {
        const shift = Math.min(24, scrollTop * 0.045);
        parallaxImg.style.transform = `scale(1.05) translateY(${shift}px)`;
      }
      ticking = false;
    });
  }
  window.addEventListener("scroll", handleScroll, { passive: true });
  handleScroll();

  /* ------------------------------------------------------------------------
     6. Зворотний відлік до події
     ------------------------------------------------------------------------ */
  const cdDays = document.getElementById("cd-days");
  const cdHours = document.getElementById("cd-hours");
  const cdMinutes = document.getElementById("cd-minutes");
  const targetMs = new Date(cfg.calendar.startIso).getTime();

  function updateCountdown() {
    if (!cdDays || !cdHours || !cdMinutes || Number.isNaN(targetMs)) return;
    const diff = Math.max(0, targetMs - Date.now());
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((diff / (1000 * 60)) % 60);

    cdDays.textContent = String(days);
    cdHours.textContent = String(hours).padStart(2, "0");
    cdMinutes.textContent = String(minutes).padStart(2, "0");
  }

  updateCountdown();
  window.setInterval(updateCountdown, 30000);

  /* ------------------------------------------------------------------------
     7. Копіювання адреси
     ------------------------------------------------------------------------ */
  const copyBtn = document.getElementById("copy-address-btn");
  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      const address = cfg.location.address;
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(address);
        } else {
          const temp = document.createElement("textarea");
          temp.value = address;
          temp.style.position = "fixed";
          temp.style.opacity = "0";
          document.body.appendChild(temp);
          temp.select();
          document.execCommand("copy");
          temp.remove();
        }
        showToast("Адресу скопійовано");
      } catch (_) {
        showToast("Не вдалося скопіювати");
      }
    });
  }

  /* ------------------------------------------------------------------------
     8. Інтерактив: опитування треку для DJ
     ------------------------------------------------------------------------ */
  const vibeContainer = document.getElementById("vibe-chips");
  const djForm = document.getElementById("dj-form");
  const djInput = document.getElementById("dj-track-input");
  const djError = document.getElementById("dj-error");
  const trackList = document.getElementById("track-list");

  let selectedVibe = cfg.djPoll.vibes[0];
  let tracks = loadTracks();

  function loadTracks() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.djTracks);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch (_) {
      // ігноруємо недоступність localStorage
    }
    return cfg.djPoll.seedTracks.map((t) => ({ ...t }));
  }

  function saveTracks() {
    try {
      localStorage.setItem(STORAGE_KEYS.djTracks, JSON.stringify(tracks));
    } catch (_) {
      // ігноруємо
    }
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
        (item) => `
        <li class="track-item">
          <div class="track-meta">
            <p class="track-name">${escapeHtml(item.track)}</p>
            <p class="track-vibe">${escapeHtml(item.vibe)}</p>
          </div>
          <button
            type="button"
            class="vote-btn ${item.liked ? "is-liked" : ""}"
            data-track-id="${escapeHtml(item.id)}"
            aria-pressed="${item.liked}"
            aria-label="Підтримати трек ${escapeHtml(item.track)}"
          >
            <span aria-hidden="true">${item.liked ? "♥" : "♡"}</span>
            <span>${item.votes}</span>
          </button>
        </li>`
      )
      .join("");
  }

  if (vibeContainer) {
    vibeContainer.addEventListener("click", (e) => {
      const btn = e.target.closest(".vibe-chip");
      if (!btn) return;
      selectedVibe = btn.dataset.vibe;
      renderVibes();
    });
  }

  if (trackList) {
    trackList.addEventListener("click", (e) => {
      const btn = e.target.closest(".vote-btn");
      if (!btn) return;
      const id = btn.dataset.trackId;
      tracks = tracks.map((item) => {
        if (item.id !== id) return item;
        const nextLiked = !item.liked;
        return { ...item, liked: nextLiked, votes: item.votes + (nextLiked ? 1 : -1) };
      });
      saveTracks();
      renderTracks();
    });
  }

  if (djForm && djInput) {
    djForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const value = djInput.value.trim();
      if (value.length < 3) {
        if (djError) djError.textContent = "Введіть назву треку або виконавця.";
        djInput.focus();
        return;
      }
      if (djError) djError.textContent = "";

      const exists = tracks.some((t) => t.track.toLowerCase() === value.toLowerCase());
      if (exists) {
        showToast("Цей трек уже є в списку");
        return;
      }

      tracks.unshift({
        id: `guest-${Date.now()}`,
        track: value,
        vibe: selectedVibe,
        votes: 1,
        liked: true,
      });
      saveTracks();
      renderTracks();
      djInput.value = "";
      showToast("Трек передано у список DJ");
    });
  }

  renderVibes();
  renderTracks();

  /* ------------------------------------------------------------------------
     9. Форма RSVP + генерація файлу календаря (.ics)
     ------------------------------------------------------------------------ */
  const rsvpForm = document.getElementById("rsvp-form");
  const rsvpName = document.getElementById("rsvp-name");
  const rsvpNameError = document.getElementById("rsvp-name-error");
  const rsvpNotes = document.getElementById("rsvp-notes");
  const statusYesBtn = document.getElementById("status-yes-btn");
  const statusNoBtn = document.getElementById("status-no-btn");
  const guestsGroup = document.getElementById("guests-group");
  const guestsDec = document.getElementById("guests-dec");
  const guestsInc = document.getElementById("guests-inc");
  const guestsCountEl = document.getElementById("guests-count");
  const rsvpSubmitBtn = document.getElementById("rsvp-submit-btn");

  const rsvpConfirm = document.getElementById("rsvp-confirmation");
  const confirmTitle = document.getElementById("confirm-title");
  const confirmText = document.getElementById("confirm-text");
  const downloadIcsBtn = document.getElementById("download-ics-btn");
  const editRsvpBtn = document.getElementById("edit-rsvp-btn");

  let rsvpStatus = "yes";
  let guestCount = 1;

  function syncStatusUi() {
    const attending = rsvpStatus === "yes";
    if (statusYesBtn) {
      statusYesBtn.classList.toggle("is-active", attending);
      statusYesBtn.setAttribute("aria-pressed", String(attending));
    }
    if (statusNoBtn) {
      statusNoBtn.classList.toggle("is-active", !attending);
      statusNoBtn.setAttribute("aria-pressed", String(!attending));
    }
    if (guestsGroup) guestsGroup.hidden = !attending;
  }

  function syncGuestUi() {
    if (guestsCountEl) guestsCountEl.textContent = String(guestCount);
    if (guestsDec) guestsDec.disabled = guestCount <= 1;
    if (guestsInc) guestsInc.disabled = guestCount >= 4;
  }

  function showConfirmation(data) {
    if (!rsvpForm || !rsvpConfirm || !confirmTitle || !confirmText) return;
    rsvpForm.hidden = true;
    rsvpConfirm.hidden = false;

    const firstName = data.name.split(/\s+/)[0];
    if (data.status === "yes") {
      confirmTitle.textContent = `Дякуємо, ${firstName}!`;
      const guestWord =
        data.guests === 1 ? "1 гість" : `${data.guests} ${data.guests < 5 ? "гості" : "гостей"}`;
      confirmText.textContent = `Ми зберегли вашу відповідь (${guestWord}). До зустрічі ${cfg.dateLabel.split(" · ")[0]}!`;
      if (downloadIcsBtn) downloadIcsBtn.hidden = false;
    } else {
      confirmTitle.textContent = `Дякуємо за відповідь, ${firstName}`;
      confirmText.textContent = "Шкода, що не зможете бути поруч, але обов'язково поділимося спогадами.";
      if (downloadIcsBtn) downloadIcsBtn.hidden = true;
    }
  }

  if (statusYesBtn) {
    statusYesBtn.addEventListener("click", () => {
      rsvpStatus = "yes";
      syncStatusUi();
    });
  }
  if (statusNoBtn) {
    statusNoBtn.addEventListener("click", () => {
      rsvpStatus = "no";
      syncStatusUi();
    });
  }
  if (guestsDec) {
    guestsDec.addEventListener("click", () => {
      guestCount = Math.max(1, guestCount - 1);
      syncGuestUi();
    });
  }
  if (guestsInc) {
    guestsInc.addEventListener("click", () => {
      guestCount = Math.min(4, guestCount + 1);
      syncGuestUi();
    });
  }

  if (editRsvpBtn && rsvpForm && rsvpConfirm) {
    editRsvpBtn.addEventListener("click", () => {
      rsvpConfirm.hidden = true;
      rsvpForm.hidden = false;
      rsvpName?.focus();
    });
  }

  if (rsvpForm && rsvpName) {
    rsvpForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = rsvpName.value.trim();
      if (name.length < 2) {
        if (rsvpNameError) rsvpNameError.textContent = "Будь ласка, вкажіть ваше ім'я.";
        rsvpName.focus();
        return;
      }
      if (rsvpNameError) rsvpNameError.textContent = "";

      const payload = {
        name,
        status: rsvpStatus,
        guests: rsvpStatus === "yes" ? guestCount : 0,
        notes: (rsvpNotes?.value || "").trim(),
        submittedAt: new Date().toISOString(),
      };

      if (rsvpSubmitBtn) {
        rsvpSubmitBtn.disabled = true;
        rsvpSubmitBtn.textContent = "Надсилаємо…";
      }

      // Якщо користувач підключив Formspree / Google Apps Script у event-config.js
      if (cfg.rsvpEndpoint) {
        try {
          await fetch(cfg.rsvpEndpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify(payload),
          });
        } catch (_) {
          showToast("Збережено локально на пристрої");
        }
      }

      try {
        localStorage.setItem(STORAGE_KEYS.rsvp, JSON.stringify(payload));
      } catch (_) {
        // ігноруємо
      }

      if (rsvpSubmitBtn) {
        rsvpSubmitBtn.disabled = false;
        rsvpSubmitBtn.textContent = "Надіслати відповідь";
      }

      showConfirmation(payload);
    });
  }

  // Відновлення попередньої відповіді, якщо гість повертається
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.rsvp);
    if (saved) {
      const data = JSON.parse(saved);
      if (data?.name) {
        if (rsvpName) rsvpName.value = data.name;
        if (rsvpNotes) rsvpNotes.value = data.notes || "";
        rsvpStatus = data.status === "no" ? "no" : "yes";
        guestCount = Math.min(4, Math.max(1, Number(data.guests) || 1));
        syncStatusUi();
        syncGuestUi();
        showConfirmation(data);
      }
    }
  } catch (_) {
    // ігноруємо
  }

  // Генерація .ics-файлу для Apple Calendar / Google Calendar
  function toIcsUtc(iso) {
    return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  }

  function escapeIcs(text) {
    return String(text).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  }

  if (downloadIcsBtn) {
    downloadIcsBtn.addEventListener("click", () => {
      const cal = cfg.calendar;
      const ics = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Interactive Invitation//UK",
        "CALSCALE:GREGORIAN",
        "BEGIN:VEVENT",
        `UID:${Date.now()}@invitation-card`,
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
      a.download = cal.filename || "invitation.ics";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast("Подію завантажено (.ics)");
    });
  }

  syncStatusUi();
  syncGuestUi();
})();
