// db.mjs
// The mock's "database": a JSON file seeded on first run (data/db.json) plus the shared
// product catalogue (data/products.json) that BOTH front ends read through the API.
//
//   data/products.json   the catalogue. Pristine seed, never rewritten by the server.
//   data/db.json         users, orders, per-customer state, staff product overrides.
//                        Delete it to reset the demo to the seed below.

import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DATA_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const DB_FILE = process.env.DB_FILE ?? join(DATA_DIR, "db.json");
const PRODUCTS_FILE = join(DATA_DIR, "products.json");

/* Passwords. Real backend: Argon2id (PasswordService). The mock uses scrypt, same idea. */

export function hashPassword(plain) {
  const salt = randomBytes(16);
  const hash = scryptSync(plain, salt, 32);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export function verifyPassword(plain, stored) {
  try {
    const [, saltHex, hashHex] = stored.split("$");
    const expected = Buffer.from(hashHex, "hex");
    const actual = scryptSync(plain, Buffer.from(saltHex, "hex"), expected.length);
    return timingSafeEqual(actual, expected);
  } catch { return false; }
}

export const DUMMY_HASH = hashPassword("this-is-not-a-real-account-timing-normalization-only");

/* Catalogue */

const catalogue = JSON.parse(readFileSync(PRODUCTS_FILE, "utf8"));
export const getCatalogue = () => catalogue;

/* Seed */

const now = () => new Date().toISOString();
const daysAgo = (n) => new Date(Date.now() - n * 86_400_000).toISOString();

const STAFF_BASE = { status: "ACTIVE", is_deleted: false, failed_login_count: 0, locked_until: null,
  mfa_enabled: false, mfa_method: null, must_change_password: false, must_enroll_mfa: false,
  timezone: null, timezone_source: "AUTO", time_format: null, theme: "LIGHT", language: "en", locale: "en-KE" };

function seedUsers() {
  const u = (o) => ({
    ...STAFF_BASE,
    user_uuid: randomUUID(),
    password_hash: hashPassword(o.password),
    phone_primary: null,
    avatar_url: null,
    date_created: daysAgo(60),
    ...o,
    password: undefined,
  });
  return [
    // STAFF surface (BACKOFFICE)
    u({ user_id: 1, email: "admin@sunfyre.test", password: "Admin@123", user_type: "SUPER_ADMIN",
        first_name: "Grace", last_name: "Mwangi", product_codes: ["ECOMMERCE", "PLATFORM"], demo: true }),
    u({ user_id: 2, email: "staff@sunfyre.test", password: "Staff@123", user_type: "STANDARD",
        first_name: "Brian", last_name: "Otieno", product_codes: ["ECOMMERCE"], demo: true }),
    u({ user_id: 3, email: "mfa@sunfyre.test", password: "Mfa@12345", user_type: "ADMIN",
        first_name: "Wanjiru", last_name: "Kamau", product_codes: ["ECOMMERCE", "PLATFORM"],
        mfa_enabled: true, mfa_method: "TOTP", demo: true }),
    u({ user_id: 4, email: "newhire@sunfyre.test", password: "Temp@123", user_type: "STANDARD",
        first_name: "Peter", last_name: "Njoroge", product_codes: ["ECOMMERCE"],
        must_change_password: true, demo: true }),
    u({ user_id: 5, email: "enroll@sunfyre.test", password: "Enroll@123", user_type: "STANDARD",
        first_name: "Lucy", last_name: "Achieng", product_codes: ["ECOMMERCE"],
        must_enroll_mfa: true, demo: true }),
    // CUSTOMER surface (ECOMMERCE storefront)
    u({ user_id: 101, email: "client@sunfyre.test", password: "Client@123", user_type: "EXTERNAL",
        first_name: "Amina", last_name: "Wanjiru", phone_primary: "+254712345678",
        product_codes: ["ECOMMERCE"], demo: true,
        customer: { title: "Ms", member_no: "6331 4821 0094 7712", tier: "premium", points: 1240, wishlist: ["p001", "p010"], addresses: [
          { address_id: "a_seed1", label: "Home", first_name: "Amina", last_name: "Wanjiru", line1: "14 Riverside Drive", line2: "Apt 3B", city: "Nairobi", postcode: "00100", country: "Kenya", is_default: true },
        ] } }),
    u({ user_id: 102, email: "demo@example.com", password: "password123", user_type: "EXTERNAL",
        first_name: "Demo", last_name: "Shopper", product_codes: ["ECOMMERCE"], demo: true,
        customer: { title: "Mr", member_no: "6331 1010 2020 3030", tier: "standard", points: 0, wishlist: [], addresses: [] } }),
  ];
}

/** Next number-series value, formatted like the platform's number_series_line (SO-001000). */
const SERIES = { SO_NO: ["SO-", 1000], CUST_NO: ["CST-", 1000] };

function seedOrders(users) {
  const mk = (n, userId, items, status, days, extra = {}) => {
    const user = users.find((x) => x.user_id === userId);
    const lines = items.map(([pid, qty]) => {
      const p = catalogue.products.find((x) => x.id === pid);
      return { product_id: p.id, name: p.name, brand: p.brand, image: p.image, quantity: qty,
        unit_price: p.price, line_total: +(p.price * qty).toFixed(2), selected_variants: {} };
    });
    return {
      order_id: n, order_no: `SO-${String(1000 + n).padStart(6, "0")}`, user_id: userId,
      customer_name: `${user.first_name} ${user.last_name}`, customer_email: user.email,
      status, currency: "GBP", total: +lines.reduce((s, l) => s + l.line_total, 0).toFixed(2),
      item_count: lines.reduce((s, l) => s + l.quantity, 0), items: lines,
      payment_method: "card", flight_number: "BA 63", flight_date: daysAgo(-10).slice(0, 10),
      placed_at: daysAgo(days), updated_at: daysAgo(days), ...extra,
    };
  };
  return [
    mk(1, 101, [["p002", 1], ["p016", 2]], "collected", 21),
    mk(2, 101, [["p003", 1]], "ready", 4),
    mk(3, 102, [["p014", 1]], "processing", 1, { payment_method: "mpesa" }),
  ];
}

function seed() {
  const users = seedUsers();
  return {
    version: 1,
    next_user_id: 200,
    next_order_id: 4,
    users,
    orders: seedOrders(users),
    product_overrides: {},          // { [product_id]: { in_stock?, featured?, price?, ... } }
    reset_tokens: {},               // token -> { user_id, expires }
  };
}

/* Persistence */

let db;
export function loadDb() {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  db = existsSync(DB_FILE) ? JSON.parse(readFileSync(DB_FILE, "utf8")) : seed();
  if (!existsSync(DB_FILE)) saveDb();
  return db;
}
export const getDb = () => db ?? loadDb();
export function saveDb() { writeFileSync(DB_FILE, JSON.stringify(db, null, 2)); }

/* Users */

export const findUserByEmail = (email) =>
  getDb().users.find((u) => !u.is_deleted && u.email.toLowerCase() === String(email).toLowerCase());
export const findUserById = (id) => getDb().users.find((u) => !u.is_deleted && u.user_id === id);

export function createCustomer({ first_name, last_name, email, password, phone, title }) {
  const d = getDb();
  const user = {
    ...STAFF_BASE,
    user_id: d.next_user_id++, user_uuid: randomUUID(), email: email.trim(),
    password_hash: hashPassword(password), user_type: "EXTERNAL",
    first_name: first_name.trim(), last_name: last_name.trim(),
    phone_primary: phone ?? null, avatar_url: null, product_codes: ["ECOMMERCE"],
    date_created: now(),
    customer: { title: title ?? null,
      member_no: "6331 " + [0, 0, 0].map(() => String(1000 + Math.floor(Math.random() * 9000))).join(" "),
      tier: "standard", points: 0, wishlist: [], addresses: [] },
  };
  d.users.push(user);
  saveDb();
  return user;
}

/* Catalogue with staff overrides applied */

export function allProducts() {
  const o = getDb().product_overrides;
  return catalogue.products.map((p) => (o[p.id] ? { ...p, ...o[p.id] } : p));
}
export const findProduct = (id) => allProducts().find((p) => p.id === id);

/* Orders */

export function nextOrderNo() {
  const d = getDb();
  const [prefix, start] = SERIES.SO_NO;
  return `${prefix}${String(start + d.next_order_id).padStart(6, "0")}`;
}
