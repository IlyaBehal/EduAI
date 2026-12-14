import { api } from "./api.js";

import {
    renderAssignmentDetails
} from "./assignments.js";

import {
    submissionStatuses
} from "./dashboard.js";


export async function renderGlobalAssignments(
    container, user
) {

    container.innerHTML = `
        <div class="section-header">

            <div>

                <h1>Усі завдання</h1>

                <p class="muted">
                    Завдання з усіх ваших дисциплін
                </p>

            </div>

        </div>

        <div class="card global-filters">

            <input id="assignment-search"
                   placeholder="Пошук завдання...">

            <select id="discipline-filter">

                <option value="">
                    Усі дисципліни
                </option>

            </select>

        </div>

        <div id="global-assignments-list"
             class="assignments-list">

            Завантаження...

        </div>
    `;

    const list = container.querySelector(
        "#global-assignments-list"
    );

    const search = container.querySelector(
        "#assignment-search"
    );

    const filter = container.querySelector(
        "#discipline-filter"
    );


    try {

        const data = await api("/dashboard");

        if (!list.isConnected) return;


        const disciplines = new Map(

            data.assignments.map(assignment => [

                assignment.discipline_id,

                assignment.discipline_name
            ])
        );


        for (const [id, name] of disciplines) {

            const option = document.createElement("option");

            option.value = id;

            option.textContent = name;

            filter.appendChild(option);
        }


        function renderList() {

            list.innerHTML = "";

            const query = search.value
                .trim()
                .toLowerCase();


            const assignments = data.assignments.filter(
                assignment => {

                    const matchesSearch =
                        assignment.title
                            .toLowerCase()
                            .includes(query);

                    const matchesDiscipline =
                        !filter.value ||
                        String(assignment.discipline_id)
                            === filter.value;

                    return matchesSearch
                        && matchesDiscipline;
                }
            );


            if (!assignments.length) {

                list.textContent =
                    "Завдань не знайдено.";

                return;
            }


            for (const assignment of assignments) {

                const submissions =
                    data.submissions.filter(

                        submission =>
                            submission.assignment_id
                            === assignment.id
                    );


                const card = document.createElement("div");

                card.className = "card assignment-card";

                card.innerHTML = `
                    <div class="global-assignment-header">

                        <div>

                            <small class="discipline-label">
                            </small>

                            <h3></h3>

                        </div>

                        <span class="submission-status">
                        </span>

                    </div>

                    <p class="assignment-description"></p>

                    <div class="assignment-metrics">

                        <div>
                            <small>Максимальний бал</small>
                            <strong class="max-score"></strong>
                        </div>

                        <div>
                            <small>Запитань на захисті</small>
                            <strong class="question-count"></strong>
                        </div>

                    </div>

                    <button class="btn btn-primary">

                        Відкрити завдання →

                    </button>
                `;


                card.querySelector(".discipline-label")
                    .textContent = assignment.discipline_name;

                card.querySelector("h3")
                    .textContent = assignment.title;

                card.querySelector(".assignment-description")
                    .textContent = assignment.description;

                card.querySelector(".max-score")
                    .textContent = assignment.max_score;

                card.querySelector(".question-count")
                    .textContent = assignment.defense_questions;


                card.querySelector(".submission-status")
                    .textContent = user.role === "teacher"

                        ? `Здано робіт: ${submissions.length}`

                        : submissions.length

                            ? submissionStatuses[
                                submissions[0].status
                            ] || submissions[0].status

                            : "Не здано";


                card.querySelector("button")
                    .onclick = () => {

                        renderAssignmentDetails(

                            container,

                            user,

                            assignment.discipline_id,

                            assignment,

                            () => renderGlobalAssignments(
                                container, user
                            )
                        );
                    };


                list.appendChild(card);
            }
        }


        search.oninput = renderList;

        filter.onchange = renderList;

        renderList();

    } catch (error) {

        list.textContent = error.message;
    }
}