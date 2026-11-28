export async function api(path, options = {}) {
  let response;
  try {
    const apiBaseUrl = window.APP_CONFIG?.apiBaseUrl || '/api/';
    const baseUrl = new URL(apiBaseUrl, window.location.origin);
    const endpoint = path.replace(/^\/?api\//, '');
    response = await fetch(new URL(endpoint, baseUrl), {
      ...options,
      headers: {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new Error('No se pudo conectar con el servidor. Comprueba que el frontend y Django estén en ejecución.');
  }

  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const detail = data?.detail || data?.non_field_errors?.[0] || `La solicitud falló (${response.status}).`;
    const error = new Error(detail);
    error.fields = data && typeof data === 'object' ? data : {};
    throw error;
  }
  return data;
}
