import { errorToaster } from "./alert-service";

const sanitizePdfFileName = (raw: string) => {
  const cleaned = raw
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001F]+/g, "_")
    .replace(/\s+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");
  const base = cleaned || "document";
  return base.toLowerCase().endsWith(".pdf") ? base : `${base}.pdf`;
};

export const downloadPdfFromUrl = async (url: string, fileName: string) => {
  if (!url) {
    errorToaster("PDF file not found");
    return false;
  }

  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error("Failed to download PDF");
    }

    const blob = await response.blob();
    const pdfBlob =
      blob.type === "application/pdf"
        ? blob
        : new Blob([blob], { type: "application/pdf" });
    const objectUrl = window.URL.createObjectURL(pdfBlob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.setAttribute("download", sanitizePdfFileName(fileName));
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(objectUrl);
    return true;
  } catch {
    errorToaster("Failed to download PDF");
    return false;
  }
};
