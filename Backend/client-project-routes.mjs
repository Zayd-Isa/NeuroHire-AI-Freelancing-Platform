import { Router } from "express";
import express from "express";
import { hashPassword } from "./password.mjs";


function isValidId(value) {
  const num = Number(value);
  return Number.isSafeInteger(num) && num > 0 && num <= 2147483647;
}

function createError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function cleanText(value) {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}


async function checkSkill(pool, skillIds) {
  const query = `SELECT SkillID FROM dbo.AISkills WHERE SkillID IN (${skillIds.join(",")});`;
  const result = await pool.request().query(query);

  if (result.recordset.length !== skillIds.length) {
    throw createError(400, "Selected skills are no longer available. Refresh and try again.");
  }
}

function validateInput(body = {}) {
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const scope = body.scope;
  const budget = Number(body.budget);
  const durationWeeks = Number(body.durationWeeks);
  const deadlineDate = body.deadlineDate === null || body.deadlineDate === "" ? null : body.deadlineDate;


  const validScopes = ["Small", "Medium", "Large"];
  if (!title || title.length > 150 || !description || !validScopes.includes(scope)) {
    throw createError(400, "Enter a title, description, and valid project size.");
  }

  
  const validBudget = Math.round(budget * 100) === budget * 100;
  if (!Number.isFinite(budget) || budget <= 0 || budget > 99999999.99 || !validBudget) {
    throw createError(400, "Enter a positive budget with up to two decimal places.");
  }

  
  if (!Number.isSafeInteger(durationWeeks) || durationWeeks < 1 || durationWeeks > 2147483647) {
    throw createError(400, "Duration must be a whole number of weeks greater than zero.");
  }

  
  if (deadlineDate !== null) {
    const dateFormat = typeof deadlineDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(deadlineDate);
    const isRealDate = !Number.isNaN(Date.parse(`${deadlineDate}T00:00:00Z`));

    if (!dateFormat || !isRealDate) {
      throw createError(400, "Enter a valid deadline date.");
    }
  }

  
  if (!Array.isArray(body.requirements) || body.requirements.length < 1 || body.requirements.length > 100) {
    throw createError(400, "Select at least one required AI skill.");
  }

  const validLevels = ["Beginner", "Intermediate", "Expert"];
  const seenSkillIds = new Set();
  const requirements = [];

  for (const item of body.requirements) {
    const skillId = Number(item?.skillId);
    const requiredLevel = item?.requiredLevel;

    if (!isValidId(skillId) || !validLevels.includes(requiredLevel) || seenSkillIds.has(skillId)) {
      throw createError(400, "One or more selected skill requirements are invalid.");
    }

    seenSkillIds.add(skillId);
    requirements.push({ skillId, requiredLevel });
  }

  return { title, description, scope, budget, durationWeeks, deadlineDate, requirements };
}




function requirTable(sql, requirements) {
  const table = new sql.Table("dbo.ProjectRequirementInput");
  table.columns.add("SkillID", sql.Int, { nullable: false });
  table.columns.add("RequiredLevel", sql.VarChar(20), { nullable: false });

  for (const item of requirements) {
    table.rows.add(item.skillId, item.requiredLevel);
  }

  return table;
}

