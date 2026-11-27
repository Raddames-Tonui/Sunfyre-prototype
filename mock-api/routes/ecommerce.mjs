// routes/ecommerce.mjs: the shop. One catalogue (data/products.json), two audiences:
//
//   /ecommerce/catalog/*       public   storefront browsing (no sign-in needed)
//   /ecommerce/me/*            CUSTOMER profile, wishlist, addresses, own orders, place order
//   /ecommerce/products        STAFF    paged product list + stock/featured/price edits
//   /ecommerce/orders          STAFF    paged order list + status changes
//   /ecommerce/dashboard/*     STAFF    numbers for the backoffice home page
//
// Wire format is snake_case like the rest of the platform. Prices are always computed here from
// the catalogue, never trusted from the client.

import { HttpError, readJson, sendCreated, sendPaginated, sendSuccess } from "../lib/http.mjs";
import { requireAuth } from "../lib/auth.mjs";
import { allProducts, findProduct, getCatalogue, getDb, nextOrderNo, saveDb } from "../lib/db.mjs";
import { runList } from "../lib/list.mjs";

/*  wire shapes  */

const wireProduct = (p) => ({
  product_id: p.id, name: p.name, brand: p.brand, category: p.category, retailer: p.retailer,
  price: p.price, original_price: p.originalPrice, currency: p.currency, discount_percent: p.discount,
  size: p.size, image: p.image, images: p.images ?? [p.image], description: p.description,
  tags: p.tags ?? [], in_stock: p.inStock, featured: p.featured, collect_only: p.collectOnly,
  rewards_points: p.rewardsPoints ?? 0,
  variant_groups: (p.variantGroups ?? []).map((g) => ({
    name: g.name, type: g.type,
    variants: g.variants.map((v) => ({ variant_id: v.id, label: v.label, value: v.value, price: v.price ?? null,
      in_stock: v.inStock, image: v.image ?? null })),
  })),
});

const orderWire = (o) => ({
  order_id: o.order_id, order_no: o.order_no, status: o.status, currency: o.currency, total: o.total,
  savings: o.savings ?? 0, item_count: o.item_count, payment_method: o.payment_method,
  flight_number: o.flight_number, flight_date: o.flight_date, placed_at: o.placed_at,
  customer_name: o.customer_name, customer_email: o.customer_email,
  shipping_address: o.shipping_address ?? null, items: o.items,
});

const orderRow = (o) => ({
  order_id: o.order_id, order_no: o.order_no, customer_name: o.customer_name, customer_email: o.customer_email,
  status: o.status, total: o.total, currency: o.currency, item_count: o.item_count,
  payment_method: o.payment_method, flight_number: o.flight_number, flight_date: o.flight_date, placed_at: o.placed_at,
});
const ORDER_COLUMNS = Object.keys(orderRow({}));

const productRow = (p) => ({
  product_id: p.id, name: p.name, brand: p.brand, category: p.category, retailer: p.retailer,
  price: p.price, original_price: p.originalPrice, discount_percent: p.discount, currency: p.currency,
  in_stock: p.inStock, featured: p.featured, collect_only: p.collectOnly,
  variants: (p.variantGroups ?? []).reduce((n, g) => n + g.variants.length, 0),
  tags: (p.tags ?? []).join(", "),
});
const PRODUCT_COLUMNS = Object.keys(productRow({}));

const customerOf = (user) => (user.customer ??= { title: null, member_no: "", tier: "standard", points: 0, wishlist: [], addresses: [] });

const profileWire = (user) => {
  const c = customerOf(user);
  return { user_id: user.user_id, first_name: user.first_name, last_name: user.last_name, email: user.email,
    phone: user.phone_primary, title: c.title, member_no: c.member_no, tier: c.tier, points: c.points,
    wishlist: c.wishlist, addresses: c.addresses };
};

const ORDER_FLOW = ["pending", "confirmed", "processing", "ready", "collected"];
const num = (v) => +Number(v).toFixed(2);

/*  catalogue (public)  */

const SORTS = {
  featured: (a, b) => Number(b.featured) - Number(a.featured),
  "price-asc": (a, b) => a.price - b.price,
  "price-desc": (a, b) => b.price - a.price,
  discount: (a, b) => b.discount - a.discount,
  name: (a, b) => a.name.localeCompare(b.name),
};

