let ThisSession = null;
let ThisProfile = null;
let clientProjects = [];

function getElement(selector) {
  return document.querySelector(selector);
}

async function clientApi(url, options) {
  const fetchOptions = options || {};
  const headers = {};

  if (fetchOptions.body) {
    headers["Content-Type"] = "application/json";
  }
if (fetchOptions.headers) {
    Object.assign(headers, fetchOptions.headers);
  }

  const method = (fetchOptions.method || "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD" && ThisSession && ThisSession.csrf) {
    headers["x-csrf-token"] = ThisSession.csrf;
  }

  const response = await fetch(url, {
    credentials: "same-origin",
    method: method,
    body: fetchOptions.body,
    headers: headers
  });

  if (response.status === 204) {
    return null;
  }

  const text = await response.text();
  let data = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch (err) {
      data = {};
    }
  }

  if (!response.ok) {
    throw new Error(data.error || data.message || "request failed.");
  }

  return data;
}




function showStatus(selector, text, type) {
  const box = getElement(selector);
  if (!box) return;

  box.textContent = text;
  box.className = "message " + (type || "success");
  box.hidden = false;
}

function hideStatus(selector) {
  const box = getElement(selector);
  if (!box) return;

  box.hidden = true;
  box.textContent = "";
}




function NaviTabs(panelId) {
  const tabButtons = document.querySelectorAll(".NaviButton");
  tabButtons.forEach(function (button) {
    const isActive = button.dataset.panel === panelId;
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-selected", String(isActive));
  });

  const panels = document.querySelectorAll(".NaviPanel");
  panels.forEach(function (panel) {
    const isActive = panel.id === panelId;
    panel.classList.toggle("active", isActive);
    panel.hidden = !isActive;
  });

  if (panelId === "profilePanel" && ThisSession) {
    loadProfile();
  }
  if (panelId === "projectsPanel" && ThisSession) {
    LoadProjects();
  }
}




function updateBoxes() {
  const total = clientProjects.length;
  const open = clientProjects.filter(function (p) {
    return p.ProjectStatus === "Open";
  }).length;
  const completed = clientProjects.filter(function (p) {
    return p.ProjectStatus === "Completed";
  }).length;

  getElement("#totalProjects").textContent = total;
  getElement("#openProjects").textContent = open;
  getElement("#completedProjects").textContent = completed;
}





function RefreshProjects(updatedList) {
  clientProjects = Array.isArray(updatedList) ? updatedList : [];
  updateBoxes();
}




async function LoadProjects() {
  const listContainer = getElement("#projectsList");
  if (!listContainer) return;

  try {
    const data = await clientApi("/api/client/projects");
    RefreshProjects(data);

    if (typeof renderProjects === "function") {
      renderProjects(clientProjects);
    }
  } catch (error) {
    listContainer.innerHTML = "";
    const msg = document.createElement("p");
    msg.className = "empty-state";
    msg.textContent = error.message;
    listContainer.append(msg);
  }
}





async function loadProfile() {
  try {
    const profile = await clientApi("/api/client/profile");
    if (!profile) return;

    ThisProfile = profile;
    getElement("#fullName").value = profile.FullName || "";
    getElement("#email").value = profile.Email || "";
    getElement("#companyName").value = profile.CompanyName || "";
    getElement("#industry").value = profile.Industry || "";
    getElement("#country").value = profile.Country || "";
    getElement("#contactNumber").value = profile.ContactNumber || "";
    getElement("#billingAddress").value = profile.BillingAddress || "";

    const name = profile.FullName || (ThisSession && ThisSession.name) || "Client";
    getElement("#welcomeName").textContent = "Welcome, " + name;
  } catch (error) {
    showStatus("#profileMessage", error.message, "error");
  }
}





async function saveProfile(event) {
  event.preventDefault();
  hideStatus("#profileMessage");

  const updatedData = {
    fullName: getElement("#fullName").value.trim(),
    companyName: getElement("#companyName").value.trim(),
    industry: getElement("#industry").value.trim(),
    country: getElement("#country").value.trim(),
    contactNumber: getElement("#contactNumber").value.trim(),
    billingAddress: getElement("#billingAddress").value.trim()
  };

  try {
    const result = await clientApi("/api/client/profile", {
      method: "PUT",
      body: JSON.stringify(updatedData)
    });

    showStatus("#profileMessage", "Your profile has been updatedd.", "success");

    const newName = (result && result.FullName) || updatedData.fullName;
    if (newName) {
      getElement("#welcomeName").textContent = "Welcome, " + newName;
    }
  } catch (error) {
    showStatus("#profileMessage", error.message, "error");
  }
}





async function signout() {
  try {
    await clientApi("/api/session", { method: "DELETE" });
    window.location.href = "login/";
  } catch (error) {
    showStatus("#msg", error.message, "error");
  }
}





function panelEvents() {

  const tabButtons = document.querySelectorAll(".NaviButton");
  tabButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      const editingInput = getElement("#editingProjectId");
      if (button.dataset.panel !== "createPanel" && editingInput && editingInput.value) {
        if (typeof resetProjectForm === "function") {
          resetProjectForm();
        }
      }
      NaviTabs(button.dataset.panel);
    });
  });

  const newProjectBtn = getElement("#newProjectButton");
  if (newProjectBtn) {
    newProjectBtn.addEventListener("click", function () {
      if (typeof resetProjectForm === "function") {
        resetProjectForm();
      }
      NaviTabs("createPanel");
    });
  }

  const profileForm = getElement("#profileForm");
  if (profileForm) {
    profileForm.addEventListener("submit", saveProfile);
  }

  const logoutBtn = getElement("#logoutButton");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", signout);
  }

    const paymentsBtn = getElement("#paymentsButton");
  if (paymentsBtn) {
    paymentsBtn.addEventListener("click", function () {
      window.location.href = "../payments/";
    });
  }


  const refreshBtn = getElement("#refresh");
  if (refreshBtn) {
    refreshBtn.addEventListener("click", function () {
      window.location.reload();
    });
  }
}






async function startPanel() {
  panelEvents();

  if (typeof initClientProjects === "function") {
    await initClientProjects();
  }

  try {
    const session = await clientApi("/api/session");
    if (!session || session.role !== "Client") {
      return;
    }

    ThisSession = session;
    getElement("#welcomeName").textContent = "Welcome, " + (session.name || "Client");

    await loadProfile();
    await LoadProjects();
  } catch (error) {
    const messageBox = getElement("#msg");
    showStatus(
      "#msg",'sign in with a client accout!',
      "error"
    );

    if (messageBox) {
      const loginLink = document.createElement("a");
      loginLink.href = "login/";
      loginLink.className = "goBack";
      loginLink.textContent = "Go to client sign-in";
      messageBox.append(document.createElement("br"), loginLink);
    }
  }
}

document.addEventListener("DOMContentLoaded", startPanel);
