const KEY = 'germa-bookings-v1';

export function readBookings() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(data) ? data.filter(item => item && typeof item.id === 'string' && typeof item.courtId === 'number' && typeof item.courtName === 'string' && typeof item.date === 'string' && typeof item.time === 'string' && typeof item.name === 'string' && typeof item.phone === 'string' && Number.isFinite(item.price)) : [];
  } catch {
    return [];
  }
}

export function saveBookings(bookings) {
  localStorage.setItem(KEY, JSON.stringify(bookings));
}
