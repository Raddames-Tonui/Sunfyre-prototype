import { createFileRoute } from "@tanstack/react-router";
import { ProductsPage } from "@/pages/ecommerce/ProductsPage";

export const Route = createFileRoute("/_protected/ecommerce/products")({ component: ProductsPage });
