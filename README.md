# NeuroHire AI – AI-Powered Freelancing Platform

An AI-powered freelancing platform designed to connect clients with skilled freelancers through intelligent project matching, proposal management, secure payments, and administrative oversight.

---

## 📌 Project Overview

**NeuroHire AI** is a team-based software development project focused on building a freelancing platform that integrates artificial intelligence into the traditional freelancing workflow.

The system is designed to support:

- Freelancer registration and skill management.
- Client registration and project creation.
- AI-assisted project matching.
- Proposal submission and management.
- Project assignments and tracking.
- Secure payment and escrow management.
- Reviews, ratings, and dispute resolution.
- Administrative monitoring and analytics.

We built it as a team using GitHub for version control, HTML, CSS and JavaScript for the frontend, Node.js (Express) for the backend, and Microsoft SQL Server for the database.

---

## 📊 Where the Project Stands

| Component | Status |
|---|---|
| GitHub repository and feature branches | ✅ Done |
| Database design (tables, keys, constraints) | ✅ Done |
| Database module scripts (01–05) | ✅ Done |
| Sample data | ✅ Done |
| Triggers, functions, views and stored procedures | ✅ Done |
| Shared stylesheet and main navigation page | ✅ Done |
| Backend server (Node.js / Express) | ✅ Done |
| Freelancer module | ✅ Done |
| Client and project module | ✅ Done |
| Proposal and assignment module | ✅ Done |
| Payment and review module | ✅ Done |
| Administration module | 🔄 In progress – the dashboard scripts and styling are in, but they still need to be linked to the admin pages and the backend |

---

## 🗄️ 1. Database

**Database:** `NeuroLanceHubDB`  
**Platform:** Microsoft SQL Server  
**Local development instance:** `.\SQLEXPRESS`

### What the database covers

- 14 core tables with primary keys, foreign keys and auto-incrementing IDs.
- CHECK and UNIQUE constraints (for example on emails and bids).
- Financial rules enforced in the database, such as Gross = Net + Fee.
- Sample data so the system can be tested straight away.
- Triggers that keep project, proposal, payment and rating data in sync.
- Functions for platform fees and freelancer and client ratings.
- Views for project, payment and review summaries.
- Stored procedures for creating projects, finding freelancers by skill, recording payments and generating revenue reports.

### Database scripts

| File | What it does |
|---|---|
| `setup_database.sql` | Creates the `NeuroLanceHubDB` database |
| `01_freelancer_module.sql` | Freelancer, skills and AI service tables |
| `02_client_project_module.sql` | Client and project tables |
| `03_proposals_and_assignments.sql` | Proposal and assignment tables |
| `04_payments_and_reviews.sql` | Payment and review tables |
| `05_admin_and_disputes.sql` | Admin and dispute tables |
| `06_database_objects.sql` | Shared triggers, functions, views and procedures |
| `06_freelancer_permissions.sql` | Database permissions for the freelancer module |
| `07_sample_data.sql` | Sample records for testing |
| `08_payment_review_module.sql` | Payment and review logic |
| `09_payment_web_support.sql` | Views and procedures used by the payment pages |
| `10_member2_client_project_permissions.sql` | Database permissions for the client module |
| `tests/08_payment_review_smoke_test.sql` | Quick test for the payment and review module |

---

## 🎨 2. Shared Design

Every module uses the same stylesheet, `Shared/styles.css`, so the whole site has one look: the same colours, fonts, buttons, cards, forms and spacing. The logo is in `Shared/neurohire-mark.svg`.

---

## 🏗️ 3. Application Structure

