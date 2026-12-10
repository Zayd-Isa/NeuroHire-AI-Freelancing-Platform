const state = {
  admin: null,
  transactions: [],
  admins: [],
  disputes: [],
  skills: [],
  assignments: [],
  lastReportColumns: [],
  lastReportRows: []
};

const globalBanner = document.getElementById("globalBanner");
const currentAdminBadge = document.getElementById("currentAdminBadge");

function showBanner(message, type = "info") {
  if (!globalBanner) return;
  globalBanner.textContent = message;
  globalBanner.className = `status-banner ${type}`;
  globalBanner.classList.remove("hidden");
}

function hideBanner() {
  if (!globalBanner) return;
  globalBanner.textContent = "";
  globalBanner.className = "status-banner hidden";
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatMoney(amount) {
  const num = Number(amount || 0);
  return `$${num.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

function statusBadge(statusText) {
  const s = String(statusText || "").toLowerCase();
  let cls = "badge-info";
  if (s.includes("open") || s.includes("pending") || s.includes("progress") || s.includes("investigation")) {
    cls = "badge-warn";
  } else if (s.includes("released") || s.includes("completed") || s.includes("resolved")) {
    cls = "badge-ok";
  } else if (s.includes("refund") || s.includes("closed")) {
    cls = "badge-err";
  }
  return `<span class="badge ${cls}">${escapeHtml(statusText || "—")}</span>`;
}

async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    credentials: "include",
    cache: "no-store",
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {})
    },
    ...options
  });

  if (res.status === 401) {
    window.location.replace("/Application/admin/login/index.html");
    throw new Error("Unauthorized");
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

/* Tab Navigation */
function initTabs() {
  const buttons = document.querySelectorAll(".tab-btn");
  const panels = document.querySelectorAll(".tab-panel");

  buttons.forEach((btn) => {
    btn.addEventListener("click", async () => {
      const targetTab = btn.dataset.tab;
      buttons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", String(active));
      });
      panels.forEach((p) => {
        p.classList.toggle("active", p.id === `tab-${targetTab}`);
      });

      hideBanner();
      if (targetTab === "disputes") await loadDisputes();
      if (targetTab === "skills") await loadSkills();
      if (targetTab === "users-jobs") await loadAssignments();
      if (targetTab === "analytics") await loadReport();
    });
  });
}

/* Session & Logout */
async function ensureSession() {
  const data = await apiFetch("/api/session");
  if (!data?.authenticated || !data?.admin) {
    window.location.replace("/Application/admin/login/index.html");
    return false;
  }
  state.admin = data.admin;
  currentAdminBadge.textContent = `${data.admin.fullName || data.admin.email} (${data.admin.role || "Admin"})`;
  return true;
}

document.getElementById("logoutBtn")?.addEventListener("click", async () => {
  await apiFetch("/api/admin/logout", { method: "POST" }).catch(() => {});
  window.location.replace("/Application/admin/login/index.html");
});

/* KPIs */
function updateKpis() {
  const grossTotal = state.transactions.reduce((sum, r) => sum + Number(r.grossAmount ?? r.GrossAmount ?? 0), 0);
  const feeTotal = state.transactions.reduce((sum, r) => sum + Number(r.platformFee ?? r.PlatformFee ?? 0), 0);
  const openDisputes = state.disputes.filter((d) =>
    String(d.status ?? d.Status ?? "").toLowerCase().includes("open")
  ).length;

  document.getElementById("kpiGross").textContent = formatMoney(grossTotal);
  document.getElementById("kpiFees").textContent = formatMoney(feeTotal);
  document.getElementById("kpiOpenDisputes").textContent = String(openDisputes);
  document.getElementById("kpiSkills").textContent = String(state.skills.length);
}

/* Transactions */
async function loadTransactions() {
  const tbody = document.getElementById("transactionsBody");
  try {
    const data = await apiFetch("/api/admin/transactions");
    state.transactions = Array.isArray(data.transactions) ? data.transactions : [];
    updateKpis();

    if (!state.transactions.length) {
      tbody.innerHTML = `<tr><td colspan="7" class="empty-cell">No transactions found.</td></tr>`;
      return;
    }

    tbody.innerHTML = state.transactions
      .map((row) => {
        const id = row.paymentId ?? row.PaymentID ?? "";
        const title = row.projectTitle ?? row.ProjectTitle ?? "";
        const client = row.clientName ?? row.ClientName ?? "";
        const freelancer = row.freelancerName ?? row.FreelancerName ?? "";
        const gross = row.grossAmount ?? row.GrossAmount ?? 0;
        const fee = row.platformFee ?? row.PlatformFee ?? 0;
        const status = row.status ?? row.Status ?? "";

        return `
          <tr>
            <td>#${escapeHtml(id)}</td>
            <td>${escapeHtml(title)}</td>
            <td>${escapeHtml(client)}</td>
            <td>${escapeHtml(freelancer)}</td>
            <td>${escapeHtml(formatMoney(gross))}</td>
            <td>${escapeHtml(formatMoney(fee))}</td>
            <td>${statusBadge(status)}</td>
          </tr>
        `;
      })
      .join("");
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7" class="empty-cell">${escapeHtml(err.message)}</td></tr>`;
  }
}

