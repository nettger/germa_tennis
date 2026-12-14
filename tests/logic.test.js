import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { filterCourts, isAvailable, validateBooking, moscowNow, lastDate } from '../js/logic.js';
import { readBookings, saveBookings } from '../js/storage.js';
import { el } from '../js/ui.js';

const courts = JSON.parse(await readFile(new URL('../courts.json', import.meta.url), 'utf8'));
const now = new Date('2026-12-14T10:00:00Z');
const date = '2026-12-15';
const input = { name: 'Анна', phone: '+7 999 123-45-67', date, time: '10:00' };

test('поиск, фильтрация, сортировка и пустой результат', () => {
  assert.deepEqual(filterCourts(courts, { surface: 'Грунт', sort: 'desc' }).map(c => c.id), [4, 2]);
  assert.equal(filterCourts(courts, { search: 'ДИНАМО' })[0].id, 3);
  assert.equal(filterCourts(courts, { search: 'нет такого' }).length, 0);
  assert.equal(filterCourts(courts, { kind: 'Крытый' }).length, 2);
});
test('корректный и некорректный ввод', () => {
  assert.equal(validateBooking(input, now), '');
  for (const patch of [{ name: '' }, { phone: '123' }, { phone: 'abc89991234567' }, { date: '2026-12-13' }, { date: '2027-02-01' }, { time: '' }]) {
    assert.notEqual(validateBooking({ ...input, ...patch }, now), '');
  }
});
test('расписание учитывает время Москвы и занятые часы', () => {
  assert.deepEqual(moscowNow(now), { date: '2026-12-14', time: '13:00' });
  assert.equal(lastDate(now), '2027-01-13');
  const slot = { time: '10:00', available: true };
  assert.equal(isAvailable(slot, 1, date, [], now), true);
  assert.equal(isAvailable(slot, 1, date, [{ courtId: 1, date, time: '10:00' }], now), false);
  assert.equal(isAvailable(slot, 1, '2026-12-14', [], now), false);
  assert.equal(isAvailable({ ...slot, available: false }, 1, date, [], now), false);
});
test('сохранение, восстановление и удаление записи', () => {
  const map = new Map();
  globalThis.localStorage = { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) };
  const booking = { id: 'test', courtId: 1, courtName: 'Корт', price: 2200, ...input };
  saveBookings([booking]);
  assert.deepEqual(readBookings(), [booking]);
  saveBookings(readBookings().filter(b => b.id !== booking.id));
  assert.deepEqual(readBookings(), []);
  map.set('germa-bookings-v1', '{');
  assert.deepEqual(readBookings(), []);
});
test('пользовательский ввод передаётся в textContent', () => {
  globalThis.document = { createElement: tag => ({ tag, textContent: '', set innerHTML(value) { throw new Error('нельзя использовать innerHTML'); } }) };
  const value = '<img src=x onerror=alert(1)>';
  assert.equal(el('p', '', value).textContent, value);
});