//connectss to server fileee
export function clientRouter({ pool, sql }) {
  const router = Router();

  router.use((req, res, next) => {
    if (req.session?.role !== "Client") {
      return res.status(403).json({ error: "Available to client accounts only." });
    }
    next();
  });




  
  router.get("/profile", async (req, res) => {
    const result = await pool.request()
      .input("ClientID", sql.Int, req.session.id)
      .query(`
        SELECT ClientID, FullName, Email, CompanyName, Industry, Country, BillingAddress, ContactNumber
        FROM dbo.Clients
        WHERE ClientID = @ClientID;
      `);

    if (result.recordset.length === 0) {
      throw createError(404, "Client profile was not found.");
    }

    res.json(result.recordset[0]);
  });

  



  router.put("/profile", async (req, res) => {
    const body = req.body || {};

    const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
    const country = typeof body.country === "string" ? body.country.trim() : "";
    const companyName = cleanText(body.companyName);
    const industry = cleanText(body.industry);
    const contactNumber = cleanText(body.contactNumber);
    const billingAddress = cleanText(body.billingAddress);

    
    const invalidTypes = [companyName, industry, contactNumber, billingAddress].includes(undefined);
    const exceedsLength =
      fullName.length > 100 ||
      country.length > 60 ||
      (companyName && companyName.length > 100) ||
      (industry && industry.length > 80) ||
      (contactNumber && contactNumber.length > 30) ||
      (billingAddress && billingAddress.length > 255);

    if (!fullName || !country || invalidTypes || exceedsLength) {
      throw createError(400, "Check the profile fields and their maximum lengths.");
    }

    const result = await pool.request()
      .input("ClientID", sql.Int, req.session.id)
      .input("FullName", sql.VarChar(100), fullName)
      .input("CompanyName", sql.VarChar(100), companyName)
      .input("Industry", sql.VarChar(80), industry)
      .input("Country", sql.VarChar(60), country)
      .input("ContactNumber", sql.VarChar(30), contactNumber)
      .input("BillingAddress", sql.VarChar(255), billingAddress)
      .query(`
        UPDATE dbo.Clients
        SET FullName = @FullName,
            CompanyName = @CompanyName,
            Industry = @Industry,
            Country = @Country,
            ContactNumber = @ContactNumber,
            BillingAddress = @BillingAddress
        WHERE ClientID = @ClientID;

        SELECT ClientID, FullName, Email, CompanyName, Industry, Country, BillingAddress, ContactNumber
        FROM dbo.Clients
        WHERE ClientID = @ClientID;
      `);

    if (!result.recordset || result.recordset.length === 0) {
      throw createError(404, "Client profile was not found.");
    }

    res.json(result.recordset[0]);
  });

  



  router.get("/skills", async (_req, res) => {
    const result = await pool.request().query(`
      SELECT s.SkillID, s.SkillName, c.CategoryName
      FROM dbo.AISkills AS s
      INNER JOIN dbo.SkillCategories AS c ON c.CategoryID = s.CategoryID
      ORDER BY c.CategoryName, s.SkillName;
    `);

    res.json(result.recordset);
  });

  



  router.get("/projects", async (req, res) => {
    const result = await pool.request()
      .input("ClientID", sql.Int, req.session.id)
      .query(`
        SELECT p.ProjectID, p.Title, p.Description, p.Scope, p.Budget,
               p.DurationWeeks, p.ProjectStatus, p.DeadlineDate, p.CreatedAt,
               (SELECT COUNT(*) FROM dbo.ProjectRequirements pr WHERE pr.ProjectID = p.ProjectID) AS RequirementCount
        FROM dbo.Projects AS p
        WHERE p.ClientID = @ClientID
        ORDER BY p.CreatedAt DESC, p.ProjectID DESC;
      `);

    res.json(result.recordset);
  });

  


  router.post("/projects", async (req, res) => {
    const project = validateInput(req.body);
    const skillIds = project.requirements.map((item) => item.skillId);

    await checkSkill(pool, skillIds);

    const result = await pool.request()
      .input("ClientID", sql.Int, req.session.id)
      .input("Title", sql.VarChar(150), project.title)
      .input("Description", sql.VarChar(sql.MAX), project.description)
      .input("Scope", sql.VarChar(20), project.scope)
      .input("Budget", sql.Decimal(10, 2), project.budget)
      .input("DurationWeeks", sql.Int, project.durationWeeks)
      .input("Requirements", requirTable(sql, project.requirements))
      .output("ProjectID", sql.Int)
      .input("DeadlineDate", sql.Date, project.deadlineDate)
      .execute("dbo.usp_CreateProject");

    res.status(201).json({ projectId: result.output.ProjectID });
  });

  



  router.put("/projects/:id", async (req, res) => {
    if (!isValidId(req.params.id)) {
      throw createError(400, "Invalid project ID.");
    }

    const projectId = Number(req.params.id);
    const project = validateInput(req.body);
    const skillIds = project.requirements.map((item) => item.skillId);

    await checkSkill(pool, skillIds);

    const transaction = new sql.Transaction(pool);
    await transaction.begin();

    try {
        const ownedResult = await new sql.Request(transaction)
        .input("ProjectID", sql.Int, projectId)
        .input("ClientID", sql.Int, req.session.id)
        .query(`
          SELECT ProjectID
          FROM dbo.Projects
          WHERE ProjectID = @ProjectID AND ClientID = @ClientID AND ProjectStatus = 'Open';
        `);

      if (ownedResult.recordset.length === 0) {
        throw createError(404, "Only your own open projects can be edited.");
      }

      


      await new sql.Request(transaction)
        .input("ProjectID", sql.Int, projectId)
        .input("Title", sql.VarChar(150), project.title)
        .input("Description", sql.VarChar(sql.MAX), project.description)
        .input("Scope", sql.VarChar(20), project.scope)
        .input("Budget", sql.Decimal(10, 2), project.budget)
        .input("DurationWeeks", sql.Int, project.durationWeeks)
        .input("DeadlineDate", sql.Date, project.deadlineDate)
        .query(`
          UPDATE dbo.Projects
          SET Title = @Title,
              Description = @Description,
              Scope = @Scope,
              Budget = @Budget,
              DurationWeeks = @DurationWeeks,
              DeadlineDate = @DeadlineDate
          WHERE ProjectID = @ProjectID;
        `);

        

      await new sql.Request(transaction)
        .input("ProjectID", sql.Int, projectId)
        .query("DELETE FROM dbo.ProjectRequirements WHERE ProjectID = @ProjectID;");

      for (const item of project.requirements) {
        await new sql.Request(transaction)
          .input("ProjectID", sql.Int, projectId)
          .input("SkillID", sql.Int, item.skillId)
          .input("RequiredLevel", sql.VarChar(20), item.requiredLevel)
          .query(`
            INSERT INTO dbo.ProjectRequirements (ProjectID, SkillID, RequiredLevel)
            VALUES (@ProjectID, @SkillID, @RequiredLevel);
          `);
      }

      await transaction.commit();
      res.json({ updated: true, projectId });
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  });






    // 7. Delete an existing open project
  router.delete("/projects/:id", async (req, res) => {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ error: "Invalid project ID." });
    }

    const projectId = Number(req.params.id);
    const transaction = new sql.Transaction(pool);
    let transactionStarted = false;

    try {
      await transaction.begin();
      transactionStarted = true;

      // Verify ownership and status
      const ownedResult = await new sql.Request(transaction)
        .input("ProjectID", sql.Int, projectId)
        .input("ClientID", sql.Int, req.session.id)
        .query(`
          SELECT ProjectStatus
          FROM dbo.Projects
          WHERE ProjectID = @ProjectID AND ClientID = @ClientID;
        `);

      if (ownedResult.recordset.length === 0) {
        await transaction.rollback();
        return res.status(404).json({ error: "Project was not found." });
      }

      if (ownedResult.recordset[0].ProjectStatus !== "Open") {
        await transaction.rollback();
        return res.status(400).json({ error: "Only open projects can be deleted." });
      }

      // Check if proposals already exist on this project
      const proposalCheck = await new sql.Request(transaction)
        .input("ProjectID", sql.Int, projectId)
        .query("SELECT COUNT(*) AS Total FROM dbo.Proposals WHERE ProjectID = @ProjectID;");

      if (proposalCheck.recordset[0].Total > 0) {
        await transaction.rollback();
        return res.status(400).json({ error: "Cannot delete a project that already has proposals." });
      }

      // Delete child requirements first, then the project
      await new sql.Request(transaction)
        .input("ProjectID", sql.Int, projectId)
        .query("DELETE FROM dbo.ProjectRequirements WHERE ProjectID = @ProjectID;");

      await new sql.Request(transaction)
        .input("ProjectID", sql.Int, projectId)
        .input("ClientID", sql.Int, req.session.id)
        .query("DELETE FROM dbo.Projects WHERE ProjectID = @ProjectID AND ClientID = @ClientID;");

      await transaction.commit();
      return res.json({ message: "Project deleted successfully." });
    } catch (error) {
      if (transactionStarted) {
        await transaction.rollback().catch(() => {});
      }
      console.error("Delete project error:", error);
      return res.status(500).json({ error: error.message || "Could not delete project." });
    }
  });


    // 7. Delete an existing open project
  router.delete("/projects/:id", async (req, res) => {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ error: "Invalid project ID." });
    }

    const projectId = Number(req.params.id);
    const transaction = new sql.Transaction(pool);
    let transactionStarted = false;

    try {
      await transaction.begin();
      transactionStarted = true;

      // Verify ownership and status
      const ownedResult = await new sql.Request(transaction)
        .input("ProjectID", sql.Int, projectId)
        .input("ClientID", sql.Int, req.session.id)
        .query(`
          SELECT ProjectStatus
          FROM dbo.Projects
          WHERE ProjectID = @ProjectID AND ClientID = @ClientID;
        `);

      if (ownedResult.recordset.length === 0) {
        await transaction.rollback();
        return res.status(404).json({ error: "Project was not found." });
      }

      if (ownedResult.recordset[0].ProjectStatus !== "Open") {
        await transaction.rollback();
        return res.status(400).json({ error: "Only open projects can be deleted." });
      }

      // Check if proposals already exist on this project
      const proposalCheck = await new sql.Request(transaction)
        .input("ProjectID", sql.Int, projectId)
        .query("SELECT COUNT(*) AS Total FROM dbo.Proposals WHERE ProjectID = @ProjectID;");

      if (proposalCheck.recordset[0].Total > 0) {
        await transaction.rollback();
        return res.status(400).json({ error: "Cannot delete a project that already has proposals." });
      }

      // Delete child requirements first, then the project
      await new sql.Request(transaction)
        .input("ProjectID", sql.Int, projectId)
        .query("DELETE FROM dbo.ProjectRequirements WHERE ProjectID = @ProjectID;");

      await new sql.Request(transaction)
        .input("ProjectID", sql.Int, projectId)
        .input("ClientID", sql.Int, req.session.id)
        .query("DELETE FROM dbo.Projects WHERE ProjectID = @ProjectID AND ClientID = @ClientID;");

      await transaction.commit();
      return res.json({ message: "Project deleted successfully." });
    } catch (error) {
      if (transactionStarted) {
        await transaction.rollback().catch(() => {});
      }
      console.error("Delete project error:", error);
      return res.status(500).json({ error: error.message || "Could not delete project." });
    }
  });


  


  return router;
}





