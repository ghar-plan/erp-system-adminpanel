import React, { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { ArrowUpCircle, Banknote, FileText, Loader2, Upload } from "lucide-react";
import { useAppSelector } from "@/store/hooks";
import { getLoggedInUserDisplayName } from "@/utils/helpers/common/logged-in-user";
// import { CASH_IN_PAYMENT_SOURCE_OPTIONS } from "@/utils/helpers/models/cashflow/cashflow.dto";
import { getFilePathWithBackendUrl } from "@/utils/helpers/common/http-methods";
import { errorToaster } from "@/utils/helpers/common/alert-service";
import useCommerceCashflow from "../useHooks";

/* Installment options — hidden for now
const INSTALLMENT_OPTIONS = [
  "1st Installment",
  "2nd Installment",
  "3rd Installment",
  "4th Installment",
  "5th Installment",
  "6th Installment",
  "7th Installment",
  "8th Installment",
  "9th Installment",
  "10th Installment",
  "Full / Final Payment (All Remaining)",
];
*/

export interface CommerceCashOutFormInputs {
  supplierName: string;
  installment: string;
  amount: string;
  entryDate: string;
  enteredBy: string;
  paymentSource: string;
  mediaId: string;
  receiptUrl: string;
}

interface OutstandingVendor {
  id: string;
  label: string;
  name?: string;
  balanceDue: number;
  amountPaid: number;
  total: number;
  supplierName: string;
}

interface CashOutFormProps {
  purchases: OutstandingVendor[];
  onSubmit: (data: CommerceCashOutFormInputs) => Promise<void | boolean>;
  submitting: boolean;
  editData?: any;
  onCancelEdit?: () => void;
}

const toDateInput = (value?: string | Date | null) => {
  if (!value) return todayInput();
  const raw = String(value);
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return todayInput();
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(parsed.getDate()).padStart(2, "0")}`;
};

const todayInput = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const isImageReceipt = (url?: string) =>
  !!url && /\.(png|jpe?g|gif|webp)(\?|$)/i.test(url);

export default function CashOutForm({
  purchases,
  onSubmit,
  submitting,
  editData,
  onCancelEdit,
}: CashOutFormProps) {
  const storeUser = useAppSelector((state) => state.sharedReducer.userData);
  const loggedInName = getLoggedInUserDisplayName(storeUser);
  const { uploadReceipt } = useCommerceCashflow();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadingReceipt, setUploadingReceipt] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CommerceCashOutFormInputs>({
    defaultValues: {
      supplierName: "",
      installment: "Full Payment",
      amount: "",
      entryDate: todayInput(),
      enteredBy: loggedInName,
      paymentSource: "Cash",
      mediaId: "",
      receiptUrl: "",
    },
  });

  const supplierName = watch("supplierName");
  const receiptUrl = watch("receiptUrl");
  const selected = purchases.find(
    (p) =>
      p.supplierName === supplierName ||
      p.name === supplierName ||
      p.label === supplierName,
  );
  const originalVendor = String(
    editData?.supplierName || editData?.vendorName || "",
  ).trim();
  const editingSameVendor =
    !!editData &&
    String(supplierName || "")
      .trim()
      .toLowerCase() === originalVendor.toLowerCase();
  const dueBoost = editingSameVendor ? Number(editData.editAmount || editData.amount || 0) : 0;
  const availableDue = Number(selected?.balanceDue || 0) + dueBoost;

  useEffect(() => {
    if (loggedInName) {
      setValue("enteredBy", loggedInName, { shouldValidate: true });
    }
  }, [loggedInName, setValue]);

  useEffect(() => {
    if (!editData) return;
    const receiptUrl = editData.media?.url
      ? getFilePathWithBackendUrl(editData.media.url)
      : "";
    reset({
      supplierName:
        editData.supplierName ||
        editData.vendorName ||
        editData.purchase?.supplierName ||
        "",
      installment: editData.installment || "Full Payment",
      amount: String(editData.editAmount ?? editData.amount ?? ""),
      entryDate: toDateInput(editData.entryDate),
      enteredBy: editData.enteredBy || loggedInName,
      paymentSource: editData.paymentSource || "Cash",
      mediaId: editData.mediaId || editData.media?.id || "",
      receiptUrl,
    });
  }, [editData, loggedInName, reset]);

  useEffect(() => {
    if (editData) return;
    reset({
      supplierName: "",
      installment: "Full Payment",
      amount: "",
      entryDate: todayInput(),
      enteredBy: loggedInName,
      paymentSource: "Cash",
      mediaId: "",
      receiptUrl: "",
    });
  }, [editData, loggedInName, reset]);

  useEffect(() => {
    if (editData) return;
    if (!selected) return;
    if (selected.balanceDue > 0) {
      setValue("amount", String(selected.balanceDue));
    } else {
      setValue("amount", "");
    }
  }, [editData, selected?.id, selected?.balanceDue, setValue]);

  const handleReceiptChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      errorToaster("Receipt must be 10MB or less");
      return;
    }
    setUploadingReceipt(true);
    const mediaObj = await uploadReceipt(file);
    setUploadingReceipt(false);
    if (mediaObj?.id) {
      setValue("mediaId", mediaObj.id);
      setValue(
        "receiptUrl",
        getFilePathWithBackendUrl(mediaObj.url || mediaObj.path || ""),
      );
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleFormSubmit = async (data: CommerceCashOutFormInputs) => {
    const due = availableDue;
    const amount = Number(data.amount);
    if (due > 0 && amount > due + 0.001) {
      errorToaster(
        `Amount cannot exceed remaining due (PKR ${due.toLocaleString()})`,
      );
      return;
    }
    if (due <= 0) {
      errorToaster("This vendor has no outstanding balance due");
      return;
    }
    await onSubmit({
      ...data,
      enteredBy: editData?.enteredBy || loggedInName || data.enteredBy,
    });
    if (editData) return;
    reset({
      supplierName: "",
      installment: "Full Payment",
      amount: "",
      entryDate: todayInput(),
      enteredBy: loggedInName,
      paymentSource: "Cash",
      mediaId: "",
      receiptUrl: "",
    });
  };

  return (
    <div className="border-l-[5px] border-rose-500 rounded-xl bg-card shadow-xs border p-6 space-y-6 overflow-visible">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-rose-500/10 text-rose-600 flex items-center justify-center">
          <ArrowUpCircle size={22} className="stroke-[2.5]" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-foreground">
            {editData ? "Edit Cash Out" : "Cash Out"}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {editData
              ? "Update this payment. Vendor balances are recalculated."
              : "Pay vendor / supplier balance (applied FIFO across purchases)"}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-5">
        <div>
          <label className="mb-2 block ui-form-label">SELECT VENDOR</label>
          <select
            className="common-input cursor-pointer"
            {...register("supplierName", { required: "Vendor is required" })}
          >
            <option value="">Select a Vendor</option>
            {purchases.map((p) => (
              <option key={p.id} value={p.supplierName || p.name || p.label}>
                {p.name || p.label || p.supplierName}
              </option>
            ))}
          </select>
          {errors.supplierName && (
            <p className="mt-1 text-xs text-danger-text font-semibold">
              {errors.supplierName.message}
            </p>
          )}
          {selected ? (
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              Paid {Number(selected.amountPaid || 0).toLocaleString()} · Due{" "}
              {availableDue.toLocaleString()}
            </p>
          ) : null}
        </div>

        {/* Installment — hidden for now
        <div>
          <label className="mb-2 block ui-form-label">
            SELECT INSTALLMENT <span className="text-red-500">*</span>
          </label>
          <select
            className="common-input cursor-pointer"
            {...register("installment", {
              required: "Installment is required",
            })}
          >
            {INSTALLMENT_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Choose which installment or select Full/All to clear remaining.
          </p>
          {errors.installment && (
            <p className="mt-1 text-xs text-danger-text font-semibold">
              {errors.installment.message}
            </p>
          )}
        </div>
        */}
        <input type="hidden" {...register("installment")} />

        <div>
          <label className="mb-2 block ui-form-label">AMOUNT (PKR)</label>
          <input
            type="number"
            step="1"
            placeholder="Enter Amount"
            className="common-input"
            {...register("amount", {
              required: "Amount is required",
              min: { value: 0.01, message: "Amount must be greater than 0" },
            })}
          />
          {errors.amount && (
            <p className="mt-1 text-xs text-danger-text font-semibold">
              {errors.amount.message}
            </p>
          )}
        </div>

        <div className="grid gap-5 grid-cols-1">
          <div>
            <label className="mb-2 block ui-form-label">
              Date <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              className="common-input"
              {...register("entryDate", { required: "Date is required" })}
            />
          </div>
        </div>

        {/* Source of Payment — hidden for now
        <div>
          <label className="mb-2 block ui-form-label">
            Source of Payment <span className="text-red-500">*</span>
          </label>
          <select
            className="common-input cursor-pointer"
            {...register("paymentSource", {
              required: "Source of Payment is required",
            })}
          >
            <option value="" disabled>
              Select Source of Payment
            </option>
            {CASH_IN_PAYMENT_SOURCE_OPTIONS.map((source) => (
              <option key={source} value={source}>
                {source}
              </option>
            ))}
          </select>
          {errors.paymentSource && (
            <p className="mt-1 text-xs text-danger-text font-semibold">
              {errors.paymentSource.message}
            </p>
          )}
        </div>
        */}
        <input type="hidden" {...register("paymentSource")} />

        <div>
          <label className="mb-2 block ui-form-label">Upload Receipt</label>
          <label className="block cursor-pointer group">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/gif,image/webp,application/pdf"
              onChange={handleReceiptChange}
              className="hidden"
              disabled={uploadingReceipt}
            />
            <div className="relative w-full min-h-[96px] rounded-xl border-2 border-dashed border-border-input hover:border-primary/50 flex items-center justify-center text-center p-4 transition-all duration-200 overflow-hidden bg-bg-input/50">
              {uploadingReceipt ? (
                <div className="flex flex-col items-center gap-2 text-muted-foreground animate-pulse">
                  <Loader2 className="animate-spin text-primary" size={22} />
                  <span className="text-xs font-semibold">Uploading...</span>
                </div>
              ) : receiptUrl && isImageReceipt(receiptUrl) ? (
                <div className="flex items-center gap-3 w-full">
                  <img
                    src={receiptUrl}
                    alt="Receipt"
                    className="h-16 w-16 rounded-md object-cover border border-border-main shrink-0"
                  />
                  <div className="text-left">
                    <p className="text-xs font-bold text-foreground">
                      Receipt attached
                    </p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      Click to replace (PNG, JPG, PDF up to 10MB)
                    </p>
                  </div>
                </div>
              ) : receiptUrl ? (
                <div className="flex items-center gap-3 w-full">
                  <div className="h-16 w-16 rounded-md border border-border-main bg-muted-foreground/5 flex items-center justify-center shrink-0">
                    <FileText size={22} className="text-primary" />
                  </div>
                  <div className="text-left">
                    <p className="text-xs font-bold text-foreground">
                      Receipt attached
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <Upload
                    size={22}
                    className="text-muted-foreground group-hover:text-primary transition-colors duration-200 mb-1.5 stroke-[1.5]"
                  />
                  <span className="text-xs font-bold text-foreground">
                    Upload Receipt
                  </span>
                  <span className="text-[10px] text-muted-foreground mt-1">
                    Optional · PNG, JPG, PDF up to 10MB
                  </span>
                </div>
              )}
            </div>
          </label>
        </div>

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={submitting}
            className="flex h-10 px-6 w-full items-center justify-center gap-2 rounded-md bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm tracking-wide transition-all cursor-pointer shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? (
              <Loader2 className="animate-spin" size={16} />
            ) : (
              <>
                <Banknote size={16} />
                {editData ? "UPDATE CASH OUT" : "RECORD CASH OUT"}
              </>
            )}
          </button>
          {editData ? (
            <button
              type="button"
              onClick={onCancelEdit}
              className="flex h-10 px-6 items-center justify-center rounded-md bg-secondary text-secondary-foreground hover:bg-secondary/80 font-bold text-sm tracking-wide transition-all cursor-pointer shadow-sm"
            >
              Cancel
            </button>
          ) : null}
        </div>
      </form>
    </div>
  );
}
