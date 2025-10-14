// Базовий URL бекенда
export const API_BASE =
  (import.meta.env.VITE_API_URL?.replace(/\/$/, '')) || 'http://localhost:8080';

// універсальна обгортка
async function http<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body != null ? JSON.stringify(body) : undefined,
    credentials: 'omit',
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status} ${res.statusText}: ${text}`);
  }
  return (await res.json()) as T;
}

export const get  = <T>(path: string) => http<T>('GET', path);
export const post = <T>(path: string, body?: unknown) => http<T>('POST', path, body);
// за бажанням:
export const del  = <T>(path: string) => http<T>('DELETE', path);

// можна також залишити дефолтний експорт-об’єкт
export default { get, post, del };