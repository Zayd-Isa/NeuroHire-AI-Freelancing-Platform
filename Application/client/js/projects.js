let availableSkills = [];
let loadedProjects = [];

function getProjElement(selector) {
  return document.querySelector(selector);
}


function showMessage(text, type) {
  const msgBox = getProjElement("#projectFormMessage");
  if (!msgBox) return;

  msgBox.textContent = text;
  msgBox.className = "message " + (type || "success");
  msgBox.hidden = false;
}

function HideMessage() {
  const msgBox = getProjElement("#projectFormMessage");
  if (!msgBox) return;

  msgBox.hidden = true;
  msgBox.textContent = "";
}




function TopBanner(text, type) {
  const msgBox = getProjElement("#msg");
  if (!msgBox) return;

  msgBox.textContent = text;
  msgBox.className = "message " + (type || "success");
  msgBox.hidden = false;

  setTimeout(function () {
    msgBox.hidden = true;
  }, 5000);
}





async function loadSkills() {
  const container = getProjElement("#skillsOptions");
  if (!container) return;

  try {
    const data = await clientApi("/api/client/skills");
    availableSkills = Array.isArray(data) ? data : [];
    container.innerHTML = "";

    if (availableSkills.length === 0) {
      container.textContent = "No skills have been added to the database yet.";
      return;
    }

    availableSkills.forEach(function (skill) {
      const label = document.createElement("label");
      label.className = "skill-option";

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.value = skill.SkillID;
      checkbox.className = "skill-checkbox";

      const nameSpan = document.createElement("span");
      nameSpan.textContent = skill.SkillName;

      const levelSelect = document.createElement("select");
      levelSelect.className = "skill-level";
      levelSelect.setAttribute("aria-label", "Required level for " + skill.SkillName);

      const levels = ["Beginner", "Intermediate", "Expert"];
      levels.forEach(function (levelName) {
        const option = document.createElement("option");
        option.value = levelName;
        option.textContent = levelName;
        
        if (levelName === "Intermediate") {
          option.selected = true;
        }
        levelSelect.append(option);
      });

      label.append(checkbox, nameSpan, levelSelect);
      container.append(label);
    });
  } catch (error) {
    container.textContent = error.message || "Couldn't load skills.";
  }
}






function selectedSkills() {
  const checkedBoxes = document.querySelectorAll(".skill-checkbox:checked");
  const result = [];

  checkedBoxes.forEach(function (checkbox) {
    const row = checkbox.closest(".skill-option");
    const select = row ? row.querySelector(".skill-level") : null;
    result.push({
      skillId: Number(checkbox.value),
      requiredLevel: select ? select.value : "Intermediate"
    });
  });

  return result;
}





function fillProjectSkills(project) {
  const existing = project.Requirements || project.Skills || project.skills || [];
  if (!Array.isArray(existing) || existing.length === 0) return;

  existing.forEach(function (req) {
    const id = req.SkillID !== undefined ? req.SkillID : req.skillId;
    const levelVal = req.RequiredLevel || req.requiredLevel || "Intermediate";
    const checkbox = document.querySelector('.skill-checkbox[value="' + Number(id) + '"]');

    if (checkbox) {
      checkbox.checked = true;
      const row = checkbox.closest(".skill-option");
      const select = row ? row.querySelector(".skill-level") : null;
      if (select) {
        select.value = levelVal;}}});
}






