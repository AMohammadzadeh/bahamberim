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
if (process.argv[3] !== "pilot") {
  const trial = randomUUID();
  const peer = randomUUID();
  const group = randomUUID();
  await client.query("insert into users (id,email,name) values ($1,'trial@example.com','سارا'),($2,'trial-peer@example.com','علی')", [trial, peer]);
  await client.query("insert into design_trial (user_id,enabled) values ($1,true)", [trial]);
  await client.query("insert into lists (id,name,creator_id,permissions) values ($1,'سفر شیراز',$2,$3)",
    [group, trial, JSON.stringify({ add: "creator", edit: "all", delete: "creator", visit: "all", invite: "creator" })]);
  await client.query("insert into memberships (list_id,user_id,role) values ($1,$2,'creator'),($1,$3,'member')", [group,trial,peer]);
}
if (process.argv[3] === "pilot") {
  const owner = randomUUID();
  const friend = randomUUID();
  const list = randomUUID();
  await client.query("insert into users (id,email,name) values ($1,'inbox@example.com','سارا'),($2,'public@example.com','علی')", [owner, friend]);
  await client.query("insert into inbox_pilot (id,enabled) values (1,true)");
  await client.query("insert into inbox_members (owner) values ($1)", [owner]);
  // A separate trial member can copy a shared place into a list they own, but cannot edit the source.
  const copier = randomUUID();
  const source = randomUUID();
  const target = randomUUID();
  await client.query("insert into users (id,email,name) values ($1,'copy-trial@example.com','نیلوفر')", [copier]);
  await client.query("insert into design_trial (user_id,enabled) values ($1,true)", [copier]);
  await client.query("insert into inbox_members (owner) values ($1)", [copier]);
  const restricted = JSON.stringify({ add: "creator", edit: "creator", delete: "creator", visit: "creator", invite: "creator" });
  await client.query("insert into lists (id,name,creator_id,permissions) values ($1,'گروه سفر',$2,$3),($4,'جاهای من',$5,$3)",
    [source, friend, restricted, target, copier]);
  await client.query("insert into memberships (list_id,user_id,role) values ($1,$2,'creator'),($1,$3,'member'),($4,$3,'creator')",
    [source, friend, copier, target]);
  await client.query("insert into places (id,list_id,name,created_by) values ($1,$2,'خانه هنرمندان',$3)", [randomUUID(), source, friend]);
  const {default: sharp} = await import("sharp");
  // A synthetic cover keeps screenshots independent of private shares and the network.
  const cover = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144">
    <rect width="144" height="144" fill="#90432c"/><path d="M0 0h110L20 144H0" fill="#e39360"/>
    <circle cx="76" cy="79" r="52" fill="#361a0e" opacity=".45"/>
    <circle cx="70" cy="70" r="52" fill="#fff1d2"/><circle cx="70" cy="70" r="39" fill="#d2bb98"/>
    <path d="M95 70h18" stroke="#fff1d2" stroke-width="14" stroke-linecap="round"/>
    <circle cx="70" cy="70" r="30" fill="#924323" stroke="white" stroke-width="5"/>
    <path d="M70 87Q42 65 57 59Q63 56 70 63Q77 56 83 59Q98 65 70 87" fill="#ffe2b7"/>
  </svg>`)).webp().toBuffer();
  await client.query("insert into inbox_items (id,owner,delivery,query,cover,venue) values ($1,$2,'test-image','',$3,$4)",
    [randomUUID(),owner,"data:image/webp;base64,"+cover.toString("base64"),JSON.stringify({name:"کافه نارنج",kind:"cafe",lat:null,lng:null,address:null,city:null})]);
  await client.query("insert into lists (id,name,creator_id,permissions) values ($1,'کافه‌گردی',$2,$3)",
    [list, owner, JSON.stringify({ add: "all", edit: "all", delete: "creator", visit: "all", invite: "all" })]);
  await client.query("insert into memberships (list_id,user_id,role) values ($1,$2,'creator'),($1,$3,'member')", [list,owner,friend]);
}
await client.close();
console.log(`seeded ${ACCOUNT.username} (no email) in ${dir}`);
