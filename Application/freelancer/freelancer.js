
"use strict";

document.body.hidden = true;

async function checkFreelancerSession() {
    try {
        const response = await fetch("/api/session", {
            method: "GET",
            credentials: "same-origin"
        });

        if (!response.ok) {
            window.location.replace("login/");
            return;
        }

        const session = await response.json();

        if (session.role !== "Freelancer") {
            window.location.replace("login/");
            return;
        }

        await loadFreelancerProfile();
        await loadAvailableSkills();
        await loadFreelancerSkills();
        await loadFreelancerAssignments();

        document.body.hidden = false;

    } catch (error) {
        window.location.replace("login/");
    }
}

async function loadFreelancerAssignments() {
    const container = document.getElementById("assignedProjectsList");
    const message = document.getElementById("assignmentMessage");

    try {
        const response = await fetch("/api/assignments", {
            method: "GET",
            credentials: "same-origin"
        });

        if (!response.ok) {
            throw new Error("Could not load your assigned projects.");
        }

        const data = await response.json();


        const assignments = Array.isArray(data)
            ? data
            : data.assignments;

        if (!Array.isArray(assignments)) {
            throw new Error("Unexpected response from the assignments API.");
        }

        container.replaceChildren();

        if (assignments.length === 0) {
            const emptyMessage = document.createElement("p");
            emptyMessage.className = "muted";
            emptyMessage.textContent = "You don't have any assigned projects yet.";
            container.appendChild(emptyMessage);
            return;
        }

        assignments.forEach(assignment => {
            const card = document.createElement("article");
            card.className = "assigned-project-card";

            const title = document.createElement("h3");
            title.textContent = assignment.ProjectTitle || "Untitled Project";

            const client = document.createElement("p");
            client.textContent = `Client: ${assignment.ClientName || "Unknown"}`;

            const deadline = document.createElement("p");
            const deadlineDate = assignment.ExpectedCompletionDate
                ? new Date(assignment.ExpectedCompletionDate)
                : null;

            deadline.textContent = deadlineDate && !Number.isNaN(deadlineDate.getTime())
                ? `Deadline: ${deadlineDate.toLocaleDateString()}`
                : "Deadline: Not specified";

            const price = document.createElement("p");
            price.textContent = `Agreed Price: USD ${Number(assignment.AgreedPrice).toLocaleString("en-US")}`;

            const status = document.createElement("span");
            status.className = "assignment-status";
            status.textContent = assignment.AssignmentStatus;

            if (assignment.AssignmentStatus === "Completed") {
                status.classList.add("completed");
            } else if (assignment.AssignmentStatus === "Terminated") {
                status.classList.add("terminated");
            }

            card.append(title, client, deadline, price, status);

            if (assignment.AssignmentStatus === "Active") {
                const button = document.createElement("button");
                button.type = "button";
                button.className = "primary-btn";
                button.textContent = "Start Project";
                button.dataset.assignmentId = assignment.AssignmentID;
                button.dataset.nextStatus = "In Progress";

                card.appendChild(button);

            } else if (assignment.AssignmentStatus === "In Progress") {
                const button = document.createElement("button");
                button.type = "button";
                button.className = "primary-btn";
                button.textContent = "Mark as Completed";
                button.dataset.assignmentId = assignment.AssignmentID;
                button.dataset.nextStatus = "Completed";

                card.appendChild(button);
            }

            container.appendChild(card);
        });

    } catch (error) {
        container.replaceChildren();

        const errorMessage = document.createElement("p");
        errorMessage.className = "muted";
        errorMessage.textContent = error.message;

        container.appendChild(errorMessage);
    }
}


async function updateAssignmentStatus(assignmentId, nextStatus, button) {
    const message = document.getElementById("assignmentMessage");
    try {
        button.disabled = true;
        button.textContent = "Updating...";

        message.textContent = "";
        message.className = "";


        const sessionResponse = await fetch("/api/session", {
            method: "GET",
            credentials: "same-origin"
        });

        if (!sessionResponse.ok) {
            throw new Error("Your session could not be verified.");
        }

        const session = await sessionResponse.json();

        const response = await fetch(`/api/assignments/${assignmentId}/status`, {
            method: "PATCH",
            credentials: "same-origin",
            headers: {
                "Content-Type": "application/json",
                "x-csrf-token": session.csrf
            },
            body: JSON.stringify({
                status: nextStatus
            })
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "Could not update the project status.");
        }
            message.textContent = result.message || "Project status updated successfully.";
            message.className = "success";

            await loadFreelancerProfile();
            await loadFreelancerAssignments();

    } catch (error) {
        message.textContent = error.message;
        message.className = "error";

        button.disabled = false;
        button.textContent = nextStatus === "In Progress"
            ? "Start Project"
            : "Mark as Completed";
    }
}

