// useFetchSingleDynamic.ts
import { useQuery } from "@tanstack/react-query";
import { mockApiClient } from "@components/panels/mockApiClient.ts";

export function useFetchSingleDynamic<T = any>(
    slug: string,
    id: string | number | undefined,
    options: { enabled?: boolean } = {},
) {
    return useQuery<T>({
        queryKey: ["object-record", slug, id],
        queryFn: async () => {
            const { data } = await mockApiClient.get(`/SF/v1/${slug}/${id}`);
            return (data as any)?.data ?? data;
        },
        enabled: (options.enabled ?? true) && id !== undefined && id !== null,
    });
}