const catalogRoutes = [
  ["GET", "/ecommerce/catalog/categories", { public: true }, async (ex) => {
    sendSuccess(ex, null, getCatalogue().categories.map((c) => ({ category_id: c.id, label: c.label })));
  }],

  ["GET", "/ecommerce/catalog/announcement", { public: true }, async (ex) => {
    const a = getCatalogue().announcement;
    sendSuccess(ex, null, a && { announcement_id: a.id, message: a.message, link: a.link ?? null, link_label: a.linkLabel ?? null, active: a.active });
  }],

  ["GET", "/ecommerce/catalog/products", { public: true }, async (ex) => {
    const q = ex.query;
    let list = allProducts();
    const category = q.get("category");
    if (category && category !== "all") list = list.filter((p) => p.category === category);
    const search = q.get("q")?.trim().toLowerCase();
    if (search) list = list.filter((p) => p.name.toLowerCase().includes(search) || p.brand.toLowerCase().includes(search));
    if (q.get("featured") === "true") list = list.filter((p) => p.featured);
    if (q.get("min_price")) list = list.filter((p) => p.price >= Number(q.get("min_price")));
    if (q.get("max_price")) list = list.filter((p) => p.price <= Number(q.get("max_price")));
    const sorter = SORTS[q.get("sort")];
    if (sorter) list = [...list].sort(sorter);
    sendSuccess(ex, null, list.map(wireProduct));
  }],

  ["GET", "/ecommerce/catalog/products/:id", { public: true }, async (ex, { id }) => {
    const p = findProduct(id);
    if (!p) throw HttpError.notFound("Product not found");
    sendSuccess(ex, null, wireProduct(p));
  }],

  ["GET", "/ecommerce/catalog/products/:id/related", { public: true }, async (ex, { id }) => {
    const p = findProduct(id);
    if (!p) throw HttpError.notFound("Product not found");
    sendSuccess(ex, null, allProducts().filter((x) => x.category === p.category && x.id !== p.id).slice(0, 4).map(wireProduct));
  }],
];

/*  customer  */

const customer = (ex) => requireAuth(ex, { surface: "CUSTOMER" });

