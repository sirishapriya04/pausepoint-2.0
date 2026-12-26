export const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

let unauthorizedHandler = null;

export const setUnauthorizedHandler = (handler) => {
  unauthorizedHandler = handler;
};

export async function apiRequest(path, options = {}) {
  const { token, body, method = "GET", headers = {}, skipAuth = false } = options;

  const finalHeaders = { ...headers };
  if (body !== undefined) {
    finalHeaders["Content-Type"] = "application/json";
  }

  const authToken = skipAuth
    ? null
    : token || localStorage.getItem("pausepoint_token");

  if (authToken) {
    finalHeaders.Authorization = `Bearer ${authToken}`;
  }

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: finalHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch {
    const error = new Error(
      "Cannot connect to server. Please check that the backend is running."
    );
    error.isNetworkError = true;
    throw error;
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (response.status === 401 && !skipAuth && unauthorizedHandler) {
    unauthorizedHandler(data?.message || "Your session has expired. Please login again.");
  }

  if (!response.ok || data?.success === false) {
    const error = new Error(data?.message || `Request failed (${response.status})`);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}