document.getElementById("assignedProjectsList").addEventListener("click", event => {
    const button = event.target.closest("button[data-assignment-id]");

    if (!button) {
        return;
    }

    updateAssignmentStatus(
        Number(button.dataset.assignmentId),
        button.dataset.nextStatus,
        button
    );
});



checkFreelancerSession();



const navLinks = document.querySelectorAll("a.nav-link");

navLinks.forEach(link => {
    link.addEventListener("click", () => {
        navLinks.forEach(nav => nav.classList.remove("active"));
        link.classList.add("active");
    });
});

const welcomeHeading = document.querySelector(".welcome h2");
const currentHour = new Date().getHours();

if (welcomeHeading) {
    if (currentHour < 12) {
        welcomeHeading.textContent =
            "Good morning! Ready to create something amazing?";
    } else if (currentHour < 18) {
        welcomeHeading.textContent =
            "Good afternoon! Ready to create something amazing?";
    } else {
        welcomeHeading.textContent =
            "Good evening! Ready to create something amazing?";
    }
}


const editProfileButton = document.querySelector("#editProfile");
const profileForm = document.querySelector("#profileForm");
const profileDisplay = document.querySelector("#profileDisplay");
const cancelProfileButton = document.querySelector("#cancelProfileBtn");
const profileMessage = document.querySelector("#profileMessage");


const fullNameInput = document.querySelector("#fullName");
const professionalTitleInput = document.querySelector("#professionalTitle");
const countryInput = document.querySelector("#country");
const experienceInput = document.querySelector("#experienceYears");
const hourlyRateInput = document.querySelector("#hourlyRate");
const availabilityInput = document.querySelector("#availability");
const bioInput = document.querySelector("#bio");


const profileName = document.querySelector("#profileName");
const profileTitle = document.querySelector("#ProfileTitle");
const profileDetails = document.querySelector("#profileDetails");
const profileAvatar = document.querySelector("#profileAvatar");


const profileAvatarImage = document.querySelector("#profileAvatarImage");
const profilePictureInput = document.querySelector("#profilePictureInput");
const uploadPictureBtn = document.querySelector("#uploadPictureBtn");
const removePictureBtn = document.querySelector("#removePictureBtn");
const pictureMessage = document.querySelector("#pictureMessage");


function displayProfilePicture(imageUrl) {
    if (!profileAvatarImage || !profileAvatar) {
        return;
    }

    if (imageUrl) {
        profileAvatarImage.src = imageUrl;
        profileAvatarImage.hidden = false;
        profileAvatar.hidden = true;

        if (headerAvatar) {
            headerAvatar.style.backgroundImage = `url("${imageUrl}")`;
            headerAvatar.style.backgroundSize = "cover";
            headerAvatar.style.backgroundPosition = "center";
            headerAvatar.style.color = "transparent";
        }

        if (removePictureBtn) {
            removePictureBtn.hidden = false;
        }
    } else {
        profileAvatarImage.removeAttribute("src");
        profileAvatarImage.hidden = true;
        profileAvatar.hidden = false;

        if (headerAvatar) {
            headerAvatar.style.backgroundImage = "";
            headerAvatar.style.color = "";
        }

        if (removePictureBtn) {
            removePictureBtn.hidden = true;
        }
    }
}


if (uploadPictureBtn && profilePictureInput) {
    uploadPictureBtn.addEventListener("click", () => {
        profilePictureInput.click();
    });
}



