/**
 * RunObject = Page "X" opens a React component registered under that page's name.
 * Register screens as you build them (once, at startup). An action pointing at an unregistered
 * page tells the user it is not built yet instead of failing silently.
 *
 *   registerPage("Email Account Card", { component: EmailAccountPanel, width: "lg" });
 *
 * Parts embedded in a page (a DataTable, a subform) use a separate map, passed to PageRenderer as partRegistry.
 */
import type { ComponentType } from "react";
import type { PageStackEntry } from "@components/panels/context/PageStackContext.tsx";

export interface RegisteredPage {
    component: ComponentType<any>;
    width?: PageStackEntry["width"];
}

const pages = new Map<string, RegisteredPage>();

export const registerPage = (name: string, entry: RegisteredPage) => void pages.set(name.toLowerCase(), entry);
export const findPage = (name: string | null | undefined) => (name ? pages.get(name.toLowerCase()) : undefined);