document.getElementById("refreshTransactionsBtn")?.addEventListener("click", loadTransactions);

/* Administrators */
async function loadAdmins() {
  const tbody = document.getElementById("adminsBody");
  try {
    const data = await apiFetch("/api/admin/admins");
    state.admins = Array.isArray(data.admins) ? data.admins : [];

    if (!state.admins.length) {
      tbody.innerHTML = `<tr><td colspan="4" class="empty-cell">No administrator accounts found.</td></tr>`;
      return;
    }

    tbody.innerHTML = state.admins
      .map((a) => {
        const id = a.adminId ?? a.AdminID ?? "";
        const name = a.fullName ?? a.FullName ?? "";
        const email = a.email ?? a.Email ?? "";
        const role = a.role ?? a.Role ?? "Administrator";

        return `
          <tr>
            <td>#${escapeHtml(id)}</td>
            <td>${escapeHtml(name)}</td>
            <td>${escapeHtml(email)}</td>
            <td><span class="badge badge-dark">${escapeHtml(role)}</span></td>
          </tr>
        `;
      })
      .join("");
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="4" class="empty-cell">${escapeHtml(err.message)}</td></tr>`;
  }
}

document.getElementById("refreshAdminsBtn")?.addEventListener("click", loadAdmins);

document.getElementById("createAdminForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  hideBanner();
  const btn = document.getElementById("createAdminBtn");
  const fullName = document.getElementById("newAdminName").value.trim();
  const email = document.getElementById("newAdminEmail").value.trim();
  const role = document.getElementById("newAdminRole").value;
  const password = document.getElementById("newAdminPassword").value;

  btn.disabled = true;
  try {
    await apiFetch("/api/admin/admins", {
      method: "POST",
      body: JSON.stringify({ fullName, email, role, password })
    });
    e.target.reset();
    showBanner(`Administrator account created for ${email}.`, "success");
    await loadAdmins();
  } catch (err) {
    showBanner(err.message, "error");
  } finally {
    btn.disabled = false;
  }
});

/* Disputes */
async function loadDisputes() {
  const tbody = document.getElementById("disputesBody");
  try {
    const data = await apiFetch("/api/admin/disputes");
    state.disputes = Array.isArray(data.disputes) ? data.disputes : [];
    updateKpis();

    if (!state.disputes.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty-cell">No disputes recorded.</td></tr>`;
      return;
    }

    tbody.innerHTML = state.disputes
      .map((d) => {
        const id = d.disputeId ?? d.DisputeID ?? "";
        const assignmentId = d.assignmentId ?? d.AssignmentID ?? "";
        const raisedBy = d.raisedBy ?? d.RaisedBy ?? "";
        const reason = d.reason ?? d.Reason ?? "";
        const notes = d.resolutionNotes ?? d.ResolutionNotes ?? "—";
        const status = d.status ?? d.Status ?? "Open";

        return `
          <tr class="clickable-row" data-dispute-id="${escapeHtml(id)}" data-dispute-status="${escapeHtml(status)}" data-dispute-notes="${escapeHtml(notes === "—" ? "" : notes)}">
            <td>#${escapeHtml(id)}</td>
            <td>#${escapeHtml(assignmentId)}</td>
            <td>${escapeHtml(raisedBy)}</td>
            <td>${escapeHtml(reason)}</td>
            <td>${escapeHtml(notes || "—")}</td>
            <td>${statusBadge(status)}</td>
          </tr>
        `;
      })
      .join("");

    tbody.querySelectorAll(".clickable-row").forEach((tr) => {
      tr.addEventListener("click", () => {
        document.getElementById("disputeIdInput").value = tr.dataset.disputeId || "";
        const sel = document.getElementById("disputeStatusSelect");
        if (tr.dataset.disputeStatus && [...sel.options].some((o) => o.value === tr.dataset.disputeStatus)) {
          sel.value = tr.dataset.disputeStatus;
        }
        document.getElementById("resolutionNotesInput").value = tr.dataset.disputeNotes || "";
      });
    });
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" class="empty-cell">${escapeHtml(err.message)}</td></tr>`;
  }
}

