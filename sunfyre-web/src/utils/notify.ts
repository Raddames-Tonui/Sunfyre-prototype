import { toast } from "sonner";
import type { AxiosError } from "axios";

export const notify = {
  success(message: string, description?: string) {
    toast.success(message, { description });
  },
  error(message: string, description?: string) {
    toast.error(message, { description });
  },
  info(message: string, description?: string) {
    toast.info(message, { description });
  },
  warning(message: string, description?: string) {
    toast.warning(message, { description });
  },
  loading(message: string) {
    return toast.loading(message);
  },
  dismiss(id?: string | number) {
    toast.dismiss(id);
  },
};


export function extractErrorMessage(error: unknown, fallback = "Something went wrong. Please try again."): string {
  const err = error as AxiosError<{ message?: string; errors?: Array<{ field: string; message: string }> }>;

  if (err?.response?.data?.message) return err.response.data.message;
  if (err?.response?.data?.errors?.length) return err.response.data.errors[0].message;
  if ((error as { code?: string })?.code === "ERR_NETWORK") {
    return "Network error. Please check your connection and try again.";
  }
  return fallback;
}

export function notifyApiError(error: unknown, fallback?: string) {
  notify.error("Request failed", extractErrorMessage(error, fallback));
}
