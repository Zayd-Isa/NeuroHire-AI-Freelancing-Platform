import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { randomBytes, randomUUID, createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { sql, databaseConfig } from "./db.mjs";
import { hashPassword, verifyPassword } from "./password.mjs";
import multer from "multer";
import { fileTypeFromFile } from "file-type";
import fs from "node:fs/promises";
import { clientRouter, clientAuthRouter } from "./client-project-routes.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));

const freelancerUploadsDir = path.join(
  root,
  "uploads",
  "freelancers"
);

await fs.mkdir(freelancerUploadsDir, { recursive: true });

const profilePictureUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, callback) => {
      callback(null, freelancerUploadsDir);
    },

    filename: (req, file, callback) => {
      const extension = {
        "image/jpeg": ".jpg",
        "image/png": ".png",
        "image/webp": ".webp",
      }[file.mimetype];

      callback(null, `${randomUUID()}${extension}`);
    },
  }),

  limits: {
    fileSize: 2 * 1024 * 1024,
    files: 1,
  },

  fileFilter: (req, file, callback) => {
    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.mimetype)) {
      return callback(new Error("Only JPG, PNG and WebP images are allowed."));
    }

    callback(null, true);
  },
});

const port = Number(process.env.PORT || 3000);
const origin = process.env.APP_ORIGIN || `http://127.0.0.1:${port}`;
const feeBps = Number(process.env.PLATFORM_FEE_BPS || 1000);

if (!Number.isInteger(feeBps) || feeBps < 0 || feeBps > 9999)
  throw new Error("Invalid PLATFORM_FEE_BPS.");

