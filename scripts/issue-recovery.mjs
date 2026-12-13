// Operator-only. Never import into the web application. See docs/password-login.md.
import { createHash, randomBytes } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { pathToFileURL } from "node:url";
import pg from "pg";
import { z } from "zod";

export async function issueRecovery(client, id, username, address, key = randomBytes(16).toString("hex")) {
  const email = z.email().parse(address.trim().toLowerCase());
  const digest = createHash("sha256").update(key + ":" + email).digest("hex");
  const result = await client.query(
    `INSERT INTO recovery_approvals (user_id, digest, expires_at)
     SELECT id, $3, now() + interval '30 minutes' FROM users
     WHERE id = $1 AND username = $2 AND password_hash IS NOT NULL AND email IS NULL
       AND NOT EXISTS (SELECT 1 FROM users WHERE email = $4)
     ON CONFLICT (user_id) DO UPDATE SET digest = excluded.digest, expires_at = excluded.expires_at
     RETURNING expires_at`,
    [id.trim(), username.trim().toLowerCase(), digest, email],
  );
  if (!result.rows.length) throw new Error("Check account ID, username, eligibility and unused address.");
  return { key, expiresAt: result.rows[0].expires_at };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.env.DATABASE_URL || !process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error("Use a private interactive terminal with DATABASE_URL configured.");
  }
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  try {
    const id = await terminal.question("Verified account ID: ");
    const username = await terminal.question("Username: ");
    const email = await terminal.question("Unused recovery email: ");
    if (await terminal.question("Independently verified ownership? Type YES to replace any previous key: ") === "YES") {
      await client.connect();
      const { key, expiresAt } = await issueRecovery(client, id, username, email);
      console.log("Private recovery key:", key, "Expires:", expiresAt);
    }
  } finally {
    terminal.close();
    await client.end();
  }
}
