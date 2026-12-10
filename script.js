"use strict";

const menuButton = document.querySelector(".menu-toggle");
const navigation = document.querySelector(".navigation");

function setMenu(open) {
  navigation.classList.toggle("open", open);
  menuButton.setAttribute("aria-expanded", String(open));
  menuButton.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
}

menuButton.addEventListener("click", () => {
  const open = menuButton.getAttribute("aria-expanded") !== "true";
  setMenu(open);
  if (open) navigation.querySelector("a").focus();
});
navigation.addEventListener("click", () => setMenu(false));
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && menuButton.getAttribute("aria-expanded") === "true") {
    setMenu(false);
    menuButton.focus();
  }
});
window.matchMedia("(min-width: 731px)").addEventListener("change", () => setMenu(false));

const serviceRows = [...document.querySelectorAll("[data-service]")];
const filters = [...document.querySelectorAll("[data-filter]")];
filters.forEach(filter => filter.addEventListener("click", () => {
  filters.forEach(button => button.setAttribute("aria-pressed", String(button === filter)));
  serviceRows.forEach(row => {
    row.hidden = filter.dataset.filter !== "all" && row.dataset.kind !== filter.dataset.filter;
  });
}));

const booking = document.querySelector("#booking");
const form = document.querySelector("#booking-form");
const title = document.querySelector("#booking-title");
const confirmation = document.querySelector("#confirmation");
const serviceChoice = document.querySelector("#service-choice");
const bookingTelegram = document.querySelector("#booking-telegram");
const telegramName = typeof OPAL_TELEGRAM_BOT_NAME === "string" ? OPAL_TELEGRAM_BOT_NAME.trim() : "";
const telegramBot = /^[a-z][a-z0-9_]{4,31}$/i.test(telegramName) ? "https://t.me/" + telegramName : "";
const masterChoice = document.querySelector("#master-choice");
const dateChoice = document.querySelector("#date-choice");
const slots = document.querySelector("#slots");
const message = document.querySelector("#form-status");
const times = ["10:00", "12:00", "14:00", "16:00", "18:00"];
const usedSlots = [];
const priceFormat = new Intl.NumberFormat("ru-RU");
const dateFormat = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric" });

const services = new Map(serviceRows.map(row => {
  const { service, minutes, price } = row.dataset;
  const name = row.querySelector("h3").textContent;
  const details = { name, minutes: Number(minutes), price: Number(price) };
  serviceChoice.add(new Option(name + " · " + priceFormat.format(details.price) + " ₽", service));
  return [service, details];
}));

function syncTelegramBookingLink() {
  if (!telegramBot) return;
  const selected = serviceChoice.value;
  const payload = services.has(selected) ? "service_" + selected : "book";
  bookingTelegram.href = telegramBot + "?start=" + encodeURIComponent(payload);
  bookingTelegram.hidden = false;
}

if (telegramBot) {
  const telegramLink = document.querySelector("[data-telegram-book]");
  telegramLink.href = telegramBot + "?start=book";
  telegramLink.hidden = false;
  serviceChoice.addEventListener("change", syncTelegramBookingLink);
}

function localDayAfter(days) {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return date.getFullYear() + "-" + month + "-" + day;
}

function selectedDateIsValid() {
  return dateChoice.value !== "" && dateChoice.value >= dateChoice.min && dateChoice.value <= dateChoice.max;
}

function isAvailable(time) {
  return selectedDateIsValid() && times.includes(time) && !usedSlots.some(slot =>
    slot.date === dateChoice.value && slot.master === masterChoice.value && slot.time === time
  );
}

function renderSlots() {
  slots.replaceChildren();
  message.textContent = "";
  let availableCount = 0;
  times.forEach(time => {
    const label = document.createElement("label");
    const input = document.createElement("input");
    const caption = document.createElement("span");
    label.className = "slot";
    input.type = "radio";
    input.name = "slot";
    input.value = time;
    input.required = true;
    input.disabled = !isAvailable(time);
    caption.textContent = time;
    label.append(input, caption);
    slots.append(label);
    if (!input.disabled) availableCount++;
  });
  if (!selectedDateIsValid()) {
    message.textContent = "Выберите дату в пределах ближайших двух недель, начиная с завтра.";
  } else if (availableCount === 0) {
    message.textContent = "Для этой даты у мастера нет свободного времени. Выберите другую дату или мастера.";
  }
  form.querySelector("[type=submit]").disabled = availableCount === 0;
}

const openers = new WeakMap();
function openDialog(dialog, trigger) {
  setMenu(false);
  openers.set(dialog, trigger);
  dialog.showModal();
}

document.querySelectorAll("[data-book]").forEach(button => {
  button.addEventListener("click", () => {
    form.reset();
    title.textContent = "Выберите визит";
    confirmation.hidden = true;
    form.hidden = false;
    serviceChoice.value = button.dataset.book || serviceRows[0].dataset.service;
    syncTelegramBookingLink();
    masterChoice.value = button.dataset.master || "anna";
    dateChoice.min = localDayAfter(1);
    dateChoice.max = localDayAfter(14);
    dateChoice.value = dateChoice.min;
    renderSlots();
    openDialog(booking, button);
    serviceChoice.focus();
  });
});

masterChoice.addEventListener("change", renderSlots);
dateChoice.addEventListener("input", renderSlots);
dateChoice.addEventListener("change", renderSlots);
form.addEventListener("submit", event => {
  event.preventDefault();
  const time = new FormData(form).get("slot");
  if (!isAvailable(time)) {
    renderSlots();
    message.textContent = "Выберите доступное время для записи.";
    return;
  }
  usedSlots.push({ date: dateChoice.value, master: masterChoice.value, time });
  const service = services.get(serviceChoice.value);
  const date = new Date(dateChoice.value + "T12:00:00");
  const master = masterChoice.selectedOptions[0].textContent;
  title.textContent = "Демозапись готова";
  confirmation.querySelector(".confirmation-summary").textContent =
    dateFormat.format(date) + ", " + time + " · " + master + ". " + service.name + " · " +
    service.minutes + " мин · " + priceFormat.format(service.price) + " ₽.";
  form.hidden = true;
  confirmation.hidden = false;
  title.focus();
});

const lightbox = document.querySelector("#lightbox");
const photos = [...document.querySelectorAll("[data-photo]")];
const largePhoto = document.querySelector("#lightbox-photo");
const photoTitle = document.querySelector("#lightbox-title");
let activePhoto = 0;

function showPhoto(index) {
  activePhoto = (index + photos.length) % photos.length;
  const button = photos[activePhoto];
  const image = button.querySelector("img");
  largePhoto.src = image.src;
  largePhoto.alt = image.alt;
  photoTitle.textContent = button.closest("figure").querySelector("figcaption").textContent;
}

photos.forEach((button, index) => {
  button.addEventListener("click", () => {
    showPhoto(index);
    openDialog(lightbox, button);
  });
});
document.querySelector("#prev").addEventListener("click", () => showPhoto(activePhoto - 1));
document.querySelector("#next").addEventListener("click", () => showPhoto(activePhoto + 1));
lightbox.addEventListener("keydown", event => {
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    showPhoto(activePhoto + (event.key === "ArrowLeft" ? -1 : 1));
  }
});

document.querySelectorAll("[data-close]").forEach(button => {
  button.addEventListener("click", () => button.closest("dialog").close());
});
document.querySelectorAll("dialog").forEach(dialog => {
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) {
      dialog.close();
    }
  });
  dialog.addEventListener("close", () => openers.get(dialog)?.focus());
});
