import { api, setToken, removeToken } from "./api.js";


export function renderAuth(container, onSuccess) {

    let isRegister = false;

    function render() {

        container.innerHTML = `
            <div class="auth-page">

                <div class="auth-brand">
                    <div class="brand-logo">E</div>
                    <h1>EduAI</h1>
                    <p>Інтелектуальна навчальна платформа</p>
                </div>

                <div class="auth-card">

                    <h2>
                        ${isRegister ? "Реєстрація" : "Вхід до системи"}
                    </h2>

                    <p class="muted auth-description">
                        ${isRegister
                            ? "Створіть свій обліковий запис"
                            : "Вітаємо! Увійдіть у свій кабінет"}
                    </p>

                    <form id="auth-form">

                        ${isRegister ? `
                            <div class="form-group">
                                <label>Ім'я та прізвище</label>
                                <input name="full_name"
                                       required
                                       maxlength="150"
                                       autocomplete="name">
                            </div>
                        ` : ""}

                        <div class="form-group">
                            <label>Електронна пошта</label>
                            <input name="email"
                                   type="email"
                                   placeholder="name@example.com"
                                   autocomplete="email"
                                   required>
                        </div>

                        <div class="form-group">
                            <label>Пароль</label>
                            <input name="password"
                                   type="password"
                                   minlength="8"
                                   autocomplete="${isRegister
                                       ? "new-password"
                                       : "current-password"}"
                                   required>
                        </div>

                        <p id="auth-error"
                           class="error-message"></p>

                        <button class="btn btn-primary"
                                type="submit">
                            ${isRegister ? "Зареєструватися" : "Увійти"}
                        </button>

                    </form>

                    <div class="auth-switch">
                        ${isRegister
                            ? "Вже маєте акаунт?"
                            : "Ще не маєте акаунту?"}

                        <button id="switch-auth">
                            ${isRegister ? "Увійти" : "Реєстрація"}
                        </button>
                    </div>

                </div>

                <p class="auth-footer">
                    EduAI · Інтелектуальне навчальне середовище
                </p>

            </div>
        `;

        const form = document.getElementById("auth-form");
        const error = document.getElementById("auth-error");
        const button = form.querySelector("button");

        document.getElementById("switch-auth").onclick = () => {
            isRegister = !isRegister;
            render();
        };

        form.onsubmit = async (event) => {

            event.preventDefault();

            const data = Object.fromEntries(
                new FormData(form)
            );

            button.disabled = true;
            error.textContent = "";

            try {

                if (isRegister) {

                    await api("/auth/register", {
                        method: "POST",
                        body: data
                    });
                }

                const result = await api("/auth/login", {
                    method: "POST",
                    body: {
                        email: data.email,
                        password: data.password
                    }
                });

                setToken(result.access_token);

                const user = await api("/auth/me");

                onSuccess(user);

            } catch (err) {

                removeToken();
                error.textContent = err.message;

            } finally {

                button.disabled = false;
            }
        };
    }

    render();
}