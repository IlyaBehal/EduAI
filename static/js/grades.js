import { api } from "./api.js";

import { renderGrading } from "./grading.js";

import {
    renderAssignmentDetails
} from "./assignments.js";


const gradeStatuses = {

    pending: "Очікує перевірки",

    approved: "Підтверджено",

    overridden: "Скориговано",

    rejected: "Відхилено"
};


export async function renderGrades(container, user) {

    const isTeacher = user.role === "teacher";

    container.innerHTML = `
        <div class="section-header">

            <div>

                <h1>
                    ${isTeacher
                        ? "Оцінювання"
                        : "Мої оцінки"}
                </h1>

                <p class="muted">
                    Результати захисту навчальних робіт
                </p>

            </div>

        </div>

        <div id="grades-content">
            Завантаження...
        </div>
    `;

    const content =
        container.querySelector("#grades-content");


    try {

        const data = await api("/dashboard");

        if (!content.isConnected) return;

        const stats = data.statistics;


        content.innerHTML = `
            <div class="statistics-grid grade-statistics">

                <div class="card statistic-card">

                    <span class="muted">
                        Середній результат
                    </span>

                    <strong>
                        ${stats.average_score === null
                            ? "—"
                            : `${stats.average_score}%`}
                    </strong>

                </div>

                <div class="card statistic-card">

                    <span class="muted">
                        Оцінено робіт
                    </span>

                    <strong>${stats.graded}</strong>

                </div>

                <div class="card statistic-card">

                    <span class="muted">
                        Очікують перевірки
                    </span>

                    <strong>${stats.pending_review}</strong>

                </div>

            </div>

            <div class="card global-filters">

                <select id="grade-discipline-filter">

                    <option value="">
                        Усі дисципліни
                    </option>

                </select>

                <select id="grade-status-filter">

                    <option value="">Усі результати</option>

                    <option value="pending_review">
                        Очікують перевірки
                    </option>

                    <option value="graded">
                        Оцінені
                    </option>

                </select>

            </div>

            <div class="card grades-table-wrapper">

                <table class="grades-table">

                    <thead>

                        <tr>

                            ${isTeacher
                                ? "<th>Студент</th>"
                                : ""}

                            <th>Завдання</th>

                            <th>Оцінка ШІ</th>

                            <th>Остаточна</th>

                            <th>Статус</th>

                            <th></th>

                        </tr>

                    </thead>

                    <tbody id="grades-list"></tbody>

                </table>

            </div>
        `;


        const list =
            content.querySelector("#grades-list");

        const disciplineFilter = content.querySelector(
            "#grade-discipline-filter"
        );

        const statusFilter = content.querySelector(
            "#grade-status-filter"
        );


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

            disciplineFilter.appendChild(option);
        }


        function renderList() {

            list.innerHTML = "";


            const submissions = data.submissions.filter(
                submission => {

                    const completed =
                        submission.status === "pending_review"
                        || submission.status === "graded";

                    const matchesDiscipline =
                        !disciplineFilter.value ||
                        String(submission.discipline_id)
                            === disciplineFilter.value;

                    const matchesStatus =
                        !statusFilter.value ||
                        submission.status === statusFilter.value;

                    return completed
                        && matchesDiscipline
                        && matchesStatus;
                }
            );


            if (!submissions.length) {

                const row = document.createElement("tr");

                const cell = document.createElement("td");

                cell.colSpan = isTeacher ? 6 : 5;

                cell.textContent =
                    "Результатів оцінювання поки немає.";

                row.appendChild(cell);

                list.appendChild(row);

                return;
            }


            for (const submission of submissions) {

                const grade = submission.grade;

                const row = document.createElement("tr");


                row.innerHTML = `
                    ${isTeacher
                        ? '<td class="grade-student"></td>'
                        : ""}

                    <td>

                        <strong class="grade-title"></strong>

                        <p class="muted grade-discipline"></p>

                    </td>

                    <td class="grade-ai"></td>

                    <td class="grade-final"></td>

                    <td class="grade-status"></td>

                    <td>

                        <button class="btn btn-secondary">

                            ${isTeacher
                                ? "Перевірити"
                                : "Деталі"}

                        </button>

                    </td>
                `;


                if (isTeacher) {

                    row.querySelector(".grade-student")
                        .textContent =
                            submission.student_name;
                }


                row.querySelector(".grade-title")
                    .textContent =
                        submission.assignment_title;


                row.querySelector(".grade-discipline")
                    .textContent =
                        submission.discipline_name;


                row.querySelector(".grade-ai")
                    .textContent = grade

                        ? `${grade.ai_score} / ${grade.max_score}`

                        : "—";


                row.querySelector(".grade-final")
                    .textContent = grade?.final_score != null

                        ? `${grade.final_score} / ${grade.max_score}`

                        : "—";


                row.querySelector(".grade-status")
                    .textContent = grade

                        ? gradeStatuses[grade.status]
                            || grade.status

                        : "Очікує оцінювання";


                row.querySelector("button")
                    .onclick = () => {

                        const assignment =
                            data.assignments.find(

                                item => item.id
                                    === submission.assignment_id
                            );

                        if (!assignment) return;


                        const onBack = () => {

                            renderGrades(container, user);
                        };


                        if (isTeacher) {

                            renderGrading(

                                container,

                                assignment,

                                submission,

                                submission.student_name,

                                onBack
                            );

                        } else {

                            renderAssignmentDetails(

                                container,

                                user,

                                assignment.discipline_id,

                                assignment,

                                onBack
                            );
                        }
                    };


                list.appendChild(row);
            }
        }


        disciplineFilter.onchange = renderList;

        statusFilter.onchange = renderList;

        renderList();

    } catch (error) {

        content.textContent = error.message;
    }
}