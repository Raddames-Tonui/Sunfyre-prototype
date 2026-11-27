import React, { useState } from "react";
import { useProduct } from "@/context/ProductContext";
import { WaffleIcon } from "@components/common/Icons";

const ProductSwitcher: React.FC = () => {
    const { products, activeProduct, switchProduct } = useProduct();
    const [open, setOpen] = useState(false);

    if (products.length <= 1) {
        return null;
    }

    return (
        <div className="product-switcher">
            <button className="navbar-icon-btn tap-target" aria-label="Switch app" onClick={() => setOpen((o) => !o)}>
                <WaffleIcon size={20} />
            </button>
            {open && (
                <div className="dropdown-menu show" role="menu">
                    {products.map((p) => (
                        <button
                            key={p.product_code}
                            className={`dropdown-item-btn ${p.product_code === activeProduct ? "active" : ""}`}
                            onClick={() => { void switchProduct(p.product_id); setOpen(false); }}
                        >
                            {p.product_name}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

export default ProductSwitcher;