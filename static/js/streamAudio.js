export function createAudioPlayer(start = performance.now()) {

    const mediaSource = new MediaSource();
    const url = URL.createObjectURL(mediaSource);

    const audio = new Audio(url);

    let sourceBuffer = null;
    let queue = [];

    let finished = false;
    let started = false;
    let disposed = false;

    audio.addEventListener("playing", () => {

        console.log(
            `[TTS] Playback start: ${
                ((performance.now() - start) / 1000).toFixed(3)
            } s`
        );

    }, { once: true });


    function processQueue() {

        if (
            disposed ||
            !sourceBuffer ||
            sourceBuffer.updating ||
            mediaSource.readyState !== "open"
        ) {
            return;
        }

        if (queue.length > 0) {

            sourceBuffer.appendBuffer(queue.shift());

        } else if (finished) {

            mediaSource.endOfStream();
        }
    }


    mediaSource.addEventListener("sourceopen", () => {

        if (disposed) return;

        sourceBuffer = mediaSource.addSourceBuffer(
            "audio/mpeg"
        );

        sourceBuffer.addEventListener("updateend", () => {

            if (
                !started &&
                sourceBuffer.buffered.length > 0
            ) {

                started = true;

                audio.play().catch(error => {
                    console.warn("Audio playback:", error);
                });
            }

            processQueue();
        });

        processQueue();

    }, { once: true });


    function dispose() {

        if (disposed) return;

        disposed = true;
        queue = [];

        audio.pause();
        audio.removeAttribute("src");
        audio.load();

        URL.revokeObjectURL(url);
    }


    audio.addEventListener("ended", dispose);


    return {

        append(chunk) {

            if (disposed) return;

            queue.push(chunk);
            processQueue();
        },

        finish() {

            finished = true;
            processQueue();
        },

        stop() {

            dispose();
        },

        play() {

            return audio.play();
        }
    };
}

