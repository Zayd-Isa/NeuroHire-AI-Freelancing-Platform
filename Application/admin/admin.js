"use strict";

const $ = (id) => document.getElementById(id);

const money = (value) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    Number(value || 0),
  );

const formatDate = (value) => {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString(undefined, { dateStyle: "medium" });
};

let session = null;
let activeTab = "overview";
let currentDisputeId = null;

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = String(text);
  if (className) node.className = className;
  return node;
}

function statusBadge(text) {
  const lower = String(text || "").toLowerCase();
  let variant = "badge";
  if (["resolved", "completed", "released", "available", "accepted"].includes(lower)) {
    variant = "badge badge-ok";
  } else if (["open", "under investigation", "pending", "in progress", "busy"].includes(lower)) {
    variant = "badge badge-warn";
  } else if (["dismissed", "cancelled", "unavailable", "rejected"].includes(lower)) {
    variant = "badge badge-danger";
  }
  return el("span", text || "-", variant);
}

function showBanner(message, type = "success") {
  const banner = $("status-banner");
  banner.textContent = message;
  banner.className = `alert ${type === "error" ? "alert-error" : "alert-success"}`;
  banner.hidden = false;
}

function clearBanner() {
  const banner = $("status-banner");
  banner.hidden = true;
  banner.textContent = "";
}

function emptyRow(tbody, colSpan, message) {
  const tr = document.createElement("tr");
  const td = el("td", message, "empty-cell");
  td.colSpan = colSpan;
  tr.append(td);
  tbody.replaceChildren(tr);
}

async function api(url, options = {}) {
  const response = await fetch(`/api${url}`, {
    credentials: "same-origin",
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(session?.csrf ? { "X-CSRF-Token": session.csrf } : {}),
      ...options.headers,
    },
  });

  if (response.status === 401) {
    window.location.replace("login/index.html");
    throw new Error("Session expired.");
  }

  const body =
    response.status === 204 ? null : await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(body?.error || "Request failed.");
  }
  return body;
}

function renderOverview(data) {
  const m = data.metrics || {};
  const cards = [
    ["Freelancers", m.TotalFreelancers ?? 0, `${m.AvailableFreelancers ?? 0} available`],
    ["Clients", m.TotalClients ?? 0, `${m.TotalAdmins ?? 0} admin accounts`],
    ["Categories & Skills", `${m.TotalCategories ?? 0} / ${m.TotalSkills ?? 0}`, `${m.TotalServices ?? 0} AI services`],
    ["Projects", m.TotalProjects ?? 0, `${m.OpenProjects ?? 0} open · ${m.InProgressProjects ?? 0} active`],
    ["Active Disputes", m.ActiveDisputes ?? 0, `${m.ResolvedDisputes ?? 0} resolved`],
    ["Released Revenue", money(m.ReleasedGrossVolume), `Commission: ${money(m.RecognizedCommission)}`],
    ["Escrow / Open Volume", money(m.EscrowAndOpenVolume), `${m.PendingProposals ?? 0} pending proposals`],
  ];

  const kpiNodes = cards.map(([label, value, sub]) => {
    const card = el("article", null, "kpi-card");
    card.append(
      el("p", label, "kpi-label"),
      el("p", value, "kpi-value"),
      el("p", sub, "kpi-sub"),
    );
    return card;
  });
  $("overview-kpis").replaceChildren(...kpiNodes);

  const tbody = $("overview-disputes-body");
  if (!data.recentDisputes?.length) {
    emptyRow(tbody, 6, "No disputes recorded.");
    return;
  }

  tbody.replaceChildren(
    ...data.recentDisputes.map((d) => {
      const tr = document.createElement("tr");
      const statusTd = document.createElement("td");
      statusTd.append(statusBadge(d.DisputeStatus));
      tr.append(
        el("td", `#${d.DisputeID}`),
        el("td", d.ProjectTitle),
        el("td", d.RaisedByType),
        el("td", d.Reason),
        statusTd,
        el("td", formatDate(d.CreatedAt)),
      );
      return tr;
    }),
  );
}

