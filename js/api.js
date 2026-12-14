const cache = new Map();

// повторно используем уже загруженные данные
async function getJSON(url, force = false) {
  if (!force && cache.has(url)) return cache.get(url);
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`Ошибка API: ${response.status}`);
  const data = await response.json();
  if (!Array.isArray(data)) throw new Error('Неверный формат данных');
  cache.set(url, data);
  return data;
}

export const getCourts = (force = false) => getJSON('/api/courts', force);
export const getAvailability = (id, date, force = false) => getJSON(`/api/availability?${new URLSearchParams({ courtId: id, date })}`, force);
