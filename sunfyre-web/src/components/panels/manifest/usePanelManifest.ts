/**
 * manifest/usePanelManifest.ts
 *
 * Fetches a PanelManifest by panelCode. Wired against a DUMMY endpoint
 * (mockFetchManifest below) so PanelRenderer / ListPanel / FormPanel can
 * be built and clicked through before `GET /platform/panels/:panelCode`
 * exists on sunfyre-platform.
 *
 * Flip USE_MOCK to false the day that endpoint is live — the useQuery
 * shape below already matches the real axiosClient call, so nothing
 * else in this file (or its callers) needs to change.
 */

import { useQuery } from "@tanstack/react-query";
import axiosClient from "@/utils/axiosClient"; // your real, cookie-based, CSRF-aware client
import { MOCK_MANIFESTS } from "./mockPanelManifests";
import type { PanelManifest } from "./types";

const USE_MOCK = true;

/** Simulates a real network round trip: latency + a realistic not-found path. */
function mockFetchManifest(panelCode: string): Promise<PanelManifest> {
    return new Promise((resolve, reject) => {
        setTimeout(() => {
            const manifest = MOCK_MANIFESTS[panelCode];
            if (!manifest) {
                reject(new Error(`No mock manifest registered for panelCode "${panelCode}"`));
                return;
            }
            // Return a fresh copy so nothing downstream can mutate the shared mock.
            resolve(JSON.parse(JSON.stringify(manifest)));
        }, 300); // deliberately slow enough to see the loading/skeleton state
    });
}

async function fetchManifest(panelCode: string): Promise<PanelManifest> {
    if (USE_MOCK) return mockFetchManifest(panelCode);

    const { data } = await axiosClient.get<{ data: PanelManifest }>(
        `/platform/panels/${panelCode}`
    );
    return data.data; // unwraps the ApiEnvelope, same pattern as usePaginatedQuery
}

export function usePanelManifest(panelCode: string | undefined) {
    return useQuery<PanelManifest>({
        queryKey: ["panel-manifest", panelCode],
        queryFn: () => fetchManifest(panelCode as string),
        enabled: !!panelCode,
        staleTime: 5 * 60_000, // manifests change rarely
        retry: false, // an unknown/misspelled panelCode won't fix itself on retry
    });
}