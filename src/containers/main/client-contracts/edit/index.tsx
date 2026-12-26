import React, { useEffect, useRef, useState } from "react";
import { Loader2, Save, FileText, Upload, Plus, Trash2 } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import useStore from "@/hooks/useStore";
import useClientContracts from "../useHooks";
import useProjects from "../../projects/useHooks";
import { IoArrowBackOutline } from "react-icons/io5";
import { getFilePathWithBackendUrl } from "@/utils/helpers/common/http-methods";
import { downloadPdfFromUrl } from "@/utils/helpers/common/download-pdf";
import {
  errorToaster,
  successToaster,
} from "@/utils/helpers/common/alert-service";
import { siteRoutes } from "@/utils/helpers/enums/routes.enum";
import { Contracts_APIS } from "@/libs/apis/contracts.api";
import {
  CLIENT_DOCUMENT_KIND_LABEL,
  ClientDocumentKind,
  MAX_CLIENT_CONTRACT_PDF_BYTES,
  resolveClientDocumentLabel,
} from "../document-kind";

type SlotKind = "drawing" | "main" | "payment_plan";

type DocSlot = {
  kind: SlotKind;
  contractId: string | null;
  mediaId: string;
  pdfUrl: string;
  uploading: boolean;
  dirty: boolean;
};

type ExtraDoc = {
  key: string;
  contractId: string | null;
  belongsTo: string;
  mediaId: string;
  pdfUrl: string;
  uploading: boolean;
  dirty: boolean;
  removed?: boolean;
};

const STATIC_KINDS: SlotKind[] = ["drawing", "main", "payment_plan"];

const newExtraKey = () =>
  `extra-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const emptySlot = (kind: SlotKind): DocSlot => ({
  kind,
  contractId: null,
  mediaId: "",
  pdfUrl: "",
  uploading: false,
  dirty: false,
});

export default function ClientContractEdit() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    getClientContractById,
    getAllClientContracts,
    updateClientContractSilent,
    createClientContractSilent,
    uploadContractPdf,
  } = useClientContracts();
  const { getAllProjects } = useProjects();
  const { isLoading, setLoading } = useStore();
  const [saving, setSaving] = useState(false);

  const [projects, setProjects] = useState<any[]>([]);
  const [projectId, setProjectId] = useState("");
  const [initialDataLoading, setInitialDataLoading] = useState(true);
  const [slots, setSlots] = useState<DocSlot[]>(
    STATIC_KINDS.map((kind) => emptySlot(kind)),
  );
  const [extras, setExtras] = useState<ExtraDoc[]>([]);
  const fileRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      getAllProjects(setProjects);
      if (!id) return;

      await getClientContractById(id, async (seed: any) => {
        if (cancelled) return;
        const pid = seed.projectId || seed.project?.id || "";
        setProjectId(pid);

        const all = await getAllClientContracts();
        if (cancelled) return;
        const projectDocs = (all || []).filter(
          (c: any) => (c.projectId || c.project?.id) === pid,
        );

        const nextSlots = STATIC_KINDS.map((kind) => {
          const match = projectDocs.find(
            (c: any) => (c.clientDocumentKind || "main") === kind,
          );
          if (!match) return emptySlot(kind);
          return {
            kind,
            contractId: match.id as string,
            mediaId: match.mediaId || match.media?.id || "",
            pdfUrl: match.media?.url
              ? getFilePathWithBackendUrl(match.media.url)
              : "",
            uploading: false,
            dirty: false,
          };
        });
        setSlots(nextSlots);

        const otherDocs = projectDocs.filter(
          (c: any) => (c.clientDocumentKind || "main") === "other",
        );
        setExtras(
          otherDocs.map((c: any) => ({
            key: c.id,
            contractId: c.id as string,
            belongsTo: c.description || "",
            mediaId: c.mediaId || c.media?.id || "",
            pdfUrl: c.media?.url
              ? getFilePathWithBackendUrl(c.media.url)
              : "",
            uploading: false,
            dirty: false,
          })),
        );

        setInitialDataLoading(false);
      });
    };
    load();

    return () => {
      cancelled = true;
    };
  }, [id]);

  const validatePdfFile = (file: File) => {
    if (file.type !== "application/pdf") {
      errorToaster("Please upload a PDF file");
      return false;
    }
    if (file.size > MAX_CLIENT_CONTRACT_PDF_BYTES) {
      errorToaster("PDF must not be greater than 100 MB");
      return false;
    }
    return true;
  };

  const uploadAndResolve = async (file: File) => {
    const mediaObj = await uploadContractPdf(file);
    if (!mediaObj) return null;
    return {
      id: mediaObj.id as string,
      url: mediaObj.url
        ? getFilePathWithBackendUrl(mediaObj.url)
        : URL.createObjectURL(file),
    };
  };

  const updateSlot = (kind: SlotKind, patch: Partial<DocSlot>) => {
    setSlots((prev) =>
      prev.map((s) => (s.kind === kind ? { ...s, ...patch } : s)),
    );
  };

  const handleSlotFile = async (
    kind: SlotKind,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!validatePdfFile(file)) return;

    updateSlot(kind, { uploading: true });
    const uploaded = await uploadAndResolve(file);
    if (uploaded) {
      updateSlot(kind, {
        mediaId: uploaded.id,
        pdfUrl: uploaded.url,
        uploading: false,
        dirty: true,
      });
    } else {
      updateSlot(kind, { uploading: false });
    }
  };

  const addExtraRow = () => {
    setExtras((prev) => [
      ...prev,
      {
        key: newExtraKey(),
        contractId: null,
        belongsTo: "",
        mediaId: "",
        pdfUrl: "",
        uploading: false,
        dirty: true,
      },
    ]);
  };

  const updateExtra = (key: string, patch: Partial<ExtraDoc>) => {
    setExtras((prev) =>
      prev.map((row) =>
        row.key === key ? { ...row, ...patch, dirty: true } : row,
      ),
    );
  };

  const removeExtraRow = (key: string) => {
    setExtras((prev) =>
      prev
        .map((row) =>
          row.key === key
            ? row.contractId
              ? { ...row, removed: true, dirty: true }
              : null
            : row,
        )
        .filter(Boolean) as ExtraDoc[],
    );
  };

  const handleExtraFile = async (
    key: string,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!validatePdfFile(file)) return;

    updateExtra(key, { uploading: true });
    const uploaded = await uploadAndResolve(file);
    if (uploaded) {
      updateExtra(key, {
        mediaId: uploaded.id,
        pdfUrl: uploaded.url,
        uploading: false,
      });
    } else {
      updateExtra(key, { uploading: false });
    }
  };

  const onSave = async () => {
    if (!projectId) {
      errorToaster("Project is required");
      return;
    }

    const filledStatic = slots.filter((s) => s.mediaId.trim());
    const activeExtras = extras.filter((e) => !e.removed);
    const filledExtras = activeExtras.filter(
      (e) => e.belongsTo.trim() && e.mediaId.trim(),
    );

    if (!filledStatic.length && !filledExtras.length) {
      errorToaster(
        "Upload at least one of Drawing PDF, Main Contract, or Payment Plan",
      );
      return;
    }

    for (const row of activeExtras) {
      const hasLabel = Boolean(row.belongsTo.trim());
      const hasFile = Boolean(row.mediaId.trim());
      if (!hasLabel && !hasFile) continue;
      if (!hasLabel || !hasFile) {
        errorToaster(
          "Each additional document needs a label (e.g. Work Stage) and a PDF",
        );
        return;
      }
    }

    setSaving(true);
    setLoading(true);
    try {
      for (const slot of slots) {
        if (!slot.dirty) continue;
        if (!slot.mediaId.trim()) continue;

        if (slot.contractId) {
          const ok = await updateClientContractSilent(slot.contractId, {
            projectId,
            clientDocumentKind: slot.kind,
            mediaId: slot.mediaId.trim(),
            description: null,
          });
          if (!ok) {
            errorToaster(`Failed to update ${CLIENT_DOCUMENT_KIND_LABEL[slot.kind]}`);
            return;
          }
        } else {
          const ok = await createClientContractSilent({
            projectId,
            mediaId: slot.mediaId.trim(),
            clientDocumentKind: slot.kind,
          });
          if (!ok) {
            errorToaster(`Failed to add ${CLIENT_DOCUMENT_KIND_LABEL[slot.kind]}`);
            return;
          }
        }
      }

      for (const row of extras) {
        if (!row.dirty) continue;

        if (row.removed && row.contractId) {
          await Contracts_APIS.delete(row.contractId);
          continue;
        }

        if (row.removed || !row.belongsTo.trim() || !row.mediaId.trim()) {
          continue;
        }

        if (row.contractId) {
          const ok = await updateClientContractSilent(row.contractId, {
            projectId,
            clientDocumentKind: "other" as ClientDocumentKind,
            mediaId: row.mediaId.trim(),
            description: row.belongsTo.trim(),
          });
          if (!ok) {
            errorToaster("Failed to update an additional document");
            return;
          }
        } else {
          const ok = await createClientContractSilent({
            projectId,
            mediaId: row.mediaId.trim(),
            clientDocumentKind: "other",
            description: row.belongsTo.trim(),
          });
          if (!ok) {
            errorToaster("Failed to add an additional document");
            return;
          }
        }
      }

      successToaster("Client documents saved successfully");
      navigate(siteRoutes.clientContracts);
    } finally {
      setSaving(false);
      setLoading(false);
    }
  };

  const goToBack = () => navigate(-1);

  const anyUploading =
    slots.some((s) => s.uploading) || extras.some((e) => e.uploading);

  const renderDropzone = (opts: {
    inputKey: string;
    label: string;
    mediaId: string;
    pdfUrl: string;
    uploading: boolean;
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  }) => (
    <div>
      <label className="mb-2 block text-sm font-semibold text-foreground">
        {opts.label}
      </label>
      <input
        ref={(el) => {
          fileRefs.current[opts.inputKey] = el;
        }}
        type="file"
        accept="application/pdf"
        className="hidden"
        disabled={opts.uploading}
        onChange={opts.onChange}
      />
      <div className="relative w-full min-h-[132px] rounded-xl border-2 border-dashed flex flex-col items-center justify-center text-center p-4 transition-all duration-200 overflow-hidden bg-bg-input/50 border-border-input">
        {opts.uploading ? (
          <div className="flex flex-col items-center gap-2 text-muted-foreground animate-pulse">
            <Loader2 className="animate-spin text-primary" size={22} />
            <span className="text-xs font-semibold">Uploading...</span>
          </div>
        ) : opts.pdfUrl || opts.mediaId ? (
          <div className="flex flex-col items-center gap-2 p-2">
            <FileText className="text-primary" size={22} />
            <span className="text-xs font-bold text-foreground">
              PDF attached
            </span>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {opts.pdfUrl ? (
                <button
                  type="button"
                  onClick={() => downloadPdfFromUrl(opts.pdfUrl, opts.label)}
                  className="text-xs text-primary font-semibold hover:underline cursor-pointer"
                >
                  Download PDF
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => fileRefs.current[opts.inputKey]?.click()}
                className="text-xs font-semibold text-foreground underline underline-offset-2 cursor-pointer"
              >
                Replace PDF
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileRefs.current[opts.inputKey]?.click()}
            className="flex flex-col items-center p-2 cursor-pointer group"
          >
            <Upload
              size={22}
              className="text-muted-foreground group-hover:text-primary mb-2"
            />
            <span className="text-xs font-bold text-foreground">
              Upload {opts.label}
            </span>
            <span className="text-[10px] text-muted-foreground mt-1">
              PDF up to 100MB
            </span>
          </button>
        )}
      </div>
    </div>
  );

  if (initialDataLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="animate-spin text-primary" size={32} />
      </div>
    );
  }

  const visibleExtras = extras.filter((e) => !e.removed);
  const projectName =
    projects.find((p) => p.id === projectId)?.siteName || "Selected project";

  return (
    <div>
      <div className="flex justify-between items-center gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={goToBack}
            className="w-10 h-10 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary flex items-center justify-center transition-all duration-200 cursor-pointer"
            title="Go Back"
          >
            <IoArrowBackOutline size={20} className="stroke-[2.5]" />
          </button>
          <div>
            <h1 className="text-2xl text-foreground font-bold">
              Edit Client Contract
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              {projectName}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-6 max-w-3xl w-full animate-slide-up bg-card border border-border-main rounded-xl shadow-xs">
        <div className="p-6 md:p-8 space-y-5">
          <div>
            <label className="mb-2 block text-sm font-semibold text-foreground">
              Project
            </label>
            <select
              className="common-input w-full"
              value={projectId}
              disabled
            >
              <option value="">Select Project</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.siteName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <p className="text-sm font-semibold text-foreground">Attachments</p>
            <p className="text-xs text-muted-foreground mt-1">
              Update Drawing PDF, Main Contract, or Payment Plan. You can also
              add new files below. At least one of the three static docs is
              required.
            </p>
          </div>

          <div className="grid gap-5 grid-cols-1 sm:grid-cols-3">
            {slots.map((slot) =>
              renderDropzone({
                inputKey: slot.kind,
                label: CLIENT_DOCUMENT_KIND_LABEL[slot.kind],
                mediaId: slot.mediaId,
                pdfUrl: slot.pdfUrl,
                uploading: slot.uploading,
                onChange: (e) => handleSlotFile(slot.kind, e),
              }),
            )}
          </div>

          <div className="space-y-3 pt-2 border-t border-border-main/60">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Additional Documents
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Add more labelled PDFs for this project.
                </p>
              </div>
              <button
                type="button"
                onClick={addExtraRow}
                className="inline-flex h-9 items-center gap-1.5 px-3 rounded-md bg-primary/10 text-primary text-sm font-semibold hover:bg-primary/20 cursor-pointer"
              >
                <Plus size={16} />
                Add Document
              </button>
            </div>

            {visibleExtras.map((row, index) => (
              <div
                key={row.key}
                className="rounded-xl border border-border-main bg-panel-bg/40 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-foreground">
                    {row.contractId
                      ? resolveClientDocumentLabel({
                          clientDocumentKind: "other",
                          description: row.belongsTo,
                        })
                      : `Document ${index + 1}`}
                  </p>
                  <button
                    type="button"
                    onClick={() => removeExtraRow(row.key)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md text-red-500 hover:bg-red-500/10 cursor-pointer"
                    title="Remove"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-foreground">
                    Belongs to
                  </label>
                  <input
                    type="text"
                    className="common-input w-full"
                    placeholder="e.g. Work Stage, Annexure A"
                    value={row.belongsTo}
                    onChange={(e) =>
                      updateExtra(row.key, { belongsTo: e.target.value })
                    }
                  />
                </div>
                {renderDropzone({
                  inputKey: row.key,
                  label: "PDF File",
                  mediaId: row.mediaId,
                  pdfUrl: row.pdfUrl,
                  uploading: row.uploading,
                  onChange: (e) => handleExtraFile(row.key, e),
                })}
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end px-6 md:px-8 py-4 border-t border-border-main/60">
          <button
            type="button"
            onClick={onSave}
            disabled={isLoading || saving || anyUploading}
            className="flex h-10 px-6 items-center justify-center gap-2 rounded-md bg-primary hover:opacity-95 font-semibold text-white text-sm transition-all cursor-pointer shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading || saving ? (
              <Loader2 className="animate-spin" size={16} />
            ) : (
              <>
                <Save size={18} />
                Save Changes
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
