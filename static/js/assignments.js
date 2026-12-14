import { api, getToken } from "./api.js";
import { renderDefense } from "./defenseView.js";
import { renderGrading } from "./grading.js";

const submissionStatuses = {
    submitted: "Здано",
    in_defense: "Захист розпочато",
    pending_review: "Очікує перевірки",
    graded: "Оцінено"
};


export async function renderAssignments(
    container, user, disciplineId
) {

    container.innerHTML = `
        <div class="section-header">

            <div>
                <h2>Навчальні завдання</h2>
                <p class="muted">
                    Практичні та лабораторні роботи
                </p>
            </div>

            ${user.role === "teacher" ? `
                <button id="create-assignment"
                        class="btn btn-primary">
                    + Створити завдання
                </button>
            ` : ""}

        </div>

        <div id="assignment-form"></div>

        <div id="assignments-list"
             class="assignments-list">
            Завантаження...
        </div>
    `;

    const list = container.querySelector("#assignments-list");

    const createButton =
        container.querySelector("#create-assignment");

    if (createButton) {

        createButton.onclick = () => {

            renderAssignmentForm(
                container, user, disciplineId
            );
        };
    }

    try {

        const assignments = await api(
            `/disciplines/${disciplineId}/assignments`
        );

        if (!list.isConnected) return;

        list.innerHTML = "";

        if (!assignments.length) {

            list.textContent = "Завдань поки немає.";
            return;
        }

        for (const assignment of assignments) {

            const card = document.createElement("div");

            card.className = "card assignment-card";

            card.innerHTML = `
                <div class="assignment-heading">

                    <div class="discipline-icon">☷</div>

                    <h3></h3>

                </div>

                <p class="assignment-description"></p>

                <div class="assignment-metrics">

                    <div>
                        <small>Максимальний бал</small>
                        <strong class="max-score"></strong>
                    </div>

                    <div>
                        <small>Запитань на захисті</small>
                        <strong class="question-count"></strong>
                    </div>

                </div>

                <details class="assignment-criteria">

                    <summary>Критерії оцінювання</summary>

                    <p></p>

                </details>

                <button class="btn btn-primary">
                    Відкрити завдання →
                </button>
            `;

            card.querySelector("h3").textContent =
                assignment.title;

            card.querySelector(".assignment-description")
                .textContent = assignment.description;

            card.querySelector(".max-score").textContent =
                assignment.max_score;

            card.querySelector(".question-count").textContent =
                assignment.defense_questions;

            card.querySelector(".assignment-criteria p")
                .textContent = assignment.criteria;

            card.querySelector("button").onclick = () => {

                renderAssignmentDetails(
                    container,
                    user,
                    disciplineId,
                    assignment
                );
            };

            list.appendChild(card);
        }

    } catch (error) {

        list.textContent = error.message;
    }
}

