import React, { useEffect, useMemo, useState } from "react";
import Modal from "@/components/modal/Modal";
import axiosClient from "@/utils/axiosClient";
import { useProduct } from "@/context/ProductContext";
import type { Product } from "@/utils/secureStorage";
import { notify } from "@utils/notify.ts";

interface ProductSwitcherModalProps {
    isOpen: boolean;
    onClose: () => void;
}

function initialsFor(name: string): string {
    return name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((word) => word[0]?.toUpperCase() ?? "")
        .join("");
}

const ProductSwitcherModal: React.FC<ProductSwitcherModalProps> = ({ isOpen, onClose }) => {
    const { activeProductId, switchProduct } = useProduct();

    const [rows, setRows] = useState<Product[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [switchingId, setSwitchingId] = useState<number | null>(null);
    const [search, setSearch] = useState("");

    useEffect(() => {
        if (!isOpen) return;
        setSearch("");
        setIsLoading(true);
        axiosClient
            .get("/platform/me/products")
            .then(({ data }) => setRows(data.data.products))
            .finally(() => setIsLoading(false));
    }, [isOpen]);

    const filteredRows = useMemo(() => {
        const term = search.trim().toLowerCase();
        if (!term) return rows;
        return rows.filter(
            (r) =>
                r.product_name.toLowerCase().includes(term) ||
                r.product_code.toLowerCase().includes(term)
        );
    }, [rows, search]);

    const handleOpenProduct = async (product: Product) => {
        if (!product.base_url) {
            notify.error("Cannot open product", `${product.product_name} has no configured URL.`);
            return;
        }

        const newTab = window.open(product.base_url, "_blank", "noopener,noreferrer");
        setSwitchingId(product.product_id);

        try {
            await switchProduct(product.product_id);
            onClose();
        } catch (err) {
            newTab?.close();
        } finally {
            setSwitchingId(null);
        }
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title=""
            hideFooter
            size="lg"
            body={
                <div className="app-launcher">
                    <div className="app-launcher-search">
                        <input
                            type="text"
                            autoFocus
                            placeholder="Find a product"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="app-launcher-search-input"
                        />
                    </div>

                    {isLoading ? (
                        <div className="app-launcher-empty">Loading...</div>
                    ) : filteredRows.length === 0 ? (
                        <div className="app-launcher-empty">No products found.</div>
                    ) : (
                        <div className="app-launcher-grid">
                            {filteredRows.map((product) => {
                                const isCurrent = product.product_id === activeProductId;
                                const isBusy = switchingId === product.product_id;
                                return (
                                    <button
                                        key={product.product_id}
                                        type="button"
                                        className="app-launcher-tile"
                                        disabled={isBusy}
                                        onClick={() => handleOpenProduct(product)}
                                        title={product.product_name}
                                    >
                                        <span
                                            className="app-launcher-tile-icon"
                                            style={{ background: product.product_color || "var(--text-secondary-700)" }}
                                        >
                                            {product.product_icon_url ? (
                                                <img src={product.product_icon_url} alt="" />
                                            ) : (
                                                initialsFor(product.product_name)
                                            )}
                                        </span>
                                        <span className="app-launcher-tile-label">
                                            {isBusy ? "Opening..." : product.product_name}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>
            }
        />
    );
};

export default ProductSwitcherModal;

// import React, { useEffect, useMemo, useState } from "react";
// import Modal from "@/components/modal/Modal";
// import { DataTable, type ColumnDef } from "@/components/DataTable/DataTable";
// import { useLocalQueryState } from "@/components/DataTable/hooks/useLocalQueryState";
// import axiosClient from "@/utils/axiosClient";
// import { useProduct } from "@/context/ProductContext";
// import type { Product } from "@/utils/secureStorage";
// import {notify} from "@utils/notify.ts";
//
// interface ProductSwitcherModalProps {
//     isOpen: boolean;
//     onClose: () => void;
// }
//
// const ProductSwitcherModal: React.FC<ProductSwitcherModalProps> = ({ isOpen, onClose }) => {
//     const { activeProductId, switchProduct } = useProduct();
//     const q = useLocalQueryState({ pageSize: 20 });
//     const [rows, setRows] = useState<Product[]>([]);
//     const [isLoading, setIsLoading] = useState(false);
//     const [switchingId, setSwitchingId] = useState<number | null>(null);
//
//     useEffect(() => {
//         if (!isOpen) return;
//         setIsLoading(true);
//         axiosClient
//             .get("/platform/me/products")
//             .then(({ data }) => setRows(data.data.products))
//             .finally(() => setIsLoading(false));
//     }, [isOpen]);
//
//     const handleOpenProduct = async (product: Product) => {
//         if (!product.base_url) {
//             notify.error("Cannot open product", `${product.product_name} has no configured URL.`);
//             return;
//         }
//
//         const newTab = window.open(product.base_url, "_blank", "noopener,noreferrer");
//         setSwitchingId(product.product_id);
//
//         try {
//             await switchProduct(product.product_id);
//             onClose();
//         } catch (err) {
//             newTab?.close();
//         } finally {
//             setSwitchingId(null);
//         }
//     };
//
//     const columns = useMemo<ColumnDef<Product>[]>(
//         () => [
//             {
//                 id: "product_name",
//                 // caption: "Product",
//                 size: 220,
//                 renderCell: (_value, row) => (
//                     <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
//             <span
//                 style={{
//                     width: 10,
//                     height: 10,
//                     borderRadius: "50%",
//                     background: row.product_color || "var(--text-secondary-700)",
//                 }}
//             />
//                         <span>{row.product_name}</span>
//                     </div>
//                 ),
//             },
//             { id: "product_code", caption: "Code", size: 140 },
//             {
//                 id: "__status__",
//                 caption: "",
//                 size: 140,
//                 align: "right",
//                 renderCell: (_value, row) => {
//                     const isCurrent = row.product_id === activeProductId;
//                     const isBusy = switchingId === row.product_id;
//                     return (
//                         <button
//                             type="button"
//                             className="dlg-btn"
//                             disabled={isBusy}
//                             onClick={() => handleOpenProduct(row)}
//                         >
//                             {isBusy ? "Opening..." : isCurrent ? "Reopen" : "Open"}
//                         </button>
//                     );
//                 },
//             },
//         ],
//         [activeProductId, switchingId]
//     );
//
//     return (
//         <Modal
//             isOpen={isOpen}
//             onClose={onClose}
//             title="Switch Product"
//             size="lg"
//             body={
//                 <DataTable
//                     q={q}
//                     columns={columns}
//                     data={rows}
//                     paginationMode="offset"
//                     enableSort={false}
//                     enableFilter={false}
//                     enableRefresh={false}
//                     enableColumnToggle={false}
//                     isLoading={isLoading}
//                     getRowId={(row: Product) => row.product_id}
//                 />
//             }
//         />
//     );
// };
//
// export default ProductSwitcherModal;
