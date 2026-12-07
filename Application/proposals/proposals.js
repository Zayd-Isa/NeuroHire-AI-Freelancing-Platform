const API_BASE = "/api";

let currentUser = null;
async function getCurrentUser() {
try {
const response = await fetch(`${API_BASE}/session`, {
credentials: "same-origin"
});
if (!response.ok) {
throw new Error("Please sign in to continue.");
}
currentUser = await response.json();
return currentUser;
} catch (error) {
console.error("Session error:", error);
return null;}
}


async function fetchAPI(endpoint) {
const response = await fetch(`${API_BASE}${endpoint}`, {
credentials: "same-origin"});
const data = await response.json();
if (!response.ok) {
throw new Error(data.error || "Unable to load data.");
}
return data;
}
function showMessage(sectionId, message) {
const section = document.getElementById(sectionId);
if (section) {
section.innerHTML = `
<div class="empty-state">
<p>${message}</p>
</div>`;
}
}
async function loadMyProposals() {
try {
const proposals = await fetchAPI("/proposals/my");
console.log("My proposals:", proposals);
} catch (error) {console.error("My proposals error:", error);
showMessage("my-proposals", "Unable to load your proposals.");}
}
async function loadReceivedProposals() {
try {
const proposals = await fetchAPI("/proposals/received");
console.log("Received proposals:", proposals);
} catch (error) {
console.error("Received proposals error:", error);
showMessage("received-proposals", "Unable to load received proposals.");}
}
async function loadAssignments() {
try {
const assignments = await fetchAPI("/assignments");
console.log("Project assignments:", assignments);
} catch (error) {
console.error("Assignments error:", error);
showMessage("assignments", "Unable to load project assignments.");
}
}
async function initializeWorkspace() {
currentUser = await getCurrentUser();
if (!currentUser) {
console.log("User is not logged in.");
return;
}
console.log("Logged in as:", currentUser.name);
console.log("Role:", currentUser.role);
if (currentUser.role === "Freelancer") {
await loadMyProposals();
}
if (currentUser.role === "Client") {
await loadReceivedProposals();
}
if (currentUser.role === "Client" ||
currentUser.role === "Freelancer") {
await loadAssignments();
}}
document.addEventListener("DOMContentLoaded", initializeWorkspace);