function renderAssignmentForm(
    container, user, disciplineId
) {

    const wrapper =
        container.querySelector("#assignment-form");

    wrapper.innerHTML = `
        <form class="card section-form">

            <h2>Нове завдання</h2>

            <div class="form-group">

                <label>Назва завдання</label>

                <input name="title"
                       maxlength="255"
                       placeholder="Лабораторна робота №1"
                       required>

            </div>

            <div class="form-group">

                <label>Опис завдання</label>

                <textarea name="description"
                          rows="5"
                          required></textarea>

            </div>

            <div class="form-group">

                <label>Критерії оцінювання</label>

                <textarea name="criteria"
                          rows="6"
                          placeholder="Опишіть вимоги до роботи..."
                          required></textarea>

                <small class="muted">
                    ШІ використовуватиме ці критерії
                    під час аналізу та оцінювання роботи.
                </small>

            </div>

            <div class="assignment-form-grid">

                <div class="form-group">

                    <label>Максимальний бал</label>

                    <input name="max_score"
                           type="number"
                           min="1"
                           max="100"
                           value="100"
                           required>

                </div>

                <div class="form-group">

                    <label>Кількість запитань</label>

                    <input name="defense_questions"
                           type="number"
                           min="1"
                           max="15"
                           value="5"
                           required>

                </div>

            </div>

            <p class="error-message"></p>

            <div class="button-row">

                <button class="btn btn-primary"
                        type="submit">
                    Створити завдання
                </button>

                <button class="btn btn-secondary"
                        type="button"
                        id="cancel-assignment">
                    Скасувати
                </button>

            </div>

        </form>
    `;

    const form = wrapper.querySelector("form");

    const cancelButton =
        form.querySelector("#cancel-assignment");

    cancelButton.onclick = () => {

        wrapper.innerHTML = "";
    };


    form.onsubmit = async event => {

        event.preventDefault();

        const data = Object.fromEntries(
            new FormData(form)
        );

        data.max_score = Number(data.max_score);

        data.defense_questions =
            Number(data.defense_questions);

        const button =
            form.querySelector("[type='submit']");

        button.disabled = true;
        cancelButton.disabled = true;

        form.querySelector(".error-message")
            .textContent = "";

        try {

            await api(
                `/disciplines/${disciplineId}/assignments`,
                {
                    method: "POST",
                    body: data
                }
            );

            if (form.isConnected) {

                await renderAssignments(
                    container, user, disciplineId
                );
            }

        } catch (error) {

            form.querySelector(".error-message")
                .textContent = error.message;

        } finally {

            button.disabled = false;
            cancelButton.disabled = false;
        }
    };
}


export async function renderAssignmentDetails(
    container,
    user,
    disciplineId,
    assignment,
    onBack = null
) {

    container.innerHTML = `
        <button class="back-button"
                id="back-assignments">
            ← Усі завдання
        </button>

        <div class="card assignment-details">

            <h2 id="assignment-title"></h2>

            <p id="assignment-description"></p>

            <div class="assignment-metrics">

                <div>
                    <small>Максимальний бал</small>
                    <strong id="assignment-score"></strong>
                </div>

                <div>
                    <small>Запитань на захисті</small>
                    <strong id="assignment-questions"></strong>
                </div>

            </div>

            <h3>Критерії оцінювання</h3>

            <p id="assignment-criteria"></p>

        </div>

        <div id="submission-content">
            Завантаження...
        </div>
    `;

    container.querySelector("#assignment-title")
        .textContent = assignment.title;

    container.querySelector("#assignment-description")
        .textContent = assignment.description;

    container.querySelector("#assignment-score")
        .textContent = assignment.max_score;

    container.querySelector("#assignment-questions")
        .textContent = assignment.defense_questions;

    container.querySelector("#assignment-criteria")
        .textContent = assignment.criteria;

    container.querySelector("#back-assignments")
        .onclick = () => {

            if (onBack) {

                onBack();

            } else {

                renderAssignments(
                    container, user, disciplineId
                );
            }
        };

    const content =
        container.querySelector("#submission-content");

    if (user.role === "student") {

        await renderStudentSubmission(
            content, disciplineId, assignment
        );

    } else {

        await renderTeacherSubmissions(
            content, disciplineId, assignment
        );
    }
}

