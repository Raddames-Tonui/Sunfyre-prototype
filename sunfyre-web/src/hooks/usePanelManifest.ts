

// usePanelManifest.ts
import { useQuery } from "@tanstack/react-query";
import { mockApiClient } from "@components/panels/mockApiClient.ts";
import type { ObjectSchemaResponse } from "./descriptors";

export function usePanelManifest(panelCode: string) {
    return useQuery<ObjectSchemaResponse>({
        queryKey: ["panel-manifest", panelCode],
        queryFn: async () => (await mockApiClient.get(`/SF/v1/page/${panelCode}`)).data as ObjectSchemaResponse,
        staleTime: Infinity,
    });
}