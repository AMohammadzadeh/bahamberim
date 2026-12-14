// Seeds the empty e2e database with one account made before sign-up asked for an email: a
// username and password, no email. Sign-up can no longer create one, but such accounts exist and
// keep the add-email path in My account (e2e/password-login.spec.ts signs in with it).
// Run by scripts/e2e-server.mjs after the build and before the server starts.
import { randomBytes, randomUUID, scryptSync } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

const ACCOUNT = { username: "legacy_e2e", name: "قدیمی", password: "an older passphrase" };

const dir = process.argv[2];
if (!dir) throw new Error("usage: node scripts/e2e-seed-legacy.mjs <pglite dir>");

// the stored format of src/lib/core/password.ts: scrypt$N$r$p$salt$hash; verifyPassword reads N, r, p from it
const [N, r, p] = [16_384, 8, 1];
const salt = randomBytes(16);
const key = scryptSync(ACCOUNT.password.normalize("NFKC"), salt, 64, { N, r, p });
const passwordHash = ["scrypt", N, r, p, salt.toString("base64"), key.toString("base64")].join("$");

// PGlite does not create missing parent folders (a fresh CI checkout has no .data/)
mkdirSync(path.dirname(dir), { recursive: true });
const client = new PGlite(dir);
await migrate(drizzle(client), { migrationsFolder: "drizzle" });
await client.query("insert into users (id, username, name, password_hash) values ($1, $2, $3, $4)", [
  randomUUID(),
  ACCOUNT.username,
  ACCOUNT.name,
  passwordHash,
]);
// Match the live member-wants UI in the freshly migrated, disposable browser fixture.
await client.query("select * from activate_member_wants()");
if (process.argv[3] === "pilot") {
  const owner = randomUUID();
  const friend = randomUUID();
  const list = randomUUID();
  await client.query("insert into users (id,email,name) values ($1,'inbox@example.com','سارا'),($2,'public@example.com','علی')", [owner, friend]);
  await client.query("insert into inbox_pilot (id,enabled) values (1,true)");
  await client.query("insert into inbox_members (owner) values ($1)", [owner]);
  await client.query("insert into lists (id,name,creator_id,permissions) values ($1,'کافه‌گردی',$2,$3)",
    [list, owner, JSON.stringify({ add: "all", edit: "all", delete: "creator", visit: "all", invite: "all" })]);
  await client.query("insert into memberships (list_id,user_id,role) values ($1,$2,'creator'),($1,$3,'member')", [list,owner,friend]);
}
await client.close();
console.log(`seeded ${ACCOUNT.username} (no email) in ${dir}`);
