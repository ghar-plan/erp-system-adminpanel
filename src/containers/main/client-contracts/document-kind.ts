export type ClientDocumentKind =
  | "drawing"
  | "main"
  | "payment_plan"
  | "other";

export const CLIENT_DOCUMENT_KIND_LABEL: Record<ClientDocumentKind, string> = {
  drawing: "Drawing PDF",
  main: "Main Contract",
  payment_plan: "Payment Plan",
  other: "Other Document",
};

export const resolveClientDocumentLabel = (contract: {
  clientDocumentKind?: string | null;
  description?: string | null;
}): string => {
  const kind = (contract.clientDocumentKind || "main") as ClientDocumentKind;
  if (kind === "other" && contract.description?.trim()) {
    return contract.description.trim();
  }
  return CLIENT_DOCUMENT_KIND_LABEL[kind] || "Client Contract";
};

export const MAX_CLIENT_CONTRACT_PDF_BYTES = 100 * 1024 * 1024;
