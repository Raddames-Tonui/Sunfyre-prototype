/* eslint-disable @typescript-eslint/no-explicit-any */
import {useEffect, useRef, useState} from "react";
import type { FieldNode } from "@components/dynamic-form/utils/types.ts";

interface ImageFieldProps {
    field: FieldNode;
    value: any; //  File | { media_id: string; url?: string } | null
    onChange: (id: string, val: any) => void;
    hasError: boolean;
    readOnly?: boolean;
}

type UploadStatus = "idle" | "uploading" | "done" | "error";

export function ImageField({ field, value, onChange, hasError, readOnly }: ImageFieldProps) {
    const inputRef = useRef<HTMLInputElement>(null);
    const [uploadStatus, setUploadStatus] = useState<UploadStatus>("idle");
    const [uploadProgress, setUploadProgress] = useState(0);
    const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
    const [uploadError, setUploadError] = useState<string | null>(null);

    const props = field.props ?? {};
    const accept = props.accept ?? "image/*";
    const maxSizeMB = props.maxSizeMB ?? 5;
    const maxSizeBytes = maxSizeMB * 1024 * 1024;
    const aspectRatio = props.aspectRatio as string | undefined;
    const showPreview = props.preview !== false;
    const uploadConfig = props.upload as {
        endpoint: string;
        method?: string;
        headers?: Record<string, string>;
        mapResponse?: (res: any) => string;
    } | undefined;

    // Resolve current preview URL
    const previewUrl: string | null =
        localPreviewUrl ??
        (value?.url ?? null) ??
        (value instanceof File ? URL.createObjectURL(value) : null);

    const existingMediaId: string | null = value?.media_id != null
        ? String(value.media_id)
        : null;

    const handleFileSelect = async (file: File) => {
        setUploadError(null);

        // Size check
        if (file.size > maxSizeBytes) {
            setUploadError(`File must be smaller than ${maxSizeMB}MB`);
            return;
        }

        // Local preview
        if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);

        const objectUrl = URL.createObjectURL(file);
        setLocalPreviewUrl(objectUrl);

        // If no upload config — just pass the File object (deferred mode)
        if (!uploadConfig) {
            onChange(field.id, file);
            return;
        }

        // Immediate upload mode
        setUploadStatus("uploading");
        setUploadProgress(0);

        try {
            const formData = new FormData();
            formData.append("file", file);

            const xhr = new XMLHttpRequest();
            xhr.open(uploadConfig.method ?? "POST", uploadConfig.endpoint);

            // Custom headers
            if (uploadConfig.headers) {
                Object.entries(uploadConfig.headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
            }

            xhr.upload.onprogress = (e) => {
                if (e.lengthComputable) {
                    setUploadProgress(Math.round((e.loaded / e.total) * 100));
                }
            };

            xhr.onload = () => {
                if (xhr.status >= 200 && xhr.status < 300) {
                    try {
                        const response = JSON.parse(xhr.responseText);
                        const mediaId = uploadConfig.mapResponse
                            ? uploadConfig.mapResponse(response)
                            : response.media_id ?? response.id ?? response;

                        setUploadStatus("done");
                        onChange(field.id, { media_id: mediaId, url: objectUrl });
                    } catch {
                        setUploadStatus("error");
                        setUploadError("Failed to parse upload response");
                    }
                } else {
                    setUploadStatus("error");
                    setUploadError(`Upload failed: ${xhr.statusText}`);
                }
            };

            xhr.onerror = () => {
                setUploadStatus("error");
                setUploadError("Network error during upload");
            };

            xhr.send(formData);
        } catch (err: any) {
            setUploadStatus("error");
            setUploadError(err?.message ?? "Upload failed");
        }
    };

    useEffect(() => {
        return () => {
            if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
        };
    }, [localPreviewUrl]);

    const handleRemove = () => {
        if (readOnly) return;
        setLocalPreviewUrl(null);
        setUploadStatus("idle");
        setUploadProgress(0);
        setUploadError(null);
        onChange(field.id, null);
        if (inputRef.current) inputRef.current.value = "";
    };

    const isDisabled = field.disabled || readOnly;

    const containerStyle: React.CSSProperties = aspectRatio
        ? { aspectRatio: aspectRatio.replace(":", "/") }
        : {};

    return (
        <div
            className={[
                "ndt-df-image-field",
                hasError ? "ndt-df-input--error" : "",
                isDisabled ? "ndt-df-image-field--disabled" : "",
            ]
                .filter(Boolean)
                .join(" ")}
        >
            {/* Preview area */}
            {showPreview && (
                <div className="ndt-df-image-preview" style={containerStyle}>
                    {previewUrl ? (
                        <>
                            <img
                                src={previewUrl}
                                crossOrigin="anonymous"
                                alt={field.label ?? "Preview"}
                                className="ndt-df-image-preview-img"
                            />
                            {/* Upload progress overlay */}
                            {uploadStatus === "uploading" && (
                                <div className="ndt-df-image-progress-overlay">
                                    <div className="ndt-df-image-progress-bar">
                                        <div
                                            className="ndt-df-image-progress-fill"
                                            style={{ width: `${uploadProgress}%` }}
                                        />
                                    </div>
                                    <span className="ndt-df-image-progress-text">{uploadProgress}%</span>
                                </div>
                            )}
                            {/* Remove button */}
                            {!isDisabled && (
                                <button
                                    type="button"
                                    className="ndt-df-image-remove-btn"
                                    onClick={handleRemove}
                                    title="Remove image"
                                >
                                    ×
                                </button>
                            )}
                            {/* Done badge */}
                            {uploadStatus === "done" && (
                                <span className="ndt-df-image-status ndt-df-image-status--done">✓</span>
                            )}
                        </>
                    ) : (
                        <div
                            className="ndt-df-image-placeholder"
                            onClick={() => !isDisabled && inputRef.current?.click()}
                            style={{ cursor: isDisabled ? "default" : "pointer" }}
                        >
                            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                                <rect x="3" y="3" width="18" height="18" rx="2" />
                                <circle cx="8.5" cy="8.5" r="1.5" />
                                <polyline points="21,15 16,10 5,21" />
                            </svg>
                            {!isDisabled && <span>Click to upload</span>}
                        </div>
                    )}
                </div>
            )}

            {/* Controls row */}
            {!isDisabled && (
                <div className="ndt-df-image-controls">
                    <button
                        type="button"
                        className="ndt-df-image-upload-btn"
                        onClick={() => inputRef.current?.click()}
                        disabled={uploadStatus === "uploading"}
                    >
                        {previewUrl ? "Replace" : "Upload"}
                    </button>
                    {existingMediaId && (
                        <span style={{display: "none"}} className="ndt-df-image-media-id" title={existingMediaId}>
                            ID: {existingMediaId.slice(0, 8)}…
                        </span>
                    )}
                </div>
            )}

            {/* Error message */}
            {uploadError && (
                <p className="ndt-df-image-error">{uploadError}</p>
            )}

            {/* Hidden file input */}
            <input
                ref={inputRef}
                type="file"
                accept={accept}
                style={{ display: "none" }}
                onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleFileSelect(file);
                }}
                disabled={isDisabled}
            />
        </div>
    );
}
