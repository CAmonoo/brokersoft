const configuredApiUrl = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '');

/** Build an API URL for same-origin local development or a separately hosted API. */
export function apiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${configuredApiUrl || ''}${normalizedPath}`;
}
