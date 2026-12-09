"use strict";

const loginForm = document.querySelector("#loginForm");
const emailInput = document.querySelector("#email");
const passwordInput = document.querySelector("#password");
const showPasswordCheckbox = document.querySelector("#showPassword");
const loginButton = document.querySelector("#loginButton");
const loginMessage = document.querySelector("#loginMessage");

if (showPasswordCheckbox && passwordInput) {
    showPasswordCheckbox.addEventListener("change", () => {
        passwordInput.type = showPasswordCheckbox.checked ? "text" : "password";
    });
}

function showMessage(message) {
    loginMessage.textContent = message;
    loginMessage.className = "login-message error";
}


if (loginForm) {
    loginForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const email = emailInput.value.trim();
        const password = passwordInput.value;

        if (!email || !password) {
            showMessage("Please enter your email and password.");
            return;
        }

        loginButton.disabled = true;
        loginButton.textContent = "Signing in...";

        loginMessage.textContent = "";
        loginMessage.className = "login-message";

        try {
            const response = await fetch("/api/session", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                credentials: "same-origin",
                body: JSON.stringify({
                    role: "Freelancer",
                    email,
                    password
                })
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.error || "Unable to sign in. Please try again."
                );
            }

            if (result.role !== "Freelancer") {
                throw new Error("Unexpected account role.");
            }

            window.location.href = "../";

        } catch (error) {
            showMessage(error.message);
            passwordInput.value = "";
            passwordInput.focus();

        } finally {
            loginButton.disabled = false;
            loginButton.textContent = "Sign in";
        }
    });
}

console.log("NeuroHire Freelancer Login loaded successfully!");
