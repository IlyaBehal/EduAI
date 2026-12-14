import { api, getToken } from "./api.js";


export async function renderMaterials(
    container, user, disciplineId
) {

    container.innerHTML = `
        <div class="section-header">

            <div>
                <h2>Навчальні матеріали</h2>
                <p class="muted">
                    Лекції та навчальні документи
                </p>
            </div>

            ${user.role === "teacher" ? `
                <button id="add-material"
                        class="btn btn-primary">
                    + Додати матеріал
                </button>
            ` : ""}

        </div>

        <div id="material-form"></div>

        <div id="materials-list"
             class="materials-list">
            Завантаження...
        </div>
    `;

    const list = container.querySelector("#materials-list");
    const addButton = container.querySelector("#add-material");

    if (addButton) {

        addButton.onclick = () => {
            renderUploadForm(
                container, user, disciplineId
            );
        };
    }

    try {

        const materials = await api(
            `/disciplines/${disciplineId}/materials`
        );

        list.innerHTML = "";

        if (!materials.length) {

            list.textContent =
                "Навчальних матеріалів поки немає.";

            return;
        }

        for (const material of materials) {

            const card = document.createElement("div");

            card.className = "card material-card";

            const isPdf = material.original_filename
                .toLowerCase().endsWith(".pdf");

            card.innerHTML = `
                <div class="file-icon ${isPdf ? "pdf" : "docx"}">
                    ${isPdf ? "PDF" : "DOCX"}
                </div>

                <div class="material-info">
                    <h3></h3>
                    <p class="muted"></p>
                    <small class="muted"></small>
                </div>

                <button class="btn btn-secondary">
                    ↓ Завантажити
                </button>

                <p class="error-message"></p>
            `;

            card.querySelector("h3").textContent =
                material.title;

            card.querySelector("p").textContent =
                material.original_filename;

            card.querySelector("small").textContent =
                new Date(material.created_at)
                    .toLocaleDateString("uk-UA");

            const button = card.querySelector("button");

            button.onclick = async () => {

                button.disabled = true;

                try {

                    await downloadMaterial(
                        disciplineId, material
                    );

                } catch (error) {

                    card.querySelector(".error-message")
                        .textContent = error.message;

                } finally {

                    button.disabled = false;
                }
            };

            list.appendChild(card);
        }

    } catch (error) {

        list.textContent = error.message;
    }
}

function renderUploadForm(
    container, user, disciplineId
) {

    const wrapper = container.querySelector("#material-form");

    wrapper.innerHTML = `
        <form class="card section-form">

            <h2>Новий навчальний матеріал</h2>

            <div class="form-group">

                <label>Назва матеріалу</label>

                <input name="title"
                       maxlength="255"
                       placeholder="Лекція 1. Вступ"
                       required>

            </div>

            <div class="form-group">

                <label>Навчальний документ</label>

                <input type="file"
                       name="file"
                       accept=".pdf,.docx"
                       required>

                <small class="muted">
                    PDF або DOCX, до 20 МБ
                </small>

            </div>

            <div class="material-notice">
                Після завантаження документ буде
                автоматично опрацьовано та додано
                до бази знань ШІ-асистента.
            </div>

            <p class="error-message"></p>

            <div class="upload-status" hidden>
                <div class="spinner"></div>
                <span>
                    Завантаження та індексація документа...
                </span>
            </div>

            <div class="button-row">

                <button class="btn btn-primary"
                        type="submit">
                    Завантажити
                </button>

                <button class="btn btn-secondary"
                        type="button"
                        id="cancel-upload">
                    Скасувати
                </button>

            </div>

        </form>
    `;

    const form = wrapper.querySelector("form");

    const cancelButton =
        form.querySelector("#cancel-upload");

    cancelButton.onclick = () => {
        wrapper.innerHTML = "";
    };

    form.onsubmit = async (event) => {

        event.preventDefault();

        const data = new FormData(form);
        const file = data.get("file");

        const errorElement =
            form.querySelector(".error-message");

        const status =
            form.querySelector(".upload-status");

        const button =
            form.querySelector("[type='submit']");

        errorElement.textContent = "";

        if (file.size > 20 * 1024 * 1024) {

            errorElement.textContent =
                "Максимальний розмір файлу — 20 МБ.";

            return;
        }

        button.disabled = true;
        cancelButton.disabled = true;
        status.hidden = false;

        try {

            await api(
                `/disciplines/${disciplineId}/materials`,
                {
                    method: "POST",
                    body: data
                }
            );

            if (form.isConnected) {

                await renderMaterials(
                    container, user, disciplineId
                );
            }

        } catch (error) {

            errorElement.textContent = error.message;

        } finally {

            button.disabled = false;
            cancelButton.disabled = false;
            status.hidden = true;
        }
    };
}

async function downloadMaterial(
    disciplineId, material
) {

    const token = getToken();

    const response = await fetch(
        `/disciplines/${disciplineId}/materials/${material.id}/download`,
        {
            headers: {
                Authorization: `Bearer ${token}`
            }
        }
    );

    if (!response.ok) {

        throw new Error(
            "Не вдалося завантажити документ"
        );
    }

    const blob = await response.blob();

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = material.original_filename;

    document.body.appendChild(link);

    link.click();

    link.remove();

    setTimeout(() => {
        URL.revokeObjectURL(url);
    }, 1000);
}