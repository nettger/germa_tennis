import { getCourts, getAvailability } from './api.js';
import { readBookings, saveBookings } from './storage.js';
import { filterCourts, isAvailable, validateBooking, moscowNow, lastDate, money } from './logic.js';
import { el, renderCourts, renderBookings } from './ui.js';

const $ = id => document.getElementById(id);
const grid = $('court-grid');
const dialog = $('booking-dialog');
let courts = [];
let bookings = readBookings();
let selectedCourt = null;
let selectedTime = '';
let slots = [];
let requestId = 0;
let searchTimer;
let catalogLoaded = false;

function showCatalogStatus(message, retry = false) {
  const status = $('catalog-status');
  status.hidden = !message;
  status.replaceChildren(el('p', '', message));
  if (retry) {
    const button = el('button', 'button outline', 'Повторить запрос');
    button.addEventListener('click', () => loadCourts(true));
    status.append(button);
  }
}

function updateCatalog() {
  if (!catalogLoaded) return;
  const filtered = filterCourts(courts, {
    search: $('search').value, surface: $('surface').value,
    kind: $('kind').value, sort: $('sort').value
  });
  renderCourts(grid, filtered);
  $('result-count').textContent = `Найдено: ${filtered.length} из ${courts.length}`;
  showCatalogStatus(filtered.length ? '' : 'Корты не найдены. Попробуй изменить фильтры.');
}

async function loadCourts(force = false) {
  catalogLoaded = false;
  grid.replaceChildren();
  $('result-count').textContent = '';
  showCatalogStatus('Загружаем корты...');
  try {
    courts = await getCourts(force);
    catalogLoaded = true;
    updateCatalog();
  } catch {
    showCatalogStatus('Не удалось загрузить каталог. Проверь подключение и повтори запрос.', true);
  }
}

function updateBookings() {
  renderBookings($('booking-list'), bookings);
  $('booking-count').textContent = bookings.length;
}

function notify(message) {
  $('booking-notice').textContent = message;
  $('booking-notice').hidden = !message;
}

function formError(message = '') {
  $('form-error').textContent = message;
  $('form-error').hidden = !message;
}

function renderSlots() {
  $('slots').replaceChildren();
  const date = $('date').value;
  let free = 0;
  for (const slot of slots) {
    const button = el('button', 'slot', slot.time);
    button.type = 'button';
    button.dataset.time = slot.time;
    button.disabled = !isAvailable(slot, selectedCourt.id, date, bookings);
    if (!button.disabled) free++;
    button.setAttribute('aria-pressed', String(slot.time === selectedTime && !button.disabled));
    $('slots').append(button);
  }
  $('slots-status').textContent = free ? 'Зачёркнутое время недоступно' : 'На эту дату нет свободного времени. Выбери другую дату.';
  $('confirm-booking').disabled = free === 0;
}

async function loadSlots(force = false) {
  const currentRequest = ++requestId;
  selectedTime = '';
  slots = [];
  formError();
  $('slots').replaceChildren();
  $('retry-slots').hidden = true;
  $('confirm-booking').disabled = true;
  const date = $('date').value;
  if (!date || date < moscowNow().date || date > lastDate()) {
    $('slots-status').textContent = 'Выбери дату в пределах ближайших 30 дней';
    return;
  }
  $('slots-status').textContent = 'Загружаем расписание...';
  try {
    const data = await getAvailability(selectedCourt.id, date, force);
    // не обновляем форму, если пользователь уже выбрал другую дату
    if (currentRequest !== requestId || !dialog.open) return;
    slots = data;
    renderSlots();
  } catch {
    if (currentRequest !== requestId || !dialog.open) return;
    $('slots-status').textContent = 'Не удалось получить расписание.';
    $('retry-slots').hidden = false;
  }
}

function openBooking(court) {
  selectedCourt = court;
  $('booking-form').reset();
  const date = $('date');
  date.min = moscowNow().date;
  date.max = lastDate();
  date.value = date.min;
  $('dialog-court').textContent = `${court.name} · м. ${court.metro}`;
  $('dialog-price').textContent = money(court.price);
  dialog.showModal();
  loadSlots();
}

$('filters').addEventListener('submit', event => event.preventDefault());
// небольшая задержка, чтобы не перерисовывать карточки на каждую букву
$('search').addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(updateCatalog, 250);
});
for (const id of ['surface', 'kind', 'sort']) $(id).addEventListener('change', updateCatalog);
$('filters').addEventListener('reset', () => {
  clearTimeout(searchTimer);
  setTimeout(updateCatalog, 0);
});

// один обработчик для всех карточек
grid.addEventListener('click', event => {
  const button = event.target.closest('[data-court-id]');
  if (!button) return;
  const court = courts.find(c => c.id === Number(button.dataset.courtId));
  if (court) openBooking(court);
});
$('close-dialog').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => { requestId++; });
$('date').addEventListener('change', () => loadSlots());
$('retry-slots').addEventListener('click', () => loadSlots(true));
$('slots').addEventListener('click', event => {
  const button = event.target.closest('[data-time]');
  if (!button || button.disabled) return;
  selectedTime = button.dataset.time;
  for (const slot of $('slots').children) slot.setAttribute('aria-pressed', String(slot === button));
  formError();
});

$('booking-form').addEventListener('submit', event => {
  event.preventDefault();
  const data = {
    name: $('customer-name').value.trim(), phone: $('phone').value.trim(),
    date: $('date').value, time: selectedTime
  };
  const error = validateBooking(data);
  if (error) return formError(error);
  // перечитываем хранилище перед записью, чтобы учесть другие вкладки
  bookings = readBookings();
  const slot = slots.find(s => s.time === selectedTime);
  if (!slot || !isAvailable(slot, selectedCourt.id, data.date, bookings)) {
    selectedTime = '';
    renderSlots();
    return formError('Это время уже недоступно. Выбери другое.');
  }
  const booking = { id: crypto.randomUUID(), courtId: selectedCourt.id, courtName: selectedCourt.name, price: selectedCourt.price, ...data };
  const next = [...bookings, booking];
  try {
    saveBookings(next);
    bookings = next;
    updateBookings();
    dialog.close();
    notify('Бронирование сохранено! До встречи на корте.');
    $('bookings').scrollIntoView();
  } catch {
    formError('Не удалось сохранить запись. Проверь настройки хранилища браузера.');
  }
});

$('booking-list').addEventListener('click', event => {
  const button = event.target.closest('[data-cancel-id]');
  if (!button || !window.confirm('Отменить это бронирование?')) return;
  const next = readBookings().filter(b => b.id !== button.dataset.cancelId);
  try {
    saveBookings(next);
    bookings = next;
    updateBookings();
    notify('Бронирование отменено.');
  } catch {
    notify('Не удалось отменить бронирование. Попробуй ещё раз.');
  }
});
window.addEventListener('storage', event => {
  if (event.key !== 'germa-bookings-v1' && event.key !== null) return;
  bookings = readBookings();
  updateBookings();
  if (dialog.open && slots.length) {
    selectedTime = '';
    renderSlots();
  }
});

updateBookings();
loadCourts();
