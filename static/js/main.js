import { api, getToken, removeToken } from "./api.js";
import { renderAuth } from "./auth.js";
import { renderDashboard } from "./router.js";


const app = document.getElementById("app");


function showAuth() {

    renderAuth(app, showDashboard);
}


function showDashboard(user) {

    renderDashboard(app, user, showAuth);
}


window.addEventListener("auth:expired", () => {

    showAuth();
});


async function init() {

    if (!getToken()) {

        showAuth();
        return;
    }

    app.textContent = "Завантаження...";

    try {

        const user = await api("/auth/me");

        showDashboard(user);

    } catch (error) {

        if (!getToken()) {
            showAuth();
        } else {
            app.textContent =
                "Не вдалося завантажити кабінет. Оновіть сторінку.";
        }
    }
}


init();