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

const KIND_ORDER: Record<string, number> = {
  drawing: 0,
  main: 1,
  payment_plan: 2,
  other: 3,
};

export const sortClientDocuments = <T extends { clientDocumentKind?: string | null; created_at?: string | Date }>(
  documents: T[],
): T[] =>
  [...documents].sort((a, b) => {
    const kindA = KIND_ORDER[a.clientDocumentKind || "main"] ?? 9;
    const kindB = KIND_ORDER[b.clientDocumentKind || "main"] ?? 9;
    if (kindA !== kindB) return kindA - kindB;
    return (
      new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime()
    );
  });

export type ClientContractProjectGroup = {
  projectId: string;
  projectName: string;
  documents: any[];
  latestDate: string;
  editId: string;
};

export const groupClientContractsByProject = (
  contracts: any[],
): ClientContractProjectGroup[] => {
  const groups = new Map<string, ClientContractProjectGroup>();

  for (const contract of contracts) {
    const projectId = contract.projectId || contract.project?.id;
    if (!projectId) continue;

    const existing = groups.get(projectId);
    if (!existing) {
      groups.set(projectId, {
        projectId,
        projectName: contract.project?.siteName || "—",
        documents: [contract],
        latestDate: contract.created_at,
        editId: contract.id,
      });
      continue;
    }

    existing.documents.push(contract);
    if (
      new Date(contract.created_at).getTime() >
      new Date(existing.latestDate).getTime()
    ) {
      existing.latestDate = contract.created_at;
    }
  }

  return Array.from(groups.values())
    .map((group) => ({
      ...group,
      documents: sortClientDocuments(group.documents),
    }))
    .sort(
      (a, b) =>
        new Date(b.latestDate).getTime() - new Date(a.latestDate).getTime(),
    );
};
