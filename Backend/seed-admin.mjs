import { randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { sql, databaseConfig } from "./db.mjs";
import { hashPassword } from "./password.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
if (!["127.0.0.1", "localhost"].includes(process.env.SQL_SERVER || "127.0.0.1")) {
  throw new Error("Admin seeding is restricted to localhost SQL Server.");
}

const accountsPath = path.join(root, "Backend/admin-accounts.txt");
const defaultRoles = [
  {
    fullName: "Platform Administrator",
    email: "admin@neurohire.ai",
    adminRole: "Administrator",
  },
  {
    fullName: "Platform Manager",
    email: "manager@neurohire.ai",
    adminRole: "Platform Manager",
  },
  {
    fullName: "Dispute Resolution Officer",
    email: "disputes@neurohire.ai",
    adminRole: "Dispute Officer",
  },
  {
    fullName: "Platform Decision Maker",
    email: "decisions@neurohire.ai",
    adminRole: "Decision Maker",
  },
];

let accounts;
try {
  accounts = JSON.parse(await readFile(accountsPath, "utf8"));
} catch (err) {
  if (err.code !== "ENOENT") throw err;
  accounts = defaultRoles.map((entry) => ({
    ...entry,
    password: `Nh!${randomBytes(12).toString("hex")}`,
  }));
  await writeFile(accountsPath, JSON.stringify(accounts, null, 2) + "\n", {
    mode: 0o600,
  });
}

const pool = await new sql.ConnectionPool(databaseConfig()).connect();
try {
  for (const account of accounts) {
    const existing = await pool
      .request()
      .input("Email", sql.VarChar(100), account.email)
      .execute("dbo.usp_AdminLoginAccount");

    if (existing.recordset.length > 0) continue;

    const hash = await hashPassword(account.password);
    await pool
      .request()
      .input("FullName", sql.VarChar(100), account.fullName)
      .input("Email", sql.VarChar(100), account.email)
      .input("PasswordHash", sql.VarChar(255), hash)
      .input("Role", sql.VarChar(50), account.adminRole)
      .output("NewAdminID", sql.Int)
      .execute("dbo.usp_AdminCreateAdminUser");
  }
  console.log("Local admin accounts ready in Backend/admin-accounts.txt");
} finally {
  await pool.close();
}