const meRoutes = [
  ["GET", "/ecommerce/me/profile", {}, async (ex) => sendSuccess(ex, null, profileWire(customer(ex).user))],

  ["PATCH", "/ecommerce/me/profile", {}, async (ex) => {
    const { user } = customer(ex);
    const b = await readJson(ex);
    if ("first_name" in b) { if (!String(b.first_name).trim()) throw HttpError.validation("first_name", "Enter your first name."); user.first_name = String(b.first_name).trim(); }
    if ("last_name" in b) { if (!String(b.last_name).trim()) throw HttpError.validation("last_name", "Enter your last name."); user.last_name = String(b.last_name).trim(); }
    if ("phone" in b) user.phone_primary = b.phone ? String(b.phone).trim() : null;
    if ("title" in b) customerOf(user).title = b.title || null;
    saveDb();
    sendSuccess(ex, "Profile updated", profileWire(user));
  }],

  ["PUT", "/ecommerce/me/wishlist/:id", {}, async (ex, { id }) => {
    const { user } = customer(ex);
    if (!findProduct(id)) throw HttpError.notFound("Product not found");
    const c = customerOf(user);
    if (!c.wishlist.includes(id)) c.wishlist.push(id);
    saveDb();
    sendSuccess(ex, null, { wishlist: c.wishlist });
  }],
  ["DELETE", "/ecommerce/me/wishlist/:id", {}, async (ex, { id }) => {
    const { user } = customer(ex);
    const c = customerOf(user);
    c.wishlist = c.wishlist.filter((x) => x !== id);
    saveDb();
    sendSuccess(ex, null, { wishlist: c.wishlist });
  }],

  ["POST", "/ecommerce/me/addresses", {}, async (ex) => {
    const { user } = customer(ex);
    const b = await readJson(ex);
    for (const f of ["label", "first_name", "last_name", "line1", "city", "postcode", "country"]) {
      if (!String(b[f] ?? "").trim()) throw HttpError.validation(f, "This field is required.");
    }
    const c = customerOf(user);
    const address = {
      address_id: "a_" + Date.now().toString(36), label: b.label, first_name: b.first_name, last_name: b.last_name,
      line1: b.line1, line2: b.line2 ?? "", city: b.city, postcode: b.postcode, country: b.country,
      is_default: c.addresses.length === 0 || !!b.is_default,
    };
    if (address.is_default) c.addresses.forEach((a) => { a.is_default = false; });
    c.addresses.push(address);
    saveDb();
    sendCreated(ex, "Address added", profileWire(user));
  }],
  ["DELETE", "/ecommerce/me/addresses/:id", {}, async (ex, { id }) => {
    const { user } = customer(ex);
    const c = customerOf(user);
    c.addresses = c.addresses.filter((a) => a.address_id !== id);
    if (c.addresses.length && !c.addresses.some((a) => a.is_default)) c.addresses[0].is_default = true;
    saveDb();
    sendSuccess(ex, null, profileWire(user));
  }],
  ["PUT", "/ecommerce/me/addresses/:id/default", {}, async (ex, { id }) => {
    const { user } = customer(ex);
    const c = customerOf(user);
    if (!c.addresses.some((a) => a.address_id === id)) throw HttpError.notFound("Address not found");
    c.addresses.forEach((a) => { a.is_default = a.address_id === id; });
    saveDb();
    sendSuccess(ex, null, profileWire(user));
  }],

  ["GET", "/ecommerce/me/orders", {}, async (ex) => {
    const { user } = customer(ex);
    sendSuccess(ex, null, getDb().orders.filter((o) => o.user_id === user.user_id)
      .sort((a, b) => b.placed_at.localeCompare(a.placed_at)).map(orderWire));
  }],

  ["POST", "/ecommerce/me/orders", {}, async (ex) => {
    const { user } = customer(ex);
    const b = await readJson(ex);
    if (!Array.isArray(b.items) || !b.items.length) throw HttpError.validation("items", "Your order has no items.");
    if (!["card", "mpesa"].includes(b.payment_method)) throw HttpError.validation("payment_method", "Choose a payment method.");

    const lines = b.items.map((it, i) => {
      const p = findProduct(it.product_id);
      const qty = Math.floor(Number(it.quantity));
      if (!p) throw HttpError.validation(`items[${i}].product_id`, `Unknown product ${it.product_id}.`);
      if (!p.inStock) throw HttpError.conflict(`${p.name} is out of stock.`);
      if (!(qty >= 1 && qty <= 20)) throw HttpError.validation(`items[${i}].quantity`, "Quantity must be between 1 and 20.");
      return { product: p, qty, line: {
        product_id: p.id, name: p.name, brand: p.brand, image: p.image, quantity: qty,
        unit_price: p.price, original_price: p.originalPrice, line_total: num(p.price * qty),
        selected_variants: it.selected_variants ?? {}, rewards_points: (p.rewardsPoints ?? 0) * qty } };
    });

    const d = getDb();
    const total = num(lines.reduce((s, l) => s + l.line.line_total, 0));
    const savings = num(lines.reduce((s, l) => s + Math.max(0, (l.product.originalPrice - l.product.price) * l.qty), 0));
    const now = new Date().toISOString();
    const order = {
      order_id: d.next_order_id, order_no: nextOrderNo(), user_id: user.user_id,
      customer_name: `${user.first_name} ${user.last_name}`, customer_email: user.email,
      // Card is captured at checkout. M-Pesa waits for the payment confirmation (staff confirm it).
      status: b.payment_method === "mpesa" ? "pending" : "confirmed",
      currency: lines[0].product.currency, total, savings,
      item_count: lines.reduce((s, l) => s + l.qty, 0), items: lines.map((l) => l.line),
      payment_method: b.payment_method, flight_number: b.flight_number ?? null, flight_date: b.flight_date ?? null,
      shipping_address: b.shipping_address ?? null, placed_at: now, updated_at: now,
    };
    d.next_order_id++;
    d.orders.push(order);
    const c = customerOf(user);
    c.points += lines.reduce((s, l) => s + l.line.rewards_points, 0);
    if (c.points >= 1000) c.tier = "premium";
    saveDb();
    sendCreated(ex, "Order placed", { order: orderWire(order), points: c.points });
  }],
];

/*  staff  */

const staff = (ex) => requireAuth(ex, { surface: "STAFF" });

