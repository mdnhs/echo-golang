const TOKEN_KEY = "access_token";
const REFRESH_KEY = "refresh_token";

const tokens = {
  get access() { return localStorage.getItem(TOKEN_KEY); },
  get refresh() { return localStorage.getItem(REFRESH_KEY); },
  set(access, refresh) {
    localStorage.setItem(TOKEN_KEY, access);
    localStorage.setItem(REFRESH_KEY, refresh);
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};

async function rawRequest(method, path, body, useAuth) {
  const headers = { "Content-Type": "application/json" };
  if (useAuth && tokens.access) {
    headers["Authorization"] = "Bearer " + tokens.access;
  }
  const res = await fetch(path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  return res;
}

async function refreshAccessToken() {
  if (!tokens.refresh) return false;
  const res = await rawRequest("POST", "/refresh", { token: tokens.refresh }, false);
  if (!res.ok) return false;
  const data = await res.json();
  tokens.set(data.accessToken, data.refreshToken);
  return true;
}

async function request(method, path, body, useAuth = true) {
  let res = await rawRequest(method, path, body, useAuth);
  if (res.status === 401 && useAuth) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      res = await rawRequest(method, path, body, useAuth);
    } else {
      tokens.clear();
      window.location.href = "/ui/login.html";
      throw new Error("session expired");
    }
  }
  if (!res.ok) {
    let msg = "Request failed (" + res.status + ")";
    try {
      const data = await res.json();
      if (data.error) msg = data.error;
      else if (data.message) msg = data.message;
    } catch (e) { /* ignore */ }
    throw new Error(msg);
  }
  if (res.status === 204) return null;
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

const api = {
  login: (email, password) => request("POST", "/login", { email, password }, false),
  register: (name, email, password) => request("POST", "/register", { name, email, password }, false),
  listPosts: () => request("GET", "/posts"),
  createPost: (title, content) => request("POST", "/posts", { title, content }),
  updatePost: (id, title, content) => request("PUT", "/posts/" + id, { title, content }),
  deletePost: (id) => request("DELETE", "/posts/" + id),
};

function requireAuth() {
  if (!tokens.access) {
    window.location.href = "/ui/login.html";
  }
}

function logout() {
  tokens.clear();
  window.location.href = "/ui/login.html";
}

function showAlert(el, message, type = "error") {
  el.textContent = message;
  el.className = "alert show " + type;
}

function hideAlert(el) {
  el.className = "alert";
  el.textContent = "";
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
