// routes/platform.mjs: /platform/me/*  (products, role centre, navigation, preferences) and /users

import { HttpError, readJson, sendPaginated, sendSuccess } from "../lib/http.mjs";
import { PRODUCTS, requireAuth } from "../lib/auth.mjs";
import { getDb, saveDb } from "../lib/db.mjs";
import { runList } from "../lib/list.mjs";

// Ordered like the user's product_codes: the first one is where they land after sign-in.
const productsFor = (p) => p.session.product_codes.map((c) => PRODUCTS.find((x) => x.product_code === c)).filter(Boolean);

const PERMISSION_SETS = {
  ECOMMERCE: [{ permission_set_id: 1, role_code: "ECOM_ADMIN" }, { permission_set_id: 2, role_code: "ECOM_SALES" }],
  PLATFORM: [{ permission_set_id: 3, role_code: "PLATFORM_ADMIN" }],
};

function roleCentre(p) {
  const product = PRODUCTS.find((x) => x.product_id === p.session.active_product_id) ?? productsFor(p)[0];
  const sets = PERMISSION_SETS[product.product_code] ?? [];
  const active = sets.find((s) => s.permission_set_id === p.session.active_permission_set_id) ?? sets[0] ?? null;
  const modules = product.product_code === "ECOMMERCE" ? ["PRODUCTS", "ORDERS", "CUSTOMERS"] : ["USERS", "SECURITY"];
  const superAdmin = p.user.user_type === "SUPER_ADMIN";
  return {
    product_id: product.product_id, product_code: product.product_code,
    active_permission_set_id: active?.permission_set_id ?? null, active_role_code: active?.role_code ?? null,
    panel_ids: [], dashboard_config: {}, selectable_permission_sets: sets,
    effective_permissions: modules.map((m) => ({ module_code: m, permission_code: "ALL",
      can_read: true, can_write: superAdmin || active?.role_code !== "ECOM_SALES", can_delete: superAdmin, can_admin: superAdmin })),
    is_super_admin: superAdmin,
  };
}

/* Navigation: the server prunes the menu per product. resolved:false leads to "under construction". */
const page = (name, caption, path, image, extra = {}) => ({
  name, kind: "action", caption, image,
  runObject: { type: "Page", id: null, name, resolved: true, path, ...extra },
});
const todo = (name, caption, path, image = "list") => ({
  name, kind: "action", caption, image,
  runObject: { type: "Page", id: null, name, resolved: false, path },
});
const group = (name, caption, image, children) => ({ name, kind: "group", caption, image, children });

function navigationFor(code, isSuper) {
  if (code === "ECOMMERCE") {
    return {
      version: "mock-1",
      roleCenter: { id: 1, name: "EcommerceAdmin", caption: "Ecommerce" },
      embedding: [page("Home", "Home", "/dashboard", "dashboard")],
      sections: [
        group("Catalogue", "Catalogue", "list", [
          page("Products", "Products", "/ecommerce/products", "list"),
          todo("Collections", "Collections", "/ecommerce/collections"),
          todo("AttributeSets", "Attribute sets", "/ecommerce/attribute-sets"),
        ]),
        group("Sales", "Sales", "report", [
          page("Orders", "Orders", "/ecommerce/orders", "list"),
          // page("OpenOrders", "Open orders", "/ecommerce/orders", "list",
          //   { view: { filters: [{ field: "status", op: "in", value: "pending,confirmed,processing" }] } }),
          todo("Returns", "Returns", "/ecommerce/returns"),
          page("Customers", "Customers", "/users", "users",
            { view: { filters: [{ field: "user_type", op: "eq", value: "EXTERNAL" }] } }),
        ]),
        group("Inventory", "Inventory", "building", [
          todo("Vendors", "Vendors", "/ecommerce/vendors"),
          todo("PurchaseOrders", "Purchase orders", "/ecommerce/purchase-orders"),
          todo("Transfers", "Transfers", "/ecommerce/transfers"),
          todo("StockCounts", "Stock counts", "/ecommerce/stock-counts"),
        ]),
        group("Pdfs", "PDFs", "", [
          todo("Pdf Samples", "PDF Samples", "/pdf-samples"),
        ]),
      ],
      creation: [],
    };
  }
  return {
    version: "mock-1",
    roleCenter: { id: 3, name: "PlatformAdmin", caption: "Platform" },
    embedding: [page("Home", "Home", "/dashboard", "dashboard")],
    sections: [
      group("Administration", "Administration", "settings", [
        page("Users", "Users", "/users", "users"),
        page("Security", "Security", "/security", "shield"),
      ]),
    ],
    creation: [],
  };
}