function renderProjects(items) {
  loadedProjects = Array.isArray(items) ? items : [];
  const list = getProjElement("#projectsList");
  if (!list) return;

  list.innerHTML = "";

  const searchInput = getProjElement("#projectSearch");
  const statusSelect = getProjElement("#statusFilter");
  const searchText = searchInput ? searchInput.value.trim().toLowerCase() : "";
  const statusValue = statusSelect ? statusSelect.value : "all";

  const filtered = loadedProjects.filter(function (project) {
    const matchesStatus = statusValue === "all" || project.ProjectStatus === statusValue;
    const combinedText = ((project.Title || "") + " " + (project.Description || "")).toLowerCase();
    return matchesStatus && combinedText.includes(searchText);
  });

  if (filtered.length === 0) {
    const emptyBox = document.createElement("div");
    emptyBox.className = "empty-state";
    emptyBox.textContent = loadedProjects.length > 0
      ? "No projects match your filters."
      : "You haven't posted any projects yet. Start by posting your first project.";
    list.append(emptyBox);
    return;
  }

  filtered.forEach(function (project) {
    const card = document.createElement("article");
    card.className = "project-card";

    const topRow = document.createElement("div");
    topRow.className = "project-card-top";

    const infoDiv = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = project.Title;

    const desc = document.createElement("p");
    desc.className = "muted";
    desc.textContent = project.Description;

    infoDiv.append(title, desc);

    const badge = document.createElement("span");
    badge.className = "status-pill";
    badge.textContent = project.ProjectStatus;

    topRow.append(infoDiv, badge);
    card.append(topRow);

    const metaRow = document.createElement("div");
    metaRow.className = "projectCard";

    const budgetText = "Budget: LKR " + Number(project.Budget || 0).toLocaleString("en-LK", { minimumFractionDigits: 2 });
    const sizeText = "Size: " + project.Scope;
    const durationText = "Duration: " + project.DurationWeeks + " weeks";
    const postedText = "Posted: " + (project.CreatedAt ? new Date(project.CreatedAt).toLocaleDateString() : "—");

    const metaItems = [budgetText, sizeText, durationText, postedText];
    if (project.DeadlineDate) {
      metaItems.push("Deadline: " + new Date(project.DeadlineDate).toLocaleDateString());
    }

    metaItems.forEach(function (text) {
      const span = document.createElement("span");
      span.textContent = text;
      metaRow.append(span);
    });

    card.append(metaRow);

    if (project.ProjectStatus === "Open") {
      const actionsRow = document.createElement("div");
      actionsRow.className = "project-actions";

      const proposalsBtn = document.createElement("button");
      proposalsBtn.type = "button";
      proposalsBtn.className = "button button-outline";
      proposalsBtn.textContent = "Proposals";
      proposalsBtn.addEventListener("click", function () {
        window.location.href = "../proposals/";
      });

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "button button-outline";
      editBtn.textContent = "Edit project";
      editBtn.addEventListener("click", function () {
        editProject(project.ProjectID);
      });

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "button button-danger";
      deleteBtn.textContent = "Delete project";
      deleteBtn.addEventListener("click", function () {
        deleteClientProject(project.ProjectID, project.Title);
      });
      

      actionsRow.append(proposalsBtn, editBtn, deleteBtn);
      card.append(actionsRow);
    }

    list.append(card);
  });
}






function resetForm() {
  const form = getProjElement("#projectForm");
  if (form) {
    form.reset();
  }

  getProjElement("#editingProjectId").value = "";
  getProjElement("#createHeading").textContent = "Post an AI project";
  getProjElement("#saveProject").textContent = "Publish project";
  getProjElement("#cancelEdit").hidden = true;
  HideMessage();

  document.querySelectorAll(".skill-checkbox").forEach(function (checkbox) {
    checkbox.checked = false;
  });

  document.querySelectorAll(".skill-level").forEach(function (select) {
    select.value = "Intermediate";
  });
}






function editProject(projectId) {
  const project = loadedProjects.find(function (item) {
    return Number(item.ProjectID) === Number(projectId);
  });
  if (!project) return;

  resetForm();

  getProjElement("#editingProjectId").value = project.ProjectID;
  getProjElement("#projectTitle").value = project.Title || "";
  getProjElement("#projectDescription").value = project.Description || "";
  getProjElement("#projectScope").value = project.Scope || "Medium";
  getProjElement("#projectBudget").value = project.Budget !== undefined ? project.Budget : "";
  getProjElement("#projectDuration").value = project.DurationWeeks !== undefined ? project.DurationWeeks : 4;
  getProjElement("#projectDeadline").value = project.DeadlineDate ? String(project.DeadlineDate).slice(0, 10) : "";

  fillProjectSkills(project);

  getProjElement("#createHeading").textContent = "Edit your project";
  getProjElement("#saveProject").textContent = "Save changes";
  getProjElement("#cancelEdit").hidden = false;

  const createTab = document.querySelector('.NaviButton[data-panel="createPanel"]');
  if (createTab) {
    createTab.click();
  }

  const checkedCount = document.querySelectorAll(".skill-checkbox:checked").length;
  showMessage("Edit your project details", "success");

}