async function renderStudentSubmission(
    container, disciplineId, assignment
) {

    try {

        const submissions = await api(
            `/disciplines/${disciplineId}/assignments/${assignment.id}/submissions`
        );

        if (!container.isConnected) return;

        if (submissions.length > 0) {

            renderSubmittedWork(
                container,
                disciplineId,
                assignment,
                submissions[0]
            );

            return;
        }

        container.innerHTML = `
            <form class="card section-form">

                <h2>Здати виконану роботу</h2>

                <div class="material-notice">

                    Після завантаження роботи
                    ви зможете пройти інтерактивний
                    захист із ШІ-асистентом.

                </div>

                <div class="form-group">

                    <label>Файл виконаної роботи</label>

                    <input type="file"
                           name="file"
                           accept=".pdf,.docx"
                           required>

                    <small class="muted">
                        PDF або DOCX, до 20 МБ
                    </small>

                </div>

                <p class="error-message"></p>

                <div class="upload-status" hidden>

                    <div class="spinner"></div>

                    <span>Обробка роботи...</span>

                </div>

                <button class="btn btn-primary"
                        type="submit">
                    Здати роботу
                </button>

            </form>
        `;

        const form = container.querySelector("form");

        form.onsubmit = async event => {

            event.preventDefault();

            const data = new FormData(form);

            const file = data.get("file");

            const button = form.querySelector("button");

            const status =
                form.querySelector(".upload-status");

            const errorElement =
                form.querySelector(".error-message");

            errorElement.textContent = "";

            if (file.size > 20 * 1024 * 1024) {

                errorElement.textContent =
                    "Максимальний розмір файлу — 20 МБ.";

                return;
            }

            button.disabled = true;
            status.hidden = false;

            try {

                await api(
                    `/disciplines/${disciplineId}/assignments/${assignment.id}/submissions`,
                    {
                        method: "POST",
                        body: data
                    }
                );

                if (form.isConnected) {

                    await renderStudentSubmission(
                        container,
                        disciplineId,
                        assignment
                    );
                }

            } catch (error) {

                errorElement.textContent = error.message;

            } finally {

                button.disabled = false;
                status.hidden = true;
            }
        };

    } catch (error) {

        container.textContent = error.message;
    }
}


function renderSubmittedWork(
    container, disciplineId, assignment, submission
) {

    container.innerHTML = `
        <div class="card submitted-work">

            <div class="section-header">

                <h2>Ваша робота</h2>

                <span class="submission-status"></span>

            </div>

            <div class="submission-file">

                <div class="file-icon pdf">FILE</div>

                <div class="submission-info">

                    <strong class="submission-filename"></strong>

                    <p class="muted submission-date"></p>

                </div>

                <button class="btn btn-secondary"
                        id="download-submission">
                    ↓ Завантажити
                </button>

            </div>

            <p class="error-message"></p>

            <div id="defense-actions"></div>

        </div>
    `;

    container.querySelector(".submission-status")
        .textContent =
            submissionStatuses[submission.status]
            || submission.status;

    container.querySelector(".submission-filename")
        .textContent = submission.original_filename;

    container.querySelector(".submission-date")
        .textContent =
            new Date(submission.created_at)
                .toLocaleDateString("uk-UA");


    container.querySelector("#download-submission")
        .onclick = async () => {

            try {

                await downloadSubmission(
                    disciplineId,
                    assignment.id,
                    submission
                );

            } catch (error) {

                container.querySelector(".error-message")
                    .textContent = error.message;
            }
        };


    const actions =
        container.querySelector("#defense-actions");

    if (
        submission.status === "submitted" ||
        submission.status === "in_defense"
    ) {

        actions.innerHTML = `
            <div class="material-notice">

                Ваша робота готова до
                інтерактивного захисту.

            </div>

            <button class="btn btn-primary"
                    id="start-defense">

                ${submission.status === "submitted"
                    ? "Розпочати захист із ШІ"
                    : "Продовжити захист"}

            </button>
        `;

    } else if (submission.status === "pending_review") {

        actions.innerHTML = `
            <div class="material-notice">

                Захист завершено.
                Робота очікує перевірки викладачем.

            </div>
            <button class="btn btn-secondary"
                id="start-defense">
                Переглянути результати захисту
            </button>
        `;

    } else if (submission.status === "graded") {

        actions.innerHTML = `
            <div class="material-notice">

                Роботу оцінено викладачем.

            </div>
            <button class="btn btn-secondary"
                id="start-defense">
                Переглянути результати захисту
            </button>
        `;
    }
    const defenseButton =
    container.querySelector("#start-defense");

    if (defenseButton) {

        defenseButton.onclick = () => {

            renderDefense(
                container,
                assignment,
                submission,
                () => {

                    renderStudentSubmission(
                        container,
                        disciplineId,
                        assignment
                    );
                }
            );
        };
    }
}

