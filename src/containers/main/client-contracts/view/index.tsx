import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Building2,
  Calendar,
  Download,
  FileText,
  MapPin,
  Pencil,
  Phone,
  UserRound,
} from "lucide-react";
import { IoArrowBackOutline } from "react-icons/io5";
import useClientContracts from "../useHooks";
import useProjects from "../../projects/useHooks";
import { Can } from "@/components/auth/Can";
import { usePermissions } from "@/hooks/usePermissions";
import { PERMISSIONS } from "@/utils/helpers/permissions/permission-constants";
import { getFilePathWithBackendUrl } from "@/utils/helpers/common/http-methods";
import { downloadPdfFromUrl } from "@/utils/helpers/common/download-pdf";
import { siteRoutes } from "@/utils/helpers/enums/routes.enum";
import { Project } from "@/utils/helpers/models/projects/project.dto";
import {
  resolveClientDocumentLabel,
  sortClientDocuments,
} from "../document-kind";

function InfoField({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value?: string | null;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="p-2.5 rounded-lg bg-primary/10 text-primary shrink-0">
        {icon}
      </div>
      <div className="min-w-0">
        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground block">
          {label}
        </span>
        <span className="text-sm font-semibold text-foreground mt-0.5 block break-words">
          {value || "--"}
        </span>
      </div>
    </div>
  );
}

export default function ClientContractView() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();
  const { getAllClientContracts } = useClientContracts();
  const { getProjectById } = useProjects();
  const canUpdate = hasPermission(PERMISSIONS.CONTRACTS_UPDATE);
  const [documents, setDocuments] = useState<any[]>([]);
  const [project, setProject] = useState<Project | null>(null);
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
    await getProjectById(id, setProject);
    setLoading(false);
  };

  useEffect(() => {
    loadDocuments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const projectName =
    project?.siteName || documents[0]?.project?.siteName || "Client Contract";
  const editId = documents[0]?.id;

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

  const formatStartDate = (dateString?: string | Date | null) => {
    if (!dateString) return "--";
    try {
      return new Date(dateString).toLocaleDateString("en-US", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      });
    } catch (e) {
      return "--";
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

      <div className="bg-card border border-border-main rounded-xl shadow-xs p-6 space-y-6 animate-slide-up">
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-foreground">
            Project Information
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <InfoField
              icon={<Building2 size={20} />}
              label="Site Name"
              value={project?.siteName || documents[0]?.project?.siteName}
            />
            <InfoField
              icon={<UserRound size={20} />}
              label="Client Name"
              value={project?.client?.fullName}
            />
            <InfoField
              icon={<Phone size={20} />}
              label="Client Mobile Number"
              value={project?.client?.phone}
            />
            <InfoField
              icon={<MapPin size={20} />}
              label="Region / City"
              value={project?.region || documents[0]?.project?.region}
            />
            <InfoField
              icon={<MapPin size={20} />}
              label="Subregion"
              value={project?.subregion || documents[0]?.project?.subregion}
            />
            <InfoField
              icon={<Calendar size={20} />}
              label="Start Date"
              value={formatStartDate(
                project?.startDate || documents[0]?.project?.startDate,
              )}
            />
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
