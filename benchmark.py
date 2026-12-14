import asyncio
import time
import json
import websockets
import statistics

from app.core.clients import client
from app.core.config import (
    LLM_MODEL,
    TTS_MODEL,
    TTS_OUTPUT_FORMAT,
    ELEVENLABS_VOICE_ID,
    ELEVENLABS_API_KEY
)

QUESTION = (
    "Поясни принцип роботи реляційних баз даних "
    "у 150 словах."
)

URI = (
    "wss://api.elevenlabs.io/v1/text-to-speech/"
    f"{ELEVENLABS_VOICE_ID}/stream-input"
    f"?model_id={TTS_MODEL}"
    f"&output_format={TTS_OUTPUT_FORMAT}"
)


async def benchmark(mode):
    start = time.perf_counter()

    metrics = {}
    answer = ""

    async with websockets.connect(URI) as ws:

        await ws.send(json.dumps({
            "text": " ",
            "xi_api_key": ELEVENLABS_API_KEY,
            "generation_config": {
                "chunk_length_schedule": [50, 120, 160, 290]
            }
        }))

        async def generate_text():
            nonlocal answer

            buffer = ""
            llm_start = time.perf_counter()

            stream = await client.responses.create(
                model=LLM_MODEL,
                instructions=(
                    "Ти навчальний асистент. "
                    "Відповідай українською мовою."
                ),
                input=QUESTION,
                max_output_tokens=500,
                stream=True
            )

            async for event in stream:
                if event.type != "response.output_text.delta":
                    continue

                if not event.delta:
                    continue

                if "ttft" not in metrics:
                    metrics["ttft"] = (
                        time.perf_counter() - llm_start
                    )

                answer += event.delta

                if mode == "async":
                    buffer += event.delta

                    if buffer.endswith(
                        (" ", "\n", ".", "!", "?", ",")
                    ):
                        await ws.send(json.dumps({
                            "text": buffer
                        }))
                        buffer = ""

            metrics["llm_total"] = (
                time.perf_counter() - llm_start
            )

            if mode == "sequential":
                await ws.send(json.dumps({
                    "text": answer + " "
                }))
            elif buffer:
                await ws.send(json.dumps({
                    "text": buffer + " "
                }))

            await ws.send(json.dumps({"text": ""}))

        async def receive_audio():
            while True:
                data = json.loads(await ws.recv())

                if data.get("audio"):
                    if "first_audio" not in metrics:
                        metrics["first_audio"] = (
                            time.perf_counter() - start
                        )

                if data.get("isFinal") or data.get("is_final"):
                    break

        await asyncio.wait_for(
            asyncio.gather(
                generate_text(),
                receive_audio()
            ),
            timeout=120
        )

        metrics["total"] = time.perf_counter() - start

    if "first_audio" not in metrics:
        raise RuntimeError("Аудіодані не отримано")

    metrics["characters"] = len(answer)

    print(f"\n[{mode.upper()}]")

    for key, value in metrics.items():
        print(f"{key}: {value:.3f}")

    return metrics


async def main():
    results = {
        "sequential": [],
        "async": []
    }

    for i in range(5):
        print(f"\n===== TEST {i + 1} =====")

        modes = (
            ["sequential", "async"]
            if i % 2 == 0
            else ["async", "sequential"]
        )

        for mode in modes:
            result = await benchmark(mode)
            results[mode].append(result)
            await asyncio.sleep(2)

    print("\n===== AVERAGE RESULTS =====")

    for mode, runs in results.items():
        print(f"\n{mode.upper()}")

        for key in runs[0]:
            average = statistics.mean(
                run[key] for run in runs
            )
            print(f"{key}: {average:.3f}")

    for key in ["first_audio", "total"]:
        sequential = statistics.mean(
            r[key] for r in results["sequential"]
        )

        concurrent = statistics.mean(
            r[key] for r in results["async"]
        )

        improvement = (
            (sequential - concurrent) / sequential
        ) * 100

        print(f"\n{key} improvement: {improvement:.2f}%")


if __name__ == "__main__":
    asyncio.run(main())