async function renderTeacherSubmissions(
    container, disciplineId, assignment
) {

    container.innerHTML = `
        <div class="card">

            <h2>Роботи студентів</h2>

            <div id="teacher-submissions-list">
                Завантаження...
            </div>

        </div>
    `;

    const list = container.querySelector(
        "#teacher-submissions-list"
    );

    try {

        const [submissions, students] =
            await Promise.all([

                api(
                    `/disciplines/${disciplineId}/assignments/${assignment.id}/submissions`
                ),

                api(
                    `/disciplines/${disciplineId}/students`
                )
            ]);

        if (!list.isConnected) return;

        const studentsMap = new Map(

            students.map(student => [
                student.id,
                student
            ])
        );

        list.innerHTML = "";

        if (!submissions.length) {

            list.textContent =
                "Студенти ще не здали роботи.";

            return;
        }

        for (const submission of submissions) {

            const student = studentsMap.get(
                submission.student_id
            );

            const row = document.createElement("div");

            row.className = "teacher-submission-row";

            row.innerHTML = `
                <div class="avatar"></div>

                <div class="submission-info">

                    <strong class="student-name"></strong>

                    <p class="muted filename"></p>

                    <small class="submission-status"></small>

                </div>

                <button class="btn btn-secondary">
                    ↓ Робота
                </button>

                <p class="error-message"></p>
            `;

            const studentName = student?.full_name
                || `Студент #${submission.student_id}`;

            row.querySelector(".avatar").textContent =
                studentName.charAt(0).toUpperCase();

            row.querySelector(".student-name").textContent =
                studentName;

            row.querySelector(".filename").textContent =
                submission.original_filename;

            row.querySelector(".submission-status")
                .textContent =
                    submissionStatuses[submission.status]
                    || submission.status;

            row.querySelector("button").onclick = async () => {

                try {

                    await downloadSubmission(
                        disciplineId,
                        assignment.id,
                        submission
                    );

                } catch (error) {

                    row.querySelector(".error-message")
                        .textContent = error.message;
                }
            };
            if (
                submission.status === "pending_review" ||
                submission.status === "graded"
            ) {
            
                const reviewButton =
                    document.createElement("button");
            
                reviewButton.className = "btn btn-primary";
            
                reviewButton.textContent =
                    submission.status === "graded"
                        ? "Переглянути оцінку"
                        : "Перевірити захист";
            
                reviewButton.onclick = () => {
            
                    renderGrading(
                        container,
                        assignment,
                        submission,
                        studentName,
                        () => {
            
                            renderTeacherSubmissions(
                                container,
                                disciplineId,
                                assignment
                            );
                        }
                    );
                };
            
                row.insertBefore(
                    reviewButton,
                    row.querySelector(".error-message")
                );
            }    
            list.appendChild(row);
        }

    } catch (error) {

        list.textContent = error.message;
    }
}

async function downloadSubmission(
    disciplineId, assignmentId, submission
) {

    const response = await fetch(

        `/disciplines/${disciplineId}/assignments/${assignmentId}/submissions/${submission.id}/download`,

        {
            headers: {
                Authorization: `Bearer ${getToken()}`
            }
        }
    );

    if (!response.ok) {

        throw new Error(
            "Не вдалося завантажити роботу"
        );
    }

    const blob = await response.blob();

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;

    link.download = submission.original_filename;

    document.body.appendChild(link);

    link.click();

    link.remove();

    setTimeout(() => {

        URL.revokeObjectURL(url);

    }, 1000);
}

