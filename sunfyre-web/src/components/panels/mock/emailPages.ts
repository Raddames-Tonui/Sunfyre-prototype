/**
 * MOCK of what `GET /platform/pages/{name}` will return once the codex serves pages.
 * The helpers below build the exact shape JsonEmitter writes ({kind, name, args, properties, children}),
 * so these objects are what `SalCheck --emit` would produce from Pag1020.EmailAccountCard.sal.
 * Delete this file when USE_MOCK is switched off in pageStore.ts.
 */
import { vp } from "@components/dynamic-form/utils/validation-patterns.ts";
import type { TableMeta } from "../types.ts";

const raw = (text: string) => ({ $raw: text });
const ref = (type: string, name: string) => ({ $ref: { type, name, id: null } });
const B = (kind: string, name: string | null, properties: Record<string, any> = {}, children: any[] = [], args?: any[]) =>
    ({ kind, ...(name ? { name } : {}), ...(args ? { args } : {}), properties, children });
const F = (name: string, props: Record<string, any> = {}) =>
    B("field", name, props, [], [name, raw(`Rec."${name}"`)]);
const A = (name: string, props: Record<string, any>) => B("action", name, props);

const emailAccountCard = {
    sal: 1, app: "ke.sunfyre.platform", objectType: "page", id: 1020, name: "Email Account Card",
    properties: {
        Caption: "Email Account Card", PageType: "Card", SourceTable: "Email Account",
        DataCaptionFields: ["Account Name", "Email Address"],
        PromotedActionCategories: "New,Process,Report,Information",
        DeleteAllowed: true,
    },
    children: [
        B("layout", null, {}, [
            B("area", "content", {}, [
                B("group", "General", { Caption: "General" }, [
                    F("Account Name", { ApplicationArea: ["All"], ShowMandatory: true, ToolTip: "A name to recognise this mailbox by." }),
                    F("Email Address", { ShowMandatory: true }),
                    F("Display Name", { InstructionalText: "Shown as the sender name" }),
                    F("Reply-to Address", { Importance: "Additional", InstructionalText: "Blank = replies go to the From address" }),
                    F("Provider Code", { Caption: "Provider" }),
                    F("Product ID", { Importance: "Additional", InstructionalText: "Blank = usable by every product" }),
                ]),
                B("group", "Connection", { Caption: "SMTP Connection" }, [
                    F("SMTP Host", { ShowMandatory: true }),
                    F("SMTP Port", { ShowMandatory: true }),
                    F("Security Mode", { Caption: "Security", ShowMandatory: true }),
                    F("SMTP Username", { ShowMandatory: true }),
                    F("SMTP Password", {
                        ExtendedDatatype: "Masked",
                        ShowMandatory: raw('Rec."Email Account ID" = 0'),
                        InstructionalText: "Leave blank to keep the current password",
                    }),
                ]),
                B("group", "Options", { Caption: "Options" }, [
                    F("Is Default", { Caption: "Default for its product scope" }),
                    F("Is Shared", { Caption: "Shared (usable by everyone with access)" }),
                    F("Is Active", { Caption: "Active", Visible: raw('Rec."Email Account ID" <> 0') }),
                ]),
                B("group", "Limits", { Caption: "Limits & Content", Visible: raw('Rec."Email Account ID" <> 0') }, [
                    F("Daily Send Limit", { InstructionalText: "Blank = unlimited" }),
                    F("Rate Limit Per Minute", { InstructionalText: "Blank = unlimited" }),
                    F("Signature Html", { Caption: "Signature (HTML)", MultiLine: true }),
                    F("Notes", { MultiLine: true }),
                ]),
            ]),
            B("area", "factboxes", {}, [
                B("part", "EmailStatus", { Caption: "Status", SubPageLink: raw('"Email Account ID" = field("Email Account ID")') }, [], ["EmailStatus", "Email Account Status"]),
                B("systempart", "NotesPart", { Caption: "Notes" }, [], ["NotesPart", "Notes"]),
            ]),
        ]),
        B("actions", null, {}, [
            B("area", "processing", {}, [
                B("group", "Account", { Caption: "Email Account" }, [
                    A("SendTest", { Caption: "Send Test Email", Image: "SendMail", Promoted: true, PromotedCategory: "Process", PromotedIsBig: true,
                        Enabled: raw('Rec."Is Active"'), ToolTip: "Send a message to confirm this account works.", RunObject: ref("Codeunit", "Email Account Test") }),
                    A("Activate", { Caption: "Activate", Image: "Approve", Promoted: true, PromotedCategory: "Process", Enabled: raw('not Rec."Is Active"') }),
                    A("Deactivate", { Caption: "Deactivate", Image: "Reject", Promoted: true, PromotedCategory: "Process", Enabled: raw('Rec."Is Active"') }),
                    A("MakeDefault", { Caption: "Make Default", Image: "Default", Promoted: true, PromotedCategory: "Process", Enabled: raw('not Rec."Is Default"') }),
                ]),
            ]),
            B("area", "navigation", {}, [
                A("SendLog", { Caption: "Send Log", Image: "Log", Promoted: true, PromotedCategory: "Category4",
                    RunObject: ref("Page", "Email Send Log"), RunPageLink: raw('"Email Account ID" = field("Email Account ID")') }),
            ]),
            B("area", "reporting", {}, [
                A("FailureReport", { Caption: "Failure Report", Image: "Report", RunObject: ref("Report", "Email Failure Report") }),
            ]),
        ]),
    ],
};

