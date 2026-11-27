import React from "react";
import { createFileRoute } from "@tanstack/react-router";
import "@css/compliance-card.css"; // adjust the path to where you put the CSS

export const Route = createFileRoute("/compliance")({ component: CompliancePage });

const ORG = "Sunfyre";
const BALANCE = 146864.79;
const CURRENCY = "Kshs.";
const PHONE = "0711052000";
const EMAIL = "contactcentre@sunfyre.co.ke";
const IN_DEFAULT = true;

function CertificateIcon() {
    return (
        <svg className="cert-icon" viewBox="0 0 80 80" aria-hidden="true">
            <rect x="8" y="6" width="56" height="58" rx="8" fill="#e9eef3" stroke="#3f3f4b" strokeWidth="5" />
            <rect x="18" y="18" width="36" height="4.5" rx="2.25" fill="#a9c1d6" />
            <rect x="18" y="29" width="36" height="4.5" rx="2.25" fill="#c5d4e2" />
            <rect x="18" y="40" width="20" height="4.5" rx="2.25" fill="#c5d4e2" />
            <path d="M46 56 L42 74 L50 69 L58 74 L54 56Z" fill="#f4a9b0" />
            <circle cx="50" cy="52" r="10" fill="#f8c3c8" stroke="#e98d97" strokeWidth="2.5" />
            <circle cx="50" cy="52" r="4.5" fill="#fbe0e3" />
        </svg>
    );
}

function ComplianceCard() {
    const amount = new Intl.NumberFormat("en-KE", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(BALANCE);

    return (
        <section className="cert-card" aria-labelledby="cert-title">
            <CertificateIcon />
            <hr className="cert-divider" />

            <h1 id="cert-title" className="cert-title">Compliance certificate confirmation</h1>

            <p className="cert-text">
                The certificate is generated if you have promptly met your obligation with {ORG}.
            </p>

            {IN_DEFAULT && (
                <>
                    <p className="cert-text cert-text--strong" role="status">
                        Our records indicate that you are in default as you have never made a loan repayment in the last one year.
                    </p>
                    <p className="cert-balance" data-sensitive="true">
                        Your outstanding loan balance is: {CURRENCY} {amount}
                    </p>
                </>
            )}

            <p className="cert-text cert-contact">
                Please contact {ORG} on <a href={`tel:${PHONE}`}>{PHONE}</a> for further assistance.
                You can write to <a href={`mailto:${EMAIL}`}>{EMAIL}</a>.
            </p>
        </section>
    );
}

function CompliancePage() {
    return (
        <div style={{ minHeight: "100dvh", padding: "1rem", display: "flex", alignItems: "flex-start", justifyContent: "center" }}>
            <ComplianceCard />
        </div>
    );
}