function renderUsers(data) {
  const allowAdminCreate =
    !session.adminRole ||
    ["Administrator", "Platform Manager"].includes(session.adminRole);
  $("create-admin-section").hidden = !allowAdminCreate;

  const fBody = $("users-freelancers-body");
  if (!data.freelancers?.length) {
    emptyRow(fBody, 9, "No freelancers found.");
  } else {
    fBody.replaceChildren(
      ...data.freelancers.map((f) => {
        const tr = document.createElement("tr");
        const controlTd = document.createElement("td");
        const wrap = el("div", null, "inline-controls");
        const select = document.createElement("select");
        ["Available", "Busy", "Unavailable"].forEach((state) => {
          const opt = el("option", state);
          opt.value = state;
          select.append(opt);
        });
        select.value = f.Availability;

        const saveBtn = el("button", "Update", "btn btn-secondary btn-sm");
        saveBtn.type = "button";
        saveBtn.addEventListener("click", async () => {
          saveBtn.disabled = true;
          try {
            await api(`/admin/users/freelancers/${f.FreelancerID}/availability`, {
              method: "PATCH",
              body: JSON.stringify({ availability: select.value }),
            });
            showBanner(`Updated ${f.FullName} availability to ${select.value}.`);
            await loadTab("users");
          } catch (err) {
            showBanner(err.message, "error");
          } finally {
            saveBtn.disabled = false;
          }
        });
        wrap.append(select, saveBtn);
        controlTd.append(wrap);

        tr.append(
          el("td", f.FreelancerID),
          el("td", f.FullName),
          el("td", f.Email),
          el("td", f.Title),
          el("td", f.Country),
          el("td", money(f.HourlyRate)),
          el("td", Number(f.AverageRating).toFixed(2)),
          el("td", money(f.TotalEarnings)),
          controlTd,
        );
        return tr;
      }),
    );
  }

  const cBody = $("users-clients-body");
  if (!data.clients?.length) {
    emptyRow(cBody, 9, "No clients found.");
  } else {
    cBody.replaceChildren(
      ...data.clients.map((c) => {
        const tr = document.createElement("tr");
        tr.append(
          el("td", c.ClientID),
          el("td", c.FullName),
          el("td", c.Email),
          el("td", c.CompanyName || "-"),
          el("td", c.Industry || "-"),
          el("td", c.Country),
          el("td", c.ProjectCount),
          el("td", money(c.TotalSpent)),
          el("td", Number(c.ClientRating).toFixed(2)),
        );
        return tr;
      }),
    );
  }

  const aBody = $("users-admins-body");
  if (!data.admins?.length) {
    emptyRow(aBody, 5, "No admin users found.");
  } else {
    aBody.replaceChildren(
      ...data.admins.map((a) => {
        const tr = document.createElement("tr");
        const roleTd = document.createElement("td");
        roleTd.append(statusBadge(a.Role));
        tr.append(
          el("td", a.AdminID),
          el("td", a.FullName),
          el("td", a.Email),
          roleTd,
          el("td", formatDate(a.CreatedAt)),
        );
        return tr;
      }),
    );
  }
}

function resetCategoryForm() {
  $("category-id").value = "";
  $("category-name").value = "";
  $("category-desc").value = "";
  $("category-form-title").textContent = "Add Skill Category";
  $("category-cancel-btn").hidden = true;
}

function resetSkillForm() {
  $("skill-id").value = "";
  $("skill-name").value = "";
  $("skill-desc").value = "";
  $("skill-form-title").textContent = "Add AI Skill";
  $("skill-cancel-btn").hidden = true;
}