```text
NeuroHire-AI-Freelancing-Platform/
│
├── Application/
│   ├── index.html          (main page – choose a portal)
│   ├── freelancer/         (registration, login, dashboard)
│   ├── client/             (login, projects)
│   ├── proposals/          (proposals and assignments)
│   ├── payments/           (payments and reviews)
│   └── admin/              (admin dashboard and sign-in, in progress)
│
├── Backend/
│   ├── server.mjs          (Express server and API)
│   ├── client-project-routes.mjs
│   ├── db.mjs
│   ├── password.mjs
│   ├── setup.mjs
│   └── tests/
│
├── Database/               (SQL scripts listed above)
│
├── Shared/
│   ├── styles.css
│   └── neurohire-mark.svg
│
├── package.json
└── README.md
```

### Modules

| Module | What it does |
|---|---|
| Freelancer | Registration, profile, skills and browsing projects |
| Client | Client login, posting and managing projects |
| Proposals | Sending, reviewing, accepting and rejecting proposals; assignments |
| Payments | Payment history, payment status and reviews |
| Admin | Admin sign-in, transactions, disputes, skills, assignments and reports (in progress) |

---

## 👥 4. Team

| Team Member | Branch | Module |
|---|---|---|
| Team Leader | `main` | Database, shared design and integration |
| Member 1 | `feature/freelancer-module` | Freelancer |
| Member 2 | `feature/client-project-module` | Client & Projects |
| Member 3 | `feature/proposal-assignment` | Proposals & Assignments |
| Member 4 | `feature/payment-review` | Payments & Reviews |
| Member 5 | `feature/admin-reports` | Administration & Disputes |

---

## ⚙️ 5. Running the Project

### What you need

- Git
- Node.js 24
- Microsoft SQL Server and SQL Server Management Studio (SSMS)
- Visual Studio Code or another code editor

### Step 1 – Get the code

```bash
git clone https://github.com/Zayd-Isa/NeuroHire-AI-Freelancing-Platform.git
cd NeuroHire-AI-Freelancing-Platform
npm install
```

### Step 2 – Set up the database

1. Open SSMS and connect to your local SQL Server.
2. Run `Database/setup_database.sql`.
3. Run the numbered scripts in the `Database` folder in order, from `01` to `10`.
4. Refresh the Databases folder and check that `NeuroLanceHubDB` and its tables are there.

### Step 3 – Connect the backend

Copy `Backend/.env.example` to `Backend/.env` and fill in your SQL Server login details.

### Step 4 – Start the server

```bash
npm start
```

Then open `http://127.0.0.1:3000` in your browser.

---

## 🔀 6. How We Worked with Git

Each member worked on their own feature branch and sent their work to `main` through a pull request. Nobody pushes straight to `main` – it is protected, and every pull request is reviewed before it is merged.

```bash
git checkout main
git pull origin main
git checkout -b feature/your-module

git add .
git commit -m "Describe your change"
git push origin feature/your-module
```

After pushing, open a pull request on GitHub with `main` as the base branch.

---

## 🎯 7. Milestones

### Foundation

- [x] Create the GitHub repository and feature branches.
- [x] Design the database and create the 14 core tables.
- [x] Add keys, relationships and constraints.
- [x] Merge the database scripts into `main`.
- [x] Add the shared stylesheet and main navigation page.

### Database

- [x] Add sample data.
- [x] Add triggers.
- [x] Add user-defined functions.
- [x] Add views.
- [x] Add stored procedures.

### Frontend and backend

- [x] Freelancer module.
- [x] Client and project module.
- [x] Proposal and assignment module.
- [x] Payment and review module.
- [x] Admin dashboard scripts and styling.
- [ ] Connect the admin pages to the backend.
- [x] Connect the frontend to the database through the backend.

### Testing and submission

- [ ] Final testing of all user workflows.
- [ ] Database screenshots and evidence for the coursework.
- [ ] Final submission.

---

**Repository:** [NeuroHire-AI-Freelancing-Platform](https://github.com/Zayd-Isa/NeuroHire-AI-Freelancing-Platform)

---

*NeuroHire AI – Building a smarter freelancing experience.*[ggg.pdf](https://github.com/user-attachments/files/35334580/ggg.pdf)
