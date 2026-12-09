const API_BASE = "/api";
let currentUser = null;
const $ = (id) => document.getElementById(id);

const $ = (id) => document.getElementById(id);

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
    })[character]);
}

function getValue(object, ...keys) {
    for (const key of keys) {
        if (object && object[key] !== undefined && object[key] !== null) {
            return object[key];
        }
    }
    return "";
}

function money(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return "Not specified";
    return new Intl.NumberFormat("en-LK", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 2
    }).format(number);
}


function formatDate(value) {
    if (!value) return "Not specified";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return escapeHTML(value);
    return date.toLocaleDateString();
    if (Number.isNaN(date.getTime())) return escapeHTML(value);
    return date.toLocaleDateString();
}

function showMessage(message, type = "info") {
    const element = $("message");
    element.textContent = message;
    element.className = `message ${type}`;
    element.hidden = false;

    if (type !== "error") {
        window.setTimeout(() => {
            element.hidden = true;
        }, 4500);
    }
}

function showEmpty(containerId, message) {
    $(containerId).innerHTML = `
        <div class="empty-card">
            <h3>Nothing to display yet</h3>
            <p>${escapeHTML(message)}</p>
        </div>
    `;

function showMessage(message, type = "info") {
    const element = $("message");
    element.textContent = message;
    element.className = `message ${type}`;
    element.hidden = false;

    if (type !== "error") {
        window.setTimeout(() => {
            element.hidden = true;
        }, 4500);
    }
}

function showEmpty(containerId, message) {
    $(containerId).innerHTML = `
        <div class="empty-card">
            <h3>Nothing to display yet</h3>
            <p>${escapeHTML(message)}</p>
        </div>
    `;
}


async function fetchAPI(endpoint, options = {}) {
    const headers = {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers || {})
    };
    const method = (options.method || "GET").toUpperCase();

    if (method !== "GET" && currentUser?.csrf) {
    const headers = {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers || {})
    };
    const method = (options.method || "GET").toUpperCase();

    if (method !== "GET" && currentUser?.csrf) {
        headers["X-CSRF-Token"] = currentUser.csrf;
    }

    const response = await fetch(`${API_BASE}${endpoint}`, {
        ...options,
        method,
        headers,
        credentials: "same-origin"
        method,
        headers,
        credentials: "same-origin"
    });

    const responseText = await response.text();
    let data = {};
    try {
        data = responseText ? JSON.parse(responseText) : {};
    } catch {
        data = { message: responseText };
    }
    const responseText = await response.text();
    let data = {};
    try {
        data = responseText ? JSON.parse(responseText) : {};
    } catch {
        data = { message: responseText };
    }

    if (!response.ok) {
        throw new Error(
            data.message || data.error || `Request failed (${response.status})`
        );
        throw new Error(
            data.message || data.error || `Request failed (${response.status})`
        );
    }
    return data;
}

function getArray(data, ...keys) {
    if (Array.isArray(data)) return data;
    for (const key of keys) {
        if (Array.isArray(data?.[key])) return data[key];
    }
    return [];
}

function statusClass(status) {
    const normalized = String(status || "Pending").toLowerCase();
    if (["accepted", "active", "completed"].includes(normalized)) return "status-success";
    if (["rejected", "cancelled", "withdrawn"].includes(normalized)) return "status-danger";
    return "status-pending";
}


function setupWorkspaceTabs(workspaceId) {
    const workspace = $(workspaceId);
    workspace.querySelectorAll(".tab").forEach((tab) => {
        tab.addEventListener("click", () => {
            workspace.querySelectorAll(".tab").forEach((button) => {
                button.classList.remove("active");
            });
            workspace.querySelectorAll(".workspace-section").forEach((section) => {
                section.hidden = true;
            });
            tab.classList.add("active");
            const target = $(tab.dataset.target);
            if (target) target.hidden = false;
        });
    });
}

