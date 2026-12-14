import { api } from "./api.js";
import { renderMaterials } from "./materials.js";
import { renderChat } from "./chat.js";
import { renderAssignments } from "./assignments.js";

export async function renderDisciplines(container, user) {

    container.innerHTML = `
        <div class="section-header">
            <div>
                <h1>Мої дисципліни</h1>
                <p class="muted">Ваші навчальні курси</p>
            </div>

            ${user.role === "teacher" ? `
                <button id="create-discipline"
                        class="btn btn-primary">
                    + Створити дисципліну
                </button>
            ` : ""}
        </div>

        <div id="discipline-form"></div>

        <div id="discipline-list"
             class="discipline-grid">
            Завантаження...
        </div>
    `;

    const list = container.querySelector("#discipline-list");
    const createButton = container.querySelector("#create-discipline");

    if (createButton) {
        createButton.onclick = () => {
            renderCreateForm(container, user);
        };
    }

    try {

        const disciplines = await api("/disciplines");

        list.innerHTML = "";

        if (!disciplines.length) {

            list.textContent = "У вас поки немає дисциплін.";
            return;
        }

        for (const discipline of disciplines) {

            const card = document.createElement("div");

            card.className = "card discipline-card";

            card.innerHTML = `
                <div class="discipline-icon">▤</div>

                <h3></h3>

                <p class="muted discipline-description"></p>

                <button class="btn btn-primary">
                    Відкрити дисципліну →
                </button>
            `;

            card.querySelector("h3").textContent =
                discipline.name;

            card.querySelector("p").textContent =
                discipline.description || "Опис відсутній";

            card.querySelector("button").onclick = () => {
                renderDiscipline(container, user, discipline);
            };

            list.appendChild(card);
        }

    } catch (error) {

        list.textContent = error.message;
    }
}

function renderCreateForm(container, user) {

    const wrapper = container.querySelector("#discipline-form");

    wrapper.innerHTML = `
        <form id="new-discipline-form"
              class="card section-form">

            <h2>Нова дисципліна</h2>

            <div class="form-group">
                <label>Назва дисципліни</label>
                <input name="name"
                       maxlength="150"
                       required>
            </div>

            <div class="form-group">
                <label>Опис дисципліни</label>
                <textarea name="description"
                          rows="4"></textarea>
            </div>

            <p class="error-message"></p>

            <div class="button-row">

                <button class="btn btn-primary"
                        type="submit">
                    Створити
                </button>

                <button class="btn btn-secondary"
                        type="button"
                        id="cancel-create">
                    Скасувати
                </button>

            </div>

        </form>
    `;

    const form = wrapper.querySelector("form");

    wrapper.querySelector("#cancel-create").onclick = () => {
        wrapper.innerHTML = "";
    };

    form.onsubmit = async (event) => {

        event.preventDefault();

        const data = Object.fromEntries(new FormData(form));
        const button = form.querySelector("[type='submit']");

        button.disabled = true;

        try {

            await api("/disciplines", {
                method: "POST",
                body: data
            });

            await renderDisciplines(container, user);

        } catch (error) {

            form.querySelector(".error-message").textContent =
                error.message;

        } finally {

            button.disabled = false;
        }
    };
}

export function renderDiscipline(container, user, discipline) {

    const tabs = [
        { id: "materials", title: "Матеріали" },
        { id: "assignments", title: "Завдання" },
        { id: "assistant", title: "ШІ-асистент" }
    ];

    if (user.role === "teacher") {

        tabs.splice(2, 0, {
            id: "students",
            title: "Студенти"
        });
    }

    container.innerHTML = `
        <button id="back-disciplines"
                class="back-button">
            ← Усі дисципліни
        </button>

        <div class="welcome-banner">

            <p>НАВЧАЛЬНА ДИСЦИПЛІНА</p>

            <h1 id="discipline-name"></h1>

            <span id="discipline-description"></span>

        </div>

        <div class="discipline-tabs">

            ${tabs.map(tab => `
                <button class="tab-button"
                        data-tab="${tab.id}">
                    ${tab.title}
                </button>
            `).join("")}

        </div>

        <div id="discipline-content"></div>
    `;

    container.querySelector("#discipline-name").textContent =
        discipline.name;

    container.querySelector("#discipline-description").textContent =
        discipline.description || "";

    container.querySelector("#back-disciplines").onclick = () => {
        renderDisciplines(container, user);
    };

    const content = container.querySelector("#discipline-content");

    function selectTab(tabId) {

        container.querySelectorAll(".tab-button")
            .forEach(button => {

                button.classList.toggle(
                    "active",
                    button.dataset.tab === tabId
                );
            });

        if (tabId === "materials") {

            renderMaterials(content, user, discipline.id);


        } else if (tabId === "assistant") {

            renderChat(content, user, discipline.id);


        } else if (tabId === "students") {
            
            renderStudents(content, discipline.id);

        } else if (tabId === "assignments") {

            renderAssignments(content, user, discipline.id);

        } 
    }

    container.querySelectorAll(".tab-button")
        .forEach(button => {

            button.onclick = () => {
                selectTab(button.dataset.tab);
            };
        });

    selectTab("materials");
}

async function renderStudents(container, disciplineId) {

    container.innerHTML = `
        <div class="card">

            <h2>Студенти дисципліни</h2>

            <form id="enroll-form" class="enroll-form">

                <input type="email"
                       name="email"
                       placeholder="Електронна пошта студента"
                       required>

                <button class="btn btn-primary"
                        type="submit">
                    Зарахувати
                </button>

            </form>

            <p class="error-message" id="enroll-error"></p>

            <div id="students-list">
                Завантаження...
            </div>

        </div>
    `;

    const form = container.querySelector("#enroll-form");
    const list = container.querySelector("#students-list");
    const errorElement = container.querySelector("#enroll-error");

    async function loadStudents() {

        try {

            const students = await api(
                `/disciplines/${disciplineId}/students`
            );

            list.innerHTML = "";

            if (!students.length) {

                list.textContent = "Студентів ще не зараховано.";
                return;
            }

            for (const student of students) {

                const row = document.createElement("div");

                row.className = "student-row";

                row.innerHTML = `
                    <div class="avatar"></div>

                    <div>
                        <strong></strong>
                        <p class="muted"></p>
                    </div>
                `;

                row.querySelector(".avatar").textContent =
                    student.full_name.charAt(0).toUpperCase();

                row.querySelector("strong").textContent =
                    student.full_name;

                row.querySelector("p").textContent =
                    student.email;

                list.appendChild(row);
            }

        } catch (error) {

            list.textContent = error.message;
        }
    }

    form.onsubmit = async (event) => {

        event.preventDefault();

        const data = Object.fromEntries(new FormData(form));
        const button = form.querySelector("button");

        button.disabled = true;
        errorElement.textContent = "";

        try {

            await api(
                `/disciplines/${disciplineId}/enroll`,
                {
                    method: "POST",
                    body: data
                }
            );

            form.reset();

            await loadStudents();

        } catch (error) {

            errorElement.textContent = error.message;

        } finally {

            button.disabled = false;
        }
    };

    await loadStudents();
}