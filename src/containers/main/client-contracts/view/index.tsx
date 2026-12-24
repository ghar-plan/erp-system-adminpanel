import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Download, FileText, Pencil } from "lucide-react";
import { IoArrowBackOutline } from "react-icons/io5";
import useClientContracts from "../useHooks";
import { Can } from "@/components/auth/Can";
import { usePermissions } from "@/hooks/usePermissions";
import { PERMISSIONS } from "@/utils/helpers/permissions/permission-constants";
import { getFilePathWithBackendUrl } from "@/utils/helpers/common/http-methods";
import { downloadPdfFromUrl } from "@/utils/helpers/common/download-pdf";
import { siteRoutes } from "@/utils/helpers/enums/routes.enum";
import {
  resolveClientDocumentLabel,
  sortClientDocuments,
} from "../document-kind";

export default function ClientContractView() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();
  const { getAllClientContracts } = useClientContracts();
  const canUpdate = hasPermission(PERMISSIONS.CONTRACTS_UPDATE);
  const [documents, setDocuments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const loadDocuments = async () => {
    if (!id) return;
    setLoading(true);
    const all = await getAllClientContracts();
    const projectDocs = (all || []).filter(
      (contract: any) => (contract.projectId || contract.project?.id) === id,
    );
    setDocuments(sortClientDocuments(projectDocs));
    setLoading(false);
  };

  useEffect(() => {
    loadDocuments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const projectName = documents[0]?.project?.siteName || "Client Contract";
  const editId = documents[0]?.id;
  const latestDate = useMemo(() => {
    if (!documents.length) return null;
    return documents.reduce((latest, doc) => {
      const current = new Date(doc.created_at).getTime();
      return current > latest ? current : latest;
    }, 0);
  }, [documents]);

  const formatDate = (dateString?: string | Date | null) => {
    if (!dateString) return "—";
    try {
      return new Date(dateString).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch (e) {
      return "—";
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center text-muted-foreground text-sm">
        Loading client contract...
      </div>
    );
  }

  if (!documents.length) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => navigate(siteRoutes.clientContracts)}
          className="w-10 h-10 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary flex items-center justify-center transition-all duration-200 cursor-pointer"
          title="Go Back"
        >
          <IoArrowBackOutline size={20} className="stroke-[2.5]" />
        </button>
        <p className="text-sm text-muted-foreground">
          No client contract documents were found for this project.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(siteRoutes.clientContracts)}
            className="w-10 h-10 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary flex items-center justify-center transition-all duration-200 cursor-pointer"
            title="Go Back"
          >
            <IoArrowBackOutline size={20} className="stroke-[2.5]" />
          </button>
          <div>
            <h1 className="text-2xl text-foreground font-bold">
              Client Contract
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">{projectName}</p>
          </div>
        </div>

        {canUpdate && editId ? (
          <Can permission={PERMISSIONS.CONTRACTS_UPDATE}>
            <Link
              to={siteRoutes.clientContractsEdit.replace(":id", editId)}
              className="flex h-10 px-5 items-center justify-center gap-2 rounded-md bg-primary hover:opacity-95 font-semibold text-white text-sm transition-all cursor-pointer shadow-sm"
            >
              <Pencil size={16} />
              Edit Contract
            </Link>
          </Can>
        ) : null}
      </div>

      <div className="bg-card border border-border-main rounded-xl shadow-xs p-6 space-y-5 animate-slide-up">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Project
            </p>
            <p className="text-sm font-semibold text-foreground mt-1">
              {projectName}
            </p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Last Updated
            </p>
            <p className="text-sm font-semibold text-foreground mt-1">
              {formatDate(latestDate ? new Date(latestDate) : null)}
            </p>
          </div>
        </div>

        <div className="pt-2 border-t border-border-main/60 space-y-3">
          <div>
            <p className="text-sm font-semibold text-foreground">
              Uploaded Documents
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              All documents uploaded against this project.
            </p>
          </div>

          {documents.map((contract) => {
            const pdfUrl = contract.media?.url
              ? getFilePathWithBackendUrl(contract.media.url)
              : "";
            return (
              <div
                key={contract.id}
                className="p-4 rounded-xl border border-border-main bg-panel-bg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <FileText size={18} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">
                      {resolveClientDocumentLabel(contract)}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Added {formatDate(contract.created_at)}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {pdfUrl ? (
                    <button
                      type="button"
                      disabled={downloadingId === contract.id}
                      onClick={async () => {
                        setDownloadingId(contract.id);
                        await downloadPdfFromUrl(
                          pdfUrl,
                          `${projectName}_${resolveClientDocumentLabel(contract)}`,
                        );
                        setDownloadingId(null);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-md bg-primary text-white text-sm font-semibold hover:opacity-95 shrink-0 disabled:opacity-60 cursor-pointer"
                    >
                      <Download size={15} />
                      {downloadingId === contract.id
                        ? "Downloading..."
                        : "Download PDF"}
                    </button>
                  ) : (
                    <span className="text-sm text-muted-foreground">No file</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
