import {
  check,
  foreignKey,
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { InboxVenue } from "../inbox-contract";
import type { CategoryHint } from "../inbox-ranking";
import type { Acquisition } from "../acquisition";
import type { ProductEvent } from "../product-event";

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();

// Shared across app instances; reserve before SMTP, including failed attempts.
export const mailSendWindows = pgTable("mail_send_windows", {
  window: text("window").primaryKey(),
  attempts: integer("attempts").notNull(),
});

export type Priority = "low" | "normal" | "high";
export type PlaceStatus = "todo" | "done";
export type Audience = "partner" | "friend" | "family" | "alone";
export type Role = "creator" | "member";
export type PermissionValue = "all" | "creator" | "none";
export type PermissionKey = "add" | "edit" | "visit" | "delete" | "invite";
export type ListPermissions = Record<PermissionKey, PermissionValue>;

export const users = pgTable("users", {
  id: id(),
  // Null for accounts made with a username and password; set once the person verifies an email.
  email: text("email").unique(),
  // Lower-case sign-in name for password accounts. Null for accounts that sign in by email only.
  username: text("username").unique(),
  // scrypt hash of the password (see core/password.ts); never the password itself.
  passwordHash: text("password_hash"),
  name: text("name"),
  remindWeekly: boolean("remind_weekly").notNull().default(true),
  // Emails to the other members when a place is added, removed, or changes status (visited / to do again).
  notifyAdded: boolean("notify_added").notNull().default(true),
  notifyRemoved: boolean("notify_removed").notNull().default(true),
  notifyStatus: boolean("notify_status").notNull().default(true),
  // The same three kinds as phone notifications, for every phone the person turned them on for.
  pushAdded: boolean("push_added").notNull().default(true),
  pushRemoved: boolean("push_removed").notNull().default(true),
  pushStatus: boolean("push_status").notNull().default(true),
  lastReminderAt: timestamp("last_reminder_at", { withTimezone: true }),
  createdAt: createdAt(),
});

// Provisioned by the operator only. A singleton prevents accidental expansion of the trial.
export const designTrial = pgTable("design_trial", {
  id: integer("id").primaryKey().default(1),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  enabled: boolean("enabled").notNull().default(false),
  prefersNew: boolean("prefers_new").notNull().default(true),
}, (t) => [check("single_design_trial", sql`${t.id} = 1`)]);

export const sessions = pgTable("sessions", {
  // sha-256 of the cookie token; the token itself is never stored
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
});

// One row per phone or browser that turned on phone notifications (Web Push). The endpoint is the
// browser's push service address for this device; p256dh and auth are its public encryption keys.
export const pushSubscriptions = pgTable("push_subscriptions", {
  endpoint: text("endpoint").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  createdAt: createdAt(),
});

export const loginCodes = pgTable(
  "login_codes",
  {
    id: id(),
    email: text("email").notNull(),
    codeHash: text("code_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    attempts: integer("attempts").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("login_codes_email_idx").on(t.email)],
);

// Fixed-window counters for password sign-in, sign-up and sign-in code requests, shared across app instances.
export const authThrottles = pgTable("auth_throttles", {
  key: text("key").primaryKey(),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
  count: integer("count").notNull(),
});

export const lists = pgTable("lists", {
  id: id(),
  name: text("name").notNull(),
  audience: text("audience").$type<Audience>().notNull().default("partner"),
  creatorId: text("creator_id")
    .notNull()
    .references(() => users.id),
  permissions: jsonb("permissions").$type<ListPermissions>().notNull(),
  createdAt: createdAt(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const memberships = pgTable(
  "memberships",
  {
    listId: text("list_id")
      .notNull()
      .references(() => lists.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role").$type<Role>().notNull().default("member"),
    personalName: text("personal_name"),
    wantGeneration: text("want_generation").notNull().default(sql`gen_random_uuid()::text`),
    joinedAt: timestamp("joined_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.listId, t.userId] }), index("memberships_user_idx").on(t.userId)],
);

export const listTypes = pgTable(
  "list_types",
  {
    id: id(),
    listId: text("list_id")
      .notNull()
      .references(() => lists.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    // one of the icon keys the UI knows (fork, cup, camera, tree, pin)
    icon: text("icon").notNull().default("pin"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("list_types_list_idx").on(t.listId)],
);

export const places = pgTable(
  "places",
  {
    id: id(),
    listId: text("list_id")
      .notNull()
      .references(() => lists.id, { onDelete: "cascade" }),
    typeId: text("type_id").references(() => listTypes.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    city: text("city"),
    address: text("address"),
    lat: doublePrecision("lat"),
    lng: doublePrecision("lng"),
    priority: text("priority").$type<Priority>().notNull().default("normal"),
    wantGeneration: text("want_generation").notNull().default(sql`gen_random_uuid()::text`),
    note: text("note"),
    sourceUrl: text("source_url"),
    status: text("status").$type<PlaceStatus>().notNull().default("todo"),
    createdBy: text("created_by")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [index("places_list_idx").on(t.listId), unique("places_id_list_unique").on(t.id, t.listId)],
);

export type WantLevel = "ordinary" | "strong";

/** Independent of current wants: rollback/removal never erases conversion completion. */
export const wantLifecycle = pgTable("want_lifecycle", {
  id: integer("id").primaryKey(),
  active: boolean("active").notNull().default(false),
  convertedAt: timestamp("converted_at", { withTimezone: true }),
}, (t) => [check("want_lifecycle_singleton", sql`${t.id} = 1`)]);

export const wants = pgTable("wants", {
  placeId: text("place_id").notNull(),
  listId: text("list_id").notNull(),
  userId: text("user_id").notNull(),
  level: text("level").$type<WantLevel>().notNull(),
  source: text("source").$type<"organic" | "imported">().notNull(),
}, (t) => [
  primaryKey({ columns: [t.placeId, t.userId] }),
  foreignKey({ name: "wants_place_list_fk", columns: [t.placeId, t.listId], foreignColumns: [places.id, places.listId] }).onDelete("cascade"),
  foreignKey({ columns: [t.listId, t.userId], foreignColumns: [memberships.listId, memberships.userId] }).onDelete("cascade"),
  check("want_level", sql`${t.level} in ('ordinary', 'strong')`),
  check("want_source", sql`${t.source} in ('organic', 'imported')`),
]);

/** Tombstones and request ordering survive a member clearing their want. */
export const wantIntents = pgTable("want_intents", {
  placeId: text("place_id").notNull(),
  listId: text("list_id").notNull(),
  userId: text("user_id").notNull(),
  streamId: text("stream_id").notNull(),
  sequence: integer("sequence").notNull(),
  revision: integer("revision").notNull(),
  level: text("level").$type<WantLevel | "none">().notNull(),
}, (t) => [
  primaryKey({ columns: [t.placeId, t.userId] }),
  foreignKey({ name: "want_intents_place_list_fk", columns: [t.placeId, t.listId], foreignColumns: [places.id, places.listId] }).onDelete("cascade"),
  foreignKey({ columns: [t.listId, t.userId], foreignColumns: [memberships.listId, memberships.userId] }).onDelete("cascade"),
  check("want_intent_level", sql`${t.level} in ('none', 'ordinary', 'strong')`),
]);

export const visits = pgTable(
  "visits",
  {
    id: id(),
    placeId: text("place_id")
      .notNull()
      .references(() => places.id, { onDelete: "cascade" }),
    visitedOn: date("visited_on", { mode: "string" }).notNull(),
    rating: integer("rating"),
    note: text("note"),
    goAgain: boolean("go_again").notNull().default(false),
    createdBy: text("created_by")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [index("visits_place_idx").on(t.placeId)],
);

export const invites = pgTable(
  "invites",
  {
    id: id(),
    listId: text("list_id")
      .notNull()
      .references(() => lists.id, { onDelete: "cascade" }),
    token: text("token").notNull().unique(),
    createdBy: text("created_by")
      .notNull()
      .references(() => users.id),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("invites_list_idx").on(t.listId)],
);

// Mock mail system: every email the app "sends" is recorded here (and logged to the console).
export const emails = pgTable("emails", {
  id: id(),
  to: text("to").notNull(),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  kind: text("kind").notNull(),
  createdAt: createdAt(),
});

/** First-party product analytics. Deletion removes relational identifiers without blocking it. */
export const events = pgTable("events", {
  id: id(),
  type: text("type").$type<ProductEvent["type"]>().notNull(),
  userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
  listId: text("list_id").references(() => lists.id, { onDelete: "set null" }),
  visitorId: text("visitor_id"),
  sessionId: text("session_id"),
  acquisition: jsonb("acquisition").$type<Acquisition>(),
  props: jsonb("props").$type<ProductEvent["props"]>().notNull(),
  createdAt: createdAt(),
}, (t) => [
  index("events_type_created_idx").on(t.type, t.createdAt),
  index("events_user_list_idx").on(t.userId, t.listId),
  index("events_visitor_idx").on(t.visitorId),
]);

export const inboxPilot = pgTable("inbox_pilot", {
  id: integer("id").primaryKey(),
  enabled: boolean("enabled").notNull().default(false),
}, (t) => [check("inbox_singleton", sql`${t.id} = 1`)]);

const owner = () => text("owner").notNull().references(() => users.id, { onDelete: "cascade" });
const instant = (name: string) => timestamp(name, { withTimezone: true });
// A delayed pre-disconnect code can outlive a binding. Only a second digest and the
// cutoff are needed. The disconnect trigger also covers direct operator revocation.
export const inboxPairingCutoffs = pgTable("inbox_pairing_cutoffs", {
  key: text("key").primaryKey(),
  cutoff: instant("cutoff").notNull(),
});

export const inboxMembers = pgTable("inbox_members", {
  owner: owner().primaryKey(),
  code: text("code").unique(),
  issuedAt: instant("issued_at"),
  sender: text("sender").unique(),
  linkedAt: instant("linked_at"),
});

export type { InboxVenue } from "../inbox-contract";

export const inboxItems = pgTable("inbox_items", {
  id: id(),
  owner: owner(),
  delivery: text("delivery").notNull().unique(),
  url: text("url"),
  query: text("query").notNull(),
  cover: text("cover"),
  previewAttempt: instant("preview_attempt"),
  categoryHint: text("category_hint").$type<NonNullable<CategoryHint>>(),
  venue: jsonb("venue").$type<InboxVenue>(),
  createdAt: createdAt(),
  removedAt: instant("removed_at"),
}, (t) => [index("inbox_owner_idx").on(t.owner, t.createdAt)]);

// Separate from public place fields, including the editable, manually supplied sourceUrl.
export const instagramOrigins = pgTable("instagram_origins", {
  cover: text("cover"),
  placeId: text("place_id").primaryKey().references(() => places.id, { onDelete: "cascade" }),
  url: text("url"),
});

export const transferReceipts = pgTable("transfer_receipts", {
  id: id(),
  owner: owner(),
  createdAt: createdAt(),
  entries: jsonb("entries").$type<{
    added: string;
    fingerprint: string;
    moved: { from: "place" | "inbox"; id: string } | null;
  }[]>().notNull(),
});
