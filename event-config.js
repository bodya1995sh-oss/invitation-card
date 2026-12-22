/**
 * Єдиний файл налаштувань запрошення.
 * Змініть поля нижче, щоб легко адаптувати листівку під весілля,
 * день народження чи вечірку.
 */
window.EVENT_CONFIG = {
  eyebrow: "Запрошуємо на весілля",
  names: {
    first: "Олена",
    separator: "&",
    second: "Максим",
    monogram: "О & М",
  },
  dateLabel: "21 серпня 2027 · субота · Київ",
  dateShort: "21.08.2027",
  dateFooter: "21 · 08 · 2027",
  rsvpDeadline: "1 серпня 2027",
  inviteLine: "Розділіть із нами теплий серпневий вечір під скляним небом оранжереї.",
  envelopeHint: "Натисніть на печатку",

  // ISO-дати для зворотного відліку та файлу календаря (.ics)
  calendar: {
    title: "Весілля Олени та Максима",
    description: "Збір гостей о 15:30 у ресторані «Оранжерея», парк ВДНГ, Київ.",
    location: "Ресторан «Оранжерея», пр-т Академіка Глушкова, 1, Київ",
    startIso: "2027-08-21T15:30:00+03:00",
    endIso: "2027-08-21T23:55:00+03:00",
    filename: "olena-maksym-wedding.ics",
  },

  timeline: [
    {
      time: "15:30",
      title: "Збір гостей",
      detail: "Вітальне ігристе та легкі закуски в саду",
    },
    {
      time: "16:30",
      title: "Церемонія",
      detail: "Обітниці просто неба біля оранжереї",
    },
    {
      time: "17:30",
      title: "Святкова вечеря",
      detail: "Теплі тости, сезонне меню та живий джаз",
    },
    {
      time: "20:30",
      title: "Перший танець і торт",
      detail: "Вогники на терасі та вечірній десерт",
    },
    {
      time: "21:30",
      title: "Вечірка з DJ",
      detail: "Танці під зорями до опівночі",
    },
  ],

  location: {
    name: "Ресторан «Оранжерея»",
    area: "Парк ВДНГ, Київ",
    address: "пр-т Академіка Глушкова, 1, Київ",
    mapsUrl: "https://www.google.com/maps/search/?api=1&query=%D0%9E%D1%80%D0%B0%D0%BD%D0%B6%D0%B5%D1%80%D0%B5%D1%8F+%D0%92%D0%94%D0%9D%D0%93+%D0%9A%D0%B8%D1%97%D0%B2",
  },

  dressCode: {
    title: "Garden Cocktail",
    note: "Будемо раді природним приглушеним відтінкам. Для газону радимо зручне взуття.",
    palette: [
      { label: "Айворі", color: "#EAE2D4" },
      { label: "Шавлія", color: "#87947E" },
      { label: "Тауп", color: "#B7A899" },
      { label: "Теракота", color: "#9B6858" },
      { label: "Еспресо", color: "#40342D" },
    ],
  },

  djPoll: {
    vibes: ["Джаз", "Українське інді", "Диско", "Балада"],
    seedTracks: [
      { id: "seed-1", track: "Океан Ельзи — Обійми", vibe: "Українське інді", votes: 7, liked: false },
      { id: "seed-2", track: "Frank Sinatra — Fly Me to the Moon", vibe: "Джаз", votes: 5, liked: false },
      { id: "seed-3", track: "ABBA — Dancing Queen", vibe: "Диско", votes: 4, liked: false },
    ],
  },

  // Необов'язковий шлях до власного MP3 (якщо порожньо — грає легка вбудована мелодія Web Audio)
  audioUrl: "",

  // Необов'язковий endpoint для реального прийому RSVP (напр. Formspree або Google Apps Script)
  rsvpEndpoint: "",
};
