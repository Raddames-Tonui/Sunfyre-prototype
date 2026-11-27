import { useRef, useState } from "react";
import DynamicForm from "@components/dynamic-form/DynamicForm.tsx";
import type { DynamicFormHandle, FormSchema } from "@components/dynamic-form/utils/types.ts";
import { vp } from "@components/dynamic-form/utils/validation-patterns.ts";
import { useDialog } from "@components/panels/context/DialogContext.tsx";
import { saveAccount, type EmailAccount } from "./emailAccountsApi";

const PROVIDERS = [
    { value: "GMAIL",       label: "Gmail / Google Workspace" },
    { value: "OUTLOOK365",  label: "Outlook / Microsoft 365" },
    { value: "YAHOO",       label: "Yahoo Mail" },
    { value: "ZOHO_MAIL",   label: "Zoho Mail" },
    { value: "AMAZON_SES",  label: "Amazon SES (SMTP)" },
    { value: "SENDGRID",    label: "SendGrid (SMTP)" },
    { value: "CUSTOM_SMTP", label: "Custom / Other" },
];

const SECURITY = [
    { value: "STARTTLS", label: "STARTTLS (587)" },
    { value: "SSL_TLS",  label: "SSL/TLS (465)" },
    { value: "NONE",     label: "None" },
];

// Create only accepts the core fields; update also takes limits, signature, notes and is_active.
function buildSchema(isEdit: boolean): FormSchema {
    return {
        id: isEdit ? "email-account-edit" : "email-account-create",
        meta: { subtitle: "SMTP mailbox used to send platform email" },
        fields: {
            account_name: {
                id: "account_name", label: "Account name", renderer: "text",
                placeholder: "Support Gmail",
                rules: { required: "Account name is required" },
            },
            email_address: {
                id: "email_address", label: "From address", renderer: "text", inputType: "email",
                placeholder: "support@company.com",
                rules: { required: "Email is required", pattern: vp("email") },
            },
            display_name: {
                id: "display_name", label: "Display name", renderer: "text",
                placeholder: "Sunfyre Support",
            },
            reply_to_address: {
                id: "reply_to_address", label: "Reply-to address", renderer: "text", inputType: "email",
                placeholder: "Blank = replies go to the From address",
                rules: { pattern: vp("email") },
            },
            provider_code: {
                id: "provider_code", label: "Provider", renderer: "select",
                defaultValue: "CUSTOM_SMTP", props: { data: PROVIDERS },
            },
            product_id: {
                id: "product_id", label: "Product ID", renderer: "number",
                placeholder: "Blank = usable by every product", props: { min: 1 },
            },
            smtp_host: {
                id: "smtp_host", label: "SMTP host", renderer: "text",
                placeholder: "smtp.gmail.com",
                rules: { required: "SMTP host is required" },
            },
            smtp_port: {
                id: "smtp_port", label: "SMTP port", renderer: "number",
                defaultValue: 587, props: { min: 1, max: 65535 },
                rules: { required: "Port is required" },
            },
            security_mode: {
                id: "security_mode", label: "Security", renderer: "select",
                defaultValue: "STARTTLS", props: { data: SECURITY },
                rules: { required: "Security mode is required" },
            },
            smtp_username: {
                id: "smtp_username", label: "SMTP username", renderer: "text",
                rules: { required: "Username is required" },
            },
            smtp_password: {
                id: "smtp_password", label: "SMTP password", renderer: "text", inputType: "password",
                placeholder: isEdit ? "Leave blank to keep the current password" : "App password or SMTP password",
                rules: isEdit ? undefined : { required: "Password is required" },
            },
            is_default: { id: "is_default", label: "Default for its product scope", renderer: "switch", defaultValue: false },
            is_shared:  { id: "is_shared",  label: "Shared (usable by everyone with access)", renderer: "switch", defaultValue: true },
            is_active:  { id: "is_active",  label: "Active", renderer: "switch", defaultValue: true },
            daily_send_limit: {
                id: "daily_send_limit", label: "Daily send limit", renderer: "number",
                placeholder: "Blank = unlimited", props: { min: 1 },
            },
            rate_limit_per_minute: {
                id: "rate_limit_per_minute", label: "Rate limit / minute", renderer: "number",
                placeholder: "Blank = unlimited", props: { min: 1 },
            },
            signature_html: {
                id: "signature_html", label: "Signature (HTML)", renderer: "textarea",
                props: { minRows: 4 },
            },
            notes: {
                id: "notes", label: "Notes", renderer: "textarea",
                props: { minRows: 3 },
            },
        },
        layout: [
            {
                kind: "section", title: "Account", withDivider: true,
                children: [{
                    kind: "grid", cols: 2, spacing: "md",
                    children: [
                        { kind: "field", fieldId: "account_name" },
                        { kind: "field", fieldId: "email_address" },
                        { kind: "field", fieldId: "display_name" },
                        { kind: "field", fieldId: "reply_to_address" },
                        { kind: "field", fieldId: "provider_code" },
                        { kind: "field", fieldId: "product_id" },
                    ],
                }],
            },
            {
                kind: "section", title: "SMTP connection", withDivider: true,
                children: [{
                    kind: "grid", cols: 2, spacing: "md",
                    children: [
                        { kind: "field", fieldId: "smtp_host" },
                        { kind: "field", fieldId: "smtp_port" },
                        { kind: "field", fieldId: "security_mode" },
                        { kind: "field", fieldId: "smtp_username" },
                        { kind: "field", fieldId: "smtp_password" },
                    ],
                }],
            },
            {
                kind: "section", title: "Options", withDivider: true,
                children: [{
                    kind: "grid", cols: 2, spacing: "md",
                    children: [
                        { kind: "field", fieldId: "is_default" },
                        { kind: "field", fieldId: "is_shared" },
                        ...(isEdit ? [{ kind: "field" as const, fieldId: "is_active" }] : []),
                    ],
                }],
            },
            ...(isEdit ? [{
                kind: "section" as const, title: "Limits & content", withDivider: true, collapsible: true,
                children: [{
                    kind: "grid" as const, cols: 2, spacing: "md" as const,
                    children: [
                        { kind: "field" as const, fieldId: "daily_send_limit" },
                        { kind: "field" as const, fieldId: "rate_limit_per_minute" },
                        { kind: "field" as const, fieldId: "signature_html", colSpan: 2, fullWidth: true },
                        { kind: "field" as const, fieldId: "notes", colSpan: 2, fullWidth: true },
                    ],
                }],
            }] : []),
        ],
    };
}

