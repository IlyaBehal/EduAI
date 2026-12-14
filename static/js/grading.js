import { api } from "./api.js";


const gradeStatuses = {

    pending: "Очікує перевірки",

    approved: "Підтверджено викладачем",

    overridden: "Скориговано викладачем",

    rejected: "Оцінку відхилено"

};


export async function renderGrading(
    container,
    assignment,
    submission,
    studentName,
    onBack
) {

    container.innerHTML = `
        <button class="back-button"
                id="back-from-grading">
            ← Повернутися до списку робіт
        </button>

        <div class="welcome-banner">

            <p>ПЕРЕВІРКА СТУДЕНТСЬКОЇ РОБОТИ</p>

            <h1 id="grading-title"></h1>

            <span id="grading-student"></span>

        </div>

        <div id="grading-content">
            Завантаження результатів...
        </div>
    `;

    container.querySelector("#grading-title")
        .textContent = assignment.title;

    container.querySelector("#grading-student")
        .textContent = `Студент: ${studentName}`;

    container.querySelector("#back-from-grading")
        .onclick = onBack;

    const content =
        container.querySelector("#grading-content");

    try {

        const session = await api(
            `/defense/by-submission/${submission.id}`
        );

        if (!content.isConnected) return;

        if (session.status !== "completed") {

            content.textContent =
                "Студент ще не завершив захист.";

            return;
        }

        const history = await api(
            `/defense/${session.id}/messages`
        );

        if (!content.isConnected) return;

        await loadGrade(
            content,
            session.id,
            history
        );

    } catch (error) {

        content.textContent = error.message;
    }
}

async function loadGrade(
    container, sessionId, history
) {

    container.innerHTML = `
        <div class="card">

            <div class="upload-status">

                <div class="spinner"></div>

                <span>Завантаження оцінки...</span>

            </div>

        </div>
    `;

    try {

        const grade = await api(
            `/defense/${sessionId}/evaluate`,
            {
                method: "POST"
            }
        );

        if (!container.isConnected) return;

        renderGradeDetails(
            container,
            sessionId,
            history,
            grade
        );

    } catch (error) {

        if (!container.isConnected) return;

        container.innerHTML = `
            <div class="card section-form">

                <h3>Не вдалося отримати оцінку</h3>

                <p class="error-message"></p>

                <button class="btn btn-primary">
                    Повторити
                </button>

            </div>
        `;

        container.querySelector(".error-message")
            .textContent = error.message;

        container.querySelector("button")
            .onclick = () => {

                loadGrade(
                    container,
                    sessionId,
                    history
                );
            };
    }
}

function renderGradeDetails(
    container, sessionId, history, grade
) {

    container.innerHTML = `
        <div class="grading-layout">

            <div class="grading-scores">

                <div class="card grading-score-card">

                    <p class="muted">
                        Попередня оцінка ШІ
                    </p>

                    <strong id="grading-ai-score"></strong>

                </div>

                <div class="card grading-score-card">

                    <p class="muted">
                        Остаточна оцінка
                    </p>

                    <strong id="grading-final-score"></strong>

                    <small id="grading-status"
                           class="muted"></small>

                </div>

            </div>

            <div class="card grading-feedback">

                <h2>Обґрунтування оцінки ШІ</h2>

                <p id="grading-ai-feedback"></p>

            </div>

            <div class="card grading-history">

                <h2>Історія захисту</h2>

                <div id="grading-messages"></div>

            </div>

            <div id="review-content"></div>

        </div>
    `;


    container.querySelector("#grading-ai-score")
        .textContent =
            `${grade.ai_score} / ${grade.max_score}`;


    container.querySelector("#grading-final-score")
        .textContent = grade.final_score === null
            ? "—"
            : `${grade.final_score} / ${grade.max_score}`;


    container.querySelector("#grading-status")
        .textContent =
            gradeStatuses[grade.status]
            || grade.status;


    container.querySelector("#grading-ai-feedback")
        .textContent = grade.ai_feedback;


    const messages =
        container.querySelector("#grading-messages");

    let questionNumber = 0;

    for (const message of history) {

        const item = document.createElement("div");

        item.className =
            `grading-message ${message.role}`;

        const label = document.createElement("strong");

        if (message.role === "assistant") {

            questionNumber++;

            label.textContent =
                `ШІ · Запитання ${questionNumber}`;

        } else {

            label.textContent = "Студент";
        }

        const text = document.createElement("p");

        text.textContent = message.content;

        item.append(label, text);

        messages.appendChild(item);
    }


    const reviewContent =
        container.querySelector("#review-content");

    renderReviewForm(
        reviewContent,
        sessionId,
        grade,
        updatedGrade => {

            renderGradeDetails(
                container,
                sessionId,
                history,
                updatedGrade
            );
        }
    );
}

