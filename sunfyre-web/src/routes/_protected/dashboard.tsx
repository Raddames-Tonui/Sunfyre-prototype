import React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import axiosClient from "@/utils/axiosClient";
import { useMinDelay } from "@/hooks/useMinDelay";
import { SkeletonShopDashboard } from "@components/skeleton/SkeletonShopDashboard";
import MaskedValue from "@components/common/MaskedValue";
import { formatCurrency } from "@/utils/format";
import "@/css/dashboard.css";

export const Route = createFileRoute("/_protected/dashboard")({ component: Dashboard });

/* ====================================================================
   1. DUMMY BACKEND
   Every entry is keyed by the same Endpoint string the AL page declares,
   and every widget reads its value with the same ValuePath. To go live,
   replace apiGet() with an axiosClient call and delete MOCK. Nothing
   else in this file needs to change.
==================================================================== */

type Json = Record<string, any>;

// Widget keys the page declares  ->  /ecommerce/dashboard/:name on the API.
const SOURCE: Record<string, string> = {
  "/shop/me/cart/summary": "open-orders",
  "/shop/me/wishlist/summary": "products",
  "/shop/me/orders/summary": "out-of-stock",
  "/shop/me/coupons/summary": "customers",
  "/shop/me/sales/state": "sales-by-category",
  "/shop/me/sales/totals": "totals",
  "/shop/me/orders/recent": "recent-orders",
  "/shop/me/rewards/summary": "rewards",
};

async function apiGet(endpoint: string): Promise<Json> {
  const name = SOURCE[endpoint];
  if (!name) return {};
  const { data } = await axiosClient.get(`/ecommerce/dashboard/${name}`);
  return data?.data ?? {};
}

/* ====================================================================
   2. PAGE METADATA
   A direct translation of the AL page: same captions, endpoints,
   ValuePath, Digits, Tone, spans and RunObject targets.
   RunObject pages are mapped to URL paths here, adjust to your routes.
==================================================================== */

type Tone = "warning" | "primary" | "violet" | "accent";
type IconName = "cart" | "heart" | "box" | "tag" | "gift";

const ROUTES = {
  myCart: "/cart",
  myWishlist: "/wishlist",
  myOrders: "/ecommerce/orders",
  myCoupons: "/coupons",
  shop: "/shop",
  referFriend: "/refer",
  orderCard: (_id: string) => "/ecommerce/orders",
};

const CUES: {
  key: string;
  caption: string;
  endpoint: string;
  valuePath: string;
  digits: number;
  tone: Tone;
  icon: IconName;
  href: string;
  actionCaption: string;
}[] = [
  { key: "cart", caption: "Open orders", endpoint: "/shop/me/cart/summary", valuePath: "count", digits: 2, tone: "warning", icon: "cart", href: "/ecommerce/orders", actionCaption: "View open orders" },
  { key: "wishlist", caption: "Products in catalogue", endpoint: "/shop/me/wishlist/summary", valuePath: "count", digits: 2, tone: "primary", icon: "heart", href: "/ecommerce/products", actionCaption: "View products" },
  { key: "orders", caption: "Out of stock", endpoint: "/shop/me/orders/summary", valuePath: "count", digits: 2, tone: "violet", icon: "box", href: "/ecommerce/products", actionCaption: "Manage stock" },
  { key: "coupons", caption: "Customers", endpoint: "/shop/me/coupons/summary", valuePath: "count", digits: 2, tone: "accent", icon: "tag", href: "/users", actionCaption: "View customers" },
];

const ENDPOINTS = [
  ...CUES.map((c) => c.endpoint),
  "/shop/me/sales/state",
  "/shop/me/sales/totals",
  "/shop/me/orders/recent",
  "/shop/me/rewards/summary",
];

const CHART_COLORS = [
  "var(--primary-500)",
  "var(--secondary-600)",
  "var(--accent-500)",
  "var(--warning-500)",
  "var(--text-blue)",
];

// TODO: wire to the real permission check for ORDERS.VIEW_ORDERS
const hasPermission = (_permission: string) => true;

/* ====================================================================
   3. DATA HOOK
   One query that loads every endpoint and returns { [endpoint]: json }.
==================================================================== */

