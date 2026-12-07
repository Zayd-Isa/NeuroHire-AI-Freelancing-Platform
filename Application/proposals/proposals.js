const API_BASE = "/api";
let currentUser = null;
const $ = id => document.getElementById(id);
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}
function formatMoney(value) {
    const amount = Number(value);
    return Number.isFinite(amount)
        ? `Rs. ${amount.toLocaleString("en-LK")}`
        : "Not specified";
}
function formatDate(value) {
    if (!value) return "Not specified";
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? escapeHTML(value)
        : date.toLocaleDateString();
}
function showMessage(id, message, error = false) {
    $(id).innerHTML = `
        <div class="empty-state ${error ? "error-state" : ""}">
            ${escapeHTML(message)}
        </div>`;
}
async function getCurrentUser() {
    const response = await fetch(`${API_BASE}/session`, {
        credentials: "same-origin"
    });

    if (!response.ok) {
        throw new Error("Please sign in again.");
    }

    return response.json();
}
async function fetchAPI(endpoint, options = {}) {
    const headers = { ...(options.headers || {}) };

    if (options.body) {
        headers["Content-Type"] = "application/json";
    }

    if (options.method && options.method !== "GET" && currentUser?.csrf) {
        headers["X-CSRF-Token"] = currentUser.csrf;
    }

    const response = await fetch(`${API_BASE}${endpoint}`, {
        credentials: "same-origin",
        ...options,
        headers
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data.error || "Unable to complete the request.");
    }

    return data;
}

function statusBadge(status) {
    const value = String(status || "Unknown");
    const cssClass = value.toLowerCase().replace(/[^a-z0-9-]/g, "-");

    return `<span class="status-badge status-${cssClass}">
        ${escapeHTML(value)}
    </span>`;
}