document.getElementById("refreshDisputesBtn")?.addEventListener("click", loadDisputes);

document.getElementById("resolveDisputeForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  hideBanner();
  const btn = document.getElementById("saveDisputeBtn");
  const disputeId = Number(document.getElementById("disputeIdInput").value);
  const status = document.getElementById("disputeStatusSelect").value;
  const resolutionNotes = document.getElementById("resolutionNotesInput").value.trim();

  btn.disabled = true;
  try {
    await apiFetch(`/api/admin/disputes/${disputeId}`, {
      method: "PATCH",
      body: JSON.stringify({ status, resolutionNotes })
    });
    showBanner(`Dispute #${disputeId} updated to "${status}".`, "success");
    await loadDisputes();
  } catch (err) {
    showBanner(err.message, "error");
  } finally {
    btn.disabled = false;
  }
});

/* AI Skills */
async function loadSkills() {
  const tbody = document.getElementById("skillsBody");
  try {
    const data = await apiFetch("/api/admin/skills");
    state.skills = Array.isArray(data.skills) ? data.skills : [];
    updateKpis();

    if (!state.skills.length) {
      tbody.innerHTML = `<tr><td colspan="4" class="empty-cell">No AI skills registered yet.</td></tr>`;
      return;
    }

    tbody.innerHTML = state.skills
      .map((s) => {
        const id = s.skillId ?? s.SkillID ?? s.id ?? "";
        const name = s.skillName ?? s.SkillName ?? "";
        const domain = s.domain ?? s.Domain ?? s.category ?? "";
        const listings = s.activeListings ?? s.ActiveListings ?? 0;

        return `
          <tr>
            <td>#${escapeHtml(id)}</td>
            <td>${escapeHtml(name)}</td>
            <td>${escapeHtml(domain)}</td>
            <td>${escapeHtml(listings)}</td>
          </tr>
        `;
      })
      .join("");
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="4" class="empty-cell">${escapeHtml(err.message)}</td></tr>`;
  }
}

document.getElementById("refreshSkillsBtn")?.addEventListener("click", loadSkills);

document.getElementById("addSkillForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  hideBanner();
  const btn = document.getElementById("addSkillBtn");
  const skillName = document.getElementById("skillNameInput").value.trim();
  const domain = document.getElementById("aiDomainSelect").value;

  if (!skillName) {
    showBanner("Skill Name is required.", "error");
    return;
  }

  btn.disabled = true;
  try {
    await apiFetch("/api/admin/skills", {
      method: "POST",
      body: JSON.stringify({ skillName, domain })
    });
    document.getElementById("skillNameInput").value = "";
    showBanner(`Added AI skill "${skillName}" under ${domain}.`, "success");
    await loadSkills();
  } catch (err) {
    showBanner(err.message, "error");
  } finally {
    btn.disabled = false;
  }
});

/* Assignments (Users & Jobs) */
function renderAssignments() {
  const tbody = document.getElementById("assignmentsBody");
  const query = (document.getElementById("assignmentFilterInput")?.value || "").trim().toLowerCase();

  const filtered = state.assignments.filter((item) => {
    if (!query) return true;
    const hay = [
      item.assignmentId ?? item.AssignmentID ?? "",
      item.projectTitle ?? item.ProjectTitle ?? "",
      item.clientName ?? item.ClientName ?? "",
      item.freelancerName ?? item.FreelancerName ?? "",
      item.status ?? item.Status ?? ""
    ]
      .join(" ")
      .toLowerCase();
    return hay.includes(query);
  });

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="6" class="empty-cell">No matching assignments found.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered
    .map((item) => {
      const id = item.assignmentId ?? item.AssignmentID ?? "";
      const title = item.projectTitle ?? item.ProjectTitle ?? "";
      const client = item.clientName ?? item.ClientName ?? "";
      const freelancer = item.freelancerName ?? item.FreelancerName ?? "";
      const budget = item.agreedBudget ?? item.AgreedBudget ?? 0;
      const status = item.status ?? item.Status ?? "In Progress";

      return `
        <tr>
          <td>#${escapeHtml(id)}</td>
          <td>${escapeHtml(title)}</td>
          <td>${escapeHtml(client)}</td>
          <td>${escapeHtml(freelancer)}</td>
          <td>${escapeHtml(formatMoney(budget))}</td>
          <td>${statusBadge(status)}</td>
        </tr>
      `;
    })
    .join("");
}

async function loadAssignments() {
  const tbody = document.getElementById("assignmentsBody");
  try {
    const data = await apiFetch("/api/admin/assignments");
    state.assignments = Array.isArray(data.assignments) ? data.assignments : [];
    renderAssignments();
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" class="empty-cell">${escapeHtml(err.message)}</td></tr>`;
  }
}

