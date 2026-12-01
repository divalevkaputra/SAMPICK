import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const wasteMaterials = pgTable(
  "waste_materials",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    category: text("category").notNull(),
    price: integer("price").notNull(),
    points: integer("points").notNull(),
    preparation: text("preparation").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check("waste_materials_price_check", sql`${t.price} >= 0`),
    check("waste_materials_points_check", sql`${t.points} >= 0`),
  ],
);

export const missionDefinitions = pgTable(
  "mission_definitions",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    reward: integer("reward").notNull(),
    target: doublePrecision("target").notNull(),
    kind: text("kind").notNull(),
  },
  (t) => [
    check("mission_definitions_reward_check", sql`${t.reward} >= 0`),
    check("mission_definitions_target_check", sql`${t.target} > 0`),
  ],
);

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    name: text("name").notNull().default(""),
    phone: text("phone").notNull().default(""),
    address: text("address").notNull().default(""),
    role: text("role").notNull().default("customer"),
    quizPassed: integer("quiz_passed").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("users_email_unique").on(t.email),
    check("users_role_check", sql`${t.role} IN ('customer', 'operator')`),
    check("users_quiz_passed_check", sql`${t.quizPassed} IN (0, 1)`),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("sessions_token_hash_unique").on(t.tokenHash),
    index("sessions_user_id_idx").on(t.userId),
  ],
);

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    requestKey: uuid("request_key").notNull(),
    service: text("service").notNull(),
    date: text("date").notNull(),
    slot: text("slot").notNull(),
    address: text("address").notNull(),
    notes: text("notes").notNull().default(""),
    lat: doublePrecision("lat").notNull(),
    lng: doublePrecision("lng").notNull(),
    accuracy: doublePrecision("accuracy"),
    status: text("status").notNull().default("Diajukan"),
    fee: integer("fee").notNull(),
    actualWeight: doublePrecision("actual_weight").notNull().default(0),
    actualCash: integer("actual_cash").notNull().default(0),
    actualPoints: integer("actual_points").notNull().default(0),
    rating: integer("rating"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("order_request_unique").on(t.userId, t.requestKey),
    index("orders_user_id_idx").on(t.userId),
    index("orders_status_idx").on(t.status),
    check("orders_service_check", sql`${t.service} IN ('Reguler', 'Terjadwal')`),
    check(
      "orders_status_check",
      sql`${t.status} IN ('Diajukan', 'Dikonfirmasi', 'Menuju lokasi', 'Penimbangan', 'Selesai', 'Dibatalkan')`,
    ),
    check("orders_fee_check", sql`${t.fee} >= 0`),
    check(
      "orders_rating_check",
      sql`${t.rating} IS NULL OR (${t.rating} >= 1 AND ${t.rating} <= 5)`,
    ),
  ],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    materialId: text("material_id")
      .notNull()
      .references(() => wasteMaterials.id),
    estimatedWeight: doublePrecision("estimated_weight").notNull(),
    actualWeight: doublePrecision("actual_weight"),
    priceSnapshot: integer("price_snapshot").notNull(),
    pointsSnapshot: integer("points_snapshot").notNull(),
  },
  (t) => [
    index("order_items_order_id_idx").on(t.orderId),
    check("order_items_est_weight_check", sql`${t.estimatedWeight} > 0`),
  ],
);

export const events = pgTable(
  "order_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    status: text("status").notNull(),
    actorId: uuid("actor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("order_events_order_id_idx").on(t.orderId)],
);

export const claims = pgTable(
  "mission_claims",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    missionId: text("mission_id")
      .notNull()
      .references(() => missionDefinitions.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("claim_unique").on(t.userId, t.missionId)],
);

export const ledger = pgTable(
  "wallet_ledger",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    reference: text("reference").notNull(),
    title: text("title").notNull(),
    points: integer("points").notNull().default(0),
    cash: integer("cash").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("wallet_ledger_reference_unique").on(t.reference),
    index("wallet_ledger_user_id_idx").on(t.userId),
  ],
);

export const tickets = pgTable(
  "support_tickets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    message: text("message").notNull(),
    status: text("status").notNull().default("Terbuka"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("support_tickets_user_id_idx").on(t.userId),
    check("support_tickets_status_check", sql`${t.status} IN ('Terbuka', 'Selesai')`),
  ],
);
