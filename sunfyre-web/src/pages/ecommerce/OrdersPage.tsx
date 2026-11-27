import { useMutation, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@components/layout/PageHeader.tsx";
import { DataTable, type ColumnDef } from "@/components/DataTable/DataTable";
import { useQueryState } from "@/components/DataTable/utils/routerSearch";
import { useTableQuery } from "@/components/DataTable/hooks/useTableQuery";
import { rowIdGetter } from "@/components/DataTable/utils/DomainRegistry";
import axiosClient from "@/utils/axiosClient";
import { notify, notifyApiError } from "@/utils/notify";

export interface OrderRow {
    order_id: number; order_no: string; customer_name: string; customer_email: string;
    status: string; total: number; currency: string; item_count: number; payment_method: string;
    flight_number: string | null; flight_date: string | null; placed_at: string;
}

const columns: ColumnDef<OrderRow, any>[] = [
    { id: "order_no",       caption: "Order",    size: 130, fieldType: "string",   priority: 1 },
    { id: "customer_name",  caption: "Customer", size: 170, fieldType: "string",   priority: 1 },
    { id: "customer_email", caption: "Email",    size: 220, fieldType: "string",   priority: 3 },
    { id: "status",         caption: "Status",   size: 120, fieldType: "enum",     priority: 1 },
    { id: "total",          caption: "Total",    size: 110, fieldType: "number",   align: "right", priority: 1 },
    { id: "item_count",     caption: "Items",    size: 80,  fieldType: "number",   align: "right", priority: 3 },
    { id: "payment_method", caption: "Payment",  size: 100, fieldType: "enum",     priority: 3 },
    { id: "flight_number",  caption: "Flight",   size: 100, fieldType: "string",   priority: 4 },
    { id: "placed_at",      caption: "Placed",   size: 170, fieldType: "datetime", priority: 2 },
];

/** pending -> confirmed -> processing -> ready -> collected */
export const ORDER_FLOW = ["pending", "confirmed", "processing", "ready", "collected"] as const;
const getId = rowIdGetter("orders");

export function OrdersPage() {
    const q = useQueryState();
    const qc = useQueryClient();
    const t = useTableQuery<OrderRow>({ domain: "orders", q, columns, mode: "offset" });

    const setStatus = useMutation({
        mutationFn: async ({ id, status }: { id: number; status: string }) =>
            (await axiosClient.patch(`/ecommerce/orders/${id}`, { status })).data,
        onSuccess: (_d, v) => { notify.success("Order updated", `Now ${v.status}`); void qc.invalidateQueries({ queryKey: ["orders"] }); },
        onError: (e) => notifyApiError(e),
    });

    return (
        <section className="page-fill">
            <PageHeader title="Orders" />
            <div className="table-page">
                <DataTable<OrderRow>
                    q={q} columns={columns} data={t.rows} storageKey="ndt-orders"
                    paginationMode={t.mode} pagination={t.pageInfo} hasMore={t.hasMore}
                    onFetchNext={t.fetchNextPage} isFetchingNext={t.isFetchingNextPage}
                    isLoading={t.isLoading} error={t.errorMessage} onRefresh={t.refetch} getRowId={getId}
                    windowOffsetRows={t.windowOffsetRows} hasPrevious={t.hasPrevious}
                    onFetchPrevious={t.fetchPreviousPage} isFetchingPrevious={t.isFetchingPreviousPage}
                    rowActions={(row) => {
                        const i = ORDER_FLOW.indexOf(row.status as any);
                        const next = ORDER_FLOW[i + 1];
                        return [
                            ...(next ? [{ label: `Mark ${next}`, onClick: () => setStatus.mutate({ id: row.order_id, status: next }) }] : []),
                            ...ORDER_FLOW.filter((s) => s !== row.status && s !== next)
                                .map((s) => ({ label: `Set ${s}`, onClick: () => setStatus.mutate({ id: row.order_id, status: s }) })),
                        ];
                    }}
                />
            </div>
        </section>
    );
}