document.getElementById("assignmentFilterInput")?.addEventListener("input", renderAssignments);
document.getElementById("refreshAssignmentsBtn")?.addEventListener("click", loadAssignments);

/* Analytics & CSV Export */
async function loadReport() {
  const reportType = document.getElementById("reportTypeSelect")?.value || "revenue";
  const thead = document.getElementById("reportThead");
  const tbody = document.getElementById("reportTbody");
  const meta = document.getElementById("reportMeta");

  try {
    const data = await apiFetch(`/api/admin/reports?type=${encodeURIComponent(reportType)}`);
    const columns = Array.isArray(data.columns) ? data.columns : [];
    const rows = Array.isArray(data.rows) ? data.rows : [];

    state.lastReportColumns = columns;
    state.lastReportRows = rows;
    meta.textContent = data.summary || `Generated ${rows.length} row(s).`;

    if (!columns.length) {
      thead.innerHTML = "";
      tbody.innerHTML = `<tr><td class="empty-cell">No columns returned.</td></tr>`;
      return;
    }

    thead.innerHTML = `<tr>${columns.map((c) => `<th>${escapeHtml(c.label)}</th>`).join("")}</tr>`;

    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="${columns.length}" class="empty-cell">No report rows available.</td></tr>`;
      return;
    }

    tbody.innerHTML = rows
      .map(
        (r) =>
          `<tr>${columns
            .map((c) => `<td>${escapeHtml(r[c.key] ?? "—")}</td>`)
            .join("")}</tr>`
      )
      .join("");
  } catch (err) {
    meta.textContent = err.message;
    tbody.innerHTML = `<tr><td colspan="6" class="empty-cell">${escapeHtml(err.message)}</td></tr>`;
  }
}

document.getElementById("generateReportBtn")?.addEventListener("click", loadReport);
document.getElementById("reportTypeSelect")?.addEventListener("change", loadReport);

document.getElementById("exportCsvBtn")?.addEventListener("click", () => {
  if (!state.lastReportColumns.length || !state.lastReportRows.length) {
    showBanner("Generate a report with rows before exporting CSV.", "error");
    return;
  }

  const csvCell = (val) => {
    const str = String(val ?? "");
    return `"${str.replaceAll('"', '""')}"`;
  };

  const headerLine = state.lastReportColumns.map((c) => csvCell(c.label)).join(",");
  const dataLines = state.lastReportRows.map((row) =>
    state.lastReportColumns.map((c) => csvCell(row[c.key] ?? "")).join(",")
  );
  const csvContent = [headerLine, ...dataLines].join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const type = document.getElementById("reportTypeSelect")?.value || "report";
  link.href = url;
  link.download = `neurohire-${type}-report.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
});

/* Boot */
(async function boot() {
  initTabs();
  const ok = await ensureSession();
  if (!ok) return;
  await Promise.allSettled([loadTransactions(), loadAdmins(), loadDisputes(), loadSkills()]);
})();