import { PageHeader } from "@components/layout/PageHeader.tsx";
import { useQueryState } from "@/components/DataTable/utils/routerSearch";
import { UsersTable } from "./UsersTable";

export function UsersPagedPage() {
    const q = useQueryState();   // filters, sort, page and OR-groups survive a refresh and can be shared as a link

    return (
        <section className="page-fill">
            <PageHeader
                title="Users"
                actions={<button className="btn-outline">New user</button>}
            />
            <div className="table-page">
                <UsersTable q={q} mode="offset" storageKey="ndt-users-paged" />
            </div>
        </section>
    );
}