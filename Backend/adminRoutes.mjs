import express from "express";
import { sql } from "./db.mjs";
import { hashPassword } from "./password.mjs";

const validID = (value) =>
  Number.isSafeInteger(Number(value)) &&
  Number(value) > 0 &&
  Number(value) <= 2147483647;

const fail = (status, message) => Object.assign(new Error(message), { status });

const ADMIN_ROLES = [
  "Administrator",
  "Platform Manager",
  "Dispute Officer",
  "Decision Maker",
];
const AVAILABILITY_STATES = ["Available", "Busy", "Unavailable"];
const PROJECT_STATUSES = [
  "Open",
  "Assigned",
  "In Progress",
  "Completed",
  "Cancelled",
];
const DISPUTE_STATUSES = [
  "Open",
  "Under Investigation",
  "Resolved",
  "Dismissed",
];

export function createAdminRouter(pool) {
  const router = express.Router();

  router.use((req, res, next) => {
    if (!req.session || req.session.role !== "Admin") {
      return res
        .status(403)
        .json({ error: "Administrator access is required." });
    }
    return next();
  });

  router.get("/overview", async (req, res) => {
    const result = await pool.request().query(`
      SELECT * FROM dbo.vw_AdminPlatformOverview;
      SELECT TOP (10) * FROM dbo.vw_AdminDisputeQueue
      ORDER BY CASE WHEN DisputeStatus IN ('Open', 'Under Investigation') THEN 0 ELSE 1 END, CreatedAt DESC;
    `);
    res.json({
      metrics: result.recordsets[0][0] || {},
      recentDisputes: result.recordsets[1],
    });
  });

  router.get("/users", async (req, res) => {
    const result = await pool.request().query(`
      SELECT * FROM dbo.vw_AdminFreelancers ORDER BY FreelancerID DESC;
      SELECT * FROM dbo.vw_AdminClients ORDER BY ClientID DESC;
      SELECT * FROM dbo.vw_AdminUsersSummary ORDER BY AdminID;
    `);
    res.json({
      freelancers: result.recordsets[0],
      clients: result.recordsets[1],
      admins: result.recordsets[2],
    });
  });

  router.patch("/users/freelancers/:id/availability", async (req, res) => {
    if (!validID(req.params.id)) throw fail(400, "Invalid freelancer ID.");
    const { availability } = req.body || {};
    if (!AVAILABILITY_STATES.includes(availability)) {
      throw fail(
        400,
        "Availability must be Available, Busy, or Unavailable.",
      );
    }

    await pool
      .request()
      .input("FreelancerID", sql.Int, Number(req.params.id))
      .input("Availability", sql.VarChar(20), availability)
      .execute("dbo.usp_AdminSetFreelancerAvailability");

    res.json({ updated: true, availability });
  });

  router.post("/users/admins", async (req, res) => {
    if (
      req.session.adminRole &&
      !["Administrator", "Platform Manager"].includes(req.session.adminRole)
    ) {
      throw fail(
        403,
        "Only Administrators or Platform Managers can add admin accounts.",
      );
    }

    const { fullName, email, password, adminRole } = req.body || {};
    if (
      typeof fullName !== "string" ||
      fullName.trim().length < 2 ||
      fullName.trim().length > 100 ||
      typeof email !== "string" ||
      email.trim().length < 5 ||
      email.trim().length > 100 ||
      typeof password !== "string" ||
      password.length < 8 ||
      password.length > 256 ||
      !ADMIN_ROLES.includes(adminRole)
    ) {
      throw fail(
        400,
        "Provide a valid full name, email, password (8+ characters), and admin role.",
      );
    }

    const passwordHash = await hashPassword(password);
    const result = await pool
      .request()
      .input("FullName", sql.VarChar(100), fullName.trim())
      .input("Email", sql.VarChar(100), email.trim().toLowerCase())
      .input("PasswordHash", sql.VarChar(255), passwordHash)
      .input("Role", sql.VarChar(50), adminRole)
      .output("NewAdminID", sql.Int)
      .execute("dbo.usp_AdminCreateAdminUser");

    res.status(201).json({ adminId: result.output.NewAdminID });
  });

  router.get("/categories", async (req, res) => {
    const result = await pool.request().query(`
      SELECT DISTINCT CategoryID, CategoryName, CategoryDescription
      FROM dbo.vw_AdminCategoriesAndSkills
      ORDER BY CategoryName;
      SELECT CategoryID, CategoryName, SkillID, SkillName, SkillDescription
      FROM dbo.vw_AdminCategoriesAndSkills
      WHERE SkillID IS NOT NULL
      ORDER BY CategoryName, SkillName;
    `);
    res.json({
      categories: result.recordsets[0],
      skills: result.recordsets[1],
    });
  });

  router.post("/categories", async (req, res) => {
    const { categoryName, description } = req.body || {};
    if (
      typeof categoryName !== "string" ||
      categoryName.trim().length < 2 ||
      categoryName.trim().length > 50 ||
      (description != null &&
        (typeof description !== "string" || description.length > 255))
    ) {
      throw fail(
        400,
        "Category name (2-50 chars) and optional description (<= 255 chars) are required.",
      );
    }

    const result = await pool
      .request()
      .input("CategoryID", sql.Int, null)
      .input("CategoryName", sql.VarChar(50), categoryName.trim())
      .input(
        "Description",
        sql.VarChar(255),
        description == null ? null : description.trim(),
      )
      .output("ResultCategoryID", sql.Int)
      .execute("dbo.usp_AdminUpsertSkillCategory");

    res.status(201).json({ categoryId: result.output.ResultCategoryID });
  });

  router.put("/categories/:id", async (req, res) => {
    if (!validID(req.params.id)) throw fail(400, "Invalid category ID.");
    const { categoryName, description } = req.body || {};
    if (
      typeof categoryName !== "string" ||
      categoryName.trim().length < 2 ||
      categoryName.trim().length > 50 ||
      (description != null &&
        (typeof description !== "string" || description.length > 255))
    ) {
      throw fail(
        400,
        "Category name (2-50 chars) and optional description (<= 255 chars) are required.",
      );
    }

    await pool
      .request()
      .input("CategoryID", sql.Int, Number(req.params.id))
      .input("CategoryName", sql.VarChar(50), categoryName.trim())
      .input(
        "Description",
        sql.VarChar(255),
        description == null ? null : description.trim(),
      )
      .output("ResultCategoryID", sql.Int)
      .execute("dbo.usp_AdminUpsertSkillCategory");

    res.json({ updated: true });
  });

  router.post("/skills", async (req, res) => {
    const { categoryId, skillName, description } = req.body || {};
    if (
      !validID(categoryId) ||
      typeof skillName !== "string" ||
      skillName.trim().length < 1 ||
      skillName.trim().length > 80 ||
      (description != null &&
        (typeof description !== "string" || description.length > 255))
    ) {
      throw fail(
        400,
        "Select a valid category and provide a skill name (1-80 chars).",
      );
    }

    const result = await pool
      .request()
      .input("SkillID", sql.Int, null)
      .input("CategoryID", sql.Int, Number(categoryId))
      .input("SkillName", sql.VarChar(80), skillName.trim())
      .input(
        "Description",
        sql.VarChar(255),
        description == null ? null : description.trim(),
      )
      .output("ResultSkillID", sql.Int)
      .execute("dbo.usp_AdminUpsertAISkill");

    res.status(201).json({ skillId: result.output.ResultSkillID });
  });

  router.put("/skills/:id", async (req, res) => {
    if (!validID(req.params.id)) throw fail(400, "Invalid skill ID.");
    const { categoryId, skillName, description } = req.body || {};
    if (
      !validID(categoryId) ||
      typeof skillName !== "string" ||
      skillName.trim().length < 1 ||
      skillName.trim().length > 80 ||
      (description != null &&
        (typeof description !== "string" || description.length > 255))
    ) {
      throw fail(
        400,
        "Select a valid category and provide a skill name (1-80 chars).",
      );
    }

    await pool
      .request()
      .input("SkillID", sql.Int, Number(req.params.id))
      .input("CategoryID", sql.Int, Number(categoryId))
      .input("SkillName", sql.VarChar(80), skillName.trim())
      .input(
        "Description",
        sql.VarChar(255),
        description == null ? null : description.trim(),
      )
      .output("ResultSkillID", sql.Int)
      .execute("dbo.usp_AdminUpsertAISkill");

    res.json({ updated: true });
  });

  router.get("/projects", async (req, res) => {
    const result = await pool.request().query(`
      SELECT * FROM dbo.vw_ClientProjectSummary ORDER BY ProjectID DESC;
      SELECT TOP (250) * FROM dbo.vw_AdminProposalMonitor ORDER BY SubmittedAt DESC, ProposalID DESC;
    `);
    res.json({
      projects: result.recordsets[0],
      proposals: result.recordsets[1],
    });
  });

  router.patch("/projects/:id/status", async (req, res) => {
    if (!validID(req.params.id)) throw fail(400, "Invalid project ID.");
    const { status } = req.body || {};
    if (!PROJECT_STATUSES.includes(status)) {
      throw fail(400, "Invalid project status.");
    }

    await pool
      .request()
      .input("ProjectID", sql.Int, Number(req.params.id))
      .input("ProjectStatus", sql.VarChar(20), status)
      .execute("dbo.usp_AdminUpdateProjectStatus");

    res.json({ updated: true, status });
  });

  router.get("/disputes", async (req, res) => {
    const result = await pool.request().query(`
      SELECT * FROM dbo.vw_AdminDisputeQueue
      ORDER BY CASE WHEN DisputeStatus IN ('Open', 'Under Investigation') THEN 0 ELSE 1 END,
               CreatedAt DESC,
               DisputeID DESC;
    `);
    res.json({ disputes: result.recordset });
  });

  router.patch("/disputes/:id", async (req, res) => {
    if (!validID(req.params.id)) throw fail(400, "Invalid dispute ID.");
    const { status, resolutionNotes } = req.body || {};

    if (!DISPUTE_STATUSES.includes(status)) {
      throw fail(400, "Invalid dispute status.");
    }
    if (
      ["Resolved", "Dismissed"].includes(status) &&
      (typeof resolutionNotes !== "string" || resolutionNotes.trim().length < 3)
    ) {
      throw fail(
        400,
        "Resolution notes (at least 3 characters) are required to resolve or dismiss a dispute.",
      );
    }
    if (
      resolutionNotes != null &&
      (typeof resolutionNotes !== "string" || resolutionNotes.length > 2000)
    ) {
      throw fail(400, "Resolution notes cannot exceed 2000 characters.");
    }

    await pool
      .request()
      .input("DisputeID", sql.Int, Number(req.params.id))
      .input("DisputeStatus", sql.VarChar(20), status)
      .input(
        "ResolutionNotes",
        sql.VarChar(sql.MAX),
        resolutionNotes == null ? "" : resolutionNotes.trim(),
      )
      .input("AdminID", sql.Int, req.session.id)
      .execute("dbo.usp_AdminResolveDispute");

    res.json({ updated: true, status });
  });

  router.get("/reports", async (req, res) => {
    const { startDate, endDate } = req.query;
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    const parsedStart =
      typeof startDate === "string" && datePattern.test(startDate)
        ? startDate
        : null;
    const parsedEnd =
      typeof endDate === "string" && datePattern.test(endDate) ? endDate : null;

    const [
      overviewResult,
      projectReport,
      freelancerReport,
      clientReport,
      serviceReport,
      revenueReport,
      projectPayments,
    ] = await Promise.all([
      pool.request().query("SELECT * FROM dbo.vw_AdminPlatformOverview;"),
      pool
        .request()
        .query("SELECT * FROM dbo.vw_ClientProjectSummary ORDER BY ProjectID DESC;"),
      pool
        .request()
        .query("SELECT * FROM dbo.vw_AdminFreelancers ORDER BY TotalEarnings DESC, AverageRating DESC;"),
      pool
        .request()
        .query("SELECT * FROM dbo.vw_AdminClients ORDER BY TotalSpent DESC, ProjectCount DESC;"),
      pool.request().execute("dbo.usp_AdminReportServicesByCategory"),
      pool
        .request()
        .input("StartDate", sql.Date, parsedStart)
        .input("EndDate", sql.Date, parsedEnd)
        .execute("dbo.usp_GeneratePaymentRevenueReport"),
      pool
        .request()
        .query("SELECT * FROM dbo.vw_ProjectPaymentSummary ORDER BY ProjectID DESC;"),
    ]);

    res.json({
      overview: overviewResult.recordset[0] || {},
      projectReport: projectReport.recordset,
      freelancerReport: freelancerReport.recordset,
      clientReport: clientReport.recordset,
      serviceReport: serviceReport.recordset,
      paymentRevenueReport: revenueReport.recordset,
      projectPaymentSummary: projectPayments.recordset,
    });
  });

  return router;
}
