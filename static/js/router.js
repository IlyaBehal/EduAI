import { removeToken } from "./api.js";
import { renderDisciplines } from "./disciplines.js";

import { renderHome } from "./dashboard.js";

import {
    renderGlobalAssignments
} from "./globalAssignments.js";

import { renderGrades } from "./grades.js";

const roleNames = {
    student: "Студент",
    teacher: "Викладач",
    admin: "Адміністратор"
};


export function renderDashboard(container, user, onLogout) {

    const isTeacher = user.role === "teacher";

    const menu = [
        { id: "home", title: "Головна", icon: "⌂" },
        { id: "disciplines", title: "Мої дисципліни", icon: "▤" },
        { id: "assignments", title: "Завдання", icon: "☷" },
        {
            id: "grades",
            title: isTeacher ? "Оцінювання" : "Мої оцінки",
            icon: "▥"
        }
    ];

    container.innerHTML = `
        <div class="dashboard">

            <aside class="sidebar">

                <div class="sidebar-brand">
                    <div class="brand-logo">E</div>
                    <span>EduAI</span>
                </div>

                <p class="menu-label">НАВІГАЦІЯ</p>

                <nav class="sidebar-menu">

                    ${menu.map(item => `
                        <button class="nav-item"
                                data-page="${item.id}">

                            <span class="nav-icon">
                                ${item.icon}
                            </span>

                            ${item.title}

                        </button>
                    `).join("")}

                </nav>

                <div class="sidebar-bottom">

                    <div class="user-profile">
                        <div class="avatar" id="user-avatar"></div>

                        <div>
                            <div id="user-name"></div>
                            <small id="user-role"></small>
                        </div>
                    </div>

                    <button id="logout-btn"
                            class="logout-btn">
                        Вийти з акаунту
                    </button>

                </div>

            </aside>

            <main class="main-area">

                <header class="topbar">
                    <h3 id="page-title"></h3>
                </header>

                <section id="page-content"
                         class="page-content">
                </section>

            </main>

        </div>
    `;

    document.getElementById("user-name").textContent =
        user.full_name;

    document.getElementById("user-role").textContent =
        roleNames[user.role] || user.role;

    document.getElementById("user-avatar").textContent =
        user.full_name.charAt(0).toUpperCase();

    const content = document.getElementById("page-content");

    function navigate(page) {

        const item = menu.find(
            item => item.id === page
        );
    
        if (!item) return;
    
    
        document.getElementById("page-title")
            .textContent = item.title;
    
    
        document.querySelectorAll(".nav-item")
            .forEach(button => {
    
                button.classList.toggle(
    
                    "active",
    
                    button.dataset.page === page
                );
            });
    
    
        if (page === "home") {
    
            renderHome(content, user, navigate);
    
        } else if (page === "disciplines") {
    
            renderDisciplines(content, user);
    
        } else if (page === "assignments") {
    
            renderGlobalAssignments(content, user);
    
        } else if (page === "grades") {
    
            renderGrades(content, user);
        }
    }

    document.querySelectorAll(".nav-item")
        .forEach(button => {

            button.onclick = () => {
                navigate(button.dataset.page);
            };
        });

    document.getElementById("logout-btn").onclick = () => {
        removeToken();
        onLogout();
    };

    navigate("home");
}