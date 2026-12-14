import { api, getToken } from "./api.js";

import { startRecording } from "./recorder.js";

import { transcribeAudio, speakText } from "./audio.js";


export function renderDefense(
    container, assignment, submission, onBack
) {

    container.innerHTML = `
        <button class="back-button"
                id="back-from-defense">
            ← Повернутися до завдання
        </button>

        <div class="welcome-banner defense-banner">

            <p>ІНТЕРАКТИВНИЙ ЗАХИСТ</p>

            <h1 id="defense-title"></h1>

            <div class="defense-progress-info">

                <span id="defense-progress-text">
                    Підготовка до захисту...
                </span>

                <span id="defense-percent">0%</span>

            </div>

            <div class="defense-progress-track">

                <div id="defense-progress-bar"></div>

            </div>

        </div>

        <div class="chat-panel defense-panel">

            <div class="chat-header">

                <div class="assistant-avatar">AI</div>

                <div>
                    <h3>ШІ-екзаменатор</h3>
                    <p id="defense-status" class="muted">
                        Підготовка...
                    </p>
                </div>

                <button id="defense-voice-toggle"
                        class="btn btn-secondary">
                    🔊
                </button>

            </div>

            <div id="defense-messages"
                 class="chat-messages">
            </div>

            <p id="defense-error"
               class="error-message"></p>

            <form id="defense-form">

                <textarea id="defense-input"
                          rows="2"
                          maxlength="10000"
                          placeholder="Введіть свою відповідь..."
                          required></textarea>

                <button id="defense-record"
                        class="btn btn-secondary"
                        type="button">
                    🎙
                </button>

                <button id="defense-send"
                        class="btn btn-primary"
                        type="submit">
                    Відповісти
                </button>

            </form>

        </div>

        <div id="defense-result"></div>
    `;

    const root = container.querySelector(".defense-panel");

    const messages =
        container.querySelector("#defense-messages");

    const input =
        container.querySelector("#defense-input");

    const form =
        container.querySelector("#defense-form");

    const sendButton =
        container.querySelector("#defense-send");

    const recordButton =
        container.querySelector("#defense-record");

    const voiceButton =
        container.querySelector("#defense-voice-toggle");

    const status =
        container.querySelector("#defense-status");

    const errorElement =
        container.querySelector("#defense-error");

    const resultElement =
        container.querySelector("#defense-result");

    const progressText =
        container.querySelector("#defense-progress-text");

    const progressBar =
        container.querySelector("#defense-progress-bar");

    const percentElement =
        container.querySelector("#defense-percent");


    container.querySelector("#defense-title")
        .textContent = assignment.title;


    let sessionId = null;

    let questionsAsked = 0;

    let maxQuestions = assignment.defense_questions;

    let busy = true;

    let completed = false;

    let voiceEnabled = true;

    let recorder = null;

    let recordingBusy = false;

    let disposed = false;

    let speaking = false;

    let answerUncertain = false;

    function addMessage(role, content) {

        const message = document.createElement("div");

        message.className = `chat-message ${role}`;

        const label = document.createElement("span");

        label.className = "message-label";

        label.textContent =
            role === "user" ? "Ви" : "ШІ-екзаменатор";

        const text = document.createElement("div");

        text.className = "message-text";

        text.textContent = content;

        message.append(label, text);

        messages.appendChild(message);

        messages.scrollTop = messages.scrollHeight;
    }


    function updateProgress() {

        const percent = completed
            ? 100
            : Math.round(
                questionsAsked / maxQuestions * 100
            );

        progressText.textContent = completed
            ? "Захист завершено"
            : `Запитання ${questionsAsked} із ${maxQuestions}`;

        progressBar.style.width = `${percent}%`;

        percentElement.textContent = `${percent}%`;
    }


    function updateControls() {

        const locked =
            busy ||
            completed ||
            recordingBusy ||
            answerUncertain ||
            speaking ||
            !sessionId;

        input.disabled = locked;

        sendButton.disabled =
            locked || Boolean(recorder);

        recordButton.disabled = locked;
    }


    function showError(message) {

        errorElement.textContent = message;
    }


    async function speakQuestion(text) {

        if (!voiceEnabled || disposed) return;

        speaking = true;

        updateControls();

        try {

            await speakText(text, getToken());

        } catch (error) {

            console.warn("Помилка озвучення:", error);

            if (!disposed) {

                showError(
                    "Не вдалося озвучити запитання. " +
                    "Ви можете прочитати його в чаті."
                );
            }

        } finally {

            speaking = false;

            updateControls();
        }
    }

    async function init() {

        busy = true;

        updateControls();

        try {

            const session = await api(
                `/defense/start/${submission.id}`,
                {
                    method: "POST"
                }
            );

            if (disposed) return;

            sessionId = session.id;

            questionsAsked = session.questions_asked;

            maxQuestions = session.max_questions;

            completed = session.status === "completed";


            const history = await api(
                `/defense/${sessionId}/messages`
            );

            if (disposed) return;

            messages.innerHTML = "";

            for (const message of history) {

                addMessage(
                    message.role,
                    message.content
                );
            }


            if (completed) {

                updateProgress();

                await finishDefense();

                return;
            }


            if (questionsAsked === 0) {

                status.textContent =
                    "ШІ аналізує вашу роботу...";

                const question = await api(
                    `/defense/${sessionId}/question`,
                    {
                        method: "POST"
                    }
                );

                if (disposed) return;

                questionsAsked = 1;

                addMessage(
                    "assistant",
                    question.content
                );

                updateProgress();

                status.textContent =
                    "Прослухайте запитання";

                await speakQuestion(question.content);

            } else {

                updateProgress();
            }

            status.textContent =
                "Очікуємо вашу відповідь";

        } catch (error) {

            answerUncertain = true;

            showError(
                error.message +
                ". Поверніться до завдання та відкрийте захист повторно."
            );

            status.textContent =
                "Помилка ініціалізації";

        } finally {

            busy = false;

            updateControls();
        }
    }

    form.onsubmit = async event => {

        event.preventDefault();

        const content = input.value.trim();

        if (
            !content ||
            busy ||
            completed ||
            recorder ||
            recordingBusy ||
            speaking ||
            answerUncertain ||
            !sessionId
        ) {
            return;
        }

        busy = true;

        showError("");

        updateControls();

        status.textContent =
            "ШІ аналізує вашу відповідь...";

        try {

            const result = await api(
                `/defense/${sessionId}/answer`,
                {
                    method: "POST",
                    body: {
                        content: content
                    }
                }
            );

            if (disposed) return;

            addMessage("user", content);

            input.value = "";


            if (result.status === "completed") {

                completed = true;

                updateProgress();

                await finishDefense();

                return;
            }


            questionsAsked = result.questions_asked;

            maxQuestions = result.max_questions;

            addMessage(
                "assistant",
                result.question
            );

            updateProgress();

            status.textContent =
                "Прослухайте запитання";

            await speakQuestion(result.question);

            status.textContent =
                "Очікуємо вашу відповідь";

        } catch (error) {

            answerUncertain = true;

            showError(
                error.message +
                ". Відкрийте захист повторно, щоб перевірити, " +
                "чи збережено відповідь."
            );

            status.textContent =
                "Не вдалося підтвердити відповідь";

        } finally {

            busy = false;

            updateControls();
        }
    };


    input.addEventListener("keydown", event => {

        if (
            event.key === "Enter" &&
            !event.shiftKey
        ) {

            event.preventDefault();

            form.requestSubmit();
        }
    });

    recordButton.onclick = async () => {

        showError("");

        if (!recorder) {

            recordingBusy = true;

            updateControls();

            try {

                recorder = await startRecording();

                if (disposed) {

                    await recorder.stop();

                    recorder = null;

                    return;
                }

                recordButton.textContent = "⏹";

                recordButton.classList.add("recording");

                status.textContent = "Запис відповіді...";

            } catch (error) {

                showError(error.message);

            } finally {

                recordingBusy = false;

                updateControls();
            }

            return;
        }


        recordingBusy = true;

        updateControls();

        try {

            const blob = await recorder.stop();

            recorder = null;

            status.textContent =
                "Розпізнавання голосу...";

            const text = await transcribeAudio(
                blob,
                getToken()
            );

            if (!disposed) {

                input.value = text;
            }

        } catch (error) {

            showError(error.message);

        } finally {

            recorder = null;

            recordingBusy = false;

            recordButton.textContent = "🎙";

            recordButton.classList.remove("recording");

            status.textContent =
                "Очікуємо вашу відповідь";

            updateControls();
        }
    };


    voiceButton.onclick = () => {

        voiceEnabled = !voiceEnabled;

        voiceButton.textContent =
            voiceEnabled ? "🔊" : "🔇";
    };


    async function finishDefense() {

        completed = true;

        form.hidden = true;

        voiceButton.disabled = true;

        updateProgress();

        updateControls();

        status.textContent =
            "ШІ формує попередню оцінку...";

        resultElement.innerHTML = `
            <div class="card defense-result-card">

                <div class="upload-status">

                    <div class="spinner"></div>

                    <span>
                        Аналіз роботи та відповідей студента...
                    </span>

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

            if (disposed) return;

            status.textContent =
                "Захист успішно завершено";

            renderResult(grade);

        } catch (error) {

            if (disposed) return;

            status.textContent =
                "Захист завершено";

            resultElement.innerHTML = `
                <div class="card defense-result-card">

                    <h3>Не вдалося сформувати оцінку</h3>

                    <p class="error-message"></p>

                    <button class="btn btn-primary">
                        Повторити оцінювання
                    </button>

                </div>
            `;

            resultElement.querySelector(".error-message")
                .textContent = error.message;

            resultElement.querySelector("button")
                .onclick = finishDefense;
        }
    }

    function renderResult(grade) {

        resultElement.innerHTML = `
            <div class="card defense-result-card">

                <div class="result-success-icon">✓</div>

                <h2>Захист завершено!</h2>

                <p class="muted">
                    Попередня оцінка ШІ
                </p>

                <div class="result-score">

                    <span id="ai-score"></span>

                    <span id="max-score"></span>

                </div>

                <div class="result-score-track">

                    <div id="result-score-bar"></div>

                </div>

                <div class="result-feedback">

                    <h3>Обґрунтування оцінки</h3>

                    <p id="ai-feedback"></p>

                </div>

                <div id="teacher-result"
                    class="teacher-result">
                </div>

                <button id="finish-defense"
                        class="btn btn-primary">
                    Повернутися до завдання
                </button>

            </div>
        `;

        resultElement.querySelector("#ai-score")
            .textContent = grade.ai_score;

        resultElement.querySelector("#max-score")
            .textContent = `/ ${grade.max_score}`;

        resultElement.querySelector("#ai-feedback")
            .textContent = grade.ai_feedback;

        resultElement.querySelector("#result-score-bar")
            .style.width =
                `${grade.ai_score / grade.max_score * 100}%`;

        resultElement.querySelector("#finish-defense")
            .onclick = onBack;
            
        const teacherResult =
            resultElement.querySelector("#teacher-result");
        
        
        if (grade.final_score !== null) {
        
            teacherResult.innerHTML = `
                <div class="final-grade-card">
        
                    <p>Остаточна оцінка викладача</p>
        
                    <strong></strong>
        
                    <div class="teacher-feedback"></div>
        
                </div>
            `;
        
            teacherResult.querySelector("strong")
                .textContent =
                    `${grade.final_score} / ${grade.max_score}`;
        
            teacherResult.querySelector(".teacher-feedback")
                .textContent =
                    grade.teacher_feedback || "";
        
        } else if (grade.status === "rejected") {
        
            teacherResult.innerHTML = `
                <div class="material-notice">
        
                    Викладач відхилив попередню оцінку ШІ.
                    Робота очікує остаточного оцінювання.
        
                    <p class="teacher-feedback"></p>
        
                </div>
            `;
        
            teacherResult.querySelector(".teacher-feedback")
                .textContent =
                    grade.teacher_feedback || "";
        
        } else {
        
            teacherResult.innerHTML = `
                <div class="material-notice">
        
                    Оцінка сформована штучним інтелектом
                    і очікує підтвердження викладачем.
        
                </div>
            `;
        }
        resultElement.scrollIntoView({
            behavior: "smooth"
        });
    }

    container.querySelector("#back-from-defense")
    .onclick = () => {

        if (
            busy ||
            speaking ||
            recorder ||
            recordingBusy
        ) {

            showError(
                "Дочекайтеся завершення поточної операції."
            );

            return;
        }

        onBack();
    };


function cleanup() {

    if (disposed) return;

    disposed = true;

    observer.disconnect();

    if (recorder) {

        recorder.stop().catch(console.error);
    }
}


const observer = new MutationObserver(() => {

    if (!root.isConnected) {

        cleanup();
    }
});


observer.observe(document.body, {
    childList: true,
    subtree: true
});


init();

return cleanup;

}