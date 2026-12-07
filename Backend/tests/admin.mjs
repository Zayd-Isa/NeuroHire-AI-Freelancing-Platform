import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { sql, databaseConfig } from "../db.mjs";

const origin = process.env.APP_ORIGIN || "http://127.0.0.1:3000";
assert(
  ["127.0.0.1", "localhost"].includes(new URL(origin).hostname),
  "Tests only run against localhost preview data.",
);

const accounts = JSON.parse(
  await readFile(new URL("../preview-accounts.txt", import.meta.url), "utf8"),
);

let count = 0;
async function request(
  url,
  {
    actor,
    method = "GET",
    body,
    status = 200,
    csrf = true,
    requestOrigin = origin,
  } = {},
) {
  const response = await fetch(origin + "/api" + url, {
    method,
    headers: {
      Origin: requestOrigin,
      "Content-Type": "application/json",
      ...(actor
        ? {
            Cookie: actor.cookie,
            ...(csrf ? { "X-CSRF-Token": actor.csrf } : {}),
          }
        : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = response.status === 204 ? null : await response.json();
  assert.equal(
    response.status,
    status,
    `${method} ${url}: ${JSON.stringify(data)}`,
  );
  count++;
  return { data, response };
}

await request("/admin/overview", { status: 401 });

const actors = {};
for (const account of accounts) {
  const login = await request("/session", { method: "POST", body: account });
  const actor = {
    cookie: login.response.headers.get("set-cookie").split(";")[0],
  };
  actor.csrf = (await request("/session", { actor })).data.csrf;
  actors[account.role] = actor;
}

const client = actors.Client;
const freelancer = actors.Freelancer;
const admin = actors.Admin;

await request("/admin/overview", { actor: client, status: 403 });
await request("/admin/overview", { actor: freelancer, status: 403 });
await request("/admin/users", { actor: client, status: 403 });
await request("/admin/disputes", { actor: freelancer, status: 403 });

const overview = (await request("/admin/overview", { actor: admin })).data;
assert(overview.metrics && typeof overview.metrics.TotalProjects === "number");
assert(Array.isArray(overview.recentDisputes));

const users = (await request("/admin/users", { actor: admin })).data;
assert(Array.isArray(users.freelancers) && users.freelancers.length > 0);
assert(Array.isArray(users.clients) && users.clients.length > 0);
assert(Array.isArray(users.admins) && users.admins.length > 0);
assert.equal("Password" in users.freelancers[0], false);
assert.equal("Password" in users.clients[0], false);
assert.equal("Password" in users.admins[0], false);

const categories = (await request("/admin/categories", { actor: admin })).data;
assert(Array.isArray(categories.categories) && categories.categories.length > 0);
assert(Array.isArray(categories.skills) && categories.skills.length > 0);

const projects = (await request("/admin/projects", { actor: admin })).data;
assert(Array.isArray(projects.projects) && projects.projects.length > 0);
assert(Array.isArray(projects.proposals));

const disputes = (await request("/admin/disputes", { actor: admin })).data;
assert(Array.isArray(disputes.disputes));

if (disputes.disputes.length > 0) {
  const sampleDispute = disputes.disputes[0];
  await request(`/admin/disputes/${sampleDispute.DisputeID}`, {
    actor: admin,
    method: "PATCH",
    body: { status: "Resolved", resolutionNotes: "" },
    status: 400,
  });
  await request(`/admin/disputes/${sampleDispute.DisputeID}`, {
    actor: admin,
    method: "PATCH",
    csrf: false,
    body: { status: "Under Investigation", resolutionNotes: "Missing CSRF" },
    status: 403,
  });
  await request(`/admin/disputes/${sampleDispute.DisputeID}`, {
    actor: admin,
    method: "PATCH",
    requestOrigin: "https://untrusted.example",
    body: { status: "Under Investigation", resolutionNotes: "Bad origin" },
    status: 403,
  });
}

const reports = (await request("/admin/reports", { actor: admin })).data;
assert(Array.isArray(reports.projectReport));
assert(Array.isArray(reports.freelancerReport));
assert(Array.isArray(reports.clientReport));
assert(Array.isArray(reports.serviceReport));
assert(Array.isArray(reports.paymentRevenueReport));

const db = await new sql.ConnectionPool(databaseConfig()).connect();
await assert.rejects(
  db.request().query("SELECT Password FROM dbo.AdminUsers"),
  (error) => error.number === 229,
);
await db.close();

let adminAccounts = [];
try {
  adminAccounts = JSON.parse(
    await readFile(new URL("../admin-accounts.txt", import.meta.url), "utf8"),
  );
} catch {
  adminAccounts = [];
}

for (const entry of adminAccounts) {
  const login = await request("/session", {
    method: "POST",
    body: { role: "Admin", email: entry.email, password: entry.password },
  });
  assert.equal(login.data.role, "Admin");
  assert.equal(login.data.adminRole, entry.adminRole);
}

console.log(`PASS: ${count} admin API, role, CSRF, and least-privilege assertions.`);
