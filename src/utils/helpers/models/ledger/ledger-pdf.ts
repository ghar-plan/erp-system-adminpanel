import axios from "@/utils/helpers/common/axios.config";
import { store } from "@/store";
import { errorToaster, successToaster } from "@/utils/helpers/common/alert-service";

export interface LedgerPdfRequest {
  endpoint: string;
  params: Record<string, any>;
  fileName: string;
  shareTitle: string;
  shareText: string;
}

const fetchLedgerPdfBlob = async (
  endpoint: string,
  params: Record<string, any>,
): Promise<Blob | null> => {
  try {
    const token = store.getState().sharedReducer.token;
    const response = await axios.get(endpoint, {
      params,
      headers: { Authorization: `Bearer ${token}` },
      responseType: "blob",
    });

    const contentType = String(response.headers?.["content-type"] || "");
    if (contentType.includes("application/json")) {
      const text = await (response.data as Blob).text();
      const json = JSON.parse(text);
      const message = Array.isArray(json?.message)
        ? json.message.join(", ")
        : json?.message;
      errorToaster(message || "Failed to generate ledger PDF");
      return null;
    }

    return new Blob([response.data], { type: "application/pdf" });
  } catch (error: any) {
    const data = error?.response?.data;
    if (data instanceof Blob) {
      try {
        const json = JSON.parse(await data.text());
        const message = Array.isArray(json?.message)
          ? json.message.join(", ")
          : json?.message;
        errorToaster(message || "Failed to generate ledger PDF");
        return null;
      } catch {
        // fall through
      }
    }
    errorToaster(
      error?.response?.data?.message || "Failed to generate ledger PDF",
    );
    return null;
  }
};

const triggerBlobDownload = (blob: Blob, fileName: string) => {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", fileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
};

export const sanitizePdfFileName = (raw: string): string =>
  raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "") || "Ledger";

export const downloadLedgerPdf = async (
  req: Omit<LedgerPdfRequest, "shareTitle" | "shareText">,
): Promise<boolean> => {
  const blob = await fetchLedgerPdfBlob(req.endpoint, req.params);
  if (!blob) return false;
  triggerBlobDownload(blob, req.fileName);
  return true;
};

export const shareLedgerPdf = async (
  req: LedgerPdfRequest,
): Promise<boolean> => {
  const blob = await fetchLedgerPdfBlob(req.endpoint, req.params);
  if (!blob) return false;

  const file = new File([blob], req.fileName, { type: "application/pdf" });
  const nav = navigator as Navigator & {
    canShare?: (data: ShareData) => boolean;
  };

  if (typeof nav.share === "function" && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({
        title: req.shareTitle,
        text: req.shareText,
        files: [file],
      });
      return true;
    } catch (err: any) {
      if (err?.name === "AbortError") return false;
    }
  }

  // Fallback for desktop browsers that do not support sharing files via Web Share API:
  // download the PDF and open WhatsApp Web with the statement summary pre-filled.
  triggerBlobDownload(blob, req.fileName);
  successToaster("PDF downloaded. Attach it in WhatsApp or email to share.");
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(req.shareText)}`;
  window.open(whatsappUrl, "_blank", "noopener,noreferrer");
  return true;
};