const pool = await new sql.ConnectionPool(databaseConfig()).connect();
const dummyHash = await hashPassword(randomBytes(32).toString("hex"));
const app = express();
const sessions = new Map();
const sessionAge = 60 * 60 * 1000;
const digest = (value) => createHash("sha256").update(value).digest("hex");
const token = () => randomBytes(32).toString("hex");
const cookie = (value, age) =>
  `nh_payment_session=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
setInterval(() => {
  for (const [key, session] of sessions)
    if (session.expires < Date.now()) sessions.delete(key);
}, 60000).unref();

app.disable("x-powered-by");
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: { "upgrade-insecure-requests": null },
    },
  }),
);

app.use(express.json({ limit: "16kb" }));
app.use(
  "/api",
  rateLimit({
    windowMs: 60000,
    limit: 180,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many requests. Please wait a minute." },
  }),
);

app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (!["GET", "HEAD"].includes(req.method) && req.get("origin") !== origin)
    return res
      .status(403)
      .json({ error: "This request must come from the payment workspace." });
  const raw = (req.headers.cookie || "")
    .split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith("nh_payment_session="))
    ?.split("=")[1];
  const key = raw && digest(raw);
  const session = key && sessions.get(key);
  if (session && session.expires > Date.now()) {
    req.session = session;
    req.sessionKey = key;
  }
  next();
});


app.use("/api/client", clientAuthRouter({ pool, sql }));

const registrationLimiter = rateLimit({
  windowMs: 15*60*1000,
  limit: 8,
  standardHeaders: "draft-8",
  legacyHeaders:false,
  message: {error: "Too many registration attempts. Please try again later."},
});

app.post("/api/freelancer/register", registrationLimiter,async(req,res)=>{
  const{
    fullName,email,password,title,country,hourlyRate,experienceYears,bio,
  } = req.body || {};

  if(typeof fullName !== "string" ||
    !fullName.trim() ||
    fullName.trim().length >100 ||

    typeof email !== "string" ||
    email.length > 100 ||
    typeof title !== "string" ||
    !title.trim() ||
    title.trim().length > 100 ||

    typeof country !== "string" ||
    !country.trim() ||
    country.trim().length > 60 ||

    typeof bio !== "string" ||
    bio.length > 10000
) {
  return res.status(400).json({
    error: "Please provide valid registration details.",
  });
}

const normalizedEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return res.status(400).json({ error: "Enter a valid email address." });
  }

  if (
    typeof password !== "string" ||
    password.length < 8 ||
    password.length > 256 ||
    !/[A-Z]/.test(password) ||
    !/[a-z]/.test(password) ||
    !/[0-9]/.test(password)
  ) {
    return res.status(400).json({
      error: "Password must contain 8-256 characters, an uppercase letter, a lowercase letter, and a number.",
    });
  }


  if (
    typeof hourlyRate !== "number" ||
    !Number.isFinite(hourlyRate) ||
    !/^\d{1,8}(\.\d{1,2})?$/.test(String(hourlyRate))
  ) {
    return res.status(400).json({ error: "Enter a valid hourly rate." });
  }


  if (
    !Number.isInteger(experienceYears) ||
    experienceYears < 0 ||
    experienceYears > 2147483647
  ) {
    return res.status(400).json({
      error: "Enter a valid number of experience years.",
    });
  }

  const hashedPassword = await hashPassword(password);

  try {
    const result = await pool
      .request()
      .input("FullName", sql.VarChar(100), fullName.trim())
      .input("Email", sql.VarChar(100), normalizedEmail)
      .input("Password", sql.VarChar(255), hashedPassword)
      .input("Title", sql.VarChar(100), title.trim())
      .input("Bio", sql.VarChar(sql.MAX), bio.trim() || null)
      .input("HourlyRate", sql.Decimal(10, 2), hourlyRate)
      .input("ExperienceYears", sql.Int, experienceYears)
      .input("Country", sql.VarChar(60), country.trim())
      .query(`
        INSERT INTO dbo.Freelancers
          (FullName, Email, Password, Title, Bio,
           HourlyRate, ExperienceYears, Country)
        OUTPUT INSERTED.FreelancerID AS FreelancerID
        VALUES
          (@FullName, @Email, @Password, @Title, @Bio,
           @HourlyRate, @ExperienceYears, @Country);
      `);

    res.status(201).json({
      message: "Freelancer account created successfully.",
      freelancerId: result.recordset[0].FreelancerID,
    });
  } catch (error) {
    const number = error.number ?? error.originalError?.info?.number;

    if([2601,2627].includes(number)) {
      return res.status(409).json({
        error: "An account with this email already exists.",
      });
    }

    throw error;
  }

});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 12,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many sign-in attempts. Please wait 15 minutes." },
});
app.post("/api/session", loginLimiter, async (req, res) => {
  const { role, email, password } = req.body || {};
  if (
    !["Client", "Freelancer", "Admin"].includes(role) ||
    typeof email !== "string" ||
    email.length > 100 ||
    typeof password !== "string" ||
    password.length < 1 ||
    password.length > 256
  )
    return res
      .status(400)
      .json({ error: "Enter your role, email, and password." });
  const result = await pool
    .request()
    .input("Role", sql.VarChar(20), role)
    .input("Email", sql.VarChar(100), email.trim().toLowerCase())
    .execute("dbo.usp_PaymentLoginAccount");
  const account = result.recordset?.[0];
  const hash = account?.Password?.startsWith("scrypt$")
    ? account.Password
    : dummyHash;
  const valid = await verifyPassword(password, hash);
  if (!account || hash === dummyHash || !valid)
    return res
      .status(401)
      .json({ error: "Email, password, or role is incorrect." });
  if (req.sessionKey) sessions.delete(req.sessionKey);
  const raw = token();
  sessions.set(digest(raw), {
    id: account.AccountID,
    role,
    name: account.FullName,
    csrf: token(),
    expires: Date.now() + sessionAge,
  });
  res.setHeader("Set-Cookie", cookie(raw, sessionAge / 1000));
  res.json({ role });
});
// Public registration route (does not require an existing login session)
app.use("/api/client", clientAuthRouter({ pool, sql }));

app.use("/api", (req, res, next) => {
  if (!req.session)
    return res.status(401).json({ error: "Please sign in to continue." });
  if (
    !["GET", "HEAD"].includes(req.method) &&
    req.get("x-csrf-token") !== req.session.csrf
  )
    return res
      .status(403)
      .json({ error: "Your session token is invalid. Refresh the page." });
  next();
});


app.get("/api/proposals/projects", async (req, res, next) => {
  try {
    if (req.session.role !== "Freelancer") {
      return res.status(403).json({
        error: "Only freelancers can view available projects."
      });
    }

    const result = await pool.request()
      .input("FreelancerID", sql.Int, req.session.id)
      .query(`
        SELECT
          p.ProjectID,
          p.Title,
          p.Description,
          p.Scope,
          p.Budget,
          p.DurationWeeks,
          p.DeadlineDate,
          p.CreatedAt
        FROM dbo.Projects p
        WHERE p.ProjectStatus = 'Open'
          AND NOT EXISTS (
            SELECT 1
            FROM dbo.Proposals pr
            WHERE pr.ProjectID = p.ProjectID
              AND pr.FreelancerID = @FreelancerID
          )
        ORDER BY p.CreatedAt DESC;
      `);

    res.json(result.recordset);

  } catch (error) {
    next(error);
  }
});


app.get("/api/proposals/my", async (req, res, next) => {
  try {
    if (req.session.role !== "Freelancer") {
      return res.status(403).json({
        error: "Only freelancers can view their proposals."
      });
    }

    const result = await pool.request()
      .input("FreelancerID", sql.Int, req.session.id)
      .query(`
        SELECT
          pr.ProposalID,
          pr.ProjectID,
          p.Title AS ProjectTitle,
          pr.CoverLetter,
          pr.BidAmount,
          pr.EstimatedDays,
          pr.ProposalStatus,
          pr.SubmittedAt
        FROM dbo.Proposals pr
        INNER JOIN dbo.Projects p
          ON pr.ProjectID = p.ProjectID
        WHERE pr.FreelancerID = @FreelancerID
        ORDER BY pr.SubmittedAt DESC;
      `);

    res.json(result.recordset);

  } catch (error) {
    next(error);
  }
});

app.get("/api/proposals/received", async (req, res, next) => {
  try {
    if (req.session.role !== "Client") {
      return res.status(403).json({
        error: "Only clients can view received proposals."
      });
    }

    const result = await pool.request()
      .input("ClientID", sql.Int, req.session.id)
      .query(`
        SELECT
          pr.ProposalID,
          pr.ProjectID,
          p.Title AS ProjectTitle,
          pr.FreelancerID,
          f.FullName AS FreelancerName,
          pr.CoverLetter,
          pr.BidAmount,
          pr.EstimatedDays,
          pr.ProposalStatus,
          pr.SubmittedAt
        FROM dbo.Proposals pr
        INNER JOIN dbo.Projects p
          ON pr.ProjectID = p.ProjectID
        INNER JOIN dbo.Freelancers f
          ON pr.FreelancerID = f.FreelancerID
        WHERE p.ClientID = @ClientID
        ORDER BY pr.SubmittedAt DESC;
      `);

    res.json(result.recordset);

  } catch (error) {
    next(error);
  }
});

app.post("/api/proposals/:id/accept", async (req, res, next) => {
  const transaction = new sql.Transaction(pool);

  try {
    if (req.session.role !== "Client") {
      return res.status(403).json({
        error: "Only clients can accept proposals."
      });
    }

    const proposalId = Number(req.params.id);

    if (!Number.isInteger(proposalId) || proposalId <= 0) {
      return res.status(400).json({
        error: "Invalid proposal ID."
      });
    }

    await transaction.begin();

    const checkResult = await transaction.request()
      .input("ProposalID", sql.Int, proposalId)
      .input("ClientID", sql.Int, req.session.id)
      .query(`
        SELECT
          pr.ProposalID,
          pr.ProjectID,
          pr.FreelancerID,
          pr.BidAmount,
          pr.EstimatedDays
        FROM dbo.Proposals pr WITH (UPDLOCK, HOLDLOCK)
        INNER JOIN dbo.Projects p WITH (UPDLOCK, HOLDLOCK)
          ON pr.ProjectID = p.ProjectID
        WHERE pr.ProposalID = @ProposalID
          AND p.ClientID = @ClientID
          AND pr.ProposalStatus = 'Pending'
          AND p.ProjectStatus = 'Open'
          AND NOT EXISTS (
            SELECT 1
            FROM dbo.ProjectAssignments pa
            WHERE pa.ProjectID = pr.ProjectID
          );
      `);

    if (checkResult.recordset.length === 0) {
      await transaction.rollback();

      return res.status(409).json({
        error: "Proposal is unavailable, already processed, or does not belong to your project."
      });
    }

    const proposal = checkResult.recordset[0];

    const insertResult = await transaction.request()
      .input("ProjectID", sql.Int, proposal.ProjectID)
      .input("ProposalID", sql.Int, proposal.ProposalID)
      .input("FreelancerID", sql.Int, proposal.FreelancerID)
      .input("ClientID", sql.Int, req.session.id)
      .input("AgreedPrice", sql.Decimal(10, 2), proposal.BidAmount)
      .input("EstimatedDays", sql.Int, proposal.EstimatedDays)
      .query(`
        DECLARE @NewAssignment TABLE (
        AssignmentID INT
    );

    INSERT INTO dbo.ProjectAssignments (
        ProjectID,
        ProposalID,
        FreelancerID,
        ClientID,
        AgreedPrice,
        ExpectedCompletionDate
    )
    OUTPUT INSERTED.AssignmentID
    INTO @NewAssignment (AssignmentID)
    VALUES (
        @ProjectID,
        @ProposalID,
        @FreelancerID,
        @ClientID,
        @AgreedPrice,
        DATEADD(day, @EstimatedDays, CAST(GETDATE() AS date))
    );

    SELECT AssignmentID
    FROM @NewAssignment;
      `);

    await transaction.commit();

    res.status(201).json({
      message: "Proposal accepted and assignment created successfully.",
      assignmentId: insertResult.recordset[0].AssignmentID
    });

  } catch (error) {
    if (transaction._aborted !== true) {
      try {
        await transaction.rollback();
      } catch (rollbackError) {

      }
    }

    next(error);
  }
});

app.post("/api/proposals/:id/reject", async (req, res, next) => {
  try {
    if (req.session.role !== "Client") {
      return res.status(403).json({
        error: "Only clients can reject proposals."
      });
    }

    const proposalId = Number(req.params.id);

    if (!Number.isInteger(proposalId) || proposalId <= 0) {
      return res.status(400).json({
        error: "Invalid proposal ID."
      });
    }

    const result = await pool.request()
      .input("ProposalID", sql.Int, proposalId)
      .input("ClientID", sql.Int, req.session.id)
      .query(`
        UPDATE pr
        SET pr.ProposalStatus = 'Rejected'
        FROM dbo.Proposals pr
        INNER JOIN dbo.Projects p
          ON pr.ProjectID = p.ProjectID
        WHERE pr.ProposalID = @ProposalID
          AND p.ClientID = @ClientID
          AND pr.ProposalStatus = 'Pending'
          AND p.ProjectStatus = 'Open'
          AND NOT EXISTS (
            SELECT 1
            FROM dbo.ProjectAssignments pa
            WHERE pa.ProjectID = pr.ProjectID
          );

        SELECT @@ROWCOUNT AS UpdatedRows;
      `);

    if (result.recordset[0].UpdatedRows === 0) {
      return res.status(409).json({
        error: "Proposal is unavailable, already processed, or does not belong to your project."
      });
    }

    res.json({
      message: "Proposal rejected successfully."
    });

  } catch (error) {
    next(error);
  }
});

app.get("/api/assignments", async (req, res, next) => {
  try {
    const role = req.session.role;
    const userId = req.session.id;

    if (role !== "Client" && role !== "Freelancer") {
      return res.status(403).json({
        error: "Only clients and freelancers can view assignments."
      });
    }

    const request = pool.request()
      .input("UserID", sql.Int, userId);

    let ownershipCondition;

    if (role === "Client") {
      ownershipCondition = "pa.ClientID = @UserID";
    } else {
      ownershipCondition = "pa.FreelancerID = @UserID";
    }

    const result = await request.query(`
      SELECT
        pa.AssignmentID,
        pa.ProjectID,
        p.Title AS ProjectTitle,
        pa.ProposalID,
        pa.FreelancerID,
        f.FullName AS FreelancerName,
        pa.ClientID,
        c.FullName AS ClientName,
        pa.AgreedPrice,
        pa.StartDate,
        pa.ExpectedCompletionDate,
        pa.ActualCompletionDate,
        pa.AssignmentStatus
      FROM dbo.ProjectAssignments pa
      INNER JOIN dbo.Projects p
        ON pa.ProjectID = p.ProjectID
      INNER JOIN dbo.Freelancers f
        ON pa.FreelancerID = f.FreelancerID
      INNER JOIN dbo.Clients c
        ON pa.ClientID = c.ClientID
      WHERE ${ownershipCondition}
      ORDER BY pa.StartDate DESC;
    `);

    res.json(result.recordset);

  } catch (error) {
    next(error);
  }
});

app.patch("/api/assignments/:id/status", async (req, res, next) => {
    try {

        if (req.session.role !== "Freelancer") {
            return res.status(403).json({
                error: "Only freelancers can update assignment status."
            });
        }


        const assignmentId = Number(req.params.id);

        if (!Number.isSafeInteger(assignmentId) || assignmentId <= 0) {
            return res.status(400).json({
                error: "Invalid assignment ID."
            });
        }

        const { status } = req.body || {};

        if (!["In Progress", "Completed"].includes(status)) {
            return res.status(400).json({
                error: "Invalid assignment status."
            });
        }

        const result = await pool.request()
            .input("AssignmentID", sql.Int, assignmentId)
            .input("FreelancerID", sql.Int, req.session.id)
            .input("NewStatus", sql.VarChar(20), status)
            .query(`
                UPDATE dbo.ProjectAssignments
                SET
                    AssignmentStatus = @NewStatus,
                    ActualCompletionDate =
                        CASE
                            WHEN @NewStatus = 'Completed'
                                THEN CONVERT(DATE, GETDATE())
                            ELSE ActualCompletionDate
                        END
                WHERE AssignmentID = @AssignmentID
                  AND FreelancerID = @FreelancerID
                  AND (
                      (AssignmentStatus = 'Active'
                       AND @NewStatus = 'In Progress')
                      OR
                      (AssignmentStatus = 'In Progress'
                       AND @NewStatus = 'Completed')
                  );
            `);


        if (result.rowsAffected[0] === 0) {
            return res.status(409).json({
                error: "Assignment not found or this status transition is not allowed."
            });
        }

        const updated = await pool.request()
            .input("AssignmentID", sql.Int, assignmentId)
            .input("FreelancerID", sql.Int, req.session.id)
            .query(`
                SELECT
                    AssignmentID,
                    AssignmentStatus,
                    ActualCompletionDate
                FROM dbo.ProjectAssignments
                WHERE AssignmentID = @AssignmentID
                  AND FreelancerID = @FreelancerID;
            `);

        return res.json({
            message: "Assignment status updated successfully.",
            assignment: updated.recordset[0]
        });

    } catch (error) {
        next(error);
    }
});



app.post("/api/proposals", async (req, res, next) => {
  try {
    const { projectId, coverLetter, bidAmount, estimatedDays } = req.body;
    if (req.session.role !== "Freelancer") {
  return res.status(403).json({
    error: "Only freelancers can submit proposals."
  });
}


if (!Number.isInteger(Number(projectId)) || Number(projectId) <= 0) {
  return res.status(400).json({
    error: "Invalid project ID."
  });
}

if (
  typeof coverLetter !== "string" ||
  coverLetter.trim().length < 20
) {
  return res.status(400).json({
    error: "Cover letter must contain at least 20 characters."
  });
}

if (
  !Number.isFinite(Number(bidAmount)) ||
  Number(bidAmount) <= 0
) {
  return res.status(400).json({
    error: "Bid amount must be greater than zero."
  });
}


if (!Number.isInteger(Number(estimatedDays)) || Number(estimatedDays) <= 0) {
  return res.status(400).json({
    error: "Estimated days must be a positive whole number."
  });
}
const projectResult = await pool.request()
  .input("ProjectID", sql.Int, Number(projectId))
  .query(`
    SELECT ProjectID
    FROM dbo.Projects
    WHERE ProjectID = @ProjectID
      AND ProjectStatus = 'Open';
  `);

if (projectResult.recordset.length === 0) {
  return res.status(404).json({
    error: "Project not found or is no longer open."
  });
}


const insertResult = await pool.request()
  .input("ProjectID", sql.Int, Number(projectId))
  .input("FreelancerID", sql.Int, req.session.id)
  .input("CoverLetter", sql.VarChar(sql.MAX), coverLetter.trim())
  .input("BidAmount", sql.Decimal(10, 2), Number(bidAmount))
  .input("EstimatedDays", sql.Int, Number(estimatedDays))
  .query(`
    INSERT INTO dbo.Proposals
      (ProjectID, FreelancerID, CoverLetter, BidAmount, EstimatedDays)
    OUTPUT INSERTED.ProposalID
    VALUES
      (@ProjectID, @FreelancerID, @CoverLetter, @BidAmount, @EstimatedDays);
  `);

const proposalId = insertResult.recordset[0].ProposalID;


res.status(201).json({
  message: "Proposal submitted successfully.",
  proposalId
});
  } catch (error) {
    next(error);
  }
});

app.get("/api/session", (req, res) => {
  const { id, role, name, csrf } = req.session;
  res.json({
    id,
    role,
    name,
    csrf,
    feeBps,
    mode: "Coursework ledger - no real charges",
  });
});
app.delete("/api/session", (req, res) => {
  sessions.delete(req.sessionKey);
  res.setHeader("Set-Cookie", cookie("", 0));
  res.status(204).end();
});

const scoped = (session) =>
  pool
    .request()
    .input("ActorID", sql.Int, session.id)
    .input("ActorRole", sql.VarChar(20), session.role);
const scope =
  "(@ActorRole = 'Admin' OR (@ActorRole = 'Client' AND ClientID = @ActorID) OR (@ActorRole = 'Freelancer' AND FreelancerID = @ActorID))";
const validID = (value) =>
  Number.isSafeInteger(Number(value)) &&
  Number(value) > 0 &&
  Number(value) <= 2147483647;
const fail = (status, message) => Object.assign(new Error(message), { status });


app.use("/api/client", clientRouter({ pool, sql }));

app.get("/api/workspace", async (req, res) => {
  const result = await scoped(req.session).query(`
    SELECT * FROM dbo.vw_PaymentWorkspaceAssignments WHERE ${scope} ORDER BY AssignmentID DESC;
    SELECT * FROM dbo.vw_PaymentWorkspaceMilestones WHERE ${scope} ORDER BY MilestoneID;
    SELECT TOP (250) * FROM dbo.vw_PaymentHistory WHERE ${scope} ORDER BY PaymentID DESC;
    SELECT TOP (250) r.* FROM dbo.vw_ReviewDetails r WHERE EXISTS
      (SELECT 1 FROM dbo.vw_PaymentWorkspaceAssignments a WHERE a.AssignmentID = r.AssignmentID AND ${scope})
      ORDER BY r.ReviewID DESC;
    SELECT COUNT_BIG(*) AS PaymentCount,
      COALESCE(SUM(CASE WHEN PaymentStatus = 'Released' THEN GrossAmount ELSE 0 END), 0) AS ReleasedGross,
      COALESCE(SUM(CASE WHEN PaymentStatus = 'Released' THEN NetAmount ELSE 0 END), 0) AS ReleasedNet,
      COALESCE(SUM(CASE WHEN PaymentStatus = 'Released' THEN PlatformFee ELSE 0 END), 0) AS Commission,
      COALESCE(SUM(CASE WHEN PaymentStatus IN ('Pending', 'Held in Escrow', 'Disputed') THEN GrossAmount ELSE 0 END), 0) AS OpenGross
    FROM dbo.vw_PaymentHistory WHERE ${scope};
    SELECT * FROM dbo.vw_ParticipantReviewSummary
    WHERE ParticipantType = @ActorRole AND ParticipantID = @ActorID;
  `);
  res.json({
    assignments: result.recordsets[0],
    milestones: result.recordsets[1],
    payments: result.recordsets[2],
    reviews: result.recordsets[3],
    totals: result.recordsets[4][0],
    rating: result.recordsets[5][0] || null,
  });
});

app.post("/api/payments", async (req, res) => {
  if (req.session.role !== "Client")
    throw fail(403, "Only clients can record a payment.");
  const { assignmentId, milestoneId, amount, idempotencyKey } = req.body || {};
  if (
    !validID(assignmentId) ||
    (milestoneId != null && !validID(milestoneId)) ||
    typeof amount !== "string" ||
    !/^\d{1,8}(\.\d{1,2})?$/.test(amount) ||
    Number(amount) <= 0 ||
    typeof idempotencyKey !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      idempotencyKey,
    )
  )
    throw fail(
      400,
      "Choose an assignment and a valid positive amount with at most two decimal places.",
    );
  const result = await pool
    .request()
    .input("AssignmentID", sql.Int, Number(assignmentId))
    .input(
      "MilestoneID",
      sql.Int,
      milestoneId == null ? null : Number(milestoneId),
    )
    .input("GrossAmount", sql.Decimal(10, 2), Number(amount))
    .input("PlatformFeeRate", sql.Decimal(5, 4), feeBps / 10000)
    .input("PaymentMethod", sql.VarChar(50), "Coursework ledger")
    .input("PaymentProvider", sql.VarChar(50), "Local demonstration")
    .input("TransactionRef", sql.VarChar(100), `DEMO-${idempotencyKey}`)
    .input("IdempotencyKey", sql.UniqueIdentifier, idempotencyKey)
    .input("ActorType", sql.VarChar(20), req.session.role)
    .input("ActorID", sql.Int, req.session.id)
    .output("PaymentID", sql.Int)
    .execute("dbo.usp_RecordPayment");
  res.status(201).json({ paymentId: result.output.PaymentID });
});

app.get("/api/payments/:id/history", async (req, res) => {
  if (!validID(req.params.id)) throw fail(400, "Invalid payment ID.");
  const result = await scoped(req.session)
    .input("PaymentID", sql.Int, Number(req.params.id))
    .query(
      `SELECT * FROM dbo.vw_PaymentStatusHistory WHERE PaymentID = @PaymentID AND ${scope} ORDER BY PaymentStatusEventID;`,
    );
  if (!result.recordset.length) throw fail(404, "Payment was not found.");
  res.json(result.recordset);
});

app.post("/api/payments/:id/status", async (req, res) => {
  const { status, reason } = req.body || {};
  if (
    !validID(req.params.id) ||
    typeof status !== "string" ||
    status.length > 20 ||
    typeof reason !== "string" ||
    reason.trim().length < 3 ||
    reason.length > 500
  )
    throw fail(400, "Choose a status and enter a reason (3-500 characters).");

  const owned = await scoped(req.session)
    .input("PaymentID", sql.Int, Number(req.params.id))
    .query(
      `SELECT PaymentID FROM dbo.vw_PaymentHistory WHERE PaymentID = @PaymentID AND ${scope}`,
    );
  if (!owned.recordset.length) throw fail(404, "Payment was not found.");
  await pool
    .request()
    .input("PaymentID", sql.Int, Number(req.params.id))
    .input("NewStatus", sql.VarChar(20), status)
    .input("Reason", sql.VarChar(500), reason.trim())
    .input("ActorType", sql.VarChar(20), req.session.role)
    .input("ActorID", sql.Int, req.session.id)
    .execute("dbo.usp_TransitionPayment");
  res.json({ updated: true });
});


app.post("/api/reviews", async (req, res) => {
  if (!["Client", "Freelancer"].includes(req.session.role)) {
    throw fail(403, "Only assignment participants can write reviews.");
  }

  const { assignmentId, rating, comment } = req.body || {};

  if (
    !validID(assignmentId) ||
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5 ||
    typeof comment !== "string" ||
    comment.trim().length < 3 ||
    comment.length > 2000
  ) {
    throw fail(
      400,
      "Choose a completed assignment, a rating from 1 to 5, and a review (3-2000 characters)."
    );
  }

  await pool
    .request()
    .input("AssignmentID", sql.Int, Number(assignmentId))
    .input(
      "ReviewerType",
      sql.VarChar(20),
      req.session.role === "Client"
        ? "ClientToFreelancer"
        : "FreelancerToClient"
    )
    .input("ActorType", sql.VarChar(20), req.session.role)
    .input("ActorID", sql.Int, req.session.id)
    .input("Rating", sql.Int, rating)
    .input("Comment", sql.NVarChar(sql.MAX), comment.trim())
    .execute("dbo.usp_CreateAssignmentReview");

  res.status(201).json({ created: true });
});




app.get("/api/freelancer/profile",async(req,res)=> {

  if(req.session.role !== "Freelancer"){
    throw fail(403, "Only freelancers can access this profile.");
  }

  const result = await pool
  .request()
  .input("FreelancerID", sql.Int, req.session.id)
  .query(`SELECT FreelancerID,FullName,Email,Title,Bio,ProfilePicture,HourlyRate,ExperienceYears,Country,TotalEarnings,AverageRating,CompletedProjects,Availability,CreatedAt
    FROM dbo.Freelancers
    Where FreelancerID = @FreelancerID;`);

  if(!result.recordset.length){
    throw fail(404, "Freelancer profile not found.");
  }

  res.json(result.recordset[0]);

});


app.post(
  "/api/freelancer/profile-picture",

  (req, res, next) => {
    if (req.session.role !== "Freelancer") {
      return res.status(403).json({
        error: "Only freelancers can upload a profile picture.",
      });
    }
    next();
  },

  profilePictureUpload.single("profilePicture"),

  async (req, res) => {
    if (!req.file) {
      return res.status(400).json({
        error: "Please select a profile picture.",
      });
    }

    try {

      const detectedType = await fileTypeFromFile(req.file.path);

      const allowedTypes = {
        "image/jpeg": ".jpg",
        "image/png": ".png",
        "image/webp": ".webp",
      };

      if (
        !detectedType ||
        !allowedTypes[detectedType.mime] ||
        allowedTypes[detectedType.mime] !==
          path.extname(req.file.filename).toLowerCase()
      ) {
        await fs.unlink(req.file.path);

        return res.status(400).json({
          error: "The uploaded file is not a valid JPG, PNG or WebP image.",
        });
      }

      const newPicturePath =
        `/uploads/freelancers/${req.file.filename}`;


      const result = await pool.request()
        .input("FreelancerID", sql.Int, req.session.id)
        .input("ProfilePicture", sql.VarChar(500), newPicturePath)
        .query(`
          UPDATE dbo.Freelancers
          SET ProfilePicture = @ProfilePicture
          OUTPUT DELETED.ProfilePicture AS PreviousPicture
          WHERE FreelancerID = @FreelancerID;
        `);

      if (!result.recordset.length) {
        await fs.unlink(req.file.path);

        return res.status(404).json({
          error: "Freelancer profile not found.",
        });
      }

      const previousPicture = result.recordset[0].PreviousPicture;

      if (
        typeof previousPicture === "string" &&
        previousPicture.startsWith("/uploads/freelancers/") &&
        path.basename(previousPicture) ===
          previousPicture.slice("/uploads/freelancers/".length)
      ) {
        const previousFile = path.join(
          freelancerUploadsDir,
          path.basename(previousPicture)
        );

        await fs.unlink(previousFile).catch(() => {});
      }

      res.json({
        message: "Profile picture updated successfully.",
        profilePicture: newPicturePath,
      });

    } catch (error) {
      await fs.unlink(req.file.path).catch(() => {});
      throw error;
    }
  }
);


app.delete("/api/freelancer/profile-picture", async (req, res) => {
  if (req.session.role !== "Freelancer") {
    return res.status(403).json({
      error: "Only freelancers can remove a profile picture.",
    });
  }

  const result = await pool.request()
    .input("FreelancerID", sql.Int, req.session.id)
    .query(`
      UPDATE dbo.Freelancers
      SET ProfilePicture = NULL
      OUTPUT DELETED.ProfilePicture AS PreviousPicture
      WHERE FreelancerID = @FreelancerID;
    `);

  if (!result.recordset.length) {
    return res.status(404).json({
      error: "Freelancer profile not found.",
    });
  }

  const previousPicture = result.recordset[0].PreviousPicture;


  if (
    typeof previousPicture === "string" &&
    previousPicture.startsWith("/uploads/freelancers/") &&
    path.basename(previousPicture) ===
      previousPicture.slice("/uploads/freelancers/".length)
  ) {
    const previousFile = path.join(
      freelancerUploadsDir,
      path.basename(previousPicture)
    );

    await fs.unlink(previousFile).catch(() => {});
  }

  res.json({
    message: "Profile picture removed successfully.",
  });
});


app.put("/api/freelancer/profile", async(req,res) => {
  try{
    if(req.session.role !== "Freelancer"){
      return res.status(403).json({
        error: "Only freelancers can update this profile."
      });

    }

    const { fullName, professionalTitle, country, experienceYears, hourlyRate, availability, bio } = req.body || {};
    const years = Number(experienceYears);
    const rate = Number(hourlyRate);

    const availabilityValues = {
      available: "Available",
      busy: "Busy",
      unavailable: "Unavailable"
    };

    const normalizedAvailability = availabilityValues[String(availability).toLowerCase()];

    if(
      typeof fullName !== "string" ||
      !fullName.trim() ||
      fullName.trim().length > 100 ||
      typeof professionalTitle !== "string" ||
      !professionalTitle.trim() ||
      professionalTitle.trim().length > 100 ||
      typeof country !== "string" ||
      !country.trim() ||
      country.trim().length > 60 ||
      !Number.isInteger(years) ||
      years < 0 ||
      !Number.isFinite(rate) ||
      rate < 0 ||
      !normalizedAvailability ||
      (bio !== undefined && bio !== null &&
          typeof bio !== "string")
    ){
      return res.status(400).json({
        error: "Please enter valid profile information."
      });
    }

    const result = await pool.request()
      .input("FreelancerID", sql.Int, req.session.id)
            .input("FullName", sql.VarChar(100), fullName.trim())
            .input("Title", sql.VarChar(100), professionalTitle.trim())
            .input("Country", sql.VarChar(60), country.trim())
            .input("ExperienceYears", sql.Int, years)
            .input("HourlyRate", sql.Decimal(18, 2), rate)
            .input("Availability", sql.VarChar(20), normalizedAvailability)
            .input("Bio", sql.VarChar(sql.MAX), bio?.trim() || null)
            .query(`
              UPDATE dbo.Freelancers
              SET
                FullName = @FullName,
                Title = @Title,
                Country = @Country,
                ExperienceYears = @ExperienceYears,
                HourlyRate = @hourlyRate,
                Availability = @Availability,
                Bio = @Bio
              WHERE FreelancerID = @FreelancerID;

              SELECT @@ROWCOUNT AS RowsUpdated;

              `);

              if(result.recordset[0].RowsUpdated  === 0) {
                return res.status(404).json({
                  error: "Freelancer profile not found."
                });
              }

              res.json({
                message:"Freelancer profile updated successfully."
              });

  }catch (error) {
    console.error("Freelancer profile update failed:", error);

    res.status(500).json ({
      error: "Unable to update freelancer profile."
    });
  }
});


app.get("/api/freelancer/skills", async (req, res) => {
  if (req.session.role !== "Freelancer") {
    throw fail(403, "Only freelancers can access their skills.");
  }

  const result = await pool.request()
    .input("FreelancerID", sql.Int, req.session.id)
    .query(`
      SELECT
        fs.FreelancerSkillID,
        fs.SkillID,
        s.SkillName,
        fs.ProficiencyLevel,
        fs.YearsExperience
      FROM dbo.FreelancerSkills fs
      INNER JOIN dbo.AISkills s
        ON fs.SkillID = s.SkillID
      WHERE fs.FreelancerID = @FreelancerID
      ORDER BY s.SkillName;
    `);

  res.json(result.recordset);
});


app.get("/api/freelancer/available-skills", async (req, res) => {
  if (req.session.role !== "Freelancer") {
    throw fail(403, "Only freelancers can access available skills.");
  }

  const result = await pool.request().query(`
    SELECT
      SkillID,
      SkillName
    FROM dbo.AISkills
    ORDER BY SkillName;
  `);

  res.json(result.recordset);
});

app.post("/api/freelancer/skills",async(req,res)=> {
  if(req.session.role !== "Freelancer"){
    throw fail (403, "Only freelancers can add skills");
  }

  const {skillId, proficiencyLevel, yearsExperience} = req.body || {};

  const skillID=Number(skillId);
  const years = Number(yearsExperience);

  const levels = {
    beginner: "Beginner",
    intermediate: "Intermediate",
    expert: "Expert"
  };



  const level = levels[String(proficiencyLevel).toLowerCase()];

  if(
    !Number.isInteger(skillID) ||
    skillID <= 0 ||
    !level ||
    !Number.isInteger(years) ||
    years < 0
  ){
    return res.status(400).json({
      error: "Please provide valid skill information."
    });
  }

  try{
    const result = await pool.request()
      .input("FreelancerID", sql.Int, req.session.id)
       .input("SkillID", sql.Int, skillID)
      .input("ProficiencyLevel", sql.VarChar(20), level)
      .input("YearsExperience", sql.Int, years)
      .query(`
        INSERT INTO dbo.FreelancerSkills
          (FreelancerID, SkillID, ProficiencyLevel, YearsExperience)
        SELECT
          @FreelancerID, @SkillID, @ProficiencyLevel, @YearsExperience
        WHERE EXISTS (
          SELECT 1
          FROM dbo.AISkills
          WHERE SkillID = @SkillID
        );

        SELECT @@ROWCOUNT AS RowsInserted;
      `);

    if (result.recordset[0].RowsInserted === 0) {
      return res.status(400).json({
        error: "The selected skill does not exist."
      });
    }

    res.status(201).json({
      message: "Skill added successfully."
    });

  } catch (error) {
    if (error.number === 2601 || error.number === 2627) {
      return res.status(409).json({
        error: "You have already added this skill."
      });
    }

    throw error;

  }
})



app.delete("/api/freelancer/skills/:freelancerSkillId",async(req,res)=>{
  if(req.session.role !== "Freelancer"){
    throw fail(403, "Only freelancers can remove their skills.")
  }

  const freelancerSkillId = Number(req.params.freelancerSkillId);

  if (!Number.isInteger(freelancerSkillId) || freelancerSkillId <= 0) {
    return res.status(400).json({
      error: "Invalid skill ID"
    });
  }

  const result = await pool.request()
    .input("FreelancerSkillID", sql.Int,freelancerSkillId)
    .input("FreelancerID", sql.Int, req.session.id)
    .query(`
            DELETE FROM dbo.FreelancerSkills
            WHERE FreelancerSkillID = @FreelancerSkillID
              AND FreelancerID = @FreelancerID;

            SELECT @@ROWCOUNT AS RowsDeleted;
        `);

    if (result.recordset[0].RowsDeleted === 0) {
        return res.status(404).json({
            error: "Skill not found."
        });
    }

    res.json({
        message: "Skill removed successfully."
    });
});



app.get("/api/freelancer/projects", async (req, res) => {
    if (req.session.role !== "Freelancer") {
        throw fail(403, "Only freelancers can browse available projects.");
    }

    const result = await pool.request().query(`
        SELECT
            p.ProjectID,
            p.Title,
            p.Description,
            p.Scope,
            p.Budget,
            p.DurationWeeks,
            p.DeadlineDate,
            p.CreatedAt,
            c.FullName AS ClientName,
            c.CompanyName,
            s.SkillName,
            pr.RequiredLevel
        FROM dbo.Projects AS p
        INNER JOIN dbo.Clients AS c
            ON p.ClientID = c.ClientID
        LEFT JOIN dbo.ProjectRequirements AS pr
            ON p.ProjectID = pr.ProjectID
        LEFT JOIN dbo.AISkills AS s
            ON pr.SkillID = s.SkillID
        WHERE p.ProjectStatus = 'Open'
        ORDER BY p.CreatedAt DESC, p.ProjectID DESC, s.SkillName;
    `);

    const projectsMap = new Map();

    for (const row of result.recordset) {
        if (!projectsMap.has(row.ProjectID)) {
            projectsMap.set(row.ProjectID, {
                ProjectID: row.ProjectID,
                Title: row.Title,
                Description: row.Description,
                Scope: row.Scope,
                Budget: row.Budget,
                DurationWeeks: row.DurationWeeks,
                DeadlineDate: row.DeadlineDate,
                CreatedAt: row.CreatedAt,
                ClientName: row.ClientName,
                CompanyName: row.CompanyName,
                RequiredSkills: []
            });
        }

        if (row.SkillName) {
            projectsMap.get(row.ProjectID).RequiredSkills.push({
                SkillName: row.SkillName,
                RequiredLevel: row.RequiredLevel
            });
        }
    }

    res.json(Array.from(projectsMap.values()));
});


app.use("/api", (req, res) =>
  res.status(404).json({ error: "Endpoint not found." }),
);
app.get(
  ["/", "/Application/payments", "/Application/payments/:role/"],
  (req, res, next) => {
    if (
      req.params.role &&
      !["client", "freelancer", "admin", "login"].includes(req.params.role)
    )
      return next();
    res.sendFile(path.join(root, "Application/payments/index.html"));
  },
);
app.use("/Application", express.static(path.join(root, "Application")));
app.use("/Shared", express.static(path.join(root, "Shared")));
app.use(
  "/uploads",
  express.static(path.join(root, "uploads"), {
    dotfiles: "deny",
    index: false,
  }),
);



app.use((err, req, res, next) => {
    const number = err.number ?? err.originalError?.info?.number;

    let status = err.status || 500;

    let message =
        err.status && err.status < 500
            ? err.message
            : "The request could not be completed. Please try again.";

    if (number >= 51300 && number <= 51499) {
        status = 409;
        message = err.message;
    }

    if ([2601, 2627].includes(number)) {
        status = 409;
        message = "This request or review already exists. Refresh to see it.";
    }

    if (status === 500) {
        console.error("API REQUEST FAILED:", err);

        console.error("SQL ERROR DETAILS:", {
            code: err.code,
            number: err.number,
            message: err.message,
            originalError: err.originalError?.message,
            details: err.originalError?.info,
            precedingErrors: err.precedingErrors
        });
    }

    res.status(status).json({ error: message });
});


const server = app.listen(port, process.env.HOST || "127.0.0.1", () =>
  console.log(`Workspace portal: ${origin}/Application/index.html`),
);

async function close() {
  server.close();
  await pool.close();
  process.exit(0);
}
process.on("SIGINT", close);
process.on("SIGTERM", close);
