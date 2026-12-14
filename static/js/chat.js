import { api, getToken } from "./api.js";

import { createAudioPlayer } from "./streamAudio.js";

import { startRecording } from "./recorder.js";

import { transcribeAudio } from "./audio.js";


export function renderChat(container, user, disciplineId) {

    container.innerHTML = `
        <div class="chat-layout">

            <aside class="conversation-sidebar">

                <h3>Консультації</h3>

                <button id="new-conversation"
                        class="btn btn-primary">
                    + Нова консультація
                </button>

                <div id="conversation-list"></div>

            </aside>

            <div class="chat-panel">

                <div class="chat-header">

                    <div class="assistant-avatar">
                        AI
                    </div>

                    <div>
                        <h3>Навчальний асистент</h3>
                        <p id="connection-status">
                            Підключення...
                        </p>
                    </div>

                    <button id="voice-toggle"
                            class="btn btn-secondary">
                        🔊
                    </button>

                </div>

                <div id="chat-messages"
                     class="chat-messages">
                </div>

                <p id="chat-error"
                   class="error-message"></p>

                <form id="chat-form">

                    <textarea id="chat-input"
                              rows="1"
                              placeholder="Введіть запитання..."
                              required></textarea>

                    <button id="record-btn"
                            class="btn btn-secondary"
                            type="button">
                        🎙
                    </button>

                    <button id="send-btn"
                            class="btn btn-primary"
                            type="submit">
                        ➤
                    </button>

                </form>

            </div>

        </div>
    `;

    const root = container.querySelector(".chat-layout");

    const list = root.querySelector("#conversation-list");
    const messages = root.querySelector("#chat-messages");
    const input = root.querySelector("#chat-input");
    const form = root.querySelector("#chat-form");

    const status = root.querySelector("#connection-status");
    const errorElement = root.querySelector("#chat-error");

    const sendButton = root.querySelector("#send-btn");
    const recordButton = root.querySelector("#record-btn");
    const newButton = root.querySelector("#new-conversation");
    const voiceButton = root.querySelector("#voice-toggle");

    let conversationId = null;

    let socket = null;
    let authenticated = false;
    let busy = false;

    let assistantMessage = null;
    let audioPlayer = null;

    let recorder = null;
    let voiceEnabled = true;

    let disposed = false;
    let loading = false;
    let recordingBusy = false;

    function scrollToBottom() {

        messages.scrollTop = messages.scrollHeight;
    }


    function addMessage(role, content) {

        const message = document.createElement("div");

        message.className = `chat-message ${role}`;

        const label = document.createElement("span");

        label.className = "message-label";

        label.textContent =
            role === "user" ? "Ви" : "ШІ-асистент";

        const text = document.createElement("div");

        text.className = "message-text";
        text.textContent = content;

        message.append(label, text);

        messages.appendChild(message);

        scrollToBottom();

        return text;
    }


    function updateControls() {

        const locked = busy || loading || recordingBusy;

        sendButton.disabled =
            !authenticated ||
            !conversationId ||
            locked ||
            Boolean(recorder);

        input.disabled =
            !conversationId || locked;

        recordButton.disabled =
            !conversationId ||
            !authenticated ||
            locked;

        newButton.disabled =
            locked || Boolean(recorder);

        list.querySelectorAll("button").forEach(button => {

            button.disabled =
                locked || Boolean(recorder);
        });
    }


    function showError(message) {

        errorElement.textContent = message;
    }


    async function loadConversations() {

        const conversations = await api(
            `/disciplines/${disciplineId}/conversations`
        );

        if (disposed) return;

        list.innerHTML = "";

        for (const conversation of conversations) {

            const button = document.createElement("button");

            button.className = "conversation-item";

            button.textContent = conversation.title;

            button.classList.toggle(
                "active",
                conversation.id === conversationId
            );

            button.onclick = () => {

                openConversation(conversation.id);
            };

            list.appendChild(button);
        }

        updateControls();

        return conversations;
    }


    async function openConversation(id) {

        if (busy || loading || recorder || recordingBusy) {
            return;
        }

        loading = true;
        updateControls();

        audioPlayer?.stop();
        audioPlayer = null;

        conversationId = id;

        messages.textContent = "Завантаження історії...";
        showError("");

        try {

            const history = await api(
                `/conversations/${id}/messages`
            );

            if (disposed) return;

            messages.innerHTML = "";

            for (const message of history) {

                addMessage(
                    message.role,
                    message.content
                );
            }

            if (!history.length) {

                addMessage(
                    "assistant",
                    "Вітаю! Поставте запитання з цієї дисципліни."
                );
            }

            await loadConversations();

        } catch (error) {

            conversationId = null;
            messages.innerHTML = "";
            showError(error.message);

        } finally {

            loading = false;
            updateControls();
        }
    }


    newButton.onclick = async () => {

        const title = prompt(
            "Назва консультації",
            "Нова консультація"
        );

        if (!title?.trim()) return;

        loading = true;
        updateControls();

        try {

            const conversation = await api(
                `/disciplines/${disciplineId}/conversations`,
                {
                    method: "POST",
                    body: {
                        title: title.trim()
                    }
                }
            );

            loading = false;

            if (!disposed) {

                await openConversation(conversation.id);
            }

        } catch (error) {

            showError(error.message);

        } finally {

            loading = false;
            updateControls();
        }
    };

    function connectSocket() {

        const protocol =
            location.protocol === "https:"
                ? "wss:"
                : "ws:";

        socket = new WebSocket(
            `${protocol}//${location.host}/ws/chat`
        );

        socket.binaryType = "arraybuffer";

        socket.onopen = () => {

            socket.send(JSON.stringify({
                type: "auth",
                token: getToken()
            }));
        };


        socket.onmessage = event => {

            if (disposed) return;

            if (typeof event.data !== "string") {

                audioPlayer?.append(event.data);

                return;
            }

            const data = JSON.parse(event.data);


            if (data.type === "auth_success") {

                authenticated = true;

                status.textContent = "● Підключено";
                status.className = "connected";

                updateControls();
            }


            if (data.type === "text") {

                if (!assistantMessage) {

                    assistantMessage =
                        addMessage("assistant", "");
                }

                assistantMessage.textContent +=
                    data.content;

                scrollToBottom();
            }


            if (data.type === "done") {

                audioPlayer?.finish();

                assistantMessage = null;

                busy = false;

                status.textContent = "● Підключено";

                updateControls();
            }


            if (data.type === "error") {

                showError(data.content);

                audioPlayer?.stop();
                audioPlayer = null;

                assistantMessage = null;

                busy = false;

                status.textContent = "● Підключено";

                updateControls();
            }
        };


        socket.onclose = () => {

            authenticated = false;
            busy = false;

            audioPlayer?.stop();

            status.textContent = "З'єднання закрито";
            status.className = "";

            updateControls();

            if (!disposed) {

                showError(
                    "З'єднання втрачено. Відкрийте вкладку повторно."
                );
            }
        };


        socket.onerror = () => {

            if (!disposed) {

                showError("Помилка WebSocket-з'єднання");
            }
        };
    }


    form.onsubmit = event => {

        event.preventDefault();

        const content = input.value.trim();

        if (
            !content ||
            busy ||
            loading ||
            recorder ||
            recordingBusy ||
            !authenticated ||
            !conversationId ||
            socket?.readyState !== WebSocket.OPEN
        ) {
            return;
        }

        showError("");

        busy = true;

        assistantMessage = null;

        audioPlayer?.stop();
        audioPlayer = null;

        addMessage("user", content);

        input.value = "";

        status.textContent = "ШІ формує відповідь...";

        if (
            voiceEnabled &&
            window.MediaSource &&
            MediaSource.isTypeSupported("audio/mpeg")
        ) {

            audioPlayer = createAudioPlayer(
                performance.now()
            );
        }

        updateControls();

        socket.send(JSON.stringify({

            conversation_id: conversationId,

            content: content

        }));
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


    voiceButton.onclick = () => {

        voiceEnabled = !voiceEnabled;

        voiceButton.textContent =
            voiceEnabled ? "🔊" : "🔇";

        if (!voiceEnabled) {

            audioPlayer?.stop();
            audioPlayer = null;
        }
    };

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

                status.textContent = "Запис голосу...";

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

            recordButton.textContent = "🎙";

            recordButton.classList.remove("recording");

            status.textContent = "Розпізнавання голосу...";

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

            status.textContent = authenticated
                ? "● Підключено"
                : "З'єднання закрито";

            updateControls();
        }
    };

    async function init() {

        updateControls();

        connectSocket();

        try {

            const conversations =
                await loadConversations();

            if (disposed) return;

            if (conversations.length > 0) {

                await openConversation(
                    conversations[0].id
                );

            } else {

                messages.textContent =
                    "Створіть нову консультацію, щоб розпочати діалог.";
            }

        } catch (error) {

            showError(error.message);
        }
    }


    function cleanup() {

        if (disposed) return;

        disposed = true;

        observer.disconnect();

        audioPlayer?.stop();

        if (recorder) {

            recorder.stop().catch(console.error);
        }

        if (socket) {

            socket.close();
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