function renderCategories(data) {
  const select = $("skill-category-select");
  const prevCat = select.value;
  select.replaceChildren(
    ...(data.categories || []).map((c) => {
      const opt = el("option", c.CategoryName);
      opt.value = c.CategoryID;
      return opt;
    }),
  );
  if (prevCat && [...select.options].some((o) => o.value === prevCat)) {
    select.value = prevCat;
  }

  const catBody = $("categories-body");
  if (!data.categories?.length) {
    emptyRow(catBody, 4, "No skill categories found.");
  } else {
    catBody.replaceChildren(
      ...data.categories.map((c) => {
        const tr = document.createElement("tr");
        const actTd = document.createElement("td");
        const editBtn = el("button", "Edit", "btn btn-secondary btn-sm");
        editBtn.type = "button";
        editBtn.addEventListener("click", () => {
          $("category-id").value = c.CategoryID;
          $("category-name").value = c.CategoryName;
          $("category-desc").value = c.CategoryDescription || "";
          $("category-form-title").textContent = `Edit Category #${c.CategoryID}`;
          $("category-cancel-btn").hidden = false;
        });
        actTd.append(editBtn);

        tr.append(
          el("td", c.CategoryID),
          el("td", c.CategoryName),
          el("td", c.CategoryDescription || "-"),
          actTd,
        );
        return tr;
      }),
    );
  }

  const skillBody = $("skills-body");
  if (!data.skills?.length) {
    emptyRow(skillBody, 5, "No AI skills found.");
  } else {
    skillBody.replaceChildren(
      ...data.skills.map((s) => {
        const tr = document.createElement("tr");
        const actTd = document.createElement("td");
        const editBtn = el("button", "Edit", "btn btn-secondary btn-sm");
        editBtn.type = "button";
        editBtn.addEventListener("click", () => {
          $("skill-id").value = s.SkillID;
          $("skill-category-select").value = s.CategoryID;
          $("skill-name").value = s.SkillName;
          $("skill-desc").value = s.SkillDescription || "";
          $("skill-form-title").textContent = `Edit Skill #${s.SkillID}`;
          $("skill-cancel-btn").hidden = false;
        });
        actTd.append(editBtn);

        tr.append(
          el("td", s.SkillID),
          el("td", s.SkillName),
          el("td", s.CategoryName),
          el("td", s.SkillDescription || "-"),
          actTd,
        );
        return tr;
      }),
    );
  }
}

function renderProjects(data) {
  const pBody = $("projects-body");
  if (!data.projects?.length) {
    emptyRow(pBody, 8, "No projects found.");
  } else {
    pBody.replaceChildren(
      ...data.projects.map((p) => {
        const tr = document.createElement("tr");
        const statusTd = document.createElement("td");
        const wrap = el("div", null, "inline-controls");
        const select = document.createElement("select");
        ["Open", "Assigned", "In Progress", "Completed", "Cancelled"].forEach(
          (status) => {
            const opt = el("option", status);
            opt.value = status;
            select.append(opt);
          },
        );
        select.value = p.ProjectStatus;

        const saveBtn = el("button", "Save", "btn btn-secondary btn-sm");
        saveBtn.type = "button";
        saveBtn.addEventListener("click", async () => {
          saveBtn.disabled = true;
          try {
            await api(`/admin/projects/${p.ProjectID}/status`, {
              method: "PATCH",
              body: JSON.stringify({ status: select.value }),
            });
            showBanner(`Project #${p.ProjectID} marked ${select.value}.`);
            await loadTab("projects");
          } catch (err) {
            showBanner(err.message, "error");
          } finally {
            saveBtn.disabled = false;
          }
        });
        wrap.append(select, saveBtn);
        statusTd.append(wrap);

        tr.append(
          el("td", p.ProjectID),
          el("td", p.ProjectTitle),
          el("td", p.ClientName),
          el("td", money(p.Budget)),
          el("td", p.ProposalCount),
          el("td", p.AssignedFreelancer || "-"),
          el("td", money(p.GrossPaid)),
          statusTd,
        );
        return tr;
      }),
    );
  }

  const propBody = $("proposals-body");
  if (!data.proposals?.length) {
    emptyRow(propBody, 8, "No proposals found.");
  } else {
    propBody.replaceChildren(
      ...data.proposals.map((pr) => {
        const tr = document.createElement("tr");
        const statusTd = document.createElement("td");
        statusTd.append(statusBadge(pr.ProposalStatus));
        tr.append(
          el("td", pr.ProposalID),
          el("td", pr.ProjectTitle),
          el("td", pr.ClientName),
          el("td", pr.FreelancerName),
          el("td", money(pr.BidAmount)),
          el("td", pr.EstimatedDays),
          statusTd,
          el("td", formatDate(pr.SubmittedAt)),
        );
        return tr;
      }),
    );
  }
}

function closeDisputeEditor() {
  currentDisputeId = null;
  $("dispute-editor-card").hidden = true;
  $("dispute-notes").value = "";
}

