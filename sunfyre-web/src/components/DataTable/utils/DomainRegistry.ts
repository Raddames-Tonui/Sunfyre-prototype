export interface DomainRegistry {
    label: string;
    /** The same route your JooqFetchUtil handler's .fetch() serves. */
    endpoint: string;
    /** Defaults to `${endpoint}/export` when omitted. Backend route not built yet. The handler must call .ignoreParams("format"). */
    exportEndpoint?: string;
    /** Defaults to `endpoint` with method DELETE and body `{ ids }`. */
    bulkDeleteEndpoint?: string;
    fetchSingle?: (id: string | number) => string;
    /** "infinite" (default) or "offset". */
    paginationMode?: "infinite" | "offset";
    staleness?: { staleTime?: number; refetchInterval?: number };
    /** PK column name. Always requested via ?fields=, used as the row id, and used to drop duplicate rows. */
    idField?: string;
    /** Sent as ?qFields= to limit global search to these (string) columns. Omit to search all. */
    searchFields?: string[];
    /** Infinite scroll keeps at most this many pages in memory (minimum 2, default 3). */
    maxPages?: number;
}

export const DOMAIN_REGISTRY = {
    request_logs: {
        label: "Request Logs",
        endpoint: "/telemetry/requests-logs",
        paginationMode: "infinite",
        // idField: "request_id",   // set to the real PK column
        staleness: { staleTime: 30_000 },
    },
    users: {
        label: "Users",
        endpoint: "/users",
        paginationMode: "infinite",
        idField: "user_id",
        staleness: { staleTime: 30_000 },
    },
    error_logs: {
        label: "Error Logs",
        endpoint: "/telemetry/errors",
        paginationMode: "infinite",
        idField: "error_id",
        // Global search only touches these, not every text column on a large append-only table
        searchFields: ["error_code", "message", "handler_name", "category"],
        staleness: { staleTime: 15_000 },
    },
    email_accounts: {
        label: "Email Accounts",
        endpoint: "/admin/email/accounts",
        paginationMode: "infinite",
        idField: "email_account_id",
        // Global search only touches these text columns
        searchFields: ["account_name", "email_address", "display_name", "smtp_host", "provider_code"],
        staleness: { staleTime: 15_000 },
    },
    products: {
        label: "Products",
        endpoint: "/ecommerce/products",
        paginationMode: "offset",
        idField: "product_id",
        searchFields: ["name", "brand", "category", "retailer"],
        staleness: { staleTime: 10_000 },
    },
    orders: {
        label: "Orders",
        endpoint: "/ecommerce/orders",
        paginationMode: "offset",
        idField: "order_id",
        searchFields: ["order_no", "customer_name", "customer_email", "flight_number"],
        staleness: { staleTime: 5_000 },
    },
} satisfies Record<string, DomainRegistry>;

export type Domain = keyof typeof DOMAIN_REGISTRY;

const rowIdGetters = new Map<string, (row: any) => string | number>();

/** Use as <DataTable getRowId={rowIdGetter("users")} />. Returns the same function every call. */
export function rowIdGetter(domain: Domain) {
    let fn = rowIdGetters.get(domain);
    if (!fn) {
        const idField = (DOMAIN_REGISTRY[domain] as DomainRegistry).idField;
        fn = (row: any): string | number => (idField ? row?.[idField] : row?.id ?? row?.uuid);
        rowIdGetters.set(domain, fn);
    }
    return fn;
}