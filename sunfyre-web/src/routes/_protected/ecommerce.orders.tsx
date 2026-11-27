import { createFileRoute } from "@tanstack/react-router";
import { OrdersPage } from "@/pages/ecommerce/OrdersPage";

export const Route = createFileRoute("/_protected/ecommerce/orders")({ component: OrdersPage });
