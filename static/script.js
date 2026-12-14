
const form = document.getElementById("chat-form");
const input = document.getElementById("message-input");
const messages = document.getElementById("messages");

// Масив для збереження історії діалогу
const history = [];

const protocol = location.protocol === "https:"
    ? "wss:"
    : "ws:";

const ws = new WebSocket(
    `${protocol}//${location.host}/ws/chat`
);

ws.binaryType = "arraybuffer";

ws.onopen = () => {
    ws.send(JSON.stringify({
        type: "auth",
        token: prompt("Введіть JWT-токен")
    }));

    console.log("WebSocket підключений");
};

ws.onclose = (event) => {
    console.log("WebSocket закритий:", event.code);
};

ws.onerror = (error) => {
    console.error("WebSocket error:", error);
};

function addMessage(text, role) {
    const message = document.createElement("div");

    message.className = `message ${role}`;
    message.textContent = text;

    messages.appendChild(message);
    messages.scrollTop = messages.scrollHeight;

    return message;
}

form.addEventListener("submit", async (event) => {

    event.preventDefault();

    const text = input.value.trim();

    if (!text) return;

    if (ws.readyState !== WebSocket.OPEN) {
        alert("WebSocket не підключений");
        return;
    }

    addMessage(text, "user");

    input.value = "";

    history.push({
        role: "user",
        content: text
    });

    input.disabled = true;

    const button = form.querySelector(
        'button[type="submit"]'
    );

    button.disabled = true;

    const pending = addMessage(
        "Очікування відповіді...",
        "assistant"
    );

    function unlockInput() {
        input.disabled = false;
        button.disabled = false;
        input.focus();
    }

    try {

        const start = performance.now();

        const player = await createAudioPlayer(start);

        let firstText = true;
        let firstAudio = true;

        ws.onmessage = (event) => {

            if (typeof event.data === "string") {

                const data = JSON.parse(event.data);

                if (data.type === "text") {

                    if (firstText) {

                        pending.textContent = "";

                        console.log(
                            `[Pipeline] First text: ${
                                ((performance.now() - start) / 1000).toFixed(3)
                            } s`
                        );

                        firstText = false;
                    }

                    pending.textContent += data.content;

                    messages.scrollTop =
                        messages.scrollHeight;
                }

                if (data.type === "done") {

                    player.finish();

                    history.push({
                        role: "assistant",
                        content: pending.textContent
                    });

                    console.log(
                        `[Pipeline] Client total: ${
                            ((performance.now() - start) / 1000).toFixed(3)
                        } s`
                    );

                    unlockInput();
                }

            } else {

                if (firstAudio) {

                    console.log(
                        `[Pipeline] First audio received: ${
                            ((performance.now() - start) / 1000).toFixed(3)
                        } s`
                    );

                    firstAudio = false;
                }

                player.append(event.data);
            }
        };

        ws.onclose = () => {
            player.finish();
            unlockInput();
            console.error("WebSocket disconnected");
        };
        
        ws.send(JSON.stringify({
            conversation_id: 1,
            content: text
        }));

    } catch (error) {

        console.error(error);

        pending.textContent = "Помилка з'єднання";

        history.pop();

        unlockInput();
    }
});


const micButton = document.getElementById("mic-button");

let mediaRecorder;
let audioChunks = [];

micButton.addEventListener("click", async () => {

    if (mediaRecorder && mediaRecorder.state === "recording") {

        micButton.disabled = true;
        mediaRecorder.stop();
        micButton.textContent = "⏳";

        return;
    }

    let stream;

    try {
        stream = await navigator.mediaDevices.getUserMedia({
            audio: true
        });

        mediaRecorder = new MediaRecorder(stream, {
            mimeType: "audio/webm"
        });

        audioChunks = [];

        mediaRecorder.ondataavailable = (event) => {
            audioChunks.push(event.data);
        };

        mediaRecorder.onstop = async () => {

            stream.getTracks().forEach(track => track.stop());

            const audioBlob = new Blob(audioChunks, {
                type: "audio/webm"
            });

            const formData = new FormData();

            formData.append(
                "file",
                audioBlob,
                "recording.webm"
            );

            try {
                const response = await fetch("/transcribe", {
                    method: "POST",
                    body: formData
                });

                if (!response.ok) {
                    throw new Error("Помилка розпізнавання");
                }

                const data = await response.json();

                input.value = data.text;

            } catch (error) {
                console.error(error);
                alert("Не вдалося розпізнати аудіо.");

            } finally {
                micButton.textContent = "🎙️";
                micButton.disabled = false;
                input.focus();
            }
        };

        mediaRecorder.start();
        micButton.textContent = "⏹️";

    } catch (error) {
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
        }

        console.error(error);
        alert("Не вдалося отримати доступ до мікрофона.");
    }
});