async function deleteClientProject(projectId, projectTitle) {
  const confirmed = window.confirm('Are you sure you want to delete "' + projectTitle + '"? This cannot be undone.');
  if (!confirmed) return;

  try {
    await clientApi("/api/client/projects/" + projectId, {
      method: "DELETE"
    });

    const freshProjects = await clientApi("/api/client/projects");
    renderProjects(freshProjects);

    if (typeof syncClientProjects === "function") {
      syncClientProjects(freshProjects);
    }

    showStatusMessage("#pageMessage", "Project deleted successfully.", "success");
  } catch (error) {
    showStatusMessage("#pageMessage", error.message || "Failed to delete project.", "error");
  }
  window.location.reload()
  
}










async function submitProject(event) {
  event.preventDefault();
  HideMessage();

  const requirements = selectedSkills();
  if (requirements.length === 0) {
    showMessage("Please select at least one required AI skill.", "error");
    return;}

  const submitBtn = getProjElement("#saveProject");
  const editingId = getProjElement("#editingProjectId").value;

  const projectData = {
    title: getProjElement("#projectTitle").value.trim(),
    description: getProjElement("#projectDescription").value.trim(),
    scope: getProjElement("#projectScope").value,
    budget: Number(getProjElement("#projectBudget").value),
    durationWeeks: Number(getProjElement("#projectDuration").value),
    deadlineDate: getProjElement("#projectDeadline").value || null,
    requirements: requirements
    };
    try {
      submitBtn.disabled = true;
      submitBtn.textContent = editingId ? "Saving…" : "Publishing…";
      if (editingId) {
        await clientApi("/api/client/projects/" + editingId, {
        method: "PUT",
        body: JSON.stringify(projectData)});
      } 
      else {
        await clientApi("/api/client/projects", {
        method: "POST",
        body: JSON.stringify(projectData)});
      }

      resetForm();

      const freshProjects = await clientApi("/api/client/projects");
      renderProjects(freshProjects);
      if (typeof RefreshProjects === "function") {
        RefreshProjects(freshProjects);
      }

      const projectsTab = document.querySelector('[data-panel="projectsPanel"]');
      if (projectsTab) {
        projectsTab.click();
      }
      TopBanner(
        editingId ? "Your project has been updated." : "Your project has been published.",
        "success"
      );

    } 
    catch (error) {
      showMessage(error.message || "Failed to save project.", "error");
    } 
    finally {
      submitBtn.disabled = false;
      const currentId = getProjElement("#editingProjectId").value;
      submitBtn.textContent = currentId ? "Save changes" : "Publish project";
    }
}





async function initClientProjects() {
  const form = getProjElement("#projectForm");
  if (form) {
    form.addEventListener("submit", submitProject);
  }

  const cancelBtn = getProjElement("#cancelEdit");
  if (cancelBtn) {
    cancelBtn.addEventListener("click", function () {
    resetForm();
    const projectsTab = document.querySelector('[data-panel="projectsPanel"]');
    if (projectsTab) {
      projectsTab.click();
    }});
  }

  const searchInput = getProjElement("#projectSearch");
  if (searchInput) {
    searchInput.addEventListener("input", function () {
    renderProjects(loadedProjects);});
  }

  const statusSelect = getProjElement("#statusFilter");
  if (statusSelect) {
    statusSelect.addEventListener("change", function () {
    renderProjects(loadedProjects);
    });
  }
  await loadSkills();
}