if (profilePictureInput) {
    profilePictureInput.addEventListener("change", async () => {
        const file = profilePictureInput.files[0];

        if (!file) return;

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (!allowedTypes.includes(file.type)) {
            pictureMessage.textContent =
                "Please select a JPG, PNG or WebP image.";
            pictureMessage.className = "error";
            profilePictureInput.value = "";
            return;
        }

        if (file.size > 2 * 1024 * 1024) {
            pictureMessage.textContent =
                "Your image must be smaller than 2 MB.";
            pictureMessage.className = "error";
            profilePictureInput.value = "";
            return;
        }

        try {
            pictureMessage.textContent = "Uploading your photo...";
            pictureMessage.className = "";

            // Retrieve the CSRF token.
            const sessionResponse = await fetch("/api/session");

            if (!sessionResponse.ok) {
                throw new Error("Your session has expired. Please sign in again.");
            }

            const session = await sessionResponse.json();

            // Prepare the image for upload.
            const formData = new FormData();
            formData.append("profilePicture", file);

            const response = await fetch("/api/freelancer/profile-picture", {
                method: "POST",
                headers: {
                    "x-csrf-token": session.csrf
                },
                body: formData
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Unable to upload your photo.");
            }

            // Display the saved image.
            displayProfilePicture(
                `${data.profilePicture}?v=${Date.now()}`
            );

            pictureMessage.textContent =
                "Profile picture updated successfully!";
            pictureMessage.className = "";

        } catch (error) {
            pictureMessage.textContent = error.message;
            pictureMessage.className = "error";

        } finally {
            profilePictureInput.value = "";
        }
    });
}


if (removePictureBtn) {
    removePictureBtn.addEventListener("click", async () => {
        try {
            pictureMessage.textContent = "Removing your photo...";
            pictureMessage.className = "";

            const sessionResponse = await fetch("/api/session");

            if (!sessionResponse.ok) {
                throw new Error("Your session has expired. Please sign in again.");
            }

            const session = await sessionResponse.json();

            const response = await fetch("/api/freelancer/profile-picture", {
                method: "DELETE",
                headers: {
                    "x-csrf-token": session.csrf
                }
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Unable to remove your photo.");
            }

            // Restore the initials avatar.
            displayProfilePicture(null);

            pictureMessage.textContent =
                "Profile picture removed successfully.";
            pictureMessage.className = "";

        } catch (error) {
            pictureMessage.textContent = error.message;
            pictureMessage.className = "error";
        }
    });
}



const headerName = document.querySelector(".profile strong");
const headerAvatar = document.querySelector(".profile .avatar");
const availabilityStatus = document.querySelector("#availabilityStatus");


let savedProfile = {
    fullName: fullNameInput ? fullNameInput.value : "",
    professionalTitle: professionalTitleInput ? professionalTitleInput.value : "",
    country: countryInput ? countryInput.value : "",
    experienceYears: experienceInput ? experienceInput.value : "",
    hourlyRate: hourlyRateInput ? hourlyRateInput.value : "",
    availability: availabilityInput ? availabilityInput.value : "",
    bio: bioInput ? bioInput.value : ""
};


async function loadFreelancerProfile() {
    try {
        const response = await fetch("/api/freelancer/profile", {
            method: "GET",
            credentials: "same-origin"
        });

        if (!response.ok) {
            throw new Error("Unable to load freelancer profile.");
        }

        const profile = await response.json();

        displayProfilePicture(profile.ProfilePicture);

        savedProfile = {
            fullName: profile.FullName,
            professionalTitle: profile.Title,
            country: profile.Country,
            experienceYears: profile.ExperienceYears,
            hourlyRate: profile.HourlyRate,
            availability: String(profile.Availability || "Available").toLowerCase(),
            bio: profile.Bio || ""
        };

        fullNameInput.value = savedProfile.fullName;
        professionalTitleInput.value = savedProfile.professionalTitle;
        countryInput.value = savedProfile.country;
        experienceInput.value = savedProfile.experienceYears;
        hourlyRateInput.value = savedProfile.hourlyRate;
        availabilityInput.value = savedProfile.availability;
        bioInput.value = savedProfile.bio;

        if (profileName) {
            profileName.textContent = savedProfile.fullName;
        }

        if (profileTitle) {
            profileTitle.textContent = savedProfile.professionalTitle;
        }

        if (profileDetails) {
            profileDetails.textContent =
                `${savedProfile.country}  ${savedProfile.experienceYears} years experience $${Number(savedProfile.hourlyRate).toLocaleString()}/hour`;
        }

        const initials = savedProfile.fullName
            .trim()
            .split(/\s+/)
            .map(part => part[0].toUpperCase())
            .slice(0, 2)
            .join("");

        if (profileAvatar) {
            profileAvatar.textContent = initials;
        }

        if (headerAvatar) {
            headerAvatar.textContent = initials;
        }

        if (headerName) {
            headerName.textContent = savedProfile.fullName;
        }

        try {
            if (savedProfile.fullName) {
                sessionStorage.setItem("neuroh_freelancername", savedProfile.fullName);
            }
        } catch (storageError) {
            // Ignore storage access errors
        }

        if (availabilityStatus) {
            const availabilityLabels = {
                available: "Available",
                busy: "Busy",
                unavailable: "Unavailable"
            };

            availabilityStatus.textContent =
                availabilityLabels[savedProfile.availability] ||
                savedProfile.availability;
        }

        const totalEarnings = document.querySelector("#totalEarnings");
        const avgRating = document.querySelector("#avgRating");
        const completedProjects = document.querySelector("#completedProjects");

        if (totalEarnings) {
            totalEarnings.textContent =
                `${Number(profile.TotalEarnings || 0).toLocaleString("en-LK")}`;
        }

        if (avgRating) {
            const rating = Number(profile.AverageRating);

            avgRating.textContent =
                rating > 0 ? `${rating.toFixed(2)} / 5` : "No ratings yet";
        }

        if (completedProjects) {
            completedProjects.textContent =
                Number(profile.CompletedProjects || 0).toLocaleString("en-LK");
        }

        const bioDisplay = document.querySelector("#profileBioDisplay");

        if (bioDisplay) {
            bioDisplay.textContent = savedProfile.bio;
        }

        console.log("Freelancer profile loaded successfully!");

    } catch (error) {
        console.error("Profile loading failed:", error);
    }
}

async function loadAvailableSkills() {
    try {
        const response = await fetch("/api/freelancer/available-skills", {
            method: "GET",
            credentials: "same-origin"
        });

        if (!response.ok) {
            throw new Error("Unable to load available skills.");
        }

        const skills = await response.json();

        skillNameInput.replaceChildren();

        const defaultOption = document.createElement("option");
        defaultOption.value = "";
        defaultOption.textContent = "Select a skill";
        defaultOption.disabled = true;
        defaultOption.selected = true;

        skillNameInput.appendChild(defaultOption);

        skills.forEach((skill) => {
            const option = document.createElement("option");
            option.value = skill.SkillID;
            option.textContent = skill.SkillName;

            skillNameInput.appendChild(option);
        });

    } catch (error) {
        console.error("Error loading available skills:", error);
        skillNameInput.replaceChildren();

        const option = document.createElement("option");
        option.value = "";
        option.textContent = "Unable to load skills";

        skillNameInput.appendChild(option);
    }
}

function openProfileForm() {
    if (!profileForm || !profileDisplay) {
        return;
    }

    fullNameInput.value = savedProfile.fullName;
    professionalTitleInput.value = savedProfile.professionalTitle;
    countryInput.value = savedProfile.country;
    experienceInput.value = savedProfile.experienceYears;
    hourlyRateInput.value = savedProfile.hourlyRate;
    availabilityInput.value = savedProfile.availability;
    bioInput.value = savedProfile.bio;

    profileDisplay.hidden = true;
    profileForm.hidden = false;

    if (profileMessage) {
        profileMessage.textContent = "";
    }

    const profileSection = document.querySelector("#profile");

    if (profileSection) {
        profileSection.scrollIntoView({
            behavior: "smooth"
        });
    }
}


if (editProfileButton) {
    editProfileButton.addEventListener("click", openProfileForm);
}

const bannerEditLink = document.querySelector(".welcome a[href='#profile']");

if (bannerEditLink) {
    bannerEditLink.addEventListener("click", (event) => {
        event.preventDefault();
        openProfileForm();
    });
}


if (cancelProfileButton) {
    cancelProfileButton.addEventListener("click", () => {
        profileForm.hidden = true;
        profileDisplay.hidden = false;

        if (profileMessage) {
            profileMessage.textContent = "";
        }
    });
}

if (profileForm) {
    profileForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const sessionResponse = await fetch("/api/session", {
            method: "GET",
            credentials: "same-origin"
        });

        if (!sessionResponse.ok) {
            throw new Error("Your session has expired. Please sign in again.");
        }

        const session = await sessionResponse.json();

        const updatedProfile = {
            fullName: fullNameInput.value.trim(),
            professionalTitle: professionalTitleInput.value.trim(),
            country: countryInput.value.trim(),
            experienceYears: experienceInput.value,
            hourlyRate: hourlyRateInput.value,
            availability: availabilityInput.value,
            bio: bioInput.value.trim()
        };

        const response = await fetch("/api/freelancer/profile", {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                "x-csrf-token": session.csrf
            },
            credentials: "same-origin",
            body: JSON.stringify(updatedProfile)
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(
                result.error || "Unable to update your profile."
            );
        }

        savedProfile = updatedProfile;

        if (profileName) {
            profileName.textContent = savedProfile.fullName;
        }

        if (profileTitle) {
            profileTitle.textContent = savedProfile.professionalTitle;
        }

        if (profileDetails) {
            profileDetails.textContent =
                `${savedProfile.country} · ${savedProfile.experienceYears} years experience · $${Number(savedProfile.hourlyRate).toLocaleString()}/hour`;
        }

        const nameParts = savedProfile.fullName.trim().split(/\s+/);

        const initials = nameParts
            .filter(part => part.length > 0)
            .map(part => part[0].toUpperCase())
            .slice(0, 2)
            .join("");

        if (profileAvatar) {
            profileAvatar.textContent = initials;
        }

        if (headerAvatar) {
            headerAvatar.textContent = initials;
        }

        if (headerName) {
            headerName.textContent = savedProfile.fullName;
        }

        try {
            if (savedProfile.fullName) {
                sessionStorage.setItem("neuroh_freelancername", savedProfile.fullName);
            }
        } catch (storageError) {
            // Ignore storage access errors
        }

        if (availabilityStatus) {
            const availabilityText = {
                available: "Available",
                busy: "Busy",
                unavailable: "Unavailable"
            };

            availabilityStatus.textContent =
                availabilityText[savedProfile.availability] ||
                savedProfile.availability;
        }

        let bioDisplay = document.querySelector("#profileBioDisplay");

        if (!bioDisplay && profileDisplay) {
            bioDisplay = document.createElement("p");
            bioDisplay.id = "profileBioDisplay";
            bioDisplay.classList.add("muted");

            profileDisplay.appendChild(bioDisplay);
        }

        if (bioDisplay) {
            bioDisplay.textContent = savedProfile.bio;
        }

        profileForm.hidden = true;
        profileDisplay.hidden = false;

        if (profileMessage) {
            profileMessage.textContent = "Profile updated successfully!";
        }
    });
}

