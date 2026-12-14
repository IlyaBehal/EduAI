import { api } from "./api.js";


export const submissionStatuses = {

    submitted: "Здано",

    in_defense: "Захист розпочато",

    pending_review: "Очікує перевірки",

    graded: "Оцінено"

};


export async function renderHome(
    container, user, navigate
) {

    const isTeacher = user.role === "teacher";

    container.innerHTML = `
        <div class="welcome-banner">

            <p>ВАШ НАВЧАЛЬНИЙ ПРОСТІР</p>

            <h1 id="welcome-name"></h1>

            <span>
                ${isTeacher
                    ? "Керуйте навчальним процесом разом із ШІ."
                    : "Навчайтеся та розвивайтеся разом із ШІ."}
            </span>

        </div>

        <div id="home-statistics">
            Завантаження статистики...
        </div>
    `;

    container.querySelector("#welcome-name")
        .textContent = `Вітаємо, ${user.full_name}!`;

    const content =
        container.querySelector("#home-statistics");

    try {

        const data = await api("/dashboard");

        if (!content.isConnected) return;

        const stats = data.statistics;

        const cards = [

            {
                title: "Дисципліни",
                value: stats.disciplines,
                icon: "▤",
                page: "disciplines"
            },

            {
                title: "Завдання",
                value: stats.assignments,
                icon: "☷",
                page: "assignments"
            },

            {
                title: isTeacher
                    ? "Студенти"
                    : "Здані роботи",

                value: isTeacher
                    ? stats.students
                    : stats.submissions,

                icon: "♙",

                page: isTeacher
                    ? "disciplines"
                    : "assignments"
            },

            {
                title: isTeacher
                    ? "Очікують перевірки"
                    : "Середній результат",

                value: isTeacher
                    ? stats.pending_review
                    : stats.average_score === null
                        ? "—"
                        : `${stats.average_score}%`,

                icon: "▥",

                page: "grades"
            }
        ];


        content.innerHTML = `
            <div class="statistics-grid"></div>

            <div class="card learning-progress">

                <h2>
                    ${isTeacher
                        ? "Прогрес оцінювання"
                        : "Прогрес навчання"}
                </h2>

                <div id="progress-items"></div>

            </div>

            <div class="card recent-activity">

                <div class="section-header">

                    <h2>Останні здані роботи</h2>

                    <button class="btn btn-secondary"
                            id="all-activity">

                        Переглянути всі

                    </button>

                </div>

                <div id="activity-list"></div>

            </div>
        `;


        const grid =
            content.querySelector(".statistics-grid");


        for (const item of cards) {

            const card = document.createElement("button");

            card.className = "card statistic-card";

            card.innerHTML = `
                <div class="discipline-icon"></div>
                <span class="muted"></span>
                <strong></strong>
            `;

            card.querySelector(".discipline-icon")
                .textContent = item.icon;

            card.querySelector("span")
                .textContent = item.title;

            card.querySelector("strong")
                .textContent = item.value;

            card.onclick = () => navigate(item.page);

            grid.appendChild(card);
        }


        const progress =
            content.querySelector("#progress-items");


        if (!isTeacher) {

            addProgress(
                progress,
                "Здано робіт",
                stats.submissions,
                stats.assignments
            );
        }


        addProgress(
            progress,
            "Оцінено робіт",
            stats.graded,
            stats.submissions
        );


        const activity =
            content.querySelector("#activity-list");

        const recent = [...data.submissions]
            .sort((a, b) =>
                new Date(b.created_at)
                - new Date(a.created_at)
            )
            .slice(0, 5);


        if (!recent.length) {

            activity.textContent =
                "Зданих робіт поки немає.";
        }


        for (const submission of recent) {

            const row = document.createElement("div");

            row.className = "activity-row";

            row.innerHTML = `
                <div class="activity-info">
                    <strong></strong>
                    <p class="muted"></p>
                </div>
                <span class="submission-status"></span>
            `;

            row.querySelector("strong").textContent =
                submission.assignment_title;

            row.querySelector("p").textContent =
                isTeacher
                    ? submission.student_name
                        + " · " + submission.discipline_name
                    : submission.discipline_name;

            row.querySelector(".submission-status")
                .textContent =
                    submission.grade?.final_score != null

                    ? `${submission.grade.final_score} / ${submission.grade.max_score}`

                    : submissionStatuses[submission.status]
                        || submission.status;

            activity.appendChild(row);
        }


        content.querySelector("#all-activity")
            .onclick = () => navigate("assignments");

    } catch (error) {

        content.textContent = error.message;
    }
}


function addProgress(container, title, value, total) {

    const percent = total > 0

        ? Math.min(100, Math.round(value / total * 100))

        : 0;


    const item = document.createElement("div");

    item.className = "dashboard-progress-item";

    item.innerHTML = `
        <div class="dashboard-progress-label">

            <span></span>

            <strong>${value} із ${total}</strong>

        </div>

        <div class="dashboard-progress-track">

            <div style="width: ${percent}%"></div>

        </div>
    `;

    item.querySelector("span").textContent = title;

    container.appendChild(item);
}