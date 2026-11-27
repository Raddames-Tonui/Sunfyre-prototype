/**
 * Runs an action's RunObject. AL triggers are not compiled (they live in Java codeunits), so a
 * Codeunit action POSTs to the endpoint NavProjector already uses: /platform/objects/codeunit/{id|slug}/run.
 *   Page      -> opens the registered React page in the page stack, with RunPageLink resolved to `link`
 *   Report    -> navigates to /r/{slug}
 *   Codeunit, XmlPort, Query -> POST to the platform
 */
import { useCallback } from "react";
import { useNavigate } from "@tanstack/react-router";
import axiosClient from "@/utils/axiosClient";
import { notify } from "@/utils/notify";
import { usePageStack } from "@components/panels/context/PageStackContext.tsx";
import { useDialog } from "@components/panels/context/DialogContext.tsx";
import { findPage } from "./pageRegistry.ts";
import { resolveLink } from "./salPage.ts";
import type { Rec } from "./alExpr.ts";
import type { PageAction } from "./types.ts";

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

export function useRunObject() {
    const { openPage } = usePageStack();
    const dialog = useDialog();
    const navigate = useNavigate();

    return useCallback(async (action: PageAction, record: Rec) => {
        const ro = action.runObject;
        if (!ro) return;
        const link = resolveLink(action.runPageLink, record);
        const type = ro.type.toLowerCase();

        if (type === "page") {
            const entry = findPage(ro.name);
            if (!entry) {
                await dialog.message(`The page "${ro.name}" has not been built yet.`, "Not available yet");
                return;
            }
            openPage(action.caption, entry.component, { link, view: action.runPageView, record }, undefined, entry.width ?? "lg");
            return;
        }
        if (type === "report") {
            void navigate({ to: `/r/${slug(ro.name ?? String(ro.id))}` as any, search: link as any });
            return;
        }
        if (["codeunit", "xmlport", "query"].includes(type)) {
            try {
                const res = await axiosClient.post(`/platform/objects/${type}/${ro.id ?? slug(ro.name ?? "")}/run`, { link, record });
                notify.success(res.data?.message ?? "Done");
            } catch (e) {
                await dialog.error(e, `${action.caption} failed`);
            }
        }
    }, [dialog, navigate, openPage]);
}
