import type {ReactNode} from "react";
import {Link} from "@tanstack/react-router";
import {useTranslation} from "react-i18next";
import {ChevronLeftIcon} from "@components/common/Icons.tsx";
import {AuthToolbar} from "@/auth/components/AuthToolbar.tsx";

const BRAND_NAME = "Sunfyre"; // swap for an <img> logo when you have one

export function AuthShell({
                              title, subtitle, backTo, backLabel, footer, children,
                          }: {
    title: string;
    subtitle?: string;
    backTo?: "/auth/login";
    backLabel?: string;
    footer?: ReactNode;
    children: ReactNode;
}) {
    const { t } = useTranslation();
    return (
        <main className="auth-screen">
            <AuthToolbar />
            <div className="auth-card">
                <div className="auth-logo">{BRAND_NAME}</div>
                {backTo && (
                    <Link to={backTo} search={{ redirect: undefined }} className="auth-back-link">
                        <ChevronLeftIcon size={18} /> {backLabel ?? t("common.signIn")}
                    </Link>
                )}
                <h1>{title}</h1>
                {subtitle && <p className="auth-subtitle">{subtitle}</p>}
                {children}
                {footer && <div className="auth-footer">{footer}</div>}
            </div>
        </main>
    );
}