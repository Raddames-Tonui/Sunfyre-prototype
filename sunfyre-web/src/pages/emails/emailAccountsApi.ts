import axiosClient from "@utils/axiosClient.ts";

export interface EmailAccount {
    email_account_id: number;
    account_name: string;
    email_address: string;
    display_name: string | null;
    reply_to_address: string | null;
    provider_code: string;
    smtp_host: string;
    smtp_port: number;
    security_mode: "NONE" | "SSL_TLS" | "STARTTLS";
    smtp_username: string | null;
    product_id: number | null;
    daily_send_limit: number | null;
    rate_limit_per_minute: number | null;
    signature_html: string | null;
    notes: string | null;
    is_default: boolean;
    is_shared: boolean;
    is_active: boolean;
}

export type EmailAccountRow = EmailAccount & {
    is_verified: boolean;
    last_used_at: string | null;
    last_error_message: string | null;
    consecutive_failures: number;
    disabled_due_to_failures: boolean;
    date_created: string;
};

const URL = "/admin/email/accounts";

/** POST creates, PUT updates. Rejects with the axios error, so the envelope is in err.response.data. */
export async function saveAccount(isEdit: boolean, body: unknown) {
    const res = isEdit ? await axiosClient.put(URL, body) : await axiosClient.post(URL, body);
    return res.data;
}