const emailAccountStatus = {
    sal: 1, app: "ke.sunfyre.platform", objectType: "page", id: 1021, name: "Email Account Status",
    properties: { Caption: "Status", PageType: "CardPart", SourceTable: "Email Account" },
    children: [
        B("layout", null, {}, [
            B("area", "content", {}, [
                B("group", "Health", {}, [
                    F("Is Verified", { Caption: "Verified" }),
                    F("Consecutive Failures", { Caption: "Failures in a row", Style: "Attention" }),
                    F("Last Used At", { Caption: "Last used" }),
                    F("Last Error Message", { Caption: "Last error", Style: "Unfavorable" }),
                    F("Date Created", { Caption: "Created" }),
                ]),
            ]),
        ]),
    ],
};

export const MOCK_PAGES: Record<string, any> = {
    "Email Account Card": emailAccountCard,
    "Email Account Status": emailAccountStatus,
};

const opt = (pairs: [string, string][]) => pairs.map(([value, label]) => ({ value, label }));

export const MOCK_TABLES: Record<string, TableMeta> = {
    "Email Account": {
        account_name: { type: "Text" },
        email_address: { type: "Text", placeholder: "support@company.com", rules: { pattern: vp("email") } },
        reply_to_address: { type: "Text", rules: { pattern: vp("email") } },
        provider_code: {
            type: "Option", defaultValue: "CUSTOM_SMTP",
            options: opt([["GMAIL", "Gmail / Google Workspace"], ["OUTLOOK365", "Outlook / Microsoft 365"], ["YAHOO", "Yahoo Mail"],
                ["ZOHO_MAIL", "Zoho Mail"], ["AMAZON_SES", "Amazon SES (SMTP)"], ["SENDGRID", "SendGrid (SMTP)"], ["CUSTOM_SMTP", "Custom / Other"]]),
        },
        product_id: { type: "Integer", min: 1 },
        smtp_host: { type: "Text", placeholder: "smtp.gmail.com" },
        smtp_port: { type: "Integer", min: 1, max: 65535, defaultValue: 587 },
        security_mode: { type: "Option", defaultValue: "STARTTLS", options: opt([["STARTTLS", "STARTTLS (587)"], ["SSL_TLS", "SSL/TLS (465)"], ["NONE", "None"]]) },
        is_default: { type: "Boolean", defaultValue: false },
        is_shared: { type: "Boolean", defaultValue: true },
        is_active: { type: "Boolean", defaultValue: true },
        is_verified: { type: "Boolean" },
        consecutive_failures: { type: "Integer" },
        last_used_at: { type: "DateTime" },
        date_created: { type: "DateTime" },
        daily_send_limit: { type: "Integer", min: 1 },
        rate_limit_per_minute: { type: "Integer", min: 1 },
    },
};
