import React, { useCallback, useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import axiosClient from "@/utils/axiosClient";
import { notify, extractErrorMessage } from "@/utils/notify";
import Modal from "@/components/modal/Modal";       
import "@/css/emailAccounts.css";                    

export const Route = createFileRoute("/_protected/email-accounts")({ component: EmailAccountsPage });

/* ---------- types ---------- */

type Preset = {
    provider_code: string;
    provider_name: string;
    icon_url?: string | null;
    help_url?: string | null;
    default_smtp_host?: string | null;
    default_smtp_port?: number | null;
    default_security_mode?: "NONE" | "SSL_TLS" | "STARTTLS" | null;
    default_auth_type: "BASIC" | "OAUTH2";
    requires_app_password: boolean;
    supports_oauth2: boolean;
};

type Account = {
    email_account_id: number;
    account_name: string;
    email_address: string;
    display_name?: string | null;
    reply_to_address?: string | null;
    provider_code: string;
    smtp_host: string;
    smtp_port: number;
    security_mode: "NONE" | "SSL_TLS" | "STARTTLS";
    smtp_username?: string | null;
    has_password?: boolean;
    is_default: boolean;
    is_shared: boolean;
    is_active: boolean;
    is_verified: boolean;
    consecutive_failures?: number;
    disabled_due_to_failures?: boolean;
    last_error_message?: string | null;
};

type FormState = {
    provider_code: string;
    account_name: string;
    display_name: string;
    email_address: string;
    reply_to_address: string;
    smtp_host: string;
    smtp_port: string;
    security_mode: "NONE" | "SSL_TLS" | "STARTTLS";
    smtp_username: string;
    smtp_password: string;
    is_default: boolean;
    is_shared: boolean;
};

const EMPTY_FORM: FormState = {
    provider_code: "CUSTOM_SMTP",
    account_name: "",
    display_name: "",
    email_address: "",
    reply_to_address: "",
    smtp_host: "",
    smtp_port: "587",
    security_mode: "STARTTLS",
    smtp_username: "",
    smtp_password: "",
    is_default: false,
    is_shared: true,
};

const SECURITY_LABELS: Record<FormState["security_mode"], string> = {
    NONE: "None",
    SSL_TLS: "SSL/TLS",
    STARTTLS: "STARTTLS",
};

function toRows<T>(payload: unknown): T[] {
    if (Array.isArray(payload)) return payload as T[];
    const p = payload as { items?: T[]; rows?: T[] } | null | undefined;
    return p?.items ?? p?.rows ?? [];
}

function presetDetails(p: Preset): string {
    if (!p.default_smtp_host) return "Enter your own server settings.";
    const base = `Send through ${p.default_smtp_host}.`;
    return p.requires_app_password ? `${base} Needs an app password.` : base;
}

/* ---------- page ---------- */

function EmailAccountsPage() {
    const [accounts, setAccounts] = useState<Account[]>([]);
    const [presets, setPresets] = useState<Preset[]>([]);
    const [loading, setLoading] = useState(true);
    const [wizardOpen, setWizardOpen] = useState(false);
    const [editing, setEditing] = useState<Account | null>(null);

    const load = useCallback(async () => {
        try {
            const [acc, pre] = await Promise.all([
                axiosClient.get<{ data: unknown }>("/admin/email/accounts"),
                axiosClient.get<{ data: unknown }>("/admin/email/provider-presets"),
            ]);
            setAccounts(toRows<Account>(acc.data.data));
            setPresets(toRows<Preset>(pre.data.data));
        } catch (err) {
            notify.error(extractErrorMessage(err, "Could not load email accounts."));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { void load(); }, [load]);

    const openNew = () => { setEditing(null); setWizardOpen(true); };
    const openEdit = (a: Account) => { setEditing(a); setWizardOpen(true); };

    const remove = async (a: Account) => {
        if (!window.confirm(`Delete "${a.account_name}"? Emails will stop sending from this account.`)) return;
        try {
            await axiosClient.delete("/admin/email/accounts", { data: { email_account_id: a.email_account_id } });
            notify.success("Email account deleted");
            await load();
        } catch (err) {
            notify.error(extractErrorMessage(err, "Could not delete the account."));
        }
    };

    return (
        <div className="page">
            <Link to="/settings" className="auth-back-link">Back to settings</Link>
            <h1>Email accounts</h1>
            <p className="text-muted">
                Mailboxes the platform sends from: password resets, one-time codes, alerts and notifications.
            </p>

            <div className="ea-toolbar">
                <span className="text-muted">{accounts.length} account{accounts.length === 1 ? "" : "s"}</span>
                <button type="button" className="btn-primary" onClick={openNew}>New email account</button>
            </div>

            <div className="product-card ea-table-wrap">
                {loading ? (
                    <p className="text-muted">Loading...</p>
                ) : accounts.length === 0 ? (
                    <p className="text-muted">No email accounts yet. Choose New email account to add your first mailbox.</p>
                ) : (
                    <table className="ea-table">
                        <thead>
                            <tr>
                                <th>Name</th>
                                <th>From address</th>
                                <th>Server</th>
                                <th>Status</th>
                                <th />
                            </tr>
                        </thead>
                        <tbody>
                            {accounts.map((a) => (
                                <tr key={a.email_account_id}>
                                    <td>
                                        <strong>{a.account_name}</strong>
                                        {a.is_default && <> <span className="ea-badge muted">Default</span></>}
                                    </td>
                                    <td>{a.email_address}</td>
                                    <td>{a.smtp_host}:{a.smtp_port}</td>
                                    <td><StatusBadges account={a} /></td>
                                    <td className="ea-actions">
                                        <button type="button" className="btn-outline" onClick={() => openEdit(a)}>Edit</button>
                                        <button type="button" className="btn-outline" onClick={() => void remove(a)}>Delete</button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            <SetupWizard
                isOpen={wizardOpen}
                editing={editing}
                presets={presets}
                onClose={() => setWizardOpen(false)}
                onSaved={() => void load()}
            />
        </div>
    );
}

function StatusBadges({ account: a }: { account: Account }) {
    if (!a.is_active) return <span className="ea-badge muted">Inactive</span>;
    if (a.disabled_due_to_failures) {
        return (
            <span className="ea-badge bad" title={a.last_error_message ?? undefined}>
                Disabled after {a.consecutive_failures ?? 0} failures
            </span>
        );
    }
    return a.is_verified
        ? <span className="ea-badge ok">Verified</span>
        : <span className="ea-badge warn" title={a.last_error_message ?? "No successful test email yet"}>Not verified</span>;
}

/* ---------- wizard ---------- */

type Step = "welcome" | "type" | "smtp" | "test";

type SetupWizardProps = {
    isOpen: boolean;
    editing: Account | null;
    presets: Preset[];
    onClose: () => void;
    onSaved: () => void;
};

function SetupWizard({ isOpen, editing, presets, onClose, onSaved }: SetupWizardProps) {
    const [step, setStep] = useState<Step>("welcome");
    const [form, setForm] = useState<FormState>(EMPTY_FORM);
    const [selected, setSelected] = useState<string>("CUSTOM_SMTP");
    const [touched, setTouched] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [savedId, setSavedId] = useState<number | null>(null);
    const [testTo, setTestTo] = useState("");
    const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);

    // Reset every time the modal opens
    useEffect(() => {
        if (!isOpen) return;
        setError(null); setBusy(false); setTouched(false); setTestResult(null);
        if (editing) {
            setForm({
                provider_code: editing.provider_code,
                account_name: editing.account_name,
                display_name: editing.display_name ?? "",
                email_address: editing.email_address,
                reply_to_address: editing.reply_to_address ?? "",
                smtp_host: editing.smtp_host,
                smtp_port: String(editing.smtp_port),
                security_mode: editing.security_mode,
                smtp_username: editing.smtp_username ?? "",
                smtp_password: "",
                is_default: editing.is_default,
                is_shared: editing.is_shared,
            });
            setSelected(editing.provider_code);
            setSavedId(editing.email_account_id);
            setTestTo(editing.email_address);
            setStep("smtp");
        } else {
            setForm(EMPTY_FORM);
            setSelected("CUSTOM_SMTP");
            setSavedId(null);
            setTestTo("");
            setStep("welcome");
        }
    }, [isOpen, editing]);

    const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
        setForm((f) => ({ ...f, [key]: value }));

    const selectedPreset = presets.find((p) => p.provider_code === selected) ?? null;

    const applyPreset = (p: Preset | null) => {
        if (!p) return;
        setForm((f) => ({
            ...f,
            provider_code: p.provider_code,
            smtp_host: p.default_smtp_host ?? f.smtp_host,
            smtp_port: String(p.default_smtp_port ?? (f.smtp_port || "587")),
            security_mode: p.default_security_mode ?? f.security_mode,
        }));
    };

    const goNextFromType = () => {
        if (!editing) applyPreset(selectedPreset);
        setStep("smtp");
    };

    const problems = (): Partial<Record<keyof FormState, string>> => {
        const out: Partial<Record<keyof FormState, string>> = {};
        if (!form.account_name.trim()) out.account_name = "Enter a name for this account.";
        if (!form.email_address.includes("@")) out.email_address = "Enter a valid email address.";
        if (!form.smtp_host.trim()) out.smtp_host = "Enter the server address.";
        const port = Number(form.smtp_port);
        if (!Number.isInteger(port) || port < 1 || port > 65535) out.smtp_port = "Port must be between 1 and 65535.";
        if (!form.smtp_username.trim()) out.smtp_username = "Enter the user name.";
        if (!editing && !form.smtp_password) out.smtp_password = "Enter the password.";
        return out;
    };

    const save = async () => {
        setTouched(true);
        const found = problems();
        if (Object.keys(found).length > 0) { setError("Fill in the required fields."); return; }
        setError(null); setBusy(true);

        const payload: Record<string, unknown> = {
            provider_code: form.provider_code,
            account_name: form.account_name.trim(),
            display_name: form.display_name.trim() || null,
            email_address: form.email_address.trim(),
            reply_to_address: form.reply_to_address.trim() || null,
            smtp_host: form.smtp_host.trim(),
            smtp_port: Number(form.smtp_port),
            security_mode: form.security_mode,
            smtp_username: form.smtp_username.trim(),
            is_default: form.is_default,
            is_shared: form.is_shared,
        };
        // A blank password means "keep the current one"
        if (form.smtp_password) payload.smtp_password = form.smtp_password;

        try {
            if (editing) {
                await axiosClient.put("/admin/email/accounts", { ...payload, email_account_id: editing.email_account_id });
                setSavedId(editing.email_account_id);
            } else {
                const { data } = await axiosClient.post<{ data: { email_account_id: number } }>("/admin/email/accounts", payload);
                setSavedId(data.data.email_account_id);
            }
            notify.success(editing ? "Email account updated" : "Email account created");
            setTestTo((t) => t || form.email_address.trim());
            setForm((f) => ({ ...f, smtp_password: "" }));
            onSaved();
            setStep("test");
        } catch (err) {
            setError(extractErrorMessage(err, "Could not save the email account."));
        } finally {
            setBusy(false);
        }
    };

    const sendTest = async () => {
        if (savedId == null) return;
        if (!testTo.includes("@")) { setTestResult({ ok: false, text: "Enter an email address to send the test to." }); return; }
        setBusy(true); setTestResult(null);
        try {
            await axiosClient.post("/admin/email/accounts/test", { email_account_id: savedId, to_address: testTo.trim() });
            setTestResult({ ok: true, text: `Test email sent to ${testTo.trim()}. Check the inbox to confirm it arrived.` });
            onSaved();   // refresh the Verified badge
        } catch (err) {
            setTestResult({ ok: false, text: extractErrorMessage(err, "The test email failed. Check the server settings and password.") });
            onSaved();
        } finally {
            setBusy(false);
        }
    };

    /* ----- body per step ----- */

    const fieldError = (key: keyof FormState) => (touched ? problems()[key] : undefined);

    let title = "Set up email";
    let body: React.ReactNode;
    let footer: React.ReactNode;

    const cancelBtn = <button type="button" className="dlg-btn ghost" onClick={onClose}>Cancel</button>;

    if (step === "welcome") {
        body = (
            <div className="ea-copy">
                <h4>Welcome to email setup</h4>
                <p>Connect a mailbox so the platform can send password resets, one-time codes and alerts without anyone opening an email app.</p>
                <h4>Privacy notice</h4>
                <p>By adding an email account you acknowledge that the email provider might be able to access the messages the platform sends through it.</p>
                <h4>Let's go</h4>
                <p>Choose Next to get started.</p>
            </div>
        );
        footer = (
            <>
                {cancelBtn}
                <button type="button" className="dlg-btn ghost" disabled>Back</button>
                <button type="button" className="dlg-btn primary" onClick={() => setStep("type")}>Next</button>
            </>
        );
    } else if (step === "type") {
        body = (
            <>
                <p>Use caution when adding email accounts. Depending on your setup, accounts can be available to all users.</p>
                <p>Specify the type of email account to add</p>
                <div className="ea-type-list" role="group" aria-label="Account type">
                    <div className="ea-type-head"><span /><span>Account type</span><span>Details</span></div>
                    {presets.map((p) => (
                        <button
                            key={p.provider_code}
                            type="button"
                            className="ea-type-row"
                            aria-pressed={selected === p.provider_code}
                            onClick={() => setSelected(p.provider_code)}
                            onDoubleClick={() => { setSelected(p.provider_code); applyPreset(p); setStep("smtp"); }}
                        >
                            {p.icon_url
                                ? <img className="ea-type-icon" src={p.icon_url} alt="" />
                                : <span className="ea-type-mark" aria-hidden="true">{p.provider_name.charAt(0)}</span>}
                            <span>{p.provider_name}</span>
                            <span className="text-muted">{presetDetails(p)}</span>
                        </button>
                    ))}
                    {presets.length === 0 && <p className="text-muted" style={{ padding: "0.75rem" }}>No account types are available.</p>}
                </div>
            </>
        );
        footer = (
            <>
                {cancelBtn}
                <button type="button" className="dlg-btn ghost" onClick={() => setStep("welcome")}>Back</button>
                <button type="button" className="dlg-btn primary" onClick={goNextFromType}>Next</button>
            </>
        );
    } else if (step === "smtp") {
        title = editing ? "Edit SMTP account" : "Set up SMTP account";
        const showPresetNote = selectedPreset?.default_auth_type === "OAUTH2";
        body = (
            <form className="ea-form" noValidate onSubmit={(e) => { e.preventDefault(); void save(); }}>
                <Row label="Account name" required error={fieldError("account_name")}>
                    <input type="text" value={form.account_name} autoFocus
                           className={fieldError("account_name") ? "ea-invalid" : ""}
                           onChange={(e) => set("account_name", e.target.value)} />
                </Row>
                <Row label="Sender name">
                    <input type="text" value={form.display_name} onChange={(e) => set("display_name", e.target.value)} />
                </Row>
                <Row label="Email address" required error={fieldError("email_address")}>
                    <input type="email" value={form.email_address}
                           className={fieldError("email_address") ? "ea-invalid" : ""}
                           onChange={(e) => set("email_address", e.target.value)} />
                </Row>
                <Row label="Reply-to address">
                    <input type="email" value={form.reply_to_address} onChange={(e) => set("reply_to_address", e.target.value)} />
                </Row>
                <Row label="Server address" required error={fieldError("smtp_host")}>
                    <input type="text" value={form.smtp_host}
                           className={fieldError("smtp_host") ? "ea-invalid" : ""}
                           onChange={(e) => set("smtp_host", e.target.value)} />
                </Row>
                <Row label="Server port" required error={fieldError("smtp_port")}>
                    <input type="number" min={1} max={65535} value={form.smtp_port}
                           className={fieldError("smtp_port") ? "ea-invalid" : ""}
                           onChange={(e) => set("smtp_port", e.target.value)} />
                </Row>
                <Row label="Secure connection">
                    <select value={form.security_mode}
                            onChange={(e) => set("security_mode", e.target.value as FormState["security_mode"])}>
                        {(Object.keys(SECURITY_LABELS) as FormState["security_mode"][]).map((k) => (
                            <option key={k} value={k}>{SECURITY_LABELS[k]}</option>
                        ))}
                    </select>
                </Row>
                <Row label="User name" required error={fieldError("smtp_username")}>
                    <input type="text" value={form.smtp_username} autoComplete="off"
                           className={fieldError("smtp_username") ? "ea-invalid" : ""}
                           onChange={(e) => set("smtp_username", e.target.value)} />
                </Row>
                <Row label="Password" required={!editing} error={fieldError("smtp_password")}>
                    <input type="password" value={form.smtp_password} autoComplete="new-password"
                           placeholder={editing ? "Leave blank to keep current" : ""}
                           className={fieldError("smtp_password") ? "ea-invalid" : ""}
                           onChange={(e) => set("smtp_password", e.target.value)} />
                    {selectedPreset?.requires_app_password && (
                        <span className="ea-hint">
                            {selectedPreset.provider_name} needs an app password, not your normal password.{" "}
                            {selectedPreset.help_url && (
                                <a href={selectedPreset.help_url} target="_blank" rel="noreferrer">How to create one</a>
                            )}
                        </span>
                    )}
                    {showPresetNote && (
                        <span className="ea-hint">
                            Sign-in with Microsoft is not available yet. Use a mailbox with SMTP AUTH turned on and its password.
                        </span>
                    )}
                </Row>
                <Row label="Available to all users">
                    <input type="checkbox" checked={form.is_shared} onChange={(e) => set("is_shared", e.target.checked)} />
                </Row>
                <Row label="Default account">
                    <input type="checkbox" checked={form.is_default} onChange={(e) => set("is_default", e.target.checked)} />
                </Row>
                {error && <p className="ea-error" role="alert">{error}</p>}
                {/* Lets Enter submit the form */}
                <button type="submit" hidden />
            </form>
        );
        footer = (
            <>
                {cancelBtn}
                {selectedPreset?.default_smtp_host && (
                    <button type="button" className="dlg-btn ghost" onClick={() => applyPreset(selectedPreset)}>
                        Apply {selectedPreset.provider_name} server settings
                    </button>
                )}
                <span className="ea-footer-spacer" />
                {!editing && <button type="button" className="dlg-btn ghost" onClick={() => setStep("type")}>Back</button>}
                <button type="button" className="dlg-btn primary" disabled={busy} onClick={() => void save()}>
                    {busy ? "Saving..." : "Save"}
                </button>
            </>
        );
    } else {
        title = "Send a test email";
        body = (
            <div className="ea-form">
                <p>The account is saved. Send a test message to confirm it works. A successful test marks the account as verified.</p>
                <Row label="Send test to">
                    <input type="email" value={testTo} autoFocus onChange={(e) => setTestTo(e.target.value)} />
                </Row>
                {testResult && (
                    <p className={testResult.ok ? "ea-ok" : "ea-error"} role="status">{testResult.text}</p>
                )}
            </div>
        );
        footer = (
            <>
                <button type="button" className="dlg-btn ghost" onClick={onClose}>Done</button>
                <button type="button" className="dlg-btn primary" disabled={busy} onClick={() => void sendTest()}>
                    {busy ? "Sending..." : "Send test email"}
                </button>
            </>
        );
    }

    return (
        <Modal
            isOpen={isOpen}
            title={title}
            onClose={onClose}
            size="md"
            isResizable
            isResizableSize="midscreen"
            body={
                <>
                    <div className="ea-banner" aria-hidden="true">
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                            <rect x="3" y="5" width="18" height="14" rx="2" />
                            <path d="M3 7l9 6 9-6" />
                        </svg>
                    </div>
                    {body}
                </>
            }
            footer={footer}
        />
    );
}

/* ---------- label ........ input row ---------- */

function Row(props: { label: string; required?: boolean; error?: string; children: React.ReactNode }) {
    return (
        <label className="ea-row">
            <span className="ea-label">
                <span>{props.label}</span>
                <i className="ea-leader" aria-hidden="true" />
                {props.required && <b className="ea-req" aria-hidden="true">*</b>}
            </span>
            <span className="ea-control">
                {props.children}
                {props.error && <span className="ea-hint" style={{ color: "#b3261e" }}>{props.error}</span>}
            </span>
        </label>
    );
}
