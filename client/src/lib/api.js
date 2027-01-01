async function call(method, path, body) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: { 'X-Requested-With': 'clinic', ...(body && { 'Content-Type': 'application/json' }) },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw Object.assign(new Error("Can't reach the server. Check that it is running."), { status: 0 });
  }
  const data = await response.json().catch(() => ({}));
  if (response.ok) return data;
  if (response.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new Event('logged-out'));
  throw Object.assign(new Error(data.message || 'The server is not answering correctly. Please try again.'), {
    status: response.status,
    fields: data.fields,
  });
}

export const api = {
  get: (path) => call('GET', path),
  post: (path, body) => call('POST', path, body),
  patch: (path, body) => call('PATCH', path, body),
  delete: (path) => call('DELETE', path),
};
