import React from "react";
import { useForm } from "react-hook-form";
import { ArrowDownCircle, Coins, Loader2 } from "lucide-react";
import PaymentDetailsFields, {
  emptyPaymentDetails,
  mapPaymentDetailsFromEdit,
} from "./PaymentDetailsFields";
import { TransactionStatus } from "@/utils/helpers/models/cashflow/cashflow.dto";
import { useAppSelector } from "@/store/hooks";
import { getLoggedInUserDisplayName } from "@/utils/helpers/common/logged-in-user";

// SELECT INSTALLMENT UI is commented out — restore with the select field below
// const INSTALLMENT_OPTIONS = [
//   "1st Installment",
//   "2nd Installment",
//   "3rd Installment",
//   "4th Installment",
//   "5th Installment",
//   "6th Installment",
//   "7th Installment",
//   "8th Installment",
//   "9th Installment",
//   "10th Installment",
//   "Final Payment",
// ];

interface CashInFormInputs {
  projectId: string;
  installment: string;
  amount: string;
  entryDate: string;
  enteredBy: string;
  paymentSource: string;
  status: string;
  paidAmount?: string;
  remainingAmount?: string;
  chequeNo: string;
  transactionId: string;
  mediaId: string;
  receiptUrl: string;
}

interface CashInFormProps {
  projects: any[];
  onSubmit: (data: CashInFormInputs) => Promise<void>;
  submitting: boolean;
  editData?: any;
  onCancelEdit?: () => void;
}

export default function CashInForm({
  projects,
  onSubmit,
  submitting,
  editData,
  onCancelEdit,
}: CashInFormProps) {
  const storeUser = useAppSelector((state) => state.sharedReducer.userData);
  const loggedInName = getLoggedInUserDisplayName(storeUser);
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CashInFormInputs>({
    defaultValues: {
      projectId: "",
      installment: "",
      amount: "",
      ...emptyPaymentDetails,
      enteredBy: loggedInName,
      status: TransactionStatus.RESOLVED,
    },
  });

  // SELECT INSTALLMENT UI is commented out — keep helpers for when it is re-enabled
  // const currentInstallment = watch("installment");
  // const installmentOptions =
  //   currentInstallment && !INSTALLMENT_OPTIONS.includes(currentInstallment)
  //     ? [currentInstallment, ...INSTALLMENT_OPTIONS]
  //     : INSTALLMENT_OPTIONS;

  React.useEffect(() => {
    if (editData) {
      reset({
        projectId: editData.projectId || "",
        installment: editData.installment || "",
        amount: editData.amount ? String(editData.amount) : "",
        ...mapPaymentDetailsFromEdit(editData),
        enteredBy: loggedInName,
        status: editData?.status || TransactionStatus.RESOLVED,
      });
    } else {
      reset({
        projectId: "",
        installment: "",
        amount: "",
        ...emptyPaymentDetails,
        enteredBy: loggedInName,
        status: TransactionStatus.RESOLVED,
      });
    }
  }, [editData, reset, loggedInName]);

  const handleFormSubmit = async (data: CashInFormInputs) => {
    await onSubmit({ ...data, enteredBy: loggedInName || data.enteredBy });
    reset({
      projectId: "",
      installment: "",
      amount: "",
      ...emptyPaymentDetails,
      enteredBy: loggedInName,
      status: TransactionStatus.RESOLVED,
    });
  };

  return (
    <div className="lg:col-span-1 border-l-[5px] border-primary rounded-xl bg-card shadow-xs border p-6 space-y-6 overflow-visible">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center">
          <ArrowDownCircle size={22} className="stroke-[2.5]" />
        </div>
        <h2 className="text-xl font-bold text-foreground">
          {editData ? "Edit Cash In" : "Cash In"}
        </h2>
      </div>

      <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-5">
        <div>
          <label className="mb-2 block ui-form-label">
            Date <span className="text-red-500">*</span>
          </label>
          <input
            type="date"
            className={`common-input ${errors.entryDate ? "border-red-500 focus:border-red-500" : ""}`}
            {...register("entryDate", { required: "Date is required" })}
          />
          {errors.entryDate && (
            <p className="mt-1 text-xs text-danger-text font-semibold">
              {errors.entryDate.message}
            </p>
          )}
        </div>

        <div>
          <label className="mb-2 block ui-form-label">SELECT PROJECT</label>
          <select
            className="common-input cursor-pointer"
            {...register("projectId", { required: "Project is required" })}
          >
            <option value="">Select a Project</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.siteName}
              </option>
            ))}
          </select>
          {errors.projectId && (
            <p className="mt-1 text-xs text-danger-text font-semibold">
              {errors.projectId.message}
            </p>
          )}
        </div>

        {/* SELECT INSTALLMENT — temporarily hidden for Construction Cash In
        <div>
          <label className="mb-2 block ui-form-label">SELECT INSTALLMENT</label>
          <select
            className="common-input cursor-pointer"
            {...register("installment", {
              required: "Installment is required",
            })}
          >
            <option value="">Select Installment</option>
            {installmentOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
          {errors.installment && (
            <p className="mt-1 text-xs text-danger-text font-semibold">
              {errors.installment.message}
            </p>
          )}
        </div>
        */}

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

        <PaymentDetailsFields
          register={register}
          errors={errors}
          watch={watch}
          setValue={setValue}
          narrow
          hideDate
          // Source of payment is currently not required for Construction Cash In
          hidePaymentSource={true}
        />

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={submitting}
            className="flex h-10 px-6 w-full items-center justify-center gap-2 rounded-md bg-primary hover:opacity-95 text-white font-bold text-sm tracking-wide transition-all cursor-pointer shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? (
              <Loader2 className="animate-spin" size={16} />
            ) : (
              <>
                <Coins size={16} />
                {editData ? "UPDATE PAYMENT" : "RECORD PAYMENT"}
              </>
            )}
          </button>
          {editData && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="flex h-10 px-6 items-center justify-center rounded-md bg-secondary text-secondary-foreground hover:bg-secondary/80 font-bold text-sm tracking-wide transition-all cursor-pointer shadow-sm"
            >
              Cancel
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
