"use strict";

document.addEventListener("DOMContentLoaded", async () => {
  const form = document.getElementById("admin-login-form");
  const emailInput = document.getElementById("admin-email");
  const passwordInput = document.getElementById("admin-password");
  const errorBox = document.getElementById("login-error");
  const submitBtn = document.getElementById("login-submit");

  try {
    const checkRes = await fetch("/api/session", { credentials: "same-origin" });
    if (checkRes.ok) {
      const session = await checkRes.json();
      if (session.role === "Admin") {
        window.location.replace("../index.html");
        return;
      }
    }
  } catch {
  }

  function showError(message) {
    errorBox.textContent = message;
    errorBox.hidden = false;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    errorBox.hidden = true;

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (!email || !password) {
      showError("Please enter both your administrator email and password.");
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Signing in...";

    try {
      const response = await fetch("/api/session", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          role: "Admin",
          email,
          password,
        }),
      });

      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        showError(payload.error || "Invalid administrator credentials.");
        return;
      }

      window.location.assign("../index.html");
    } catch {
      showError("Unable to reach the server. Verify Node.js is running on port 3000.");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Sign In to Admin Console";
    }
  });
});
