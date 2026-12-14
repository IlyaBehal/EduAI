const TOKEN_KEY = "eduai_token";


export function getToken() {
    return localStorage.getItem(TOKEN_KEY);
}


export function setToken(token) {
    localStorage.setItem(TOKEN_KEY, token);
}


export function removeToken() {
    localStorage.removeItem(TOKEN_KEY);
}


export async function api(path, options = {}) {

    const headers = new Headers(options.headers || {});
    const token = getToken();

    if (token) {
        headers.set("Authorization", `Bearer ${token}`);
    }

    let body = options.body;

    if (body && !(body instanceof FormData)) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(body);
    }

    const response = await fetch(path, {
        ...options,
        headers,
        body
    });

    if (response.status === 401 && path !== "/auth/login") {
        removeToken();

        window.dispatchEvent(
            new Event("auth:expired")
        );

        throw new Error("Сесія завершилася. Увійдіть повторно.");
    }

    if (!response.ok) {

        const data = await response.json().catch(() => ({}));

        let message = "Помилка виконання запиту";

        if (typeof data.detail === "string") {
            message = data.detail;
        }

        if (Array.isArray(data.detail)) {
            message = data.detail
                .map(error => error.msg)
                .join("; ");
        }

        throw new Error(message);
    }

    if (response.status === 204) {
        return null;
    }

    return await response.json();
}