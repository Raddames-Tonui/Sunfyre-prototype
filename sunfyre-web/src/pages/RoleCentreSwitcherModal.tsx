import React, { useEffect, useMemo, useState } from "react";
import Modal from "@/components/modal/Modal";
import { DataTable, type ColumnDef } from "@/components/DataTable/DataTable";
import { useLocalQueryState } from "@/components/DataTable/hooks/useLocalQueryState";
import axiosClient from "@/utils/axiosClient";
import { useProduct } from "@/context/ProductContext";

interface SelectableRoleSet {
    permission_set_id: number;
    role_code: string;
}

interface RoleCentreSwitcherModalProps {
    isOpen: boolean;
    onClose: () => void;
}

const RoleCentreSwitcherModal: React.FC<RoleCentreSwitcherModalProps> = ({ isOpen, onClose }) => {
    const { switchRoleCentre } = useProduct();
    const q = useLocalQueryState({ pageSize: 20 });

    const [rows, setRows] = useState<SelectableRoleSet[]>([]);
    const [activeSetId, setActiveSetId] = useState<number | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [switchingId, setSwitchingId] = useState<number | null>(null);

    useEffect(() => {
        if (!isOpen) return;
        setIsLoading(true);
        axiosClient
            .get("/platform/me/role-centre")
            .then(({ data }) => {
                setRows(data.data.selectable_permission_sets ?? []);
                setActiveSetId(data.data.active_permission_set_id ?? null);
            })
            .finally(() => setIsLoading(false));
    }, [isOpen]);

    const handleSwitch = async (row: SelectableRoleSet) => {
        if (row.permission_set_id === activeSetId) return;
        setSwitchingId(row.permission_set_id);
        try {
            await switchRoleCentre(row.permission_set_id);
            onClose();
        } finally {
            setSwitchingId(null);
        }
    };

    const columns = useMemo<ColumnDef<SelectableRoleSet>[]>(() => [
        { id: "role_code", caption: "Role", size: 220 },
        {
            id: "__status__",
            caption: "",
            size: 140,
            align: "right",
            renderCell: (_value, row) => {
                const isActive = row.permission_set_id === activeSetId;
                const isBusy = switchingId === row.permission_set_id;
                return (
                    <button
                        type="button"
                        className={isActive ? "dlg-btn ghost" : "dlg-btn"}
                        disabled={isActive || isBusy}
                        onClick={() => handleSwitch(row)}
                    >
                        {isActive ? "Current" : isBusy ? "Switching..." : "Switch"}
                    </button>
                );
            },
        },
    ], [activeSetId, switchingId]);

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="Switch Role Center"
            size="md"
            body={
                <DataTable
                    q={q}
                    columns={columns}
                    data={rows}
                    paginationMode="offset"
                    enableSort={false}
                    enableFilter={false}
                    enableRefresh={false}
                    enableColumnToggle={false}
                    isLoading={isLoading}
                    getRowId={(row: SelectableRoleSet) => row.permission_set_id}
                />
            }
        />
    );
};

export default RoleCentreSwitcherModal;