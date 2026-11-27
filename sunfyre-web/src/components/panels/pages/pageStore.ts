/**
 * Loads a page object by name. Same pattern as usePanelManifest: flip USE_MOCK when the endpoint exists.
 * Contract:  GET /platform/pages/{name}  ->  { data: { page: <compiled SAL page, extensions merged>, table: TableMeta } }
 * The adapter runs inside queryFn, so the descriptor is cached and never rebuilt on render.
 */
import { useQuery } from "@tanstack/react-query";
import axiosClient from "@utils/axiosClient.ts";
import { MOCK_PAGES, MOCK_TABLES } from "../mock/emailPages";
import { toPageDescriptor } from "./salPage.ts";
import type { PageDescriptor, TableMeta } from "./types.ts";

const USE_MOCK = true;

export interface LoadedPage { page: PageDescriptor; table: TableMeta }

async function fetchPage(name: string): Promise<LoadedPage> {
    if (USE_MOCK) {
        await new Promise((r) => setTimeout(r, 200));
        const json = MOCK_PAGES[name];
        if (!json) throw new Error(`No mock page "${name}"`);
        const page = toPageDescriptor(JSON.parse(JSON.stringify(json)));
        return { page, table: MOCK_TABLES[page.sourceTable ?? ""] ?? {} };
    }
    const { data } = await axiosClient.get<{ data: { page: unknown; table?: TableMeta } }>(
        `/platform/pages/${encodeURIComponent(name)}`);
    const page = toPageDescriptor(data.data.page);
    return { page, table: data.data.table ?? {} };
}

export function usePage(name: string | undefined) {
    return useQuery<LoadedPage>({
        queryKey: ["page", name],
        queryFn: () => fetchPage(name as string),
        enabled: !!name,
        staleTime: 5 * 60_000,
        retry: false,
    });
}
