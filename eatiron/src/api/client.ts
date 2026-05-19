export async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    ...options,
  });
  if (!res.ok) {
    let body: any;
    try {
      body = await res.json();
    } catch {
      body = { detail: res.statusText };
    }
    const message = Array.isArray(body.detail)
      ? body.detail.map((d: any) => d.msg || JSON.stringify(d)).join(', ')
      : (body.detail || `Request failed: ${res.status}`);
    throw new Error(message);
  }
  return res.json();
}