function renderDisputes(data) {
  const tbody = $("disputes-body");
  if (!data.disputes?.length) {
    emptyRow(tbody, 8, "No disputes found.");
    return;
  }

  tbody.replaceChildren(
    ...data.disputes.map((d) => {
      const tr = document.createElement("tr");
      const statusTd = document.createElement("td");
      statusTd.append(statusBadge(d.DisputeStatus));

      const actTd = document.createElement("td");
      const manageBtn = el("button", "Manage", "btn btn-secondary btn-sm");
      manageBtn.type = "button";
      manageBtn.addEventListener("click", () => {
        currentDisputeId = d.DisputeID;
        $("dispute-editor-id").textContent = d.DisputeID;
        $("dispute-editor-summary").textContent =
          `${d.ProjectTitle} · Raised by ${d.RaisedByType} (${d.Reason})`;
        $("dispute-status-select").value = d.DisputeStatus;
        $("dispute-notes").value = d.ResolutionNotes || "";
        $("dispute-editor-card").hidden = false;
        $("dispute-status-select").focus();
      });
      actTd.append(manageBtn);

      const resText = d.ResolutionNotes
        ? `${d.ResolutionNotes}${d.ResolvedByAdminName ? ` (${d.ResolvedByAdminName})` : ""}`
        : "-";

      tr.append(
        el("td", d.DisputeID),
        el("td", d.ProjectTitle),
        el("td", `${d.ClientName} / ${d.FreelancerName}`),
        el("td", d.RaisedByType),
        el("td", `${d.Reason}: ${d.Description}`),
        statusTd,
        el("td", resText),
        actTd,
      );
      return tr;
    }),
  );
}

function renderReports(data) {
  const revBody = $("report-revenue-body");
  if (!data.paymentRevenueReport?.length) {
    emptyRow(revBody, 9, "No payment records match this range.");
  } else {
    revBody.replaceChildren(
      ...data.paymentRevenueReport.map((r) => {
        const tr = document.createElement("tr");
        tr.append(
          el("td", formatDate(r.PaymentDay)),
          el("td", r.PaymentRequestCount),
          el("td", money(r.RecordedGrossAmount)),
          el("td", money(r.ReleasedGrossAmount)),
          el("td", money(r.RecognizedPlatformCommission)),
          el("td", money(r.ReleasedFreelancerNet)),
          el("td", r.OpenPaymentCount),
          el("td", r.RefundedPaymentCount),
          el("td", r.FailedPaymentCount),
        );
        return tr;
      }),
    );
  }

  const srvBody = $("report-services-body");
  if (!data.serviceReport?.length) {
    emptyRow(srvBody, 6, "No service category data.");
  } else {
    srvBody.replaceChildren(
      ...data.serviceReport.map((s) => {
        const tr = document.createElement("tr");
        tr.append(
          el("td", s.CategoryName),
          el("td", s.SkillCount),
          el("td", s.ServiceCount),
          el("td", money(s.MinServicePrice)),
          el("td", money(s.AvgServicePrice)),
          el("td", money(s.MaxServicePrice)),
        );
        return tr;
      }),
    );
  }

  const projBody = $("report-projects-body");
  if (!data.projectReport?.length) {
    emptyRow(projBody, 8, "No projects found.");
  } else {
    projBody.replaceChildren(
      ...data.projectReport.map((p) => {
        const tr = document.createElement("tr");
        const statusTd = document.createElement("td");
        statusTd.append(statusBadge(p.ProjectStatus));
        tr.append(
          el("td", p.ProjectID),
          el("td", p.ProjectTitle),
          el("td", p.ClientName),
          el("td", money(p.Budget)),
          statusTd,
          el("td", p.ProposalCount),
          el("td", p.AssignedFreelancer || "-"),
          el("td", money(p.GrossPaid)),
        );
        return tr;
      }),
    );
  }

  const fBody = $("report-freelancers-body");
  if (!data.freelancerReport?.length) {
    emptyRow(fBody, 5, "No freelancer records.");
  } else {
    fBody.replaceChildren(
      ...data.freelancerReport.map((f) => {
        const tr = document.createElement("tr");
        tr.append(
          el("td", f.FullName),
          el("td", f.Title),
          el("td", f.CompletedProjects),
          el("td", Number(f.AverageRating).toFixed(2)),
          el("td", money(f.TotalEarnings)),
        );
        return tr;
      }),
    );
  }

  const cBody = $("report-clients-body");
  if (!data.clientReport?.length) {
    emptyRow(cBody, 5, "No client records.");
  } else {
    cBody.replaceChildren(
      ...data.clientReport.map((c) => {
        const tr = document.createElement("tr");
        tr.append(
          el("td", c.FullName),
          el("td", c.CompanyName || "-"),
          el("td", c.ProjectCount),
          el("td", Number(c.ClientRating).toFixed(2)),
          el("td", money(c.TotalSpent)),
        );
        return tr;
      }),
    );
  }
}

