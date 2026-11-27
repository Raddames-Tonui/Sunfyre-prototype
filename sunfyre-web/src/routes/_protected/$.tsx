import { createFileRoute } from "@tanstack/react-router";
import UnderConstruction from "@/components/common/UnderConstruction";

export const Route = createFileRoute("/_protected/$")({
    component: () => <UnderConstruction />,
});