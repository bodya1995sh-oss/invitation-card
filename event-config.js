/**
 * Єдиний файл налаштувань інтерактивної листівки (Cyberpunk 32.0).
 * Змінюйте дані нижче, щоб оновити локацію, час, меню напоїв чи Google Таблицю.
 */
window.EVENT_CONFIG = {
  protocolTag: "ACCESS // PROTOCOL 32.0",
  eyebrow: "Запрошення на день народження",
  host: {
    firstName: "Богдан",
    lastName: "Шифрук",
    fullName: "Богдан Шифрук",
    age: "32",
    monogram: "БШ",
  },
  dateLabel: "23 жовтня 2027 · субота · Житомир",
  dateShort: "23.10.2027",
  dateFooter: "23 · 10 · 2027 // ZHYTOMYR",
  rsvpDeadline: "10 жовтня 2027",
  inviteLine:
    "Система оновлюється до версії 32.0. Підключайся до неонової ночі в Житомирі — музика, напої та добрі люди в одному секторі.",
  envelopeHint: "Торкнись голограми для доступу",

  // ISO-дати для зворотного відліку та файлу календаря (.ics)
  calendar: {
    title: "День народження Богдана Шифрука — 32 роки",
    description:
      "Вечірка у стилі кіберпанк. Збір гостей о 18:00 у Житомирі. Не забудь обрати напої в опитувальнику!",
    location: "м. Житомир (точну адресу надішлемо перед подією)",
    startIso: "2027-10-23T18:00:00+03:00",
    endIso: "2027-10-24T01:00:00+03:00",
    filename: "bohdan-shyfruk-32.ics",
  },

  timeline: [
    {
      time: "18:00",
      title: "Вхід у сектор · Check-in",
      detail: "Welcome-коктейлі, легкі закуски та знайомство",
    },
    {
      time: "19:00",
      title: "Запуск протоколу 32.0",
      detail: "Перший тост, відкриття вечора та неонові фото",
    },
    {
      time: "20:00",
      title: "Кібер-квіз та інтерактив",
      detail: "Короткий драйв для гостей із неочікуваними призами",
    },
    {
      time: "21:30",
      title: "DJ-сет / Synthwave & Drive",
      detail: "Треки з вашого голосування та танці",
    },
    {
      time: "23:00",
      title: "Торт і нічний фінал",
      detail: "Свічки, теплі слова та вільна програма",
    },
  ],

  location: {
    name: "Житомир · Сектор 32",
    area: "Локацію уточнюємо",
    address: "м. Житомир (точну адресу додамо ближче до дати)",
    coords: "50.2547° N, 28.6587° E",
    mapsUrl: "https://www.google.com/maps/search/?api=1&query=%D0%96%D0%B8%D1%82%D0%BE%D0%BC%D0%B8%D1%80",
  },

  dressCode: {
    title: "Cyber Casual / Neon Accent",
    note: "Темна база, шкіра, денім, оверсайз або мінімалістичний techwear. Один яскравий неоновий акцент — і ти вже в темі.",
    palette: [
      { label: "Обсидіан", color: "#0B0F17" },
      { label: "Графіт", color: "#222C3C" },
      { label: "Хром", color: "#9BA7B4" },
      { label: "Ціан", color: "#19E3FF" },
      { label: "Маджента", color: "#FF2A7A" },
    ],
  },

  // Інтерактив 1: швидкий міні-квіз «Твоя роль на вечірці 32.0»
  quiz: [
    {
      question: "Перші 10 хвилин після входу — твій хід?",
      options: [
        { label: "Одразу до бару за фірмовим напоєм", role: "sommelier" },
        { label: "Робити круті фото в неоновому світлі", role: "neon" },
        { label: "Оцінювати треки біля діджейки", role: "synth" },
        { label: "Потиснути руку Богдану й зібрати всіх разом", role: "diplomat" },
      ],
    },
    {
      question: "Ідеальний саундтрек для 23 жовтня?",
      options: [
        { label: "Темний synthwave / Blade Runner vibe", role: "synth" },
        { label: "Електроніка та техно без пауз", role: "neon" },
        { label: "Хіти, які всі кричать разом", role: "diplomat" },
        { label: "Чіловий лаунж під розмови", role: "sommelier" },
      ],
    },
    {
      question: "Який апгрейд побажати на 32.0?",
      options: [
        { label: "Сміливі проєкти й великий масштаб", role: "neon" },
        { label: "Ідеальний баланс роботи та відпочинку", role: "sommelier" },
        { label: "Подорожі й нові враження", role: "synth" },
        { label: "Поруч завжди свої люди", role: "diplomat" },
      ],
    },
  ],
  quizRoles: {
    sommelier: {
      badge: "КІБЕР-СОМЕЛЬЄ",
      desc: "Відповідаєш за градус настрою та правильний тост. Перший коктейль — точно за тобою.",
    },
    neon: {
      badge: "НЕОНОВИЙ ХЕДЛАЙНЕР",
      desc: "Приходиш за яскравими кадрами, масштабом і драйвом. Головна зірка фотозони.",
    },
    synth: {
      badge: "СИНТВЕЙВ-НЕТРАНЕР",
      desc: "Тримаєш ритм ночі на частоті 120 BPM. Саме ти рятуєш танцпол від тиші.",
    },
    diplomat: {
      badge: "СВІЙ ЧОЛОВІК · VIP",
      desc: "Клей компанії: об'єднуєш столи, ловиш найкращі історії та заряджаєш усіх навколо.",
    },
  },

  // Інтерактив 2: опитування треку для DJ
  djPoll: {
    vibes: ["Synthwave", "Techno / House", "Хіти 2000-х", "Український драйв"],
    seedTracks: [
      { id: "seed-1", track: "Kavinsky — Nightcall", vibe: "Synthwave", votes: 8, liked: false },
      { id: "seed-2", track: "Daft Punk — Harder, Better, Faster, Stronger", vibe: "Techno / House", votes: 6, liked: false },
      { id: "seed-3", track: "Скрябін — Люди, як кораблі", vibe: "Український драйв", votes: 5, liked: false },
    ],
  },

  // Перелік напоїв для опитувальника (RSVP + Bar)
  drinks: [
    { id: "whiskey_rum", label: "Віскі / Ром" },
    { id: "cocktails", label: "Коктейлі / Джин-тонік" },
    { id: "wine", label: "Вино / Ігристе" },
    { id: "beer", label: "Пиво / Сидр" },
    { id: "nonalc", label: "Б/а коктейлі / Лимонад" },
    { id: "hot_water", label: "Кава / Чай / Вода" },
  ],

  // Необов'язковий шлях до власного MP3 (якщо порожньо — грає вбудований synthwave Web Audio)
  audioUrl: "",

  // URL Google Apps Script Web App або Google Form endpoint для автоматичного запису у Google Таблицю
  rsvpEndpoint: "",

  // Посилання на зовнішній Google Опитувальник (буде додано після підключення Google Диску/Таблиць)
  googleFormUrl: "",
};