function useDashboardData() {
  return useQuery<Record<string, Json>>({
    queryKey: ["shop-dashboard"],
    queryFn: async () => {
      const results = await Promise.all(ENDPOINTS.map((e) => apiGet(e)));
      return Object.fromEntries(ENDPOINTS.map((e, i) => [e, results[i]]));
    },
  });
}

/* ====================================================================
   4. SMALL HELPERS
==================================================================== */

const getPath = (obj: Json | undefined, path: string): any =>
    path.split(".").reduce((acc: any, k) => (acc == null ? acc : acc[k]), obj);

const pad = (n: number, digits: number) => String(Math.round(n)).padStart(digits, "0");

const formatDate = (iso: string, locale?: string) =>
    new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "short" });

type IconProps = { size?: number };

const Svg: React.FC<React.PropsWithChildren<IconProps>> = ({ size = 16, children }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {children}
    </svg>
);

const ICONS: Record<IconName, React.FC<IconProps>> = {
  cart: (p) => (<Svg {...p}><circle cx="9" cy="20" r="1.5" /><circle cx="18" cy="20" r="1.5" /><path d="M2 3h3l2.7 11.4a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 7H6" /></Svg>),
  heart: (p) => (<Svg {...p}><path d="M12 20s-7-4.4-9-9.2C1.800 7.800 3.500 5 6.500 5c1.900 0 3.400 1 4.100 2.400h.8C12.100 6 13.600 5 15.500 5 18.500 5 20.200 7.800 21 10.800 19 15.600 12 20 12 20z" /></Svg>),
  box: (p) => (<Svg {...p}><path d="M21 8 12 3 3 8v8l9 5 9-5V8z" /><path d="M3 8l9 5 9-5M12 13v8" /></Svg>),
  tag: (p) => (<Svg {...p}><path d="M20.600 13.400 13.400 20.600a2 2 0 0 1-2.800 0L3 13V3h10l7.600 7.600a2 2 0 0 1 0 2.800z" /><circle cx="7.500" cy="7.500" r="1.300" /></Svg>),
  gift: (p) => (<Svg {...p}><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M12 8v13M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8M7.500 8a2.500 2.500 0 1 1 0-5C10 3 12 8 12 8s2-5 4.500-5a2.500 2.500 0 1 1 0 5" /></Svg>),
};

const ChevronRight: React.FC<IconProps> = ({ size = 14 }) => (<Svg size={size}><path d="m9 6 6 6-6 6" /></Svg>);
const ChevronDown: React.FC<IconProps> = ({ size = 14 }) => (<Svg size={size}><path d="m6 9 6 6 6-6" /></Svg>);
const ArrowRight: React.FC<IconProps> = ({ size = 14 }) => (<Svg size={size}><path d="M5 12h14M13 6l6 6-6 6" /></Svg>);
const ImageIcon: React.FC<IconProps> = ({ size = 18 }) => (<Svg size={size}><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="1.500" /><path d="m21 16-5-5-8 8" /></Svg>);

/* ====================================================================
   5. WIDGETS
==================================================================== */

interface TFn { (key: string, def: string): string }

const CueTile: React.FC<{ cue: (typeof CUES)[number]; data: Record<string, Json>; tr: TFn }> = ({ cue, data, tr }) => {
  const Icon = ICONS[cue.icon];
  const raw = Number(getPath(data[cue.endpoint], cue.valuePath) ?? 0);
  return (
      <div className={`dash-cue dash-tone-${cue.tone}`}>
        <span className="dash-cue-value">{pad(raw, cue.digits)}</span>
        <span className="dash-cue-caption">{tr(`cue.${cue.key}`, cue.caption)}</span>
        <a className="dash-cue-link" href={cue.href}>
          {tr(`cue.${cue.key}Action`, cue.actionCaption)}
          <ArrowRight />
        </a>
        <span className="dash-cue-icon"><Icon size={18} /></span>
      </div>
  );
};

const Donut: React.FC<{ items: { channel: string; share: number }[] }> = ({ items }) => {
  const R = 70;
  const C = 2 * Math.PI * R;
  const total = items.reduce((s, i) => s + i.share, 0) || 1;
  let cursor = 0;

  const segments = items.map((item, i) => {
    const len = (item.share / total) * C;
    const mid = ((cursor + len / 2) / C) * 2 * Math.PI - Math.PI / 2;
    const seg = {
      key: item.channel,
      color: CHART_COLORS[i % CHART_COLORS.length],
      dash: `${len} ${C - len}`,
      offset: -cursor,
      lx: 100 + R * Math.cos(mid),
      ly: 100 + R * Math.sin(mid),
      label: `${item.share.toFixed(1)}%`,
    };
    cursor += len;
    return seg;
  });

  const summary = items.map((i) => `${i.channel} ${i.share.toFixed(1)} percent`).join(", ");

  return (
      <div className="dash-donut-wrap">
        <svg className="dash-donut" viewBox="0 0 200 200" role="img" aria-label={`Sales by channel: ${summary}`}>
          <g transform="rotate(-90 100 100)">
            {segments.map((s) => (
                <circle key={s.key} className="dash-donut-seg" cx="100" cy="100" r={R} stroke={s.color} strokeDasharray={s.dash} strokeDashoffset={s.offset} />
            ))}
          </g>
          {segments.map((s) => (
              <text key={`${s.key}-l`} className="dash-donut-label" x={s.lx} y={s.ly}>{s.label}</text>
          ))}
        </svg>
      </div>
  );
};

const SalesCard: React.FC<{ data: Record<string, Json>; tr: TFn; currency: string; span: number }> = ({ data, tr, currency, span }) => {
  const items: { channel: string; share: number }[] = data["/shop/me/sales/state"]?.items ?? [];
  const totals = data["/shop/me/sales/totals"] ?? {};

  // Placeholder for the ExportReport action: downloads the chart data as CSV.
  // Swap for a call to /shop/me/sales/export when the backend exists.
  const exportReport = () => {
    const csv = ["channel,share", ...items.map((i) => `${i.channel},${i.share}`)].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "sales-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
      <section className="dash-card" style={{ gridColumn: `span ${span}` }} aria-labelledby="dash-sales-title">
        <div className="dash-card-head">
          <h2 className="dash-card-title" id="dash-sales-title">{tr("sales.title", "Sales by category")}</h2>
          <button type="button" className="dash-text-btn" onClick={exportReport}>
            {tr("sales.export", "Export Report")}
            <ChevronDown />
          </button>
        </div>
        <div className="dash-card-body">
          {items.length === 0 ? (
              <p className="dash-empty">{tr("sales.empty", "No sales data yet.")}</p>
          ) : (
              <>
                <Donut items={items} />
                <div className="dash-stats">
                  <div className="dash-stat">
                    <span className="dash-stat-value">{pad(totals.orders ?? 0, 2)}</span>
                    <span className="dash-stat-caption">{tr("sales.orders", "Orders")}</span>
                  </div>
                  <div className="dash-stat">
                    <span className="dash-stat-value">{pad(totals.cancelled ?? 0, 2)}</span>
                    <span className="dash-stat-caption">{tr("sales.cancelled", "Cancelled")}</span>
                  </div>
                  <div className="dash-stat">
                <span className="dash-stat-value">
                  <MaskedValue value={formatCurrency(totals.payments ?? 0, currency)} visibleTail={0} label="payments total" />
                </span>
                    <span className="dash-stat-caption">{tr("sales.payments", "Payments")}</span>
                  </div>
                </div>
                <ul className="dash-legend">
                  {items.map((item, i) => (
                      <li key={item.channel}>
                        <span className="dash-legend-dot" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                        {item.channel}
                      </li>
                  ))}
                </ul>
              </>
          )}
        </div>
      </section>
  );
};

const OrdersCard: React.FC<{ data: Record<string, Json>; tr: TFn; currency: string; locale?: string; span: number }> = ({ data, tr, currency, locale, span }) => {
  const rows: { id: string; thumbnail: string | null; name: string; variant: string; amount: number; deliveredOn: string }[] =
      (data["/shop/me/orders/recent"]?.items ?? []).slice(0, 4); // PageSize = 4

  return (
      <section className="dash-card" style={{ gridColumn: `span ${span}` }} aria-labelledby="dash-orders-title">
        <div className="dash-card-head">
          <h2 className="dash-card-title" id="dash-orders-title">{tr("orders.title", "Recent orders")}</h2>
          <a className="dash-text-btn" href={ROUTES.myOrders}>
            {tr("orders.viewAll", "View All")}
            <ChevronRight />
          </a>
        </div>
        <div className="dash-card-body">
          {rows.length === 0 ? (
              <p className="dash-empty">{tr("orders.empty", "You have no orders yet.")}</p>
          ) : (
              <ul className="dash-list">
                {rows.map((row) => (
                    <li className="dash-row" key={row.id}>
                <span className="dash-thumb">
                  {row.thumbnail ? <img src={row.thumbnail} alt="" /> : <ImageIcon />}
                </span>
                      <div style={{ minWidth: 0 }}>
                        <div className="dash-row-title">{row.name}</div>
                        <div className="dash-row-sub">{row.variant}</div>
                      </div>
                      <div className="dash-row-value">
                        <div className="dash-row-amount">{formatCurrency(row.amount, currency)}</div>
                        <div className="dash-row-sub">{tr("orders.deliveredOn", "Placed on")} {formatDate(row.deliveredOn, locale)}</div>
                      </div>
                      <a className="dash-pill-btn" href={ROUTES.orderCard(row.id)}>
                        {tr("orders.viewDetails", "View Details")}
                      </a>
                    </li>
                ))}
              </ul>
          )}
        </div>
      </section>
  );
};

/* ====================================================================
   6. PAGE
==================================================================== */

function timeOfDayKey(): "goodMorning" | "goodAfternoon" | "goodEvening" {
  const h = new Date().getHours();
  if (h < 12) return "goodMorning";
  if (h < 18) return "goodAfternoon";
  return "goodEvening";
}

function Dashboard() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const currency = "GBP"; // the shop trades in GBP; the user country preference does not change order values
  const { data, isLoading, isError } = useDashboardData();
  const showSkeleton = useMinDelay(isLoading, 400);

  const tr: TFn = (key, def) => t(`dashboard.${key}`, { defaultValue: def });

  if (showSkeleton) {
    return (
        <div className="page">
          <SkeletonShopDashboard />
        </div>
    );
  }

  if (isError || !data) {
    return (
        <div className="page">
          <p className="dash-error" role="alert">{tr("loadError", "The dashboard could not be loaded. Refresh the page to try again.")}</p>
        </div>
    );
  }

  const bonus = Number(getPath(data["/shop/me/rewards/summary"], "bonus") ?? 0);
  const canViewSales = hasPermission("ORDERS.VIEW_ORDERS");

  return (
      <div className="page">
        <div className="dash">
          <h1 className="greeting" style={{ marginBottom: 0 }}>
            {t(`dashboard.${timeOfDayKey()}`)}, {user?.first_name}
          </h1>

          {/* cuegroup Activity */}
          <div className="dash-cues" role="group" aria-label={tr("activity", "Activity")}>
            {CUES.map((cue) => (
                <CueTile key={cue.key} cue={cue} data={data} tr={tr} />
            ))}
          </div>

          <div className="dash-grid">
            {/* card SalesCard: ColumnSpan 5 */}
            {canViewSales && <SalesCard data={data} tr={tr} currency={currency} span={5} />}

            {/* Right side: OrdersCard 7, BonusPromo 3, ReferPromo 4 */}
            <div className="dash-right" style={{ gridColumn: canViewSales ? "span 7" : "span 12" }}>
              <OrdersCard data={data} tr={tr} currency={currency} span={7} />

              {/* promo BonusPromo */}
              <section className="dash-promo dash-tone-primary" style={{ gridColumn: "span 3" }} aria-label={tr("bonus.caption", "Bonuses you earned")}>
                <span className="dash-promo-icon"><ICONS.gift size={18} /></span>
                <div>
                  <div className="dash-promo-value" data-sensitive="true">{formatCurrency(bonus, currency)}</div>
                  <div className="dash-promo-caption">{tr("bonus.caption", "Bonuses you earned")}</div>
                </div>
                <a className="dash-pill-btn" href={ROUTES.shop}>{tr("bonus.action", "Shop Now")}</a>
              </section>

              {/* promo ReferPromo */}
              <section className="dash-promo dash-tone-warning" style={{ gridColumn: "span 4" }} aria-label={tr("refer.title", "Refer & Earn")}>
                <div>
                  <div className="dash-promo-title">{tr("refer.title", "Refer & Earn")}</div>
                  <p className="dash-promo-desc">{tr("refer.desc", "Earn 30% on the first order of every friend you refer.")}</p>
                </div>
                <a className="dash-pill-btn" href={ROUTES.referFriend}>{tr("refer.action", "Refer a Friend")}</a>
              </section>
            </div>
          </div>
        </div>
      </div>
  );
}
