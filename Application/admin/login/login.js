const statusEl = document.getElementById("sessionStatus");
const alertEl = document.getElementById("authAlert");
const formEl = document.getElementById("adminLoginForm");
const submitBtn = document.getElementById("loginSubmitBtn");

function showAlert(message) {
  if (!alertEl) return;
  alertEl.textContent = message;
  alertEl.classList.remove("hidden");
}

function clearAlert() {
  if (!alertEl) return;
  alertEl.textContent = "";
  alertEl.classList.add("hidden");
}

async function checkExistingSession() {
  try {
    const res = await fetch("/api/session", {
      credentials: "include",
      cache: "no-store"
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.authenticated && data?.admin) {
        statusEl.textContent = `Signed in as ${data.admin.fullName || data.admin.email}. Redirecting...`;
        window.location.replace("/Application/admin/");
        return;
      }
    }
    statusEl.textContent = "Sign in with an authorized AdminUsers account to continue.";
  } catch {
    statusEl.textContent = "Enter your administrator credentials below.";
  }
}

formEl?.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearAlert();

  const email = document.getElementById("adminEmail")?.value.trim() || "";
  const password = document.getElementById("adminPassword")?.value || "";

  if (!email || !password) {
    showAlert("Please enter both your Admin Email and Password.");
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = "Signing in...";

  try {
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ email, password })
    });

    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      showAlert(payload.error || `Sign-in failed (HTTP ${res.status}).`);
      return;
    }

    statusEl.textContent = "Authentication successful. Opening Admin Console...";
    window.location.replace("/Application/admin/");
  } catch (err) {
    showAlert(`Network error while signing in: ${err.message}`);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Sign In to Admin Console";
  }
});

checkExistingSession();