import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import axiosClient from "@/utils/axiosClient";
import { useAuth } from "@/context/AuthContext";
import { useSettings } from "@/context/SettingsContext";
import { getActiveProductId, setActiveProductId } from "@/utils/productContext";
import type { Product, RoleCentre } from "@/utils/secureStorage";

interface ProductContextType {
    products: Product[];
    activeProductId: number | null;
    roleCentre: RoleCentre | null;
    isLoading: boolean;
    switchProduct: (productId: number) => Promise<void>;
    switchRoleCentre: (permissionSetId: number) => Promise<void>;
}

const ProductContext = createContext<ProductContextType | undefined>(undefined);

const usable = (p: Product) => p.license_status === "VALID" || p.license_status === "GRACE";

export const ProductProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const { user, gate } = useAuth();
    const { settings } = useSettings();
    const [products, setProducts] = useState<Product[]>([]);
    const [activeProductId, setActiveProductIdState] = useState<number | null>(null);
    const [roleCentre, setRoleCentre] = useState<RoleCentre | null>(null);
    const [isLoading, setLoading] = useState(true);

    // The server keeps the active product and role on the session row, so this just reads it back
    const loadRoleCentre = useCallback(async () => {
        const { data } = await axiosClient.get("/platform/me/role-centre");
        setRoleCentre(data.data);
    }, []);

    // POST /platform/me/switch-product is the only thing that writes the session's active product.
    const switchProduct = useCallback(async (productId: number) => {
        await axiosClient.post("/platform/me/switch-product", { product_id: productId });
        setActiveProductId(productId);
        setActiveProductIdState(productId);
        await loadRoleCentre();
    }, [loadRoleCentre]);

    const switchRoleCentre = useCallback(async (permissionSetId: number) => {
        await axiosClient.post("/platform/me/switch-role", { permission_set_id: permissionSetId });
        await loadRoleCentre();
    }, [loadRoleCentre]);

    useEffect(() => {
        // Signed out, or gated: a gated session may only call the gate-resolving endpoints
        if (!user || gate) {
            setProducts([]); setActiveProductIdState(null); setRoleCentre(null);
            setLoading(false);
            return;
        }

        setLoading(true);   // a user just arrived: hold the layout until products are in
        let cancelled = false;
        (async () => {
            try {
                const { data } = await axiosClient.get("/platform/me/products");
                const list: Product[] = data.data.products;
                if (cancelled) return;
                setProducts(list);

                // Stored choice, then the product of this login origin, then the first usable product.
                // Unlicensed products would answer the switch with 403, so they are never auto-picked.
                const candidates = list.filter(usable);
                const preferred =
                    candidates.find((p) => p.product_id === getActiveProductId()) ??
                    candidates.find((p) => p.product_code === settings.product_code) ??
                    candidates[0];

                if (preferred) await switchProduct(preferred.product_id);
            } catch {
                // A gate is handled by GateGuard, a dead session by the 401 flow. Anything else leaves an empty shell.
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.user_id, gate, settings.product_code]);

    return (
        <ProductContext.Provider value={{ products, activeProductId, roleCentre, isLoading, switchProduct, switchRoleCentre }}>
            {children}
        </ProductContext.Provider>
    );
};

export const useProduct = () => {
    const ctx = useContext(ProductContext);
    if (!ctx) {
        throw new Error("useProduct must be used within ProductProvider");
    }
    return ctx;
};