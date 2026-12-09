import React, { useEffect, useRef, useState } from "react";
import { Loader2, Save, FileText, Upload } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import useStore from "@/hooks/useStore";
import useClientContracts from "../useHooks";
import useProjects from "../../projects/useHooks";
import { IoArrowBackOutline } from "react-icons/io5";
import { getFilePathWithBackendUrl } from "@/utils/helpers/common/http-methods";
import { errorToaster } from "@/utils/helpers/common/alert-service";
import {
  CLIENT_DOCUMENT_KIND_LABEL,
  ClientDocumentKind,
  MAX_CLIENT_CONTRACT_PDF_BYTES,
} from "../document-kind";

interface ClientContractFormInputs {
  projectId: string;
  clientDocumentKind: ClientDocumentKind;
  description: string;
  mediaId: string;
  pdfUrl: string;
}

export default function ClientContractEdit() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    getClientContractById,
    updateClientContract,
    uploadContractPdf,
  } = useClientContracts();
  const { getAllProjects } = useProjects();
  const { isLoading } = useStore();
  const pdfInputRef = useRef<HTMLInputElement>(null);

  const [projects, setProjects] = useState<any[]>([]);
  const [initialDataLoading, setInitialDataLoading] = useState(true);
  const [uploadingPdf, setUploadingPdf] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<ClientContractFormInputs>({
    defaultValues: {
      projectId: "",
      clientDocumentKind: "main",
      description: "",
      mediaId: "",
      pdfUrl: "",
    },
  });

  const pdfUrl = watch("pdfUrl");
  const mediaId = watch("mediaId");
  const clientDocumentKind = watch("clientDocumentKind");

  useEffect(() => {
    const fetchInitialData = async () => {
      getAllProjects(setProjects);

      if (id) {
        await getClientContractById(id, (data: any) => {
          const kind = (data.clientDocumentKind ||
            "main") as ClientDocumentKind;
          reset({
            projectId: data.projectId || data.project?.id,
            clientDocumentKind: kind,
            description: data.description || "",
            mediaId: data.mediaId || data.media?.id || "",
            pdfUrl: data.media?.url
              ? getFilePathWithBackendUrl(data.media.url)
              : "",
          });
          setInitialDataLoading(false);
        });
      }
    };
    fetchInitialData();
  }, [id]);

  const handlePdfChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== "application/pdf") {
      errorToaster("Please upload a PDF file");
      e.target.value = "";
      return;
    }

    if (file.size > MAX_CLIENT_CONTRACT_PDF_BYTES) {
      errorToaster("PDF must not be greater than 100 MB");
      e.target.value = "";
      return;
    }

    setUploadingPdf(true);
    const mediaObj = await uploadContractPdf(file);
    if (mediaObj) {
      setValue("mediaId", mediaObj.id, { shouldDirty: true, shouldValidate: true });
      setValue(
        "pdfUrl",
        mediaObj.url
          ? getFilePathWithBackendUrl(mediaObj.url)
          : URL.createObjectURL(file),
        { shouldDirty: true },
      );
    }
    setUploadingPdf(false);
    if (pdfInputRef.current) {
      pdfInputRef.current.value = "";
    }
  };

  const onSubmitForm = async (data: ClientContractFormInputs) => {
    if (!id) return;
    if (!data.mediaId?.trim()) {
      errorToaster("PDF file is required");
      return;
    }
    if (
      data.clientDocumentKind === "other" &&
      !data.description?.trim()
    ) {
      errorToaster("Specify what this document belongs to (e.g. Work Stage)");
      return;
    }

    await updateClientContract(id, {
      projectId: data.projectId,
      clientDocumentKind: data.clientDocumentKind,
      mediaId: data.mediaId.trim(),
      description:
        data.clientDocumentKind === "other"
          ? data.description.trim()
          : null,
    });
  };

  const goToBack = () => {
    navigate(-1);
  };

  if (initialDataLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="animate-spin text-primary" size={32} />
      </div>
    );
  }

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
            Edit Client Contract
          </h1>
        </div>
      </div>

      <form
        id="client-contract-edit-form"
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
            <label className="mb-2 block text-sm font-semibold text-foreground">
              Document Type
            </label>
            <select
              className="common-input w-full"
              {...register("clientDocumentKind", { required: true })}
            >
              {(Object.keys(CLIENT_DOCUMENT_KIND_LABEL) as ClientDocumentKind[]).map(
                (kind) => (
                  <option key={kind} value={kind}>
                    {CLIENT_DOCUMENT_KIND_LABEL[kind]}
                  </option>
                ),
              )}
            </select>
          </div>

          {clientDocumentKind === "other" ? (
            <div>
              <label className="mb-2 block text-sm font-semibold text-foreground">
                Belongs to
              </label>
              <input
                type="text"
                className={`common-input w-full ${errors.description ? "border-red-500" : ""}`}
                placeholder="e.g. Work Stage, Annexure A"
                {...register("description", {
                  validate: (value) =>
                    clientDocumentKind !== "other" ||
                    Boolean(value?.trim()) ||
                    "Required for other documents",
                })}
              />
              {errors.description ? (
                <p className="mt-1.5 text-xs text-red-500 font-semibold">
                  {errors.description.message}
                </p>
              ) : null}
            </div>
          ) : null}

          <div>
            <label className="mb-2 block text-sm font-semibold text-foreground">
              PDF File
            </label>
            <input
              type="hidden"
              {...register("mediaId", { required: "PDF file is required" })}
            />
            <label className="block cursor-pointer group">
              <input
                ref={pdfInputRef}
                type="file"
                accept="application/pdf"
                onChange={handlePdfChange}
                className="hidden"
                disabled={uploadingPdf}
              />
              <div
                className={`relative w-full min-h-[132px] rounded-xl border-2 border-dashed flex flex-col items-center justify-center text-center p-4 transition-all duration-200 overflow-hidden bg-bg-input/50 ${
                  errors.mediaId && !mediaId
                    ? "border-red-500/60"
                    : "border-border-input hover:border-primary/50"
                }`}
              >
                {uploadingPdf ? (
                  <div className="flex flex-col items-center gap-2 text-muted-foreground animate-pulse">
                    <Loader2 className="animate-spin text-primary" size={22} />
                    <span className="text-xs font-semibold">Uploading...</span>
                  </div>
                ) : pdfUrl || mediaId ? (
                  <div className="flex flex-col items-center gap-2 p-2">
                    <FileText className="text-primary" size={22} />
                    <span className="text-xs font-bold text-foreground">
                      PDF attached
                    </span>
                    {pdfUrl ? (
                      <a
                        href={pdfUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="text-xs text-primary font-semibold hover:underline"
                      >
                        View PDF
                      </a>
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
                      Upload PDF
                    </span>
                    <span className="text-[10px] text-muted-foreground mt-1">
                      PDF up to 100MB
                    </span>
                  </div>
                )}
              </div>
            </label>
            {errors.mediaId && !mediaId ? (
              <p className="mt-1.5 text-xs text-red-500 font-semibold">
                {errors.mediaId.message}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex justify-end px-6 md:px-8 py-4 border-t border-border-main/60">
          <button
            type="submit"
            disabled={isLoading || uploadingPdf}
            className="flex h-10 px-6 items-center justify-center gap-2 rounded-md bg-primary hover:opacity-95 font-semibold text-white text-sm transition-all cursor-pointer shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? (
              <Loader2 className="animate-spin" size={16} />
            ) : (
              <>
                <Save size={18} />
                Save Changes
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