console.log("NeuroHire Freelancer Dashboard loaded successfully!");

async function loadFreelancerSkills() {
    try {
        const response = await fetch("/api/freelancer/skills", {
            method: "GET",
            credentials: "same-origin"
        });

        if (!response.ok) {
            throw new Error("Unable to load your saved skills.");
        }

        const skills = await response.json();

        freelanceSkills.length = 0;
        skillList.innerHTML = "";

        skills.forEach((skill) => {
            freelanceSkills.push({
                id: skill.FreelancerSkillID,
                skillId: skill.SkillID,
                name: skill.SkillName,
                level: skill.ProficiencyLevel,
                yearsExperience: skill.YearsExperience
            });

            const skillCard = document.createElement("div");
            skillCard.classList.add("skill-item");

            const skillText = document.createElement("div");

            const skillTitle = document.createElement("strong");
            skillTitle.textContent = skill.SkillName;

            const skillLevelText = document.createElement("small");
            skillLevelText.textContent =
                `${skill.ProficiencyLevel}· ${skill.YearsExperience} years experience`;

            skillText.appendChild(skillTitle);
            skillText.appendChild(skillLevelText);

            const removeButton = document.createElement("button");
            removeButton.type = "button";
            removeButton.textContent = "Remove";
            removeButton.classList.add("secondary-btn");

            removeButton.addEventListener("click", async () => {
                try {
                    removeButton.disabled = true;

                    const sessionResponse = await fetch("/api/session", {
                        method: "GET",
                        credentials: "same-origin"
                    });

                    if (!sessionResponse.ok) {
                        throw new Error("Your session has expired. Please sign in again.");
                    }

                    const session = await sessionResponse.json();

                    const deleteResponse = await fetch(
                        `/api/freelancer/skills/${skill.FreelancerSkillID}`,
                        {
                            method: "DELETE",
                            credentials: "same-origin",
                            headers: {
                                "x-csrf-token": session.csrf
                            }
                        }
                    );

                    const result = await deleteResponse.json();

                    if (!deleteResponse.ok) {
                        throw new Error(result.error || "Unable to remove skill.");
                    }

                    await loadFreelancerSkills();

                    skillMessage.textContent = "Skill removed successfully!";
                    skillMessage.className = "skill-message success";

                } catch (error) {
                    removeButton.disabled = false;
                    skillMessage.textContent = error.message;
                    skillMessage.className = "skill-message error";
                    console.error("Removing skill failed:", error);
                }
            });

            skillCard.appendChild(skillText);
            skillCard.appendChild(removeButton);

            skillList.appendChild(skillCard);
        });

        emptySkillsMessage.hidden = skills.length > 0;

        console.log("Freelancer skills loaded successfully!");

    } catch (error) {
        console.error("Saved skills loading failed:", error);
    }
}