const userRow = (u) => ({
  user_id: u.user_id, first_name: u.first_name, last_name: u.last_name, email: u.email,
  user_type: u.user_type, status: u.status, is_active: u.status === "ACTIVE", date_created: u.date_created,
});
const USER_COLUMNS = ["user_id", "first_name", "last_name", "email", "user_type", "status", "is_active", "date_created"];

export const platformRoutes = [
  ["GET", "/platform/me/products", {}, async (ex) => {
    const p = requireAuth(ex);
    sendSuccess(ex, null, { products: productsFor(p) });
  }],

  ["GET", "/platform/me/role-centre", {}, async (ex) => {
    sendSuccess(ex, null, roleCentre(requireAuth(ex)));
  }],

  ["POST", "/platform/me/switch-product", {}, async (ex) => {
    const p = requireAuth(ex);
    const { product_id } = await readJson(ex);
    const product = productsFor(p).find((x) => x.product_id === Number(product_id));
    if (!product) throw HttpError.forbidden("You do not have access to this product", "PRODUCT_FORBIDDEN");
    p.session.active_product_id = product.product_id;
    p.session.active_permission_set_id = null;
    sendSuccess(ex, null, { product_id: product.product_id });
  }],

  ["POST", "/platform/me/switch-role", {}, async (ex) => {
    const p = requireAuth(ex);
    p.session.active_permission_set_id = Number((await readJson(ex)).permission_set_id);
    sendSuccess(ex, null, null);
  }],

  ["GET", "/platform/me/navigation", {}, async (ex) => {
    const p = requireAuth(ex, { surface: "STAFF" });
    const code = (PRODUCTS.find((x) => x.product_id === p.session.active_product_id) ?? productsFor(p)[0]).product_code;
    sendSuccess(ex, null, navigationFor(code, p.user.user_type === "SUPER_ADMIN"));
  }],

  ["PATCH", "/platform/me/preferences", {}, async (ex) => {
    const { user } = requireAuth(ex);
    const body = await readJson(ex);
    for (const k of ["theme", "language", "locale", "time_format"]) if (k in body) user[k] = body[k];
    saveDb();
    sendSuccess(ex, null, null);
  }],

  ["PUT", "/platform/me/timezone", {}, async (ex) => {
    const { user } = requireAuth(ex);
    const body = await readJson(ex);
    if (body.reset) { user.timezone = null; user.timezone_source = "AUTO"; }
    else { user.timezone = body.time_zone; user.timezone_source = body.source ?? "USER"; }
    saveDb();
    sendSuccess(ex, null, null);
  }],

  // Staff list of users. A customer session gets 403 from the surface check.
  ["GET", "/users", {}, async (ex) => {
    requireAuth(ex, { surface: "STAFF" });
    const r = runList(ex.query, getDb().users.filter((u) => !u.is_deleted).map(userRow),
      { domain: "users", idField: "user_id", columns: USER_COLUMNS, searchFields: ["first_name", "last_name", "email"] });
    sendPaginated(ex, "users", "user", r.page, r.pageSize, r.total, r.rows);
  }],

  ["DELETE", "/users", {}, async (ex) => {
    const p = requireAuth(ex, { surface: "STAFF" });
    const { ids = [] } = await readJson(ex);
    const targets = getDb().users.filter((u) => ids.includes(u.user_id));
    if (targets.some((u) => u.demo || u.user_id === p.user.user_id)) {
      throw HttpError.conflict("Demo accounts and your own account cannot be deleted in the mock.");
    }
    targets.forEach((u) => { u.is_deleted = true; });
    saveDb();
    sendSuccess(ex, `${targets.length} user(s) deleted`, { deleted: targets.length });
  }],
];