//loginnn
export function clientAuthRouter({ pool, sql }) {
  const router = express.Router();

  
  router.post("/register", async (req, res) => {
    try {
      const body = req.body || {};

      const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      const password = typeof body.password === "string" ? body.password : "";
      const country = typeof body.country === "string" ? body.country.trim() : "";
      const companyName = typeof body.companyName === "string" ? body.companyName.trim() || null : null;
      const industry = typeof body.industry === "string" ? body.industry.trim() || null : null;
      const contactNumber = typeof body.contactNumber === "string" ? body.contactNumber.trim() || null : null;
      const billingAddress = typeof body.billingAddress === "string" ? body.billingAddress.trim() || null : null;

      
      const isNameValid = fullName.length > 0 && fullName.length <= 100;
      const isEmailValid = email.length > 0 && email.length <= 100;
      const isPasswordValid = password.length >= 8 && password.length <= 256;
      const isCountryValid = country.length > 0 && country.length <= 60;
      
      const hashedPassword = await hashPassword(password);


      if (!isNameValid || !isEmailValid || !isPasswordValid || !isCountryValid) {
        return res.status(400).json({
          error: "Please provide a valid full name, email, password (min 8 chars), and country."
        });
      }

      
      const existing = await pool.request()
        .input("Email", sql.VarChar(100), email)
        .query("SELECT ClientID FROM dbo.Clients WHERE Email = @Email;");

      if (existing.recordset.length > 0) {
        return res.status(409).json({ error: "An account with this email already exists." });
      }

      

      const insertResult = await pool.request()
        .input("FullName", sql.VarChar(100), fullName)
        .input("Email", sql.VarChar(100), email)
        .input("Password", sql.VarChar(255), hashedPassword)
        .input("CompanyName", sql.VarChar(100), companyName)
        .input("Industry", sql.VarChar(80), industry)
        .input("Country", sql.VarChar(60), country)
        .input("ContactNumber", sql.VarChar(30), contactNumber)
        .input("BillingAddress", sql.VarChar(255), billingAddress)
        .input("TotalSpent", sql.Decimal(10, 2), 0)
        .input("ClientRating", sql.Decimal(3, 2), 5.0)
        .query(`
          INSERT INTO dbo.Clients
            (FullName, Email, Password, CompanyName, Industry, Country, ContactNumber, BillingAddress, TotalSpent, ClientRating, CreatedAt)
          OUTPUT INSERTED.ClientID, INSERTED.FullName, INSERTED.Email
          VALUES
            (@FullName, @Email, @Password, @CompanyName, @Industry, @Country, @ContactNumber, @BillingAddress, @TotalSpent, @ClientRating, GETDATE());
        `);

      return res.status(201).json({
        message: "Client account created successfully.",
        client: insertResult.recordset[0]
      });
    } catch (error) {
      console.error("Client registration error:", error);
      return res.status(500).json({ error: error.message || "Unable to create client account." });
    }
  });

  return router;
}
