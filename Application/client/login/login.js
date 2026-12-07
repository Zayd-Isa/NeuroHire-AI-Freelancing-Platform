const WORKSPACE_URL = "../../proposals/";

function getLoginElement(selector) {
  return document.querySelector(selector);
}




function showAuthMsg(text, type) {
  const box = getLoginElement("#signinMessage");
  if (!box) return;

  box.textContent = text;
  box.className = "signin-message " + (type || "error");
  box.hidden = false;
}

function hideAuthMsg() {
  const box = getLoginElement("#signinMessage");
  if (!box) return;

  box.hidden = true;
  box.textContent = "";
}






async function authApi(url, options) {
  const fetchOptions = options || {};
  const headers = {};

  if (fetchOptions.body) {
    headers["Content-Type"] = "application/json";
  }

  if (fetchOptions.headers) {
    Object.assign(headers, fetchOptions.headers);
  }

  const response = await fetch(url, {
    credentials: "same-origin",
    method: fetchOptions.method || "GET",
    body: fetchOptions.body,
    headers: headers
  });

  if (response.status === 204) {
    return null;}

  const text = await response.text();
  let data = {};
  if (text) {
    try {
      data = JSON.parse(text);} catch (err) {
      data = {};}}

  if (!response.ok) {
    throw new Error(data.error || data.message || "Request failed.");}

  return data;
}





function switchForms(mode) {
  const isRegister = mode === "register";
  hideAuthMsg();

  const tabs = document.querySelectorAll(".auth-tab");
  tabs.forEach(function (tab) {
    const active = tab.dataset.mode === mode;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });

  getLoginElement("#signinForm").hidden = isRegister;
  getLoginElement("#registerForm").hidden = !isRegister;

  if (isRegister) {
    getLoginElement("#authHeading").textContent = "Create a client account";
    getLoginElement("#authSubtitle").textContent = "Register to post AI projects and hire freelancers.";
  } else {
    getLoginElement("#authHeading").textContent = "Welcome back";
    getLoginElement("#authSubtitle").textContent = "Sign in to manage your organisation profile and AI projects.";
  }
}





async function checkExistingSession() {
  try {
    const session = await authApi("/api/session");
    if (session && session.role === "Client") {
      window.location.href = WORKSPACE_URL;
    }
  } catch (err) {
  }
}





async function signinSubmit(event) {
  event.preventDefault();
  hideAuthMsg();

  const email = getLoginElement("#email").value.trim();
  const password = getLoginElement("#password").value;
  const button = getLoginElement("#signinButton");

  try {
    button.disabled = true;
    button.textContent = "Signing inΓÇª";

    const session = await authApi("/api/session", {
      method: "POST",
      body: JSON.stringify({
        email: email,
        password: password,
        role: "Client"})
    });

    if (session && session.role && session.role !== "Client") {
      await authApi("/api/session", { method: "DELETE" }).catch(function () {});
      throw new Error("This sign-in page is for client accounts only.");
    }

    window.location.href = WORKSPACE_URL;
  } catch (error) {
    showAuthMsg(error.message || "Invalid email or password.", "error");
    getLoginElement("#password").value = "";
    getLoginElement("#password").focus();
  } finally {
    button.disabled = false;
    button.textContent = "Sign in to workspace";
  }
}





async function registerSubmit(event) {
  event.preventDefault();
  hideAuthMsg();

  const button = getLoginElement("#registerButton");
  const payload = {
    fullName: getLoginElement("#regFullName").value.trim(),
    email: getLoginElement("#regEmail").value.trim(),
    password: getLoginElement("#regPassword").value,
    companyName: getLoginElement("#regCompany").value.trim(),
    industry: getLoginElement("#regIndustry").value.trim(),
    country: getLoginElement("#regCountry").value.trim(),
    contactNumber: getLoginElement("#regContact").value.trim(),
    role: "Client"
  };

  try {
    button.disabled = true;
    button.textContent = "Creating accountΓÇª";

    await authApi("/api/client/register", {
      method: "POST",
      body: JSON.stringify(payload)
    });

    const existingSession = await authApi("/api/session").catch(function () {
      return null;
    });

    if (!existingSession || existingSession.role !== "Client") {
      await authApi("/api/session", {
        method: "POST",
        body: JSON.stringify({
          email: payload.email,
          password: payload.password,
          role: "Client"
        })
      });
    }

    showAuthMsg("Account created!", "success");
    window.location.href = WORKSPACE_URL;
  } catch (error) {
    showAuthMsg(error.message || "Couldn't create your account.", "error");
  } finally {
    button.disabled = false;
    button.textContent = "Create client account";}
}






function loginPage() {
  checkExistingSession();

  const tabs = document.querySelectorAll(".auth-tab");
  tabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      switchForms(tab.dataset.mode);
    });
  });

  const switchButtons = document.querySelectorAll("[data-switch-mode]");
  switchButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      switchForms(btn.dataset.switchMode);
    });
  });

  const signinForm = getLoginElement("#signinForm");
  if (signinForm) {
    signinForm.addEventListener("submit", signinSubmit);
  }

  const registerForm = getLoginElement("#registerForm");
  if (registerForm) {
    registerForm.addEventListener("submit", registerSubmit);
  }

  const params = new URLSearchParams(window.location.search);
  if (params.get("mode") === "register") {
    switchForms("register");
  }
}

document.addEventListener("DOMContentLoaded", loginPage);
