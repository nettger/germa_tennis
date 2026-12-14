import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(fileURLToPath(import.meta.url));
const courts = JSON.parse(await readFile(path.join(root, 'courts.json'), 'utf8'));
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.ico': 'image/x-icon' };
const port = Number(process.env.PORT || 3000);

function json(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (req.method !== 'GET') return json(res, 405, { error: 'Метод не поддерживается' });
    if (url.pathname === '/api/courts') return json(res, 200, courts);
    if (url.pathname === '/api/availability') {
      const id = Number(url.searchParams.get('courtId'));
      const date = url.searchParams.get('date') || '';
      const parsed = new Date(`${date}T00:00:00Z`);
      if (!courts.some(c => c.id === id) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(+parsed) || parsed.toISOString().slice(0, 10) !== date) {
        return json(res, 400, { error: 'Некорректный корт или дата' });
      }
      // часть времени занята для демонстрации расписания
      const seed = id + Number(date.replaceAll('-', ''));
      const slots = Array.from({ length: 14 }, (_, i) => ({ time: `${String(i + 8).padStart(2, '0')}:00`, available: (seed + i * 3) % 7 !== 0 }));
      return json(res, 200, slots);
    }
    if (url.pathname.startsWith('/api/')) return json(res, 404, { error: 'Запрос не найден' });
    // отдаём только публичные файлы
    const name = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
    if (!/^\/(index\.html|(?:css|js|assets)\/[\w.-]+)$/.test(name)) return json(res, 404, { error: 'Файл не найден' });
    const ext = path.extname(name);
    if (!types[ext]) return json(res, 404, { error: 'Файл не найден' });
    const content = await readFile(path.join(root, name));
    res.writeHead(200, { 'Content-Type': types[ext], 'X-Content-Type-Options': 'nosniff' });
    res.end(content);
  } catch (error) {
    json(res, error.code === 'ENOENT' ? 404 : 500, { error: 'Не удалось обработать запрос' });
  }
});
server.listen(port, '127.0.0.1', () => console.log(`GERMA: http://localhost:${port}`));
