"use strict";

const registrationForm = document.querySelector("#registrationForm");
const passwordInput = document.querySelector("#password");
const confirmPasswordInput = document.querySelector("#confirmPassword");
const hourlyRateInput = document.querySelector("#hourlyRate");
const experienceYearsInput = document.querySelector("#experienceYears");
const formMessage = document.querySelector("#formMessage");

const lengthCheck = document.querySelector("#lengthCheck");
const uppercaseCheck = document.querySelector("#uppercaseCheck");
const lowercaseCheck = document.querySelector("#lowercaseCheck");
const numberCheck = document.querySelector("#numberCheck");
const passwordMatchMessage = document.querySelector("#passwordMatchMessage");

const registerButton = registrationForm.querySelector(
    'button[type="submit"], input[type="submit"]'
);

function showMessage(message, type) {
    formMessage.textContent = message;
    formMessage.className = `form-message ${type}`;
}

registrationForm.addEventListener("input", () => {
    formMessage.textContent = "";
    formMessage.className = "form-message";
});

passwordInput.addEventListener("input", () => {
    const password = passwordInput.value;

    const hasLength = password.length >= 8;
    const hasUppercase = /[A-Z]/.test(password);
    const hasLowercase = /[a-z]/.test(password);
    const hasNumber = /[0-9]/.test(password);

    lengthCheck.textContent = `${hasLength ? "Valid" : "At least 8 characters"}`;
    uppercaseCheck.textContent = `${hasUppercase ? "Valid" : "One uppercase letter"}`;
    lowercaseCheck.textContent = `${hasLowercase ? "Valid" : "One lowercase letter"}`;
    numberCheck.textContent = `${hasNumber ? "Valid" : "One number"}`;

    lengthCheck.classList.toggle("valid", hasLength);
    uppercaseCheck.classList.toggle("valid", hasUppercase);
    lowercaseCheck.classList.toggle("valid", hasLowercase);
    numberCheck.classList.toggle("valid", hasNumber);
});

function checkPasswordMatch() {
    const password = passwordInput.value;
    const confirmPassword = confirmPasswordInput.value;

    if (confirmPassword === "") {
        passwordMatchMessage.textContent = "";
        passwordMatchMessage.className = "password-match-message";
    } else if (password === confirmPassword) {
        passwordMatchMessage.textContent = "Passwords match";
        passwordMatchMessage.className = "password-match-message valid";
    } else {
        passwordMatchMessage.textContent = "Passwords do not match";
        passwordMatchMessage.className = "password-match-message invalid";
    }
}

confirmPasswordInput.addEventListener("input", checkPasswordMatch);
passwordInput.addEventListener("input", checkPasswordMatch);

registrationForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    showMessage("", "");

    const password = passwordInput.value;
    const confirmPassword = confirmPasswordInput.value;

        if (password.length < 8) {
            showMessage("Password must contain at least 8 characters.", "error");
            passwordInput.focus();
            return;
        }

        if (!/[A-Z]/.test(password)) {
            showMessage("Password must contain at least one uppercase letter.", "error");
            passwordInput.focus();
            return;
        }

        if (!/[a-z]/.test(password)) {
            showMessage("Password must contain at least one lowercase letter.", "error");
            passwordInput.focus();
            return;
        }

        if (!/[0-9]/.test(password)) {
            showMessage("Password must contain at least one number.", "error");
            passwordInput.focus();
            return;
        }

        if (password.length > 256) {
            showMessage("Password must not exceed 256 characters.", "error");
            passwordInput.focus();
            return;
        }

        if (password !== confirmPassword) {
            showMessage("Passwords do not match.", "error");
            confirmPasswordInput.focus();
            return;
        }

    const hourlyRate = Number(hourlyRateInput.value);

        if (hourlyRateInput.value.trim() === "" ||
            !Number.isFinite(hourlyRate) ||
            hourlyRate < 0) {
            showMessage("Please enter a valid non-negative hourly rate.", "error");
            hourlyRateInput.focus();
            return;
        }

    const experienceYears = Number(experienceYearsInput.value);

        if (!Number.isInteger(experienceYears) || experienceYears < 0) {
            showMessage("Please enter a valid number of experience years.", "error");
            experienceYearsInput.focus();
            return;
        }

    const freelancerData = {
        fullName: document.querySelector("#fullname").value.trim(),
        email: document.querySelector("#email").value.trim(),
        password: password,
        title: document.querySelector("#professionalTitle").value.trim(),
        country: document.querySelector("#country").value.trim(),
        hourlyRate: hourlyRate,
        experienceYears: experienceYears,
        bio: document.querySelector("#bio").value.trim()
    };

    try {
        registerButton.disabled = true;
        showMessage("Creating your account...", "success");

        const response = await fetch("/api/freelancer/register", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(freelancerData)
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "Registration failed.");
        }

        showMessage("Account created successfully! Redirecting to sign in...", "success");

        lengthCheck.classList.remove("valid");
        uppercaseCheck.classList.remove("valid");
        lowercaseCheck.classList.remove("valid");
        numberCheck.classList.remove("valid");

        lengthCheck.textContent = "At least 8 characters";
        uppercaseCheck.textContent = "One uppercase letter";
        lowercaseCheck.textContent = "One lowercase letter";
        numberCheck.textContent = "One number";

        passwordMatchMessage.textContent = "";
        passwordMatchMessage.className = "password-match-message";

        registrationForm.reset();

        setTimeout(() => {
            window.location.href = "../login/";
        }, 1000);

    } catch (error) {
        showMessage(error.message || "Something went wrong. Please try again.", "error");
    } finally {
        registerButton.disabled = false;
    }
});