function setupWorkspaceTabs(role) {
    const freelancer = role === "Freelancer";
    const client = role === "Client";

    $("browse-projects").hidden = !freelancer;
    $("browse-tab").hidden = !freelancer;

    $("my-proposals").hidden = !freelancer;
    $("my-tab").hidden = !freelancer;

    $("received-proposals").hidden = !client;
    $("received-tab").hidden = !client;

    $("assignments").hidden = !(freelancer || client);
    $("assignments-tab").hidden = !(freelancer || client);
}
async function loadAvailableProjects() {
    try {
        const projects = await fetchAPI("/proposals/projects");

        if (!Array.isArray(projects) || projects.length === 0) {
            showMessage("projects-container", "No available projects found.");
            return;
        }

        $("projects-container").innerHTML = projects.map(project => `
            <article class="workspace-card">
                <div class="card-top">
                    ${statusBadge(project.ProjectStatus)}
                </div>

                <h3>${escapeHTML(project.Title)}</h3>
                <p>${escapeHTML(project.Description)}</p>

                <div class="detail-list">
                    <p><strong>Budget:</strong> ${formatMoney(project.Budget)}</p>
                    <p><strong>Scope:</strong> ${escapeHTML(project.Scope)}</p>
                    <p><strong>Duration:</strong> ${escapeHTML(project.DurationWeeks)} weeks</p>
                    <p><strong>Deadline:</strong> ${formatDate(project.DeadlineDate)}</p>
                </div>

                <button class="primary-button"
                    data-action="toggle-form"
                    data-id="${escapeHTML(project.ProjectID)}">
                    Submit Proposal
                </button>

                <form class="proposal-form"
                    data-project-id="${escapeHTML(project.ProjectID)}"
                    hidden>

                    <label>Cover Letter</label>
                    <textarea name="coverLetter" minlength="20" required></textarea>

                    <label>Bid Amount (Rs.)</label>
                    <input type="number" name="bidAmount"
                        min="0.01" step="0.01" required>

                    <label>Estimated Days</label>
                    <input type="number" name="estimatedDays"
                        min="1" step="1" required>

                    <button class="primary-button" type="submit">
                        Send Proposal
                    </button>

                    <p class="form-message" aria-live="polite"></p>
                </form>
            </article>
        `).join("");

    } catch (error) {
        showMessage("projects-container", error.message, true);
    }
}
async function loadMyProposals() {
    try {
        const proposals = await fetchAPI("/proposals/my");

        if (!Array.isArray(proposals) || proposals.length === 0) {
            showMessage("my-proposals-container",
                "You have not submitted any proposals yet.");
            return;
        }

        $("my-proposals-container").innerHTML = proposals.map(item => `
            <article class="workspace-card">
                <div class="card-top">
                    ${statusBadge(item.ProposalStatus)}
                </div>

                <h3>${escapeHTML(item.ProjectTitle)}</h3>
                <p>${escapeHTML(item.CoverLetter)}</p>

                <div class="detail-list">
                    <p><strong>Bid:</strong> ${formatMoney(item.BidAmount)}</p>
                    <p><strong>Estimated Days:</strong> ${escapeHTML(item.EstimatedDays)}</p>
                    <p><strong>Submitted:</strong> ${formatDate(item.SubmittedAt)}</p>
                </div>
            </article>
        `).join("");

    } catch (error) {
        showMessage("my-proposals-container", error.message, true);
    }
}
async function loadReceivedProposals() {
    try {
        const proposals = await fetchAPI("/proposals/received");

        if (!Array.isArray(proposals) || proposals.length === 0) {
            showMessage("received-proposals-container",
                "No proposals have been received yet.");
            return;
        }

        $("received-proposals-container").innerHTML = proposals.map(item => `
            <article class="workspace-card">
                <div class="card-top">
                    ${statusBadge(item.ProposalStatus)}
                </div>

                <h3>${escapeHTML(item.ProjectTitle)}</h3>

                <p><strong>Freelancer:</strong>
                    ${escapeHTML(item.FreelancerName)}
                </p>

                <p>${escapeHTML(item.CoverLetter)}</p>

                <div class="detail-list">
                    <p><strong>Bid:</strong> ${formatMoney(item.BidAmount)}</p>
                    <p><strong>Estimated Days:</strong> ${escapeHTML(item.EstimatedDays)}</p>
                    <p><strong>Submitted:</strong> ${formatDate(item.SubmittedAt)}</p>
                </div>

                ${item.ProposalStatus === "Pending" ? `
                    <div class="card-actions">
                        <button class="primary-button"
                            data-action="accept"
                            data-id="${escapeHTML(item.ProposalID)}">
                            Accept
                        </button>

                        <button class="danger-button"
                            data-action="reject"
                            data-id="${escapeHTML(item.ProposalID)}">
                            Reject
                        </button>
                    </div>
                ` : ""}
            </article>
        `).join("");

    } catch (error) {
        showMessage("received-proposals-container", error.message, true);
    }
}
async function loadAssignments() {
    try {
        const assignments = await fetchAPI("/assignments");

        if (!Array.isArray(assignments) || assignments.length === 0) {
            showMessage("assignments-container",
                "You do not have any project assignments yet.");
            return;
        }

        $("assignments-container").innerHTML = assignments.map(item => `
            <article class="workspace-card">
                <div class="card-top">
                    ${statusBadge(item.AssignmentStatus)}
                </div>

                <h3>${escapeHTML(item.ProjectTitle)}</h3>

                <div class="detail-list">
                    <p><strong>Client:</strong> ${escapeHTML(item.ClientName)}</p>
                    <p><strong>Freelancer:</strong> ${escapeHTML(item.FreelancerName)}</p>
                    <p><strong>Agreed Price:</strong> ${formatMoney(item.AgreedPrice)}</p>
                    <p><strong>Start:</strong> ${formatDate(item.StartDate)}</p>
                    <p><strong>Expected Completion:</strong> ${formatDate(item.ExpectedCompletionDate)}</p>
                    <p><strong>Actual Completion:</strong> ${formatDate(item.ActualCompletionDate)}</p>
                </div>
            </article>
        `).join("");

    } catch (error) {
        showMessage("assignments-container", error.message, true);
    }
}
async function submitProposal(form) {
    const formData = new FormData(form);
    const message = form.querySelector(".form-message");
    const button = form.querySelector('[type="submit"]');

    const payload = {
        projectId: Number(form.dataset.projectId),
        coverLetter: formData.get("coverLetter").trim(),
        bidAmount: Number(formData.get("bidAmount")),
        estimatedDays: Number(formData.get("estimatedDays"))
    };

    button.disabled = true;
    message.textContent = "Submitting...";

    try {
        await fetchAPI("/proposals", {
            method: "POST",
            body: JSON.stringify(payload)
        });

        message.textContent = "Proposal submitted successfully!";
        message.className = "form-message success-message";

        form.reset();

        await loadAvailableProjects();
        await loadMyProposals();

    } catch (error) {
        message.textContent = error.message;
        message.className = "form-message error-message";
    } finally {
        button.disabled = false;
    }
}
async function handleProposalAction(id, action) {
    const verb = action === "accept" ? "accept" : "reject";

    if (!confirm(`Are you sure you want to ${verb} this proposal?`)) {
        return;
    }

    try {
        await fetchAPI(`/proposals/${id}/${action}`, {
            method: "POST",
            body: JSON.stringify({})
        });

        alert(`Proposal ${verb}ed successfully.`);

        await loadReceivedProposals();
        await loadAssignments();

    } catch (error) {
        alert(error.message);
    }
}
document.addEventListener("click", async event => {
    const button = event.target.closest("[data-action]");
    if (!button) return;

    const action = button.dataset.action;
    const id = button.dataset.id;

    if (action === "toggle-form") {
        const form = button.closest(".workspace-card")
            .querySelector(".proposal-form");

        form.hidden = !form.hidden;
        button.textContent = form.hidden
            ? "Submit Proposal"
            : "Close Form";
    }

    if (action === "accept" || action === "reject") {
        button.disabled = true;
        await handleProposalAction(id, action);
        button.disabled = false;
    }
});

document.addEventListener("submit", async event => {
    if (!event.target.matches(".proposal-form")) return;

    event.preventDefault();
    await submitProposal(event.target);
});
async function initializeWorkspace() {
    try {
        currentUser = await getCurrentUser();

        console.log("Logged in as:", currentUser.name);
        console.log("Role:", currentUser.role);

        setupWorkspaceTabs(currentUser.role);

        if (currentUser.role === "Freelancer") {
            await loadAvailableProjects();
            await loadMyProposals();
        }

        if (currentUser.role === "Client") {
            await loadReceivedProposals();
        }

        if (currentUser.role === "Client" ||
            currentUser.role === "Freelancer") {
            await loadAssignments();
        }

    } catch (error) {
        console.error("Workspace initialization error:", error);

        document.querySelector(".proposal-workspace").innerHTML = `
            <div class="empty-state error-state">
                ${escapeHTML(error.message)}
                <p>Please sign in again.</p>
            </div>
        `;
    }
}

document.addEventListener("DOMContentLoaded", initializeWorkspace);