const skillForm = document.querySelector("#skillForm");
const skillNameInput = document.querySelector("#skillName");
const skillLevelInput = document.querySelector("#skillLevel");
const skillExperienceInput = document.querySelector("#skillExperience");
const skillList = document.querySelector("#skillList");
const emptySkillsMessage = document.querySelector("#emptySkillsMessage");
const skillMessage = document.querySelector("#skillMessage");


const freelanceSkills = [];

if (
    skillForm &&
    skillNameInput &&
    skillLevelInput &&
    skillExperienceInput &&
    skillList &&
    emptySkillsMessage &&
    skillMessage
) {
    skillForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const skillId = Number(skillNameInput.value);
        const skillName = skillNameInput.options[
            skillNameInput.selectedIndex
        ].textContent;

        const skillLevel = skillLevelInput.value;
        const yearsExperience = Number(skillExperienceInput.value);

        if (
            !skillId ||
            !skillLevel ||
            !Number.isInteger(yearsExperience) ||
            yearsExperience < 0
        ) {
            skillMessage.textContent = "Please enter valid skill information.";
            skillMessage.className = "skill-message error";
            return;
        }

        const alreadyExists = freelanceSkills.some((skill) => {
            return skill.skillId === skillId;
        });

        if (alreadyExists) {
            skillMessage.textContent = "You have already added this skill!";
            skillMessage.className = "skill-message error";
            skillNameInput.focus();
            return;
        }

        try {
            const sessionResponse = await fetch("/api/session", {
                method: "GET",
                credentials: "same-origin"
            });

            if (!sessionResponse.ok) {
                throw new Error("Your session has expired. Please sign in again.");
            }

            const session = await sessionResponse.json();

            const response = await fetch("/api/freelancer/skills", {
                method: "POST",
                credentials: "same-origin",
                headers: {
                    "Content-Type": "application/json",
                    "x-csrf-token": session.csrf
                },
                body: JSON.stringify({
                    skillId,
                    proficiencyLevel: skillLevel,
                    yearsExperience
                })
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.error || "Unable to add skill.");
            }

            await loadFreelancerSkills();

            skillMessage.textContent = "Skill added successfully!";
            skillMessage.className = "skill-message success";

            skillForm.reset();
            skillExperienceInput.value = "0";
            skillLevelInput.value = "intermediate";
            skillNameInput.selectedIndex = 0;

            skillNameInput.focus();

        } catch (error) {
            skillMessage.textContent = error.message;
            skillMessage.className = "skill-message error";
            console.error("Adding skill failed:", error);
        }
    });

} else {
    console.error(
        "Skills form elements are missing. Please check the skills HTML IDs."
    );
}


const logoutButton = document.querySelector("#logoutButton");

if (logoutButton) {
    logoutButton.addEventListener("click", async () => {
        try {
            const sessionResponse = await fetch("/api/session", {
                method: "GET",
                credentials: "same-origin"
            });

            if (!sessionResponse.ok) {
                window.location.replace("login/");
                return;
            }

            const session = await sessionResponse.json();

            const response = await fetch("/api/session", {
                method: "DELETE",
                credentials: "same-origin",
                headers: {
                    "x-csrf-token": session.csrf
                }
            });

            if (!response.ok) {
                throw new Error("Unable to sign out. Please try again.");
            }

            window.location.replace("login/");

        } catch (error) {
            alert(error.message);
        }
    });
}