async function loadTab(tab) {
  clearBanner();
  if (tab === "overview") {
    renderOverview(await api("/admin/overview"));
  } else if (tab === "users") {
    renderUsers(await api("/admin/users"));
  } else if (tab === "categories") {
    renderCategories(await api("/admin/categories"));
  } else if (tab === "projects") {
    renderProjects(await api("/admin/projects"));
  } else if (tab === "disputes") {
    renderDisputes(await api("/admin/disputes"));
  } else if (tab === "reports") {
    const params = new URLSearchParams();
    const start = $("report-start").value;
    const end = $("report-end").value;
    if (start) params.set("startDate", start);
    if (end) params.set("endDate", end);
    const query = params.toString();
    renderReports(await api(`/admin/reports${query ? `?${query}` : ""}`));
  }
}

async function switchTab(tab) {
  activeTab = tab;
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    const selected = btn.dataset.tab === tab;
    btn.setAttribute("aria-selected", selected ? "true" : "false");
    $(`panel-${btn.dataset.tab}`).hidden = !selected;
  });
  try {
    await loadTab(tab);
  } catch (err) {
    showBanner(err.message, "error");
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  try {
    session = await api("/session");
    if (session.role !== "Admin") {
      window.location.replace("login/index.html");
      return;
    }
  } catch {
    return;
  }

  $("admin-name").textContent = session.name;
  if (session.adminRole) {
    $("admin-role-badge").textContent = session.adminRole;
    $("admin-role-badge").hidden = false;
  }
  $("admin-workspace").hidden = false;

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  $("refresh-btn").addEventListener("click", () => switchTab(activeTab));

  $("signout-btn").addEventListener("click", async () => {
    try {
      await api("/session", { method: "DELETE" });
    } finally {
      window.location.replace("login/index.html");
    }
  });

  $("create-admin-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      await api("/admin/users/admins", {
        method: "POST",
        body: JSON.stringify({
          fullName: $("new-admin-name").value.trim(),
          email: $("new-admin-email").value.trim(),
          password: $("new-admin-password").value,
          adminRole: $("new-admin-role").value,
        }),
      });
      event.target.reset();
      showBanner("Administrator account created.");
      await loadTab("users");
    } catch (err) {
      showBanner(err.message, "error");
    }
  });

  $("category-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const id = $("category-id").value;
    const payload = {
      categoryName: $("category-name").value.trim(),
      description: $("category-desc").value.trim() || null,
    };
    try {
      await api(id ? `/admin/categories/${id}` : "/admin/categories", {
        method: id ? "PUT" : "POST",
        body: JSON.stringify(payload),
      });
      resetCategoryForm();
      showBanner(id ? "Category updated." : "Category created.");
      await loadTab("categories");
    } catch (err) {
      showBanner(err.message, "error");
    }
  });
  $("category-cancel-btn").addEventListener("click", resetCategoryForm);

  $("skill-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const id = $("skill-id").value;
    const payload = {
      categoryId: Number($("skill-category-select").value),
      skillName: $("skill-name").value.trim(),
      description: $("skill-desc").value.trim() || null,
    };
    try {
      await api(id ? `/admin/skills/${id}` : "/admin/skills", {
        method: id ? "PUT" : "POST",
        body: JSON.stringify(payload),
      });
      resetSkillForm();
      showBanner(id ? "AI skill updated." : "AI skill created.");
      await loadTab("categories");
    } catch (err) {
      showBanner(err.message, "error");
    }
  });
  $("skill-cancel-btn").addEventListener("click", resetSkillForm);

  $("dispute-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!currentDisputeId) return;
    try {
      await api(`/admin/disputes/${currentDisputeId}`, {
        method: "PATCH",
        body: JSON.stringify({
          status: $("dispute-status-select").value,
          resolutionNotes: $("dispute-notes").value.trim(),
        }),
      });
      closeDisputeEditor();
      showBanner("Dispute status updated.");
      await loadTab("disputes");
    } catch (err) {
      showBanner(err.message, "error");
    }
  });
  $("dispute-cancel-btn").addEventListener("click", closeDisputeEditor);

  $("report-filter-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      await loadTab("reports");
    } catch (err) {
      showBanner(err.message, "error");
    }
  });
  $("report-reset-btn").addEventListener("click", async () => {
    $("report-start").value = "";
    $("report-end").value = "";
    try {
      await loadTab("reports");
    } catch (err) {
      showBanner(err.message, "error");
    }
  });

  await switchTab("overview");
});