function initializeRoleWorkspace() {
    const role = currentUser.role;
    $("userName").textContent = currentUser.name || "User";
    $("userRole").textContent = role;

    if (role === "Freelancer") {
        $("freelancerWorkspace").hidden = false;
        $("pageTitle").textContent = "Freelancer Workspace";
        $("pageDescription").textContent =
            "Discover projects, submit proposals and manage your assignments.";
        setupWorkspaceTabs("freelancerWorkspace");
        loadProjects();
        loadMyProposals();
        loadAssignments("freelancerAssignmentsList");
    } else if (role === "Client") {
        $("clientWorkspace").hidden = false;
        $("pageTitle").textContent = "Client Workspace";
        $("pageDescription").textContent =
            "Review freelancer proposals and manage your assignments.";
        setupWorkspaceTabs("clientWorkspace");
        loadReceivedProposals();
        loadAssignments("clientAssignmentsList");
    } else {
        throw new Error("Your account does not have access to this workspace.");
    }
}


async function loadProjects() {
    const container = $("projectsList");
    container.innerHTML = `<p class="loading">Loading available projects...</p>`;

function getArray(data, ...keys) {
    if (Array.isArray(data)) return data;
    for (const key of keys) {
        if (Array.isArray(data?.[key])) return data[key];
    }
    return [];
}

function statusClass(status) {
    const normalized = String(status || "Pending").toLowerCase();
    if (["accepted", "active", "completed"].includes(normalized)) return "status-success";
    if (["rejected", "cancelled", "withdrawn"].includes(normalized)) return "status-danger";
    return "status-pending";
}


function setupWorkspaceTabs(workspaceId) {
    const workspace = $(workspaceId);
    workspace.querySelectorAll(".tab").forEach((tab) => {
        tab.addEventListener("click", () => {
            workspace.querySelectorAll(".tab").forEach((button) => {
                button.classList.remove("active");
            });
            workspace.querySelectorAll(".workspace-section").forEach((section) => {
                section.hidden = true;
            });
            tab.classList.add("active");
            const target = $(tab.dataset.target);
            if (target) target.hidden = false;
        });
    });
}

function initializeRoleWorkspace() {
    const role = currentUser.role;
    $("userName").textContent = currentUser.name || "User";
    $("userRole").textContent = role;

    if (role === "Freelancer") {
        $("freelancerWorkspace").hidden = false;
        $("pageTitle").textContent = "Freelancer Workspace";
        $("pageDescription").textContent =
            "Discover projects, submit proposals and manage your assignments.";
        setupWorkspaceTabs("freelancerWorkspace");
        loadProjects();
        loadMyProposals();
        loadAssignments("freelancerAssignmentsList");
    } else if (role === "Client") {
        $("clientWorkspace").hidden = false;
        $("pageTitle").textContent = "Client Workspace";
        $("pageDescription").textContent =
            "Review freelancer proposals and manage your assignments.";
        setupWorkspaceTabs("clientWorkspace");
        loadReceivedProposals();
        loadAssignments("clientAssignmentsList");
    } else {
        throw new Error("Your account does not have access to this workspace.");
    }
}


async function loadProjects() {
    const container = $("projectsList");
    container.innerHTML = `<p class="loading">Loading available projects...</p>`;

    try {
        const data = await fetchAPI("/proposals/projects");
        const projects = getArray(data, "projects", "data");

        if (!projects.length) {
            showEmpty("projectsList", "There are currently no available projects.");
        const data = await fetchAPI("/proposals/projects");
        const projects = getArray(data, "projects", "data");

        if (!projects.length) {
            showEmpty("projectsList", "There are currently no available projects.");
            return;
        }

        container.innerHTML = projects.map((project) => {
            const id = getValue(project, "ProjectID", "projectId", "id");
            const title = getValue(project, "Title", "ProjectTitle", "title");
            const description = getValue(project, "Description", "description");
            const budget = getValue(project, "Budget", "budget");
            const duration = getValue(project, "DurationWeeks", "durationWeeks");
            const deadline = getValue(project, "DeadlineDate", "deadlineDate");

            return `
                <article class="project-card">
                    <div class="card-top">
                        <span class="status status-success">Open Project</span>
                    </div>
                    <h3>${escapeHTML(title || "Untitled Project")}</h3>
                    <p>${escapeHTML(description || "No description provided.")}</p>
                    <div class="details">
                        <span><strong>Budget:</strong> ${money(budget)}</span>
                        <span><strong>Duration:</strong>
                            ${duration ? `${escapeHTML(duration)} weeks` : "Not specified"}
                        </span>
                        <span><strong>Deadline:</strong> ${formatDate(deadline)}</span>
                    </div>
                    <button type="button"
                        class="primary-btn"
                        data-submit-project="${escapeHTML(id)}"
                        data-project-title="${escapeHTML(title)}">
                        Submit Proposal
        container.innerHTML = projects.map((project) => {
            const id = getValue(project, "ProjectID", "projectId", "id");
            const title = getValue(project, "Title", "ProjectTitle", "title");
            const description = getValue(project, "Description", "description");
            const budget = getValue(project, "Budget", "budget");
            const duration = getValue(project, "DurationWeeks", "durationWeeks");
            const deadline = getValue(project, "DeadlineDate", "deadlineDate");

            return `
                <article class="project-card">
                    <div class="card-top">
                        <span class="status status-success">Open Project</span>
                    </div>
                    <h3>${escapeHTML(title || "Untitled Project")}</h3>
                    <p>${escapeHTML(description || "No description provided.")}</p>
                    <div class="details">
                        <span><strong>Budget:</strong> ${money(budget)}</span>
                        <span><strong>Duration:</strong>
                            ${duration ? `${escapeHTML(duration)} weeks` : "Not specified"}
                        </span>
                        <span><strong>Deadline:</strong> ${formatDate(deadline)}</span>
                    </div>
                    <button type="button"
                        class="primary-btn"
                        data-submit-project="${escapeHTML(id)}"
                        data-project-title="${escapeHTML(title)}">
                        Submit Proposal
                    </button>
                </article>
            `;
        }).join("");
                </article>
            `;
        }).join("");
    } catch (error) {
        showEmpty("projectsList", error.message);
        showEmpty("projectsList", error.message);
    }
}


function openProposalModal(projectId, projectTitle) {
    $("proposalForm").reset();
    $("projectId").value = projectId;
    $("modalProjectTitle").textContent =
        `Proposal for ${projectTitle || "Project"}`;
    $("proposalModal").hidden = false;
    $("coverLetter").focus();
}

function closeProposalModal() {
    $("proposalModal").hidden = true;
}

async function submitProposal(event) {
    event.preventDefault();

    const projectId = Number($("projectId").value);
    const coverLetter = $("coverLetter").value.trim();
    const bidAmount = Number($("bidAmount").value);
    const estimatedDays = Number($("estimatedDays").value);

    if (!projectId || coverLetter.length < 20 ||
        !Number.isFinite(bidAmount) || bidAmount <= 0 ||
        !Number.isInteger(estimatedDays) || estimatedDays <= 0) {
        showMessage("Please enter valid proposal details.", "error");
        return;
    }


function openProposalModal(projectId, projectTitle) {
    $("proposalForm").reset();
    $("projectId").value = projectId;
    $("modalProjectTitle").textContent =
        `Proposal for ${projectTitle || "Project"}`;
    $("proposalModal").hidden = false;
    $("coverLetter").focus();
}

function closeProposalModal() {
    $("proposalModal").hidden = true;
}

async function submitProposal(event) {
    event.preventDefault();

    const projectId = Number($("projectId").value);
    const coverLetter = $("coverLetter").value.trim();
    const bidAmount = Number($("bidAmount").value);
    const estimatedDays = Number($("estimatedDays").value);

    if (!projectId || coverLetter.length < 20 ||
        !Number.isFinite(bidAmount) || bidAmount <= 0 ||
        !Number.isInteger(estimatedDays) || estimatedDays <= 0) {
        showMessage("Please enter valid proposal details.", "error");
        return;
    }

    const button = $("submitProposalBtn");
    button.disabled = true;
    button.textContent = "Submitting...";

    try {
        await fetchAPI("/proposals", {
            method: "POST",
            body: JSON.stringify({
                projectId,
                coverLetter,
                bidAmount,
                estimatedDays
            })
        });

        closeProposalModal();
        showMessage("Your proposal has been submitted successfully!", "success");
        await loadProjects();
        await loadMyProposals();
    const button = $("submitProposalBtn");
    button.disabled = true;
    button.textContent = "Submitting...";

    try {
        await fetchAPI("/proposals", {
            method: "POST",
            body: JSON.stringify({
                projectId,
                coverLetter,
                bidAmount,
                estimatedDays
            })
        });

        closeProposalModal();
        showMessage("Your proposal has been submitted successfully!", "success");
        await loadProjects();
        await loadMyProposals();
    } catch (error) {
        showMessage(error.message, "error");
    } finally {
        button.disabled = false;
        button.textContent = "Submit Proposal";
        showMessage(error.message, "error");
    } finally {
        button.disabled = false;
        button.textContent = "Submit Proposal";
    }
}


async function loadMyProposals() {
    const container = $("myProposalsList");
    container.innerHTML = `<p class="loading">Loading your proposals...</p>`;

    try {
        const data = await fetchAPI("/proposals/my");
        const proposals = getArray(data, "proposals", "data");

        if (!proposals.length) {
            showEmpty("myProposalsList", "You have not submitted any proposals yet.");


async function loadMyProposals() {
    const container = $("myProposalsList");
    container.innerHTML = `<p class="loading">Loading your proposals...</p>`;

    try {
        const data = await fetchAPI("/proposals/my");
        const proposals = getArray(data, "proposals", "data");

        if (!proposals.length) {
            showEmpty("myProposalsList", "You have not submitted any proposals yet.");
            return;
        }

        container.innerHTML = proposals.map((proposal) => {
            const title = getValue(proposal, "ProjectTitle", "Title", "projectTitle");
            const bid = getValue(proposal, "BidAmount", "bidAmount");
            const days = getValue(proposal, "EstimatedDays", "estimatedDays");
            const status = getValue(proposal, "ProposalStatus", "status") || "Pending";
            const date = getValue(proposal, "SubmittedAt", "submittedAt");
            const letter = getValue(proposal, "CoverLetter", "coverLetter");

            return `
                <article class="proposal-card">
                    <div class="card-top">
                        <span class="status ${statusClass(status)}">${escapeHTML(status)}</span>
                    </div>
                    <h3>${escapeHTML(title || "Project")}</h3>
                    <div class="details">
                        <span><strong>Your Bid:</strong> ${money(bid)}</span>
                        <span><strong>Estimated Days:</strong> ${escapeHTML(days || "Not specified")}</span>
                        <span><strong>Submitted:</strong> ${formatDate(date)}</span>
        container.innerHTML = proposals.map((proposal) => {
            const title = getValue(proposal, "ProjectTitle", "Title", "projectTitle");
            const bid = getValue(proposal, "BidAmount", "bidAmount");
            const days = getValue(proposal, "EstimatedDays", "estimatedDays");
            const status = getValue(proposal, "ProposalStatus", "status") || "Pending";
            const date = getValue(proposal, "SubmittedAt", "submittedAt");
            const letter = getValue(proposal, "CoverLetter", "coverLetter");

            return `
                <article class="proposal-card">
                    <div class="card-top">
                        <span class="status ${statusClass(status)}">${escapeHTML(status)}</span>
                    </div>
                    <h3>${escapeHTML(title || "Project")}</h3>
                    <div class="details">
                        <span><strong>Your Bid:</strong> ${money(bid)}</span>
                        <span><strong>Estimated Days:</strong> ${escapeHTML(days || "Not specified")}</span>
                        <span><strong>Submitted:</strong> ${formatDate(date)}</span>
                    </div>
                    <p>${escapeHTML(letter)}</p>
                </article>
            `;
        }).join("");
                    <p>${escapeHTML(letter)}</p>
                </article>
            `;
        }).join("");
    } catch (error) {
        showEmpty("myProposalsList", error.message);
        showEmpty("myProposalsList", error.message);
    }
}


async function loadReceivedProposals() {
    const container = $("receivedProposalsList");
    container.innerHTML = `<p class="loading">Loading received proposals...</p>`;



async function loadReceivedProposals() {
    const container = $("receivedProposalsList");
    container.innerHTML = `<p class="loading">Loading received proposals...</p>`;

    try {
        const data = await fetchAPI("/proposals/received");
        const proposals = getArray(data, "proposals", "data");

        if (!proposals.length) {
            showEmpty("receivedProposalsList", "You have not received any proposals yet.");
        const data = await fetchAPI("/proposals/received");
        const proposals = getArray(data, "proposals", "data");

        if (!proposals.length) {
            showEmpty("receivedProposalsList", "You have not received any proposals yet.");
            return;
        }

        container.innerHTML = proposals.map((proposal) => {
            const id = getValue(proposal, "ProposalID", "proposalId", "id");
            const title = getValue(proposal, "ProjectTitle", "Title", "projectTitle");
            const freelancer = getValue(
                proposal, "FreelancerName", "FullName", "freelancerName"
            );
            const bid = getValue(proposal, "BidAmount", "bidAmount");
            const days = getValue(proposal, "EstimatedDays", "estimatedDays");
            const status = getValue(proposal, "ProposalStatus", "status") || "Pending";
            const letter = getValue(proposal, "CoverLetter", "coverLetter");
            const canRespond = String(status).toLowerCase() === "pending";

            return `
                <article class="proposal-card">
                    <div class="card-top">
                        <span class="status ${statusClass(status)}">${escapeHTML(status)}</span>
                    </div>
                    <h3>${escapeHTML(title || "Project")}</h3>
                    <div class="details">
                        <span><strong>Freelancer:</strong> ${escapeHTML(freelancer || "Freelancer")}</span>
                        <span><strong>Bid:</strong> ${money(bid)}</span>
                        <span><strong>Estimated Days:</strong> ${escapeHTML(days || "Not specified")}</span>
                    </div>
                    <div class="cover-letter">
                        <strong>Cover Letter</strong>
                        <p>${escapeHTML(letter || "No cover letter provided.")}</p>
                    </div>
                    ${canRespond ? `
                        <div class="action-buttons">
                            <button class="accept-btn" data-accept="${escapeHTML(id)}">Accept</button>
                            <button class="reject-btn" data-reject="${escapeHTML(id)}">Reject</button>
                        </div>
                    ` : ""}
                </article>
            `;
        }).join("");
        container.innerHTML = proposals.map((proposal) => {
            const id = getValue(proposal, "ProposalID", "proposalId", "id");
            const title = getValue(proposal, "ProjectTitle", "Title", "projectTitle");
            const freelancer = getValue(
                proposal, "FreelancerName", "FullName", "freelancerName"
            );
            const bid = getValue(proposal, "BidAmount", "bidAmount");
            const days = getValue(proposal, "EstimatedDays", "estimatedDays");
            const status = getValue(proposal, "ProposalStatus", "status") || "Pending";
            const letter = getValue(proposal, "CoverLetter", "coverLetter");
            const canRespond = String(status).toLowerCase() === "pending";

            return `
                <article class="proposal-card">
                    <div class="card-top">
                        <span class="status ${statusClass(status)}">${escapeHTML(status)}</span>
                    </div>
                    <h3>${escapeHTML(title || "Project")}</h3>
                    <div class="details">
                        <span><strong>Freelancer:</strong> ${escapeHTML(freelancer || "Freelancer")}</span>
                        <span><strong>Bid:</strong> ${money(bid)}</span>
                        <span><strong>Estimated Days:</strong> ${escapeHTML(days || "Not specified")}</span>
                    </div>
                    <div class="cover-letter">
                        <strong>Cover Letter</strong>
                        <p>${escapeHTML(letter || "No cover letter provided.")}</p>
                    </div>
                    ${canRespond ? `
                        <div class="action-buttons">
                            <button class="accept-btn" data-accept="${escapeHTML(id)}">Accept</button>
                            <button class="reject-btn" data-reject="${escapeHTML(id)}">Reject</button>
                        </div>
                    ` : ""}
                </article>
            `;
        }).join("");
    } catch (error) {
        showEmpty("receivedProposalsList", error.message);
    }
}


async function respondToProposal(proposalId, action) {
    const actionText = action === "accept" ? "accept" : "reject";
    if (!confirm(`Are you sure you want to ${actionText} this proposal?`)) return;
        showEmpty("receivedProposalsList", error.message);
    }
}


async function respondToProposal(proposalId, action) {
    const actionText = action === "accept" ? "accept" : "reject";
    if (!confirm(`Are you sure you want to ${actionText} this proposal?`)) return;

    try {
        await fetchAPI(`/proposals/${encodeURIComponent(proposalId)}/${action}`, {
        await fetchAPI(`/proposals/${encodeURIComponent(proposalId)}/${action}`, {
            method: "POST",
            body: JSON.stringify({})
        });

        showMessage(
            action === "accept"
                ? "Proposal accepted. The assignment has been created."
                : "Proposal rejected successfully.",
            "success"
        );
        showMessage(
            action === "accept"
                ? "Proposal accepted. The assignment has been created."
                : "Proposal rejected successfully.",
            "success"
        );
        await loadReceivedProposals();
        await loadAssignments("clientAssignmentsList");
        await loadAssignments("clientAssignmentsList");
    } catch (error) {
        showMessage(error.message, "error");
        showMessage(error.message, "error");
    }
}


async function loadAssignments(containerId) {
    const container = $(containerId);
    container.innerHTML = `<p class="loading">Loading assignments...</p>`;

    try {
        const data = await fetchAPI("/assignments");
        const assignments = getArray(data, "assignments", "data");

        if (!assignments.length) {
            showEmpty(containerId, "There are no assignments to display yet.");
            return;
        }

        container.innerHTML = assignments.map((assignment) => {
            const title = getValue(assignment, "ProjectTitle", "Title", "projectTitle");
            const freelancer = getValue(assignment, "FreelancerName", "freelancerName");
            const client = getValue(assignment, "ClientName", "clientName");
            const price = getValue(assignment, "AgreedPrice", "agreedPrice");
            const status = getValue(assignment, "AssignmentStatus", "status") || "Active";
            const startDate = getValue(assignment, "StartDate", "startDate");
            const expectedDate = getValue(
                assignment, "ExpectedCompletionDate", "expectedCompletionDate"
            );

            return `
                <article class="assignment-card">
                    <div class="card-top">
                        <span class="status ${statusClass(status)}">${escapeHTML(status)}</span>
                    </div>
                    <h3>${escapeHTML(title || "Project Assignment")}</h3>
                    <div class="details">
                        ${currentUser.role === "Freelancer"
                            ? `<span><strong>Client:</strong> ${escapeHTML(client || "Client")}</span>`
                            : `<span><strong>Freelancer:</strong> ${escapeHTML(freelancer || "Freelancer")}</span>`}
                        <span><strong>Agreed Price:</strong> ${money(price)}</span>
                        <span><strong>Start Date:</strong> ${formatDate(startDate)}</span>
                        <span><strong>Expected Completion:</strong> ${formatDate(expectedDate)}</span>
                    </div>
                </article>
            `;
        }).join("");
    } catch (error) {
        showEmpty(containerId, error.message);
    }
}


async function logout() {
    try {
        await fetchAPI("/session", { method: "DELETE" });
    } catch (error) {
        console.error("Logout error:", error);
    }
    window.location.href = "../";
}




async function loadAssignments(containerId) {
    const container = $(containerId);
    container.innerHTML = `<p class="loading">Loading assignments...</p>`;

    try {
        const data = await fetchAPI("/assignments");
        const assignments = getArray(data, "assignments", "data");

        if (!assignments.length) {
            showEmpty(containerId, "There are no assignments to display yet.");
            return;
        }

        container.innerHTML = assignments.map((assignment) => {
            const title = getValue(assignment, "ProjectTitle", "Title", "projectTitle");
            const freelancer = getValue(assignment, "FreelancerName", "freelancerName");
            const client = getValue(assignment, "ClientName", "clientName");
            const price = getValue(assignment, "AgreedPrice", "agreedPrice");
            const status = getValue(assignment, "AssignmentStatus", "status") || "Active";
            const startDate = getValue(assignment, "StartDate", "startDate");
            const expectedDate = getValue(
                assignment, "ExpectedCompletionDate", "expectedCompletionDate"
            );

            return `
                <article class="assignment-card">
                    <div class="card-top">
                        <span class="status ${statusClass(status)}">${escapeHTML(status)}</span>
                    </div>
                    <h3>${escapeHTML(title || "Project Assignment")}</h3>
                    <div class="details">
                        ${currentUser.role === "Freelancer"
                            ? `<span><strong>Client:</strong> ${escapeHTML(client || "Client")}</span>`
                            : `<span><strong>Freelancer:</strong> ${escapeHTML(freelancer || "Freelancer")}</span>`}
                        <span><strong>Agreed Price:</strong> ${money(price)}</span>
                        <span><strong>Start Date:</strong> ${formatDate(startDate)}</span>
                        <span><strong>Expected Completion:</strong> ${formatDate(expectedDate)}</span>
                    </div>
                </article>
            `;
        }).join("");
    } catch (error) {
        showEmpty(containerId, error.message);
    }
}


async function logout() {
    try {
        await fetchAPI("/session", { method: "DELETE" });
    } catch (error) {
        console.error("Logout error:", error);
    }
    window.location.href = "../";
}


async function initializeWorkspace() {
    try {
        currentUser = await fetchAPI("/session");
        if (!currentUser || !currentUser.role) {
            throw new Error("Your session has expired. Please sign in again.");
        currentUser = await fetchAPI("/session");
        if (!currentUser || !currentUser.role) {
            throw new Error("Your session has expired. Please sign in again.");
        }
        initializeRoleWorkspace();
        initializeRoleWorkspace();
    } catch (error) {
        $("freelancerWorkspace").hidden = true;
        $("clientWorkspace").hidden = true;
        $("accessMessage").hidden = false;
        $("accessMessageText").textContent = error.message;
    }
}


document.addEventListener("DOMContentLoaded", () => {
    $("proposalForm").addEventListener("submit", submitProposal);
    $("closeModal").addEventListener("click", closeProposalModal);

    $("proposalModal").addEventListener("click", (event) => {
        if (event.target === $("proposalModal")) closeProposalModal();
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && !$("proposalModal").hidden) {
            closeProposalModal();
        }
    });

    $("projectsList").addEventListener("click", (event) => {
        const button = event.target.closest("[data-submit-project]");
        if (!button) return;
        openProposalModal(button.dataset.submitProject, button.dataset.projectTitle);
    });

    $("receivedProposalsList").addEventListener("click", (event) => {
        const acceptButton = event.target.closest("[data-accept]");
        const rejectButton = event.target.closest("[data-reject]");
        if (acceptButton) respondToProposal(acceptButton.dataset.accept, "accept");
        if (rejectButton) respondToProposal(rejectButton.dataset.reject, "reject");
    });

    $("refreshProjects").addEventListener("click", loadProjects);
    $("refreshMyProposals").addEventListener("click", loadMyProposals);
    $("refreshReceived").addEventListener("click", loadReceivedProposals);
    $("refreshFreelancerAssignments").addEventListener("click", () => {
        loadAssignments("freelancerAssignmentsList");
    });
    $("refreshClientAssignments").addEventListener("click", () => {
        loadAssignments("clientAssignmentsList");
    });
    $("logoutBtn").addEventListener("click", logout);

    initializeWorkspace();
});
        $("freelancerWorkspace").hidden = true;
        $("clientWorkspace").hidden = true;
        $("accessMessage").hidden = false;
        $("accessMessageText").textContent = error.message;
    }
}


document.addEventListener("DOMContentLoaded", () => {
    $("proposalForm").addEventListener("submit", submitProposal);
    $("closeModal").addEventListener("click", closeProposalModal);

    $("proposalModal").addEventListener("click", (event) => {
        if (event.target === $("proposalModal")) closeProposalModal();
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && !$("proposalModal").hidden) {
            closeProposalModal();
        }
    });

    $("projectsList").addEventListener("click", (event) => {
        const button = event.target.closest("[data-submit-project]");
        if (!button) return;
        openProposalModal(button.dataset.submitProject, button.dataset.projectTitle);
    });

    $("receivedProposalsList").addEventListener("click", (event) => {
        const acceptButton = event.target.closest("[data-accept]");
        const rejectButton = event.target.closest("[data-reject]");
        if (acceptButton) respondToProposal(acceptButton.dataset.accept, "accept");
        if (rejectButton) respondToProposal(rejectButton.dataset.reject, "reject");
    });

    $("refreshProjects").addEventListener("click", loadProjects);
    $("refreshMyProposals").addEventListener("click", loadMyProposals);
    $("refreshReceived").addEventListener("click", loadReceivedProposals);
    $("refreshFreelancerAssignments").addEventListener("click", () => {
        loadAssignments("freelancerAssignmentsList");
    });
    $("refreshClientAssignments").addEventListener("click", () => {
        loadAssignments("clientAssignmentsList");
    });
    $("logoutBtn").addEventListener("click", logout);

    initializeWorkspace();
});