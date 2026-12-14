export function moscowNow(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
  const obj = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return { date: `${obj.year}-${obj.month}-${obj.day}`, time: `${obj.hour}:${obj.minute}` };
}

export function lastDate(now = new Date()) {
  const date = new Date(`${moscowNow(now).date}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 30);
  return date.toISOString().slice(0, 10);
}

export function filterCourts(courts, { search = '', surface = '', kind = '', sort = 'default' }) {
  const query = search.trim().toLowerCase();
  const result = courts.filter(c => `${c.name} ${c.metro} ${c.district}`.toLowerCase().includes(query) && (!surface || c.surface === surface) && (!kind || c.kind === kind));
  if (sort === 'asc') result.sort((a, b) => a.price - b.price);
  if (sort === 'desc') result.sort((a, b) => b.price - a.price);
  return result;
}

export function isAvailable(slot, courtId, date, bookings, now = new Date()) {
  const current = moscowNow(now);
  return slot.available && (date > current.date || (date === current.date && slot.time > current.time)) && !bookings.some(b => b.courtId === courtId && b.date === date && b.time === slot.time);
}

export function validateBooking({ name, phone, date, time }, now = new Date()) {
  if (name.trim().length < 2 || name.trim().length > 60) return 'Укажи имя (от 2 до 60 символов)';
  const digits = phone.replace(/\D/g, '');
  if (!/^\+?[\d\s()-]+$/.test(phone) || !/^[78]\d{10}$/.test(digits)) return 'Введи российский номер телефона, например +7 999 123-45-67';
  if (!date || date < moscowNow(now).date || date > lastDate(now)) return 'Выбери дату в пределах ближайших 30 дней';
  if (!time) return 'Выбери свободное время';
  return '';
}

export const money = n => new Intl.NumberFormat('ru-RU').format(n) + ' ₽';
export const formatDate = date => date.split('-').reverse().join('.');
