import { transcribeAudio, speakText } from "./audio.js";


export async function defenseRequest(path, token, body) {

    const response = await fetch(`/defense/${path}`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
        },
        body: body ? JSON.stringify(body) : undefined
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            typeof data.detail === "string"
                ? data.detail
                : "Помилка захисту"
        );
    }

    return data;
}


export async function startDefense(submissionId, token) {

    return await defenseRequest(
        `start/${submissionId}`,
        token
    );
}


export async function firstQuestion(sessionId, token) {

    const message = await defenseRequest(
        `${sessionId}/question`,
        token
    );

    await speakText(message.content, token);

    return message;
}


export async function answerDefense(sessionId, content, token) {

    const result = await defenseRequest(
        `${sessionId}/answer`,
        token,
        { content }
    );

    if (result.status === "completed") {

        const grade = await defenseRequest(
            `${sessionId}/evaluate`,
            token
        );

        return {
            status: "completed",
            grade: grade
        };
    }

    await speakText(result.question, token);

    return result;
}


export async function answerByVoice(sessionId, audioBlob, token) {

    const content = await transcribeAudio(audioBlob, token);

    return await answerDefense(
        sessionId,
        content,
        token
    );
}