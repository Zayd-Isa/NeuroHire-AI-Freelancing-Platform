
// NeuroHire AI - Proposal & Assignment Workspace

const API_BASE = "http://127.0.0.1:3000/api";

// Store the currently logged-in user's information
let currentUser = null;

// Get the user's active session
async function getCurrentUser() {
    try {
        const response = await fetch(`${API_BASE}/session`, {
            credentials: "include"
        });

        if (!response.ok) {
            throw new Error("Please sign in to continue.");
        }

        currentUser = await response.json();

        return currentUser;

    } catch (error) {
        console.error("Session error:", error);
        return null;
    }
}

// Start the workspace
async function initializeWorkspace() {
    currentUser = await getCurrentUser();

    if (!currentUser) {
        console.log("User is not logged in.");
        return;
    }

    console.log("Logged in as:", currentUser.name);
    console.log("Role:", currentUser.role);
}

// Run when the page loads
document.addEventListener("DOMContentLoaded", initializeWorkspace);
