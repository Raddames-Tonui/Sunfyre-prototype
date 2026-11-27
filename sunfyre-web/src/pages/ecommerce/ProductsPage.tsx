import { useMutation, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@components/layout/PageHeader.tsx";
import { DataTable, type ColumnDef } from "@/components/DataTable/DataTable";
import { useQueryState } from "@/components/DataTable/utils/routerSearch";
import { useTableQuery } from "@/components/DataTable/hooks/useTableQuery";
import { rowIdGetter } from "@/components/DataTable/utils/DomainRegistry";
import axiosClient from "@/utils/axiosClient";
import { notify, notifyApiError } from "@/utils/notify";

export interface ProductRow {
    product_id: string; name: string; brand: string; category: string; retailer: string;
    price: number; original_price: number; discount_percent: number; currency: string;
    in_stock: boolean; featured: boolean; collect_only: boolean;
}

const columns: ColumnDef<ProductRow, any>[] = [
    { id: "product_id", caption: "ID",       size: 80,  fieldType: "string",  priority: 3 },
    { id: "name",       caption: "Name",     size: 320, fieldType: "string",  priority: 1 },
    { id: "brand",      caption: "Brand",    size: 150, fieldType: "string",  priority: 1 },
    { id: "category",   caption: "Category", size: 120, fieldType: "enum",    priority: 2 },
    { id: "price",      caption: "Price",    size: 100, fieldType: "number",  align: "right", priority: 1 },
    { id: "discount_percent", caption: "Disc. %", size: 90, fieldType: "number", align: "right", priority: 4 },
    { id: "in_stock",   caption: "In stock", size: 100, fieldType: "boolean", align: "center", priority: 1 },
    { id: "featured",   caption: "Featured", size: 100, fieldType: "boolean", align: "center", priority: 2 },
];
const getId = rowIdGetter("products");

export function ProductsPage() {
    const q = useQueryState();
    const qc = useQueryClient();
    const t = useTableQuery<ProductRow>({ domain: "products", q, columns, mode: "offset" });

    const patch = useMutation({
        mutationFn: async ({ id, body }: { id: string; body: Record<string, unknown> }) =>
            (await axiosClient.patch(`/ecommerce/products/${id}`, body)).data,
        onSuccess: () => { notify.success("Product updated", "The storefront shows this immediately."); void qc.invalidateQueries({ queryKey: ["products"] }); },
        onError: (e) => notifyApiError(e),
    });

    return (
        <section className="page-fill">
            <PageHeader title="Products" />
            <div className="table-page">
                <DataTable<ProductRow>
                    q={q} columns={columns} data={t.rows} storageKey="ndt-products"
                    paginationMode={t.mode} pagination={t.pageInfo} hasMore={t.hasMore}
                    onFetchNext={t.fetchNextPage} isFetchingNext={t.isFetchingNextPage}
                    isLoading={t.isLoading} error={t.errorMessage} onRefresh={t.refetch} getRowId={getId}
                    windowOffsetRows={t.windowOffsetRows} hasPrevious={t.hasPrevious}
                    onFetchPrevious={t.fetchPreviousPage} isFetchingPrevious={t.isFetchingPreviousPage}
                    rowActions={(row) => [
                        { label: row.in_stock ? "Mark out of stock" : "Mark in stock", variant: row.in_stock ? "warning" : "default",
                          onClick: () => patch.mutate({ id: row.product_id, body: { in_stock: !row.in_stock } }) },
                        { label: row.featured ? "Unfeature" : "Feature",
                          onClick: () => patch.mutate({ id: row.product_id, body: { featured: !row.featured } }) },
                    ]}
                />
            </div>
        </section>
    );
}
