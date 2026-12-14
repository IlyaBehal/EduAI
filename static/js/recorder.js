export async function startRecording() {

    const stream = await navigator.mediaDevices
        .getUserMedia({
            audio: true
        });

    let recorder;

    try {

        recorder = new MediaRecorder(stream, {
            mimeType: "audio/webm"
        });

    } catch (error) {

        stream.getTracks().forEach(track => track.stop());
        throw error;
    }

    const chunks = [];

    recorder.ondataavailable = event => {

        if (event.data.size > 0) {
            chunks.push(event.data);
        }
    };

    const result = new Promise((resolve, reject) => {

        recorder.onstop = () => {

            const blob = new Blob(chunks, {
                type: recorder.mimeType
            });

            stream.getTracks()
                .forEach(track => track.stop());

            resolve(blob);
        };

        recorder.onerror = event => {

            stream.getTracks()
                .forEach(track => track.stop());

            reject(event.error);
        };
    });

    recorder.start();

    return {

        stop() {

            if (recorder.state !== "inactive") {
                recorder.stop();
            }

            return result;
        }
    };
}