// Update treats a present key as "set this", so be explicit about blanks.
export function buildPayload(v: Record<string, any>, isEdit: boolean, id?: number) {
    const str = (x: unknown) => (typeof x === "string" ? x : "");

    if (!isEdit) {
        return {
            account_name:     v.account_name,
            email_address:    v.email_address,
            display_name:     str(v.display_name)     || undefined,
            reply_to_address: str(v.reply_to_address) || undefined,
            provider_code:    v.provider_code         || undefined,
            product_id:       v.product_id,
            smtp_host:        v.smtp_host,
            smtp_port:        v.smtp_port,
            security_mode:    v.security_mode,
            smtp_username:    v.smtp_username,
            smtp_password:    v.smtp_password,
            is_default:       !!v.is_default,
            is_shared:        !!v.is_shared,
        };
    }

    return {
        email_account_id: id,
        account_name:     v.account_name,
        email_address:    v.email_address,
        display_name:     str(v.display_name),          // "" clears it
        reply_to_address: str(v.reply_to_address),
        provider_code:    v.provider_code || undefined, // NOT NULL column
        smtp_host:        v.smtp_host,
        smtp_port:        v.smtp_port,
        security_mode:    v.security_mode,
        smtp_username:    v.smtp_username,
        smtp_password:    str(v.smtp_password) || undefined, // blank = keep current
        signature_html:   str(v.signature_html),
        notes:            str(v.notes),
        // the number renderer turns empties into undefined, which would omit the key;
        // null is what tells the server to clear the value
        product_id:            v.product_id ?? null,
        daily_send_limit:      v.daily_send_limit ?? null,
        rate_limit_per_minute: v.rate_limit_per_minute ?? null,
        is_default: !!v.is_default,
        is_shared:  !!v.is_shared,
        is_active:  !!v.is_active,
    };
}

interface Props {
    /** Present = edit, absent = create. */
    account?: EmailAccount;
    onSaved?: () => void;
}

export function EmailAccountForm({ account, onSaved }: Props) {
    const isEdit = !!account;
    const formRef = useRef<DynamicFormHandle>(null);
    const dialog = useDialog();
    const [isSubmitting, setSubmitting] = useState(false);

    const handleSubmit = async (values: Record<string, any>) => {
        setSubmitting(true);
        try {
            await saveAccount(isEdit, buildPayload(values, isEdit, account?.email_account_id));
            onSaved?.();
        } catch (e) {
            await dialog.error(e, isEdit ? "Could not save changes" : "Could not create account");        } finally {
            setSubmitting(false);
        }
    };

    return (
        <DynamicForm
            key={account?.email_account_id ?? "new"}
            ref={formRef}
            schema={buildSchema(isEdit)}
            initialData={account}
            mode={isEdit ? "view" : "create"}
            onSubmit={handleSubmit}
            isSubmitting={isSubmitting}
        />
    );
}