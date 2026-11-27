// utils/productContext.ts
const KEY_PRODUCT_ID = "sf_active_product_id";
const KEY_PERMISSION_SET_ID = "sf_active_permission_set_id";

export const getActiveProductId = (): number | null => {
    const raw = sessionStorage.getItem(KEY_PRODUCT_ID);
    return raw ? Number(raw) : null;
};
export const setActiveProductId = (id: number) => sessionStorage.setItem(KEY_PRODUCT_ID, String(id));

export const getActivePermissionSetOverride = (): number | null => {
    const raw = sessionStorage.getItem(KEY_PERMISSION_SET_ID);
    return raw ? Number(raw) : null;
};
export const setActivePermissionSetOverride = (id: number) =>
    sessionStorage.setItem(KEY_PERMISSION_SET_ID, String(id));
export const clearActivePermissionSetOverride = () => sessionStorage.removeItem(KEY_PERMISSION_SET_ID);