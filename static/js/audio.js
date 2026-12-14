export async function transcribeAudio(audioBlob, token) {

    const formData = new FormData();

    formData.append("file", audioBlob, "recording.webm");

    const response = await fetch("/transcribe", {
        method: "POST",
        headers: {
            Authorization: `Bearer ${token}`
        },
        body: formData
    });

    if (!response.ok) {
        throw new Error("Не вдалося розпізнати голос");
    }

    const data = await response.json();

    return data.text;
}


export async function speakText(text, token) {

    const response = await fetch("/tts", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ text })
    });

    if (!response.ok) {
        throw new Error("Не вдалося озвучити текст");
    }

    const mediaSource = new MediaSource();
    const url = URL.createObjectURL(mediaSource);
    const audio = new Audio(url);

    try {
        await new Promise(resolve => {
            mediaSource.addEventListener(
                "sourceopen",
                resolve,
                { once: true }
            );
        });

        const sourceBuffer =
            mediaSource.addSourceBuffer("audio/mpeg");

        const reader = response.body.getReader();

        let started = false;

        while (true) {

            const { done, value } = await reader.read();

            if (done) break;

            await new Promise((resolve, reject) => {

                sourceBuffer.addEventListener(
                    "updateend",
                    resolve,
                    { once: true }
                );

                try {
                    sourceBuffer.appendBuffer(value);
                } catch (error) {
                    reject(error);
                }
            });

            if (!started && sourceBuffer.buffered.length > 0) {
                started = true;
                audio.play().catch(console.error);
            }
        }

        const playbackFinished = new Promise(resolve => {
            audio.addEventListener("ended", resolve, {
                once: true
            });
        });

        mediaSource.endOfStream();

        if (started && !audio.ended) {
            await playbackFinished;
        }

    } finally {
        URL.revokeObjectURL(url);
    }
}