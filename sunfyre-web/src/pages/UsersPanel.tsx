import type { PageStackChildProps } from "@/components/panels/context/PageStackContext";
import { UsersTable } from "./UsersTable";

type UsersPanelProps = Record<string, unknown>;

export function UsersPanel(_props: UsersPanelProps & PageStackChildProps) {
    return (
        <div className="panel-fill">
            <UsersTable storageKey="ndt-users-panel" />
        </div>
    );
}