function renderReviewForm(
    container, sessionId, grade, onSuccess
) {

    container.innerHTML = `
        <form class="card section-form review-form">

            <h2>Рішення викладача</h2>

            <div class="form-group">

                <label>Коментар викладача</label>

                <textarea name="teacher_feedback"
                          maxlength="10000"
                          rows="5"
                          placeholder="Ваш коментар щодо результатів захисту..."></textarea>

            </div>

            <div class="form-group">

                <label>Власна оцінка</label>

                <input name="final_score"
                       type="number"
                       min="0"
                       max="${grade.max_score}"
                       step="1"
                       value="${grade.final_score ?? grade.ai_score}">

                <small class="muted">
                    Використовується при зміні оцінки ШІ.
                </small>

            </div>

            <p class="error-message"></p>

            <div class="review-actions">

                <button type="button"
                        class="btn btn-primary"
                        data-action="approve">

                    ✓ Підтвердити оцінку ШІ

                </button>

                <button type="button"
                        class="btn btn-secondary"
                        data-action="override">

                    Змінити оцінку

                </button>

                <button type="button"
                        class="btn btn-danger"
                        data-action="reject">

                    Відхилити оцінку

                </button>

            </div>

        </form>
    `;


    const form = container.querySelector("form");

    form.onsubmit = event => event.preventDefault();

    const feedback = form.querySelector(
        "[name='teacher_feedback']"
    );

    const score = form.querySelector(
        "[name='final_score']"
    );

    const errorElement =
        form.querySelector(".error-message");

    const buttons =
        form.querySelectorAll("[data-action]");


    feedback.value = grade.teacher_feedback || "";


    buttons.forEach(button => {

        button.onclick = async () => {

            const action = button.dataset.action;

            errorElement.textContent = "";

            const body = {

                action: action,

                teacher_feedback:
                    feedback.value.trim() || null

            };


            if (action === "override") {

                if (
                    score.value.trim() === "" ||
                    !score.checkValidity() ||
                    !Number.isInteger(Number(score.value))
                ) {

                    errorElement.textContent =
                        "Вкажіть коректну оцінку.";

                    return;
                }

                body.final_score =
                    Number(score.value);
            }


            const confirmationMessages = {

                approve:
                    `Підтвердити оцінку ${grade.ai_score}?`,

                override:
                    `Виставити оцінку ${body.final_score}?`,

                reject:
                    "Відхилити оцінку ШІ?"

            };


            if (!confirm(
                confirmationMessages[action]
            )) {

                return;
            }


            buttons.forEach(item => {

                item.disabled = true;
            });


            try {

                const updatedGrade = await api(
                    `/defense/${sessionId}/review`,
                    {
                        method: "POST",
                        body: body
                    }
                );

                if (form.isConnected) {

                    onSuccess(updatedGrade);
                }

            } catch (error) {

                errorElement.textContent =
                    error.message;

            } finally {

                buttons.forEach(item => {

                    item.disabled = false;
                });
            }
        };
    });
}