async function speak(text) {
    const start = performance.now();

    const response = await fetch("/tts", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            text: text
        })
    });

    if (!response.ok) {
        throw new Error("Помилка синтезу мовлення");
    }

    const mimeType = "audio/mpeg";

    if (!window.MediaSource ||
        !MediaSource.isTypeSupported(mimeType)) {
        throw new Error("Браузер не підтримує потокове MP3");
    }

    const mediaSource = new MediaSource();
    const audioUrl = URL.createObjectURL(mediaSource);
    const audio = new Audio(audioUrl);

    audio.addEventListener("playing", () => {
        console.log(
            `[TTS] Playback start: ${((performance.now() - start) / 1000).toFixed(3)} s`
        );
    }, { once: true });

    audio.addEventListener("ended", () => {
        URL.revokeObjectURL(audioUrl);
    }, { once: true });

    await new Promise(resolve => {
        mediaSource.addEventListener(
            "sourceopen", resolve, { once: true }
        );
    });

    const sourceBuffer = mediaSource.addSourceBuffer(mimeType);
    const reader = response.body.getReader();

    let playbackStarted = false;

    try {
        while (true) {
            const { done, value } = await reader.read();

            if (done) break;

            await new Promise((resolve, reject) => {
                sourceBuffer.addEventListener(
                    "updateend", resolve, { once: true }
                );

                sourceBuffer.addEventListener(
                    "error", reject, { once: true }
                );

                sourceBuffer.appendBuffer(value);
            });

            if (!playbackStarted && sourceBuffer.buffered.length > 0) {
                playbackStarted = true;

                audio.play().catch(error => {
                    console.error("Помилка відтворення:", error);
                });
            }
        }

        mediaSource.endOfStream();

    } catch (error) {
        audio.pause();
        URL.revokeObjectURL(audioUrl);
        throw error;
    }
}

async function createAudioPlayer(start) {

    const mediaSource = new MediaSource();
    const audioUrl = URL.createObjectURL(mediaSource);
    const audio = new Audio(audioUrl);

    const queue = [];

    let finished = false;
    let playbackStarted = false;

    audio.addEventListener("playing", () => {

        console.log(
            `[Pipeline] Playback start: ${
                ((performance.now() - start) / 1000).toFixed(3)
            } s`
        );

    }, { once: true });

    audio.onended = () => {
        URL.revokeObjectURL(audioUrl);
    };

    await new Promise(resolve => {
        mediaSource.addEventListener(
            "sourceopen", resolve, { once: true }
        );
    });

    const sourceBuffer = mediaSource.addSourceBuffer(
        "audio/mpeg"
    );

    function processQueue() {

        if (sourceBuffer.updating) return;

        if (queue.length > 0) {

            const chunk = queue.shift();
            sourceBuffer.appendBuffer(chunk);

        } else if (
            finished &&
            mediaSource.readyState === "open"
        ) {

            mediaSource.endOfStream();

        }
    }

    sourceBuffer.addEventListener("updateend", () => {

        if (
            !playbackStarted &&
            sourceBuffer.buffered.length > 0
        ) {

            playbackStarted = true;

            audio.play().catch(console.error);
        }

        processQueue();
    });

    return {

        append(chunk) {
            queue.push(chunk);
            processQueue();
        },

        finish() {
            finished = true;
            processQueue();
        }
    };
}