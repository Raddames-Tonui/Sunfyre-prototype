import React from "react";
import { Link, useRouter, useRouterState } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@components/layout/PageHeader.tsx";
import { StatusPage, StatusIcon } from "@components/common/StatusPage";
import { useNavigation } from "@components/layout/sidebar/useNavigation.ts";
import { captionOf, findNavNode } from "@components/layout/sidebar/navTree.ts";

function humanize(segment: string): string {
    return decodeURIComponent(segment)
        .replace(/[-_]+/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
}

interface UnderConstructionProps {
    /** Override the title. By default it comes from the menu entry, or from the URL. */
    title?: string;
}

const UnderConstruction: React.FC<UnderConstructionProps> = ({ title: titleProp }) => {
    const { t, i18n } = useTranslation();
    const router = useRouter();
    const pathname = useRouterState({ select: (s) => s.location.pathname });
    const { index } = useNavigation();

    // The menu entry that links to this URL, if any. Its caption is already in the user's language.
    const match = findNavNode(index, pathname, (n) => captionOf(n, i18n.language));

    const lastSegment = pathname.split("/").filter(Boolean).pop() ?? "";
    const title =
        titleProp ??
        match?.label ??
        (humanize(lastSegment) || (t("placeholder.thisPage", "This page") as string));

    return (
        <section className="page-fill">
            <PageHeader
                title={title}
                breadcrumb={
                    match?.group
                        ? { label: match.group.label, to: match.group.to, current: match.label }
                        : undefined
                }
            />

            <StatusPage
                icon={
                    <StatusIcon>
                        <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
                    </StatusIcon>
                }
                title={t("placeholder.title", "Under construction")}
                text={t("placeholder.text1", "This screen hasn't been built yet.")}
                detail={pathname}
                actions={
                    <>
                        <button type="button" className="btn-outline" onClick={() => router.history.back()}>
                            {t("placeholder.back", "Go back")}
                        </button>
                        <Link to="/dashboard" className="btn-primary">
                            {t("placeholder.dashboard", "Back to dashboard")}
                        </Link>
                    </>
                }
            />
        </section>
    );
};

export default UnderConstruction;