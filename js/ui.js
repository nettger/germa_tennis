import { money, formatDate } from './logic.js';

export function el(tag, className = '', text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.textContent = text;
  return node;
}

export function renderCourts(grid, courts) {
  grid.replaceChildren();
  for (const court of courts) {
    const card = el('article', 'court-card');
    const imageBox = el('div', 'court-image');
    const img = el('img');
    img.src = `assets/${court.image}`;
    img.alt = `Иллюстрация: ${court.name}`;
    img.loading = 'lazy';
    imageBox.append(img, el('span', 'tag', court.kind));
    const body = el('div', 'court-body');
    const bottom = el('div', 'court-bottom');
    const price = el('span', 'price', money(court.price));
    price.append(el('small', '', ' / час'));
    const button = el('button', 'button primary', 'Забронировать');
    button.type = 'button';
    button.dataset.courtId = court.id;
    bottom.append(price, button);
    body.append(el('h3', '', court.name), el('p', 'location', `м. ${court.metro} · ${court.surface}`), bottom);
    card.append(imageBox, body);
    grid.append(card);
  }
}

export function renderBookings(list, bookings) {
  list.replaceChildren();
  if (!bookings.length) {
    const empty = el('div', 'empty', 'Пока нет бронирований. Выбери корт и удобное время.');
    const line = el('div');
    const link = el('a', 'button outline', 'Перейти к кортам');
    link.href = '#courts';
    line.append(link);
    empty.append(line);
    list.append(empty);
    return;
  }
  for (const booking of [...bookings].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))) {
    const item = el('article', 'booking-item');
    const info = el('div');
    // пользовательские данные выводим только через textContent
    info.append(el('h3', '', booking.courtName), el('p', '', `${formatDate(booking.date)} · ${booking.time} · 1 час`), el('p', '', `${booking.name} · ${booking.phone}`));
    const actions = el('div', 'booking-actions');
    const cancel = el('button', 'button outline', 'Отменить');
    cancel.type = 'button';
    cancel.dataset.cancelId = booking.id;
    actions.append(el('span', 'price', money(booking.price)), cancel);
    item.append(info, actions);
    list.append(item);
  }
}
