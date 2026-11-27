import { useMutation, useQueryClient } from "@tanstack/react-query";
import axiosClient from "@/utils/axiosClient";
import { DOMAIN_REGISTRY, type Domain } from "../utils/DomainRegistry";
import {toast} from "sonner";

/**
 * Convention: DELETE {endpoint} with JSON body { ids: [...] }.
 * Wire the route this hits to a handler that calls
 * JooqMutationUtil.bulkDelete(PK_FIELD, ids, auditCtx) — see section 6 of
 * the jOOQ guide. That handler must ALSO withConditions(...) scope by
 * product/tenant, same as every other mutation.
 */
export function useBulkDelete(domain: Domain) {
    const queryClient = useQueryClient();
    const config = DOMAIN_REGISTRY[domain];

    return useMutation<{ deleted: number }, Error, Array<string | number>>({
        mutationFn: async (ids) => {
            const url = config.bulkDeleteEndpoint ?? config.endpoint;
            const { data } = await axiosClient.delete(url, { data: { ids } });
            return data?.data ?? data;
        },
        onSuccess: (res) => {
            toast.success(`Deleted ${res?.deleted ?? ""} record(s)`.trim());
            void queryClient.invalidateQueries({ queryKey: [domain] });
        },
        onError: (err: any) => {
            toast.error(err?.response?.data?.message ?? err.message ?? "Bulk delete failed");
        },
    });
}