const staffRoutes = [
  ["GET", "/ecommerce/products", {}, async (ex) => {
    staff(ex);
    const r = runList(ex.query, allProducts().map(productRow),
      { domain: "products", idField: "product_id", columns: PRODUCT_COLUMNS, searchFields: ["name", "brand", "category", "retailer"] });
    sendPaginated(ex, "products", "product", r.page, r.pageSize, r.total, r.rows);
  }],

  ["PATCH", "/ecommerce/products/:id", {}, async (ex, { id }) => {
    staff(ex);
    if (!getCatalogue().products.some((p) => p.id === id)) throw HttpError.notFound("Product not found");
    const b = await readJson(ex);
    const patch = {};
    if ("in_stock" in b) patch.inStock = !!b.in_stock;
    if ("featured" in b) patch.featured = !!b.featured;
    if ("price" in b) {
      if (!(Number(b.price) > 0)) throw HttpError.validation("price", "Price must be greater than zero.");
      patch.price = num(b.price);
    }
    const d = getDb();
    d.product_overrides[id] = { ...d.product_overrides[id], ...patch };
    saveDb();
    sendSuccess(ex, "Product updated", productRow(findProduct(id)));
  }],

  ["GET", "/ecommerce/orders", {}, async (ex) => {
    staff(ex);
    const r = runList(ex.query, getDb().orders.map(orderRow),
      { domain: "orders", idField: "order_id", columns: ORDER_COLUMNS, searchFields: ["order_no", "customer_name", "customer_email", "flight_number"] });
    sendPaginated(ex, "orders", "order", r.page, r.pageSize, r.total, r.rows);
  }],

  ["GET", "/ecommerce/orders/:id", {}, async (ex, { id }) => {
    staff(ex);
    const o = getDb().orders.find((x) => String(x.order_id) === id);
    if (!o) throw HttpError.notFound("Order not found");
    sendSuccess(ex, null, orderWire(o));
  }],

  ["PATCH", "/ecommerce/orders/:id", {}, async (ex, { id }) => {
    staff(ex);
    const o = getDb().orders.find((x) => String(x.order_id) === id);
    if (!o) throw HttpError.notFound("Order not found");
    const { status } = await readJson(ex);
    if (!ORDER_FLOW.includes(status)) throw HttpError.validation("status", `Status must be one of ${ORDER_FLOW.join(", ")}.`);
    o.status = status;
    o.updated_at = new Date().toISOString();
    saveDb();
    sendSuccess(ex, "Order updated", orderRow(o));
  }],

  /* Backoffice home page. Same payload shapes the dashboard widgets already read. */
  ["GET", "/ecommerce/dashboard/:name", {}, async (ex, { name }) => {
    staff(ex);
    const orders = getDb().orders;
    const products = allProducts();
    const labels = Object.fromEntries(getCatalogue().categories.map((c) => [c.id, c.label]));
    const open = orders.filter((o) => ["pending", "confirmed", "processing"].includes(o.status));
    const revenue = orders.reduce((s, o) => s + o.total, 0);
    const byCat = {};
    orders.forEach((o) => o.items.forEach((i) => {
      const cat = labels[findProduct(i.product_id)?.category] ?? "Other";
      byCat[cat] = (byCat[cat] ?? 0) + i.line_total;
    }));
    const catTotal = Object.values(byCat).reduce((s, v) => s + v, 0) || 1;
    const payloads = {
      "open-orders": { count: open.length },
      "products": { count: products.length },
      "out-of-stock": { count: products.filter((p) => !p.inStock).length },
      "customers": { count: getDb().users.filter((u) => !u.is_deleted && u.user_type === "EXTERNAL").length },
      "sales-by-category": { items: Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 5)
        .map(([channel, v]) => ({ channel, share: +(v / catTotal * 100).toFixed(1) })) },
      "totals": { orders: orders.length, cancelled: 0, payments: Math.round(revenue) },
      "recent-orders": { items: [...orders].sort((a, b) => b.placed_at.localeCompare(a.placed_at)).slice(0, 4).map((o) => ({
        id: o.order_no, thumbnail: o.items[0]?.image ?? null, name: o.items[0]?.name ?? "",
        variant: `${o.customer_name} · ${o.status}`, amount: o.total, deliveredOn: o.placed_at })) },
      "rewards": { bonus: orders.reduce((s, o) => s + o.items.reduce((n, i) => n + (i.rewards_points ?? 0), 0), 0) },
    };
    if (!(name in payloads)) throw HttpError.notFound("Unknown dashboard widget");
    sendSuccess(ex, null, payloads[name]);
  }],
];

export const ecommerceRoutes = [...catalogRoutes, ...meRoutes, ...staffRoutes];
