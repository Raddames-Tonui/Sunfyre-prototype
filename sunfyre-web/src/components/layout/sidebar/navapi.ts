import axiosClient from "@/utils/axiosClient";
import type { NavigationResponse } from "./navTypes.ts";

/** The menu for the signed-in user, already pruned by the server (permissions, feature flags). */
export async function fetchNavigation(): Promise<NavigationResponse> {
    const { data } = await axiosClient.get<{ data: NavigationResponse }>("/platform/me/navigation");
    return data.data;
}