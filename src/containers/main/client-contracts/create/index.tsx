import React, { useEffect, useRef, useState } from "react";
import { Plus, Loader2, FileText, Upload, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import useStore from "@/hooks/useStore";
import useClientContracts from "../useHooks";
import useProjects from "../../projects/useHooks";
import { IoArrowBackOutline } from "react-icons/io5";
import { getFilePathWithBackendUrl } from "@/utils/helpers/common/http-methods";
import { downloadPdfFromUrl } from "@/utils/helpers/common/download-pdf";
import { errorToaster } from "@/utils/helpers/common/alert-service";
import { MAX_CLIENT_CONTRACT_PDF_BYTES } from "../document-kind";

type ExtraDoc = {
  key: string;
  belongsTo: string;
  mediaId: string;
  pdfUrl: string;
  uploading: boolean;
};

interface ClientContractFormInputs {
  projectId: string;
  drawingMediaId: string;
  drawingPdfUrl: string;
  mainMediaId: string;
  mainPdfUrl: string;
  paymentPlanMediaId: string;
  paymentPlanPdfUrl: string;
}

const newExtraKey = () =>
  `extra-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export default function ClientContractCreate() {
  const navigate = useNavigate();
  const { createClientContractsBatch, uploadContractPdf } =
    useClientContracts();
  const { getAllProjects } = useProjects();
  const { isLoading } = useStore();
  const drawingInputRef = useRef<HTMLInputElement>(null);
  const mainInputRef = useRef<HTMLInputElement>(null);
  const paymentPlanInputRef = useRef<HTMLInputElement>(null);

  const [projects, setProjects] = useState<any[]>([]);
  const [uploadingDrawing, setUploadingDrawing] = useState(false);
  const [uploadingMain, setUploadingMain] = useState(false);
  const [uploadingPaymentPlan, setUploadingPaymentPlan] = useState(false);
  const [extras, setExtras] = useState<ExtraDoc[]>([]);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<ClientContractFormInputs>({
    defaultValues: {
      projectId: "",
      drawingMediaId: "",
      drawingPdfUrl: "",
      mainMediaId: "",
      mainPdfUrl: "",
      paymentPlanMediaId: "",
      paymentPlanPdfUrl: "",
    },
  });

  const drawingMediaId = watch("drawingMediaId");
  const drawingPdfUrl = watch("drawingPdfUrl");
  const mainMediaId = watch("mainMediaId");
  const mainPdfUrl = watch("mainPdfUrl");
  const paymentPlanMediaId = watch("paymentPlanMediaId");
  const paymentPlanPdfUrl = watch("paymentPlanPdfUrl");

  useEffect(() => {
    getAllProjects(setProjects);
  }, []);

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

  const handleDrawingChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!validatePdfFile(file)) {
      e.target.value = "";
      return;
    }
    setUploadingDrawing(true);
    const uploaded = await uploadAndResolve(file);
    if (uploaded) {
      setValue("drawingMediaId", uploaded.id, {
        shouldDirty: true,
        shouldValidate: true,
      });
      setValue("drawingPdfUrl", uploaded.url, { shouldDirty: true });
    }
    setUploadingDrawing(false);
    if (drawingInputRef.current) drawingInputRef.current.value = "";
  };

  const handleMainChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!validatePdfFile(file)) {
      e.target.value = "";
      return;
    }
    setUploadingMain(true);
    const uploaded = await uploadAndResolve(file);
    if (uploaded) {
      setValue("mainMediaId", uploaded.id, {
        shouldDirty: true,
        shouldValidate: true,
      });
      setValue("mainPdfUrl", uploaded.url, { shouldDirty: true });
    }
    setUploadingMain(false);
    if (mainInputRef.current) mainInputRef.current.value = "";
  };

  const handlePaymentPlanChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!validatePdfFile(file)) {
      e.target.value = "";
      return;
    }
    setUploadingPaymentPlan(true);
    const uploaded = await uploadAndResolve(file);
    if (uploaded) {
      setValue("paymentPlanMediaId", uploaded.id, { shouldDirty: true });
      setValue("paymentPlanPdfUrl", uploaded.url, { shouldDirty: true });
    }
    setUploadingPaymentPlan(false);
    if (paymentPlanInputRef.current) paymentPlanInputRef.current.value = "";
  };

  const addExtraRow = () => {
    setExtras((prev) => [
      ...prev,
      {
        key: newExtraKey(),
        belongsTo: "",
        mediaId: "",
        pdfUrl: "",
        uploading: false,
      },
    ]);
  };

  const removeExtraRow = (key: string) => {
    setExtras((prev) => prev.filter((row) => row.key !== key));
  };

  const updateExtra = (key: string, patch: Partial<ExtraDoc>) => {
    setExtras((prev) =>
      prev.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
  };

  const handleExtraFileChange = async (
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

  const onSubmitForm = async (data: ClientContractFormInputs) => {
    const hasDrawing = Boolean(data.drawingMediaId?.trim());
    const hasMain = Boolean(data.mainMediaId?.trim());
    const hasPaymentPlan = Boolean(data.paymentPlanMediaId?.trim());

    if (!hasDrawing && !hasMain && !hasPaymentPlan) {
      errorToaster(
        "Upload at least one of Drawing PDF, Main Contract, or Payment Plan",
      );
      return;
    }

    for (const row of extras) {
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

    const items: Array<Record<string, any>> = [];
    if (hasDrawing) {
      items.push({
        projectId: data.projectId,
        mediaId: data.drawingMediaId.trim(),
        clientDocumentKind: "drawing",
      });
    }
    if (hasMain) {
      items.push({
        projectId: data.projectId,
        mediaId: data.mainMediaId.trim(),
        clientDocumentKind: "main",
      });
    }
    if (hasPaymentPlan) {
      items.push({
        projectId: data.projectId,
        mediaId: data.paymentPlanMediaId.trim(),
        clientDocumentKind: "payment_plan",
      });
    }
    for (const row of extras) {
      if (!row.belongsTo.trim() || !row.mediaId.trim()) continue;
      items.push({
        projectId: data.projectId,
        mediaId: row.mediaId.trim(),
        clientDocumentKind: "other",
        description: row.belongsTo.trim(),
      });
    }

    await createClientContractsBatch(items);
  };

  const goToBack = () => {
    navigate(-1);
  };

  const uploading =
    uploadingDrawing ||
    uploadingMain ||
    uploadingPaymentPlan ||
    extras.some((row) => row.uploading);

  const renderPdfDropzone = (opts: {
    label: string;
    uploading: boolean;
    mediaId: string;
    pdfUrl: string;
    inputRef?: React.RefObject<HTMLInputElement | null>;
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  }) => (
    <div>
      <label className="mb-2 block text-sm font-semibold text-foreground">
        {opts.label}
      </label>
      <label className="block cursor-pointer group">
        <input
          ref={opts.inputRef}
          type="file"
          accept="application/pdf"
          onChange={opts.onChange}
          className="hidden"
          disabled={opts.uploading}
        />
        <div className="relative w-full min-h-[132px] rounded-xl border-2 border-dashed flex flex-col items-center justify-center text-center p-4 transition-all duration-200 overflow-hidden bg-bg-input/50 border-border-input hover:border-primary/50">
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
              {opts.pdfUrl ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    downloadPdfFromUrl(opts.pdfUrl, opts.label);
                  }}
                  className="text-xs text-primary font-semibold hover:underline cursor-pointer"
                >
                  Download PDF
                </button>
              ) : (
                <span className="text-[10px] text-muted-foreground">
                  Click to replace
                </span>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center p-2">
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
            </div>
          )}
        </div>
      </label>
    </div>
  );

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
          <h1 className="text-2xl text-foreground font-bold">
            Create Client Contract
          </h1>
        </div>
      </div>

      <form
        id="client-contract-create-form"
        onSubmit={handleSubmit(onSubmitForm)}
        className="mt-6 max-w-3xl w-full animate-slide-up bg-card border border-border-main rounded-xl shadow-xs"
      >
        <div className="p-6 md:p-8 space-y-5">
          <div>
            <label className="mb-2 block text-sm font-semibold text-foreground">
              Project
            </label>
            <select
              className={`common-input w-full ${errors.projectId ? "border-red-500 focus:border-red-500" : ""}`}
              {...register("projectId", { required: "Project is required" })}
            >
              <option value="">Select Project</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.siteName}
                </option>
              ))}
            </select>
            {errors.projectId && (
              <p className="mt-1.5 text-xs text-red-500 font-semibold">
                {errors.projectId.message}
              </p>
            )}
          </div>

          <div>
            <p className="text-sm font-semibold text-foreground">Attachments</p>
            <p className="text-xs text-muted-foreground mt-1">
              Upload Drawing PDF, Main Contract, and/or Payment Plan. At least
              one of these three is required. Each PDF up to 100MB.
            </p>
          </div>

          <div className="grid gap-5 grid-cols-1 sm:grid-cols-3">
            <input type="hidden" {...register("drawingMediaId")} />
            <input type="hidden" {...register("mainMediaId")} />
            <input type="hidden" {...register("paymentPlanMediaId")} />
            {renderPdfDropzone({
              label: "Drawing PDF",
              uploading: uploadingDrawing,
              mediaId: drawingMediaId,
              pdfUrl: drawingPdfUrl,
              inputRef: drawingInputRef,
              onChange: handleDrawingChange,
            })}
            {renderPdfDropzone({
              label: "Main Contract",
              uploading: uploadingMain,
              mediaId: mainMediaId,
              pdfUrl: mainPdfUrl,
              inputRef: mainInputRef,
              onChange: handleMainChange,
            })}
            {renderPdfDropzone({
              label: "Payment Plan",
              uploading: uploadingPaymentPlan,
              mediaId: paymentPlanMediaId,
              pdfUrl: paymentPlanPdfUrl,
              inputRef: paymentPlanInputRef,
              onChange: handlePaymentPlanChange,
            })}
          </div>

          <div className="space-y-3 pt-2 border-t border-border-main/60">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Additional Documents
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Optional. Label each file (e.g. Work Stage) then upload.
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

            {extras.map((row, index) => (
              <div
                key={row.key}
                className="rounded-xl border border-border-main bg-panel-bg/40 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-foreground">
                    Document {index + 1}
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
                {renderPdfDropzone({
                  label: "PDF File",
                  uploading: row.uploading,
                  mediaId: row.mediaId,
                  pdfUrl: row.pdfUrl,
                  onChange: (e) => handleExtraFileChange(row.key, e),
                })}
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end px-6 md:px-8 py-4 border-t border-border-main/60">
          <button
            type="submit"
            disabled={isLoading || uploading}
            className="flex h-10 px-6 items-center justify-center gap-2 rounded-md bg-primary hover:opacity-95 font-semibold text-white text-sm transition-all cursor-pointer shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? (
              <Loader2 className="animate-spin" size={16} />
            ) : (
              <>
                <Plus size={18} />
                Create Client Contract
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
