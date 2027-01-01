import React, { useEffect, useRef, useState } from "react";
import {
  PlusSquare,
  Loader2,
  Save,
  Plus,
  Trash2,
  List,
  FilePenLine,
  AlertTriangle,
} from "lucide-react";
import ProductVariantSelect, {
  ProductVariantValue,
} from "@/components/ui/ProductVariantSelect";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Can } from "@/components/auth/Can";
import { PERMISSIONS } from "@/utils/helpers/permissions/permission-constants";
import { siteRoutes } from "@/utils/helpers/enums/routes.enum";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import useStore from "@/hooks/useStore";
import useSales from "../useHooks";
import useStocks from "@/containers/main/stocks/useHooks";
import useProductPrices from "@/containers/main/product-prices/useHooks";
import { IoArrowBackOutline } from "react-icons/io5";
import { validatePakistanMobile } from "@/utils/helpers/common/phone";
import PakistanPhoneInput from "@/components/ui/PakistanPhoneInput";
import MissingPurchasePriceField from "@/components/ui/MissingPurchasePriceField";
import {
  CashOutPaymentSource,
  SOURCE_PAYMENT_OPTIONS,
  formatMoney,
} from "@/utils/helpers/models/purchases/purchase.dto";
import {
  normalizeVariantId,
  skuMapKey,
} from "@/utils/helpers/models/product-sku";
import {
  CustomerType,
  CustomerTypeCategory,
  customerTypeCategoryLabel,
} from "@/utils/helpers/models/customer-types/customer-type.dto";
import {
  CommerceEntryStatus,
  computeLineTotal,
  computeSaleBalanceFromItems,
  computeSaleSubtotal,
  isDraftEntry,
  resolveSalePayment,
} from "@/utils/helpers/models/sales/sale.dto";
import { StockAvailability } from "@/utils/helpers/models/stocks/stock.dto";
import {
  confirmationPopup,
  errorToaster,
  warningToaster,
} from "@/utils/helpers/common/alert-service";
import { canAccessPurchasePrice } from "@/utils/helpers/permissions/purchase-price-access";

const CUSTOMER_TYPE_FIRST_MESSAGE = "First select the customer type";

const LockedFieldClick = ({
  locked,
  onLockedClick,
  children,
  className = "",
}: {
  locked: boolean;
  onLockedClick: () => void;
  children: React.ReactNode;
  className?: string;
}) => (
  <div
    className={className}
    onClick={() => {
      if (locked) onLockedClick();
    }}
  >
    <div className={locked ? "pointer-events-none" : undefined}>{children}</div>
  </div>
);

const isSaleAtLoss = (
  sellingRate: number | string | null | undefined,
  cost: number | null | undefined,
): boolean => {
  const rate = Number(sellingRate);
  const unitCost = Number(cost);
  return (
    Number.isFinite(rate) &&
    rate > 0 &&
    Number.isFinite(unitCost) &&
    unitCost > 0 &&
    rate < unitCost
  );
};

interface SaleLineInput {
  productId: string;
  productName: string;
  variantId: string;
  variantName: string;
  brandId?: string;
  brandName?: string;
  /** UI-only: product has several variants and none chosen yet. */
  variantRequired?: boolean;
  quantity: number | string;
  rate: number | string;
}

interface SaleFormInputs {
  customerTypeId: string;
  date: string;
  customerName: string;
  telephone: string;
  items: SaleLineInput[];
  payment: number | string;
  sourcePayment: CashOutPaymentSource | "";
  remarks: string;
}

const today = () => new Date().toISOString().slice(0, 10);

const emptyLine = (): SaleLineInput => ({
  productId: "",
  productName: "",
  variantId: "",
  variantName: "",
  brandId: "",
  brandName: "",
  variantRequired: false,
  quantity: "",
  rate: "",
});

export default function SaleCreate() {
  const { id } = useParams<{ id: string }>();
  const isEditMode = !!id;
  const navigate = useNavigate();
  const {
    createSale,
    getSaleById,
    updateSale,
    postSale,
    getCustomerTypes,
    getProductRate,
  } = useSales();
  const { getStockByProduct } = useStocks();
  const { getCurrentRate, upsertPrice } = useProductPrices();
  const { isLoading, getUser } = useStore();
  const canViewPurchasePrice = canAccessPurchasePrice(getUser()?.email);

  const [customerTypes, setCustomerTypes] = useState<CustomerType[]>([]);
  const [stockByProduct, setStockByProduct] = useState<
    Record<string, StockAvailability | null>
  >({});
  const [originalQtyByProduct, setOriginalQtyByProduct] = useState<
    Record<string, number>
  >({});
  /** ERP purchase/cost by sku: undefined=loading, null=missing, number=set */
  const [catalogCostBySku, setCatalogCostBySku] = useState<
    Record<string, number | null | undefined>
  >({});
  const [loadingRateIndex, setLoadingRateIndex] = useState<number | null>(null);
  const [liveCatalogLineIds, setLiveCatalogLineIds] = useState<
    Record<string, boolean>
  >({});
  const [entryStatus, setEntryStatus] = useState<string>(
    CommerceEntryStatus.POSTED,
  );
  const editingDraft = isEditMode && isDraftEntry(entryStatus);
  const editingPosted = isEditMode && !editingDraft;

  const {
    register,
    control,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<SaleFormInputs>({
    defaultValues: {
      customerTypeId: "",
      date: today(),
      customerName: "",
      telephone: "",
      items: [emptyLine()],
      payment: "",
      sourcePayment: "",
      remarks: "",
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "items",
  });

  const customerTypeId = watch("customerTypeId");
  const items = watch("items");
  const payment = watch("payment");
  const sourcePayment = watch("sourcePayment");

  const customerTypeOptions = [...customerTypes].sort((a, b) => {
    const aWalk = a.category === CustomerTypeCategory.WALK_IN ? 0 : 1;
    const bWalk = b.category === CustomerTypeCategory.WALK_IN ? 0 : 1;
    if (aWalk !== bWalk) return aWalk - bWalk;
    return String(a.name || "").localeCompare(String(b.name || ""));
  });

  const selectedCustomerType = customerTypeOptions.find(
    (ct) => String(ct.id) === String(customerTypeId),
  );
  const isWalkIn =
    selectedCustomerType?.category === CustomerTypeCategory.WALK_IN;
  const priceIsEditable = isWalkIn;
  const selectedCustomerTypeCategory = selectedCustomerType
    ? customerTypeCategoryLabel(selectedCustomerType.category)
    : "";
  const selectedCustomerTypeLabel = selectedCustomerType
    ? selectedCustomerType.name === selectedCustomerTypeCategory
      ? selectedCustomerType.name
      : `${selectedCustomerType.name} (${selectedCustomerTypeCategory})`
    : "";
  const priceSourceLabel = selectedCustomerTypeLabel
    ? `From ${selectedCustomerTypeLabel}${priceIsEditable ? " · editable" : ""}`
    : "From Customer Types";
  const saleFormLocked = !customerTypeId;
  const promptCustomerTypeFirst = () => {
    warningToaster(CUSTOMER_TYPE_FIRST_MESSAGE);
  };
  const prevCustomerTypeIdRef = useRef("");
  const isPickupPoint =
    selectedCustomerType?.category === CustomerTypeCategory.PICKUP_POINT;
  const isCustomerCategory =
    selectedCustomerType?.category === CustomerTypeCategory.CUSTOMER ||
    isWalkIn;
  const subtotal = computeSaleSubtotal(items || []);
  const resolvedPayment =
    editingPosted && sourcePayment === CashOutPaymentSource.CREDIT
      ? Math.min(Math.max(0, Number(payment) || 0), subtotal)
      : resolveSalePayment(sourcePayment, subtotal, payment);
  const balance = computeSaleBalanceFromItems(items || [], resolvedPayment);
  const paymentIsLocked =
    sourcePayment === CashOutPaymentSource.CASH ||
    sourcePayment === CashOutPaymentSource.CREDIT;

  useEffect(() => {
    // New sales only offer open customers; edit may keep a closed one.
    getCustomerTypes(setCustomerTypes, { activeOnly: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (isEditMode && id) {
      getSaleById(id, (data: any) => {
        const lines: SaleLineInput[] =
          Array.isArray(data?.items) && data.items.length > 0
            ? data.items.map((item: any) => ({
                productId: String(item.productId || ""),
                productName: item.productName || "",
                variantId: normalizeVariantId(item.variantId),
                variantName: item.variantName || "",
                brandId: item.brandId ? String(item.brandId) : "",
                brandName: item.brandName || "",
                quantity: item.quantity ?? "",
                rate: item.rate ?? "",
              }))
            : [
                {
                  productId: String(data?.productId || ""),
                  productName: data?.productName || "",
                  variantId: normalizeVariantId(data?.variantId),
                  variantName: data?.variantName || "",
                  brandId: data?.brandId ? String(data.brandId) : "",
                  brandName: data?.brandName || "",
                  quantity: data?.quantity ?? "",
                  rate: data?.rate ?? "",
                },
              ];

        // Keep a closed customer type selectable when editing an existing sale
        if (data?.customerType && data.customerType.isActive === false) {
          setCustomerTypes((prev) => {
            if (prev.some((ct) => ct.id === data.customerType.id)) return prev;
            return [...prev, data.customerType];
          });
        }

        setEntryStatus(data?.status || CommerceEntryStatus.POSTED);

        reset({
          customerTypeId: data?.customerTypeId || "",
          date: data?.date ? String(data.date).slice(0, 10) : today(),
          customerName: data?.customerName || "",
          telephone: data?.telephone || "",
          items: lines,
          payment: data?.payment ?? "",
          sourcePayment: data?.sourcePayment || "",
          remarks: data?.remarks || "",
        });

        const original: Record<string, number> = {};
        for (const line of lines) {
          if (!line.productId) continue;
          const key = skuMapKey(line.productId, line.variantId);
          original[key] = (original[key] || 0) + Number(line.quantity || 0);
        }
        setOriginalQtyByProduct(original);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isEditMode]);

  // Prefill empty prices when customer type changes (keep existing prices on edit).
  // Named customers and pickup points take the customer-type price on new sales.
  useEffect(() => {
    if (!customerTypeId) {
      prevCustomerTypeIdRef.current = "";
      return;
    }
    const previousCustomerTypeId = prevCustomerTypeIdRef.current;
    prevCustomerTypeIdRef.current = String(customerTypeId);
    const customerTypeChanged =
      !!previousCustomerTypeId &&
      previousCustomerTypeId !== String(customerTypeId);
    const selectedType = customerTypes.find(
      (ct) => String(ct.id) === String(customerTypeId),
    );
    const walkInSale =
      selectedType?.category === CustomerTypeCategory.WALK_IN;
    (items || []).forEach((item, index) => {
      if (!item?.productId || item?.variantRequired) return;
      const currentRate = Number(item.rate);
      const hasPrice = Number.isFinite(currentRate) && currentRate > 0;
      // Correcting the customer on an existing sale must keep the recorded rates.
      if (isEditMode && hasPrice) return;
      if (hasPrice && !(customerTypeChanged && !walkInSale)) return;
      setLoadingRateIndex(index);
      getProductRate(
        customerTypeId,
        String(item.productId),
        (fetchedRate) => {
          setLoadingRateIndex(null);
          if (fetchedRate !== null && fetchedRate !== undefined) {
            setValue(`items.${index}.rate`, fetchedRate, {
              shouldValidate: true,
            });
          }
        },
        normalizeVariantId(item.variantId),
        item.variantName,
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customerTypeId, customerTypes, isEditMode]);

  // Load stock for each selected product
  useEffect(() => {
    const skuLines = new Map<
      string,
      { productId: string; variantId: string; variantName?: string | null }
    >();
    (items || []).forEach((item) => {
      const productId = String(item?.productId || "");
      if (!productId || item?.variantRequired) return;
      const variantId = normalizeVariantId(item?.variantId);
      skuLines.set(skuMapKey(productId, variantId), {
        productId,
        variantId,
        variantName: item?.variantName,
      });
    });
    skuLines.forEach(({ productId, variantId, variantName }, key) => {
      if (stockByProduct[key] !== undefined) return;
      getStockByProduct(productId, variantId, variantName).then((info) => {
        setStockByProduct((prev) => ({ ...prev, [key]: info }));
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  // Load ERP purchase/cost for missing-price UI and loss warnings
  useEffect(() => {
    (items || []).forEach((item) => {
      const productId = String(item?.productId || "");
      if (!productId || item?.variantRequired) return;
      const variantId = normalizeVariantId(item?.variantId);
      const key = skuMapKey(productId, variantId);
      if (catalogCostBySku[key] !== undefined) return;
      setCatalogCostBySku((prev) => ({ ...prev, [key]: undefined }));
      getCurrentRate(productId, variantId, item.variantName).then((rate) => {
        setCatalogCostBySku((prev) => ({ ...prev, [key]: rate }));
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  // Keep Payment in sync with Source Payment + subtotal (Cash = full, Credit = 0)
  useEffect(() => {
    if (!sourcePayment) return;
    if (
      sourcePayment !== CashOutPaymentSource.CASH &&
      sourcePayment !== CashOutPaymentSource.CREDIT
    ) {
      return;
    }
    // Posted credit sales keep amounts already collected through Cash In.
    if (editingPosted && sourcePayment === CashOutPaymentSource.CREDIT) {
      const collected = Math.min(Math.max(0, Number(payment) || 0), subtotal);
      const current = Number(payment);
      if (!Number.isFinite(current) || Math.abs(current - collected) > 0.001) {
        setValue("payment", collected, {
          shouldValidate: true,
          shouldDirty: true,
        });
      }
      return;
    }
    const next = resolveSalePayment(sourcePayment, subtotal, payment);
    const current = Number(payment);
    if (!Number.isFinite(current) || Math.abs(current - next) > 0.001) {
      setValue("payment", next, { shouldValidate: true, shouldDirty: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourcePayment, subtotal, editingPosted]);

  /** `skuKey` = skuMapKey(productId, variantId) */
  const availableForProduct = (skuKey: string) => {
    if (!skuKey) return 0;
    const onHand = Number(stockByProduct[skuKey]?.quantity ?? 0);
    if (isEditMode) {
      return onHand + Number(originalQtyByProduct[skuKey] || 0);
    }
    return onHand;
  };

  const handleProductVariantChange = async (
    index: number,
    value: ProductVariantValue,
  ) => {
    if (!customerTypeId) return;
    const pid = value.productId;
    const variantId = normalizeVariantId(value.variantId);
    const current = items?.[index];
    const remappedSameVariant =
      !!value.preserveExistingRate ||
      (!!current?.productId &&
        String(current.productId) === String(pid) &&
        String(current.variantName || "").trim() ===
          String(value.variantName || "").trim() &&
        Number(current.rate) > 0);
    setValue(`items.${index}.productId`, pid, { shouldValidate: true });
    setValue(`items.${index}.productName`, value.productName, {
      shouldValidate: true,
    });
    setValue(`items.${index}.variantId`, variantId, { shouldValidate: true });
    setValue(`items.${index}.variantName`, value.variantName || "");
    setValue(`items.${index}.brandId`, value.brandId || "");
    setValue(`items.${index}.brandName`, value.brandName || "");
    setValue(`items.${index}.variantRequired`, !!value.requiresVariant);

    // Wait for the variant pick before loading rate/stock for multi-variant products.
    if (!pid || value.requiresVariant) return;

    if (pid && customerTypeId && !remappedSameVariant) {
      setLoadingRateIndex(index);
      getProductRate(
        customerTypeId,
        pid,
        (fetchedRate) => {
          setLoadingRateIndex(null);
          if (fetchedRate !== null && fetchedRate !== undefined) {
            setValue(`items.${index}.rate`, fetchedRate, {
              shouldValidate: true,
            });
          }
        },
        variantId,
        value.variantName,
      );
    }

    const key = skuMapKey(pid, variantId);
    if (pid && stockByProduct[key] === undefined) {
      const info = await getStockByProduct(pid, variantId, value.variantName);
      setStockByProduct((prev) => ({ ...prev, [key]: info }));
    }

    if (pid && catalogCostBySku[key] === undefined) {
      setCatalogCostBySku((prev) => ({ ...prev, [key]: undefined }));
      const cost = await getCurrentRate(pid, variantId, value.variantName);
      setCatalogCostBySku((prev) => ({ ...prev, [key]: cost }));
    }
  };

  const saveCatalogCost = async (
    productId: string,
    productName: string,
    variantId: string,
    variantName: string | null | undefined,
    rate: number,
  ) => {
    const ok = await upsertPrice({
      productId: String(productId),
      productName: productName || "Product",
      variantId: normalizeVariantId(variantId),
      variantName: variantName || null,
      rate,
    });
    if (ok) {
      const key = skuMapKey(productId, variantId);
      setCatalogCostBySku((prev) => ({ ...prev, [key]: rate }));
    }
    return ok;
  };

  const submitSale = async (
    data: SaleFormInputs,
    status: CommerceEntryStatus,
  ) => {
    const isDraft = status === CommerceEntryStatus.DRAFT;
    const cleanedItems = (data.items || [])
      .filter((item) => item.productId && item.productName)
      .map((item) => ({
        productId: String(item.productId),
        productName: item.productName,
        variantId: normalizeVariantId(item.variantId),
        variantName: item.variantName || null,
        ...(item.brandId ? { brandId: String(item.brandId) } : {}),
        ...(item.brandName ? { brandName: item.brandName } : {}),
        quantity: Number(item.quantity),
        rate: Number(item.rate),
      }));

    if (!data.customerTypeId) {
      warningToaster(CUSTOMER_TYPE_FIRST_MESSAGE);
      return;
    }

    if (!cleanedItems.length) {
      errorToaster("Add at least one product");
      return;
    }

    for (const [index, item] of cleanedItems.entries()) {
      if (!Number.isFinite(item.quantity) || item.quantity <= 0) {
        errorToaster(`Line ${index + 1}: quantity must be greater than 0`);
        return;
      }
      if (!Number.isFinite(item.rate) || item.rate <= 0) {
        errorToaster(`Line ${index + 1}: price must be greater than 0`);
        return;
      }
    }

    const missingCostLines: string[] = [];
    let costStillLoading = false;
    for (const [index, item] of cleanedItems.entries()) {
      const cost =
        catalogCostBySku[skuMapKey(item.productId, item.variantId)];
      if (cost === undefined) {
        costStillLoading = true;
        continue;
      }
      if (cost == null) {
        const label = item.variantName
          ? `${item.productName} · ${item.variantName}`
          : item.productName;
        missingCostLines.push(`Line ${index + 1} (${label})`);
      }
    }
    if (costStillLoading) {
      errorToaster("Still checking ERP cost. Wait a moment and try again.");
      return;
    }
    if (missingCostLines.length) {
      errorToaster(
        `ERP cost is not set for ${missingCostLines.join(", ")}. Add the cost on Product Prices before selling.`,
      );
      return;
    }

    const lossLines = cleanedItems
      .map((item, index) => {
        const cost = catalogCostBySku[skuMapKey(item.productId, item.variantId)];
        if (!isSaleAtLoss(item.rate, cost)) return null;
        return {
          index: index + 1,
          name: item.productName,
          rate: item.rate,
          cost: Number(cost),
        };
      })
      .filter(Boolean) as Array<{
      index: number;
      name: string;
      rate: number;
      cost: number;
    }>;

    if (!isDraft && lossLines.length > 0) {
      const detail = lossLines
        .map(
          (line) =>
            `Line ${line.index} (${line.name}): sell ${formatMoney(line.rate)} vs cost ${formatMoney(line.cost)}`,
        )
        .join(" · ");
      const confirmed = await confirmationPopup(
        "Sale at a loss",
        `Priced below ERP purchase cost — ${detail}. Continue and save anyway?`,
      );
      if (!confirmed?.isConfirmed) return;
    }

    if (!isDraft && !data.sourcePayment) {
      errorToaster("Source of payment is required to record the sale");
      return;
    }

    const saleSubtotal = computeSaleSubtotal(cleanedItems);
    const paymentAmount =
      editingPosted && data.sourcePayment === CashOutPaymentSource.CREDIT
        ? Math.min(Math.max(0, Number(data.payment) || 0), saleSubtotal)
        : resolveSalePayment(
            data.sourcePayment || CashOutPaymentSource.CASH,
            saleSubtotal,
            data.payment,
          );

    if (
      !isDraft &&
      data.sourcePayment === CashOutPaymentSource.PARTIAL
    ) {
      if (paymentAmount <= 0 || paymentAmount >= saleSubtotal) {
        errorToaster(
          "Partial payment must be greater than 0 and less than the subtotal",
        );
        return;
      }
    }

    const payload: any = {
      customerTypeId: data.customerTypeId,
      date: data.date,
      items: cleanedItems,
      payment: paymentAmount,
      sourcePayment: data.sourcePayment || CashOutPaymentSource.CASH,
      status,
      ...(data.remarks ? { remarks: data.remarks.trim() } : {}),
    };

    if (isCustomerCategory || isPickupPoint) {
      const name = data.customerName?.trim();
      const phone = data.telephone?.trim();
      if (name) payload.customerName = name;
      if (phone) payload.telephone = phone;
    }

    if (isEditMode && id) {
      if (editingDraft && status === CommerceEntryStatus.POSTED) {
        await postSale(id, payload);
      } else {
        await updateSale(id, payload);
      }
    } else {
      await createSale(payload);
    }
  };

  const onSaveDraft = handleSubmit((data) =>
    submitSale(data, CommerceEntryStatus.DRAFT),
  );
  const onSubmitForm = handleSubmit((data) =>
    submitSale(data, CommerceEntryStatus.POSTED),
  );

  const goToBack = () => navigate(-1);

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
              {isEditMode
                ? editingDraft
                  ? "Edit Draft Sale"
                  : "Edit Sale"
                : "Record Sale"}
            </h1>
            {editingDraft ? (
              <p className="text-sm text-muted-foreground mt-1">
                Draft — stock is not updated until you record this as a sale.
              </p>
            ) : null}
          </div>
        </div>
        {!isEditMode && (
          <Can permission={PERMISSIONS.SALES_READ}>
            <Link
              to={siteRoutes.salesList}
              className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-primary hover:opacity-90 font-bold text-white transition-all duration-200 shadow-sm hover:shadow-md cursor-pointer whitespace-nowrap text-sm"
            >
              <List size={18} />
              Sales List
            </Link>
          </Can>
        )}
      </div>

      <form
        id="sale-create-form"
        onSubmit={(event) => {
          if (saleFormLocked) {
            event.preventDefault();
            promptCustomerTypeFirst();
            return;
          }
          onSubmitForm(event);
        }}
        className="mt-8 w-full animate-slide-up space-y-6"
      >
        <hr className="border-border-main" />

        <div className="grid gap-6 grid-cols-1 md:grid-cols-2">
          <div>
            <label className="mb-2 block ui-form-label">Customer Type</label>
            <select
              className={`common-input bg-card ${errors.customerTypeId ? "border-red-500 focus:border-red-500" : ""}`}
              {...register("customerTypeId", {
                required: "Customer type is required",
              })}
            >
              <option value="">Select Customer Type</option>
              {customerTypeOptions.map((ct) => (
                <option key={ct.id} value={ct.id}>
                  {`${ct.name} (${customerTypeCategoryLabel(ct.category)})${
                    ct.isActive === false ? " — Closed" : ""
                  }`}
                </option>
              ))}
            </select>
            {errors.customerTypeId && (
              <p className="mt-1 text-xs text-danger-text font-semibold">
                {errors.customerTypeId.message}
              </p>
            )}
            {saleFormLocked ? (
              <p className="mt-1 text-xs text-muted-foreground">
                Select a customer type first to continue.
              </p>
            ) : null}
          </div>

          <LockedFieldClick
            locked={saleFormLocked}
            onLockedClick={promptCustomerTypeFirst}
          >
            <label className="mb-2 block ui-form-label">Date</label>
            <input
              type="date"
              disabled={saleFormLocked}
              className={`common-input ${saleFormLocked ? "bg-muted-foreground/5 cursor-not-allowed" : ""} ${errors.date ? "border-red-500 focus:border-red-500" : ""}`}
              {...register("date", { required: "Date is required" })}
            />
            {errors.date && (
              <p className="mt-1 text-xs text-danger-text font-semibold">
                {errors.date.message}
              </p>
            )}
          </LockedFieldClick>

          {isCustomerCategory ? (
            <>
              <div>
                <label className="mb-2 block ui-form-label">
                  Customer Name
                  <span className="text-muted-foreground font-normal">
                    {" "}
                    (optional)
                  </span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Ali Raza"
                  disabled={saleFormLocked}
                  className={`common-input ${errors.customerName ? "border-red-500 focus:border-red-500" : ""}`}
                  {...register("customerName")}
                />
                {errors.customerName && (
                  <p className="mt-1 text-xs text-danger-text font-semibold">
                    {errors.customerName.message}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-2 block ui-form-label">
                  Telephone
                  <span className="text-muted-foreground font-normal">
                    {" "}
                    (optional)
                  </span>
                </label>
                <Controller
                  name="telephone"
                  control={control}
                  rules={{
                    validate: (value) =>
                      validatePakistanMobile(value, { optional: true }),
                  }}
                  render={({ field }) => (
                    <PakistanPhoneInput
                      name={field.name}
                      value={field.value}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      hasError={!!errors.telephone}
                      disabled={saleFormLocked}
                    />
                  )}
                />
                {errors.telephone && (
                  <p className="mt-1 text-xs text-danger-text font-semibold">
                    {errors.telephone.message}
                  </p>
                )}
              </div>
            </>
          ) : null}
        </div>

        {/* Products */}
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h2 className="text-base font-bold text-foreground">Products</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Add one or more products to this sale
              </p>
            </div>
            <LockedFieldClick
              locked={saleFormLocked}
              onLockedClick={promptCustomerTypeFirst}
            >
              <button
                type="button"
                onClick={() => append(emptyLine())}
                disabled={saleFormLocked}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md border border-border-main bg-card text-foreground text-xs font-semibold hover:bg-muted-foreground/5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Plus size={14} />
                Add Product
              </button>
            </LockedFieldClick>
          </div>

          {(() => {
            const readyLines = (items || []).filter(
              (line) => line?.productId && !line.variantRequired,
            );
            const missingCostCount = readyLines.filter((line) => {
              const cost =
                catalogCostBySku[skuMapKey(line.productId, line.variantId)];
              return cost === null;
            }).length;
            const lossCount = readyLines.filter((line) => {
              const cost =
                catalogCostBySku[skuMapKey(line.productId, line.variantId)];
              return isSaleAtLoss(line.rate, cost);
            }).length;
            return (
              <>
                {missingCostCount > 0 ? (
                  <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 flex items-start gap-2.5">
                    <AlertTriangle
                      size={18}
                      className="text-red-700 dark:text-red-400 shrink-0 mt-0.5"
                    />
                    <div>
                      <p className="text-sm font-bold text-red-800 dark:text-red-300">
                        ERP cost required
                      </p>
                      <p className="text-xs text-red-800/90 dark:text-red-300/90 mt-0.5">
                        {missingCostCount} product line
                        {missingCostCount === 1 ? "" : "s"}{" "}
                        {missingCostCount === 1 ? "has" : "have"} no cost on
                        Product Prices. Add the cost before this sale can be
                        recorded.
                      </p>
                    </div>
                  </div>
                ) : null}
                {lossCount > 0 ? (
                  <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 flex items-start gap-2.5">
                    <AlertTriangle
                      size={18}
                      className="text-amber-700 dark:text-amber-400 shrink-0 mt-0.5"
                    />
                    <div>
                      <p className="text-sm font-bold text-amber-800 dark:text-amber-300">
                        Loss warning
                      </p>
                      <p className="text-xs text-amber-800/90 dark:text-amber-300/90 mt-0.5">
                        {lossCount} product line{lossCount === 1 ? "" : "s"}{" "}
                        {lossCount === 1 ? "is" : "are"} priced below ERP purchase
                        cost. Review highlighted lines before saving.
                      </p>
                    </div>
                  </div>
                ) : null}
              </>
            );
          })()}

          <div className="space-y-4">
            {fields.map((field, index) => {
              const line = items?.[index];
              const pid = String(line?.productId || "");
              const lineSkuKey = pid ? skuMapKey(pid, line?.variantId) : "";
              const available = availableForProduct(lineSkuKey);
              const lineTotal = computeLineTotal(
                line?.quantity ?? 0,
                line?.rate ?? 0,
              );
              const lineCost = catalogCostBySku[lineSkuKey];
              const missingCost = !!pid && !line?.variantRequired && lineCost === null;
              const atLoss = isSaleAtLoss(line?.rate, lineCost);
              const lossPerUnit =
                atLoss && lineCost != null
                  ? Number(lineCost) - Number(line?.rate || 0)
                  : 0;

              return (
                <div
                  key={field.id}
                  className={`rounded-xl border bg-card p-4 space-y-4 ${
                    missingCost
                      ? "border-red-500/50 ring-1 ring-red-500/20"
                      : atLoss
                        ? "border-amber-500/50 ring-1 ring-amber-500/20"
                        : "border-border-main"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Product {index + 1}
                    </span>
                    {fields.length > 1 ? (
                      <LockedFieldClick
                        locked={saleFormLocked}
                        onLockedClick={promptCustomerTypeFirst}
                      >
                        <button
                          type="button"
                          onClick={() => remove(index)}
                          disabled={saleFormLocked}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-danger-text hover:opacity-80 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <Trash2 size={14} />
                          Remove
                        </button>
                      </LockedFieldClick>
                    ) : null}
                  </div>

                  <div className="grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-4">
                    <LockedFieldClick
                      locked={saleFormLocked}
                      onLockedClick={promptCustomerTypeFirst}
                      className="md:col-span-2"
                    >
                      <label className="mb-2 block ui-form-label">
                        Product Name
                      </label>
                      <ProductVariantSelect
                        productId={pid}
                        productName={line?.productName || ""}
                        variantId={line?.variantId || ""}
                        variantName={line?.variantName || null}
                        disabled={saleFormLocked}
                        preserveSnapshot={
                          isEditMode &&
                          !!pid &&
                          !liveCatalogLineIds[field.id]
                        }
                        onRequestChange={() =>
                          setLiveCatalogLineIds((prev) => ({
                            ...prev,
                            [field.id]: true,
                          }))
                        }
                        onChange={(value) =>
                          handleProductVariantChange(index, value)
                        }
                        productError={errors.items?.[index]?.productId?.message}
                        variantError={errors.items?.[index]?.variantId?.message}
                      />
                      <input
                        type="hidden"
                        {...register(`items.${index}.productId` as const, {
                          required: "Product is required",
                        })}
                      />
                      <input
                        type="hidden"
                        {...register(`items.${index}.productName` as const)}
                      />
                      <input
                        type="hidden"
                        {...register(`items.${index}.variantId` as const, {
                          validate: (v, formValues) =>
                            !formValues.items?.[index]?.variantRequired ||
                            !!v ||
                            !!String(
                              formValues.items?.[index]?.variantName || "",
                            ).trim() ||
                            "Variant is required",
                        })}
                      />
                      <input
                        type="hidden"
                        {...register(`items.${index}.variantName` as const)}
                      />
                    </LockedFieldClick>

                    <LockedFieldClick
                      locked={saleFormLocked}
                      onLockedClick={promptCustomerTypeFirst}
                    >
                      <label className="mb-2 block ui-form-label">
                        Quantity
                      </label>
                      <input
                        type="number"
                        step="1"
                        min="1"
                        placeholder="e.g. 10"
                        disabled={saleFormLocked}
                        className={`common-input ${saleFormLocked ? "bg-muted-foreground/5 cursor-not-allowed" : ""} ${errors.items?.[index]?.quantity ? "border-red-500 focus:border-red-500" : ""}`}
                        {...register(`items.${index}.quantity` as const, {
                          required: "Quantity is required",
                          valueAsNumber: true,
                          min: {
                            value: 1,
                            message: "Quantity must be at least 1",
                          },
                        })}
                      />
                      {pid ? (
                        <p
                          className={`mt-1 text-xs font-semibold ${
                            available <= 0
                              ? "text-muted-foreground"
                              : "text-emerald-600"
                          }`}
                        >
                          Available for this variant: {available}
                          {available > 0
                            ? " (FIFO — oldest batch sold first)"
                            : " — sales allowed while stock is being finalized"}
                        </p>
                      ) : null}
                    </LockedFieldClick>

                    <LockedFieldClick
                      locked={saleFormLocked}
                      onLockedClick={promptCustomerTypeFirst}
                    >
                      <div className="mb-2 flex items-baseline justify-between gap-2">
                        <label className="ui-form-label shrink-0">Price</label>
                        <span
                          className="min-w-0 truncate text-[11px] font-medium normal-case tracking-normal text-muted-foreground"
                          title={
                            customerTypeId
                              ? `This price comes from Customer Types${
                                  selectedCustomerTypeLabel
                                    ? `: ${selectedCustomerTypeLabel}`
                                    : ""
                                }${
                                  priceIsEditable
                                    ? ". Walk-in sales can change it."
                                    : "."
                                }`
                              : "This price comes from Customer Types."
                          }
                        >
                          {priceSourceLabel}
                        </span>
                      </div>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        readOnly={saleFormLocked || !priceIsEditable}
                        disabled={saleFormLocked}
                        placeholder={
                          loadingRateIndex === index
                            ? "Loading price..."
                            : priceIsEditable
                              ? "e.g. 1300"
                              : "Customer type price"
                        }
                        className={`common-input font-semibold ${
                          saleFormLocked || !priceIsEditable
                            ? "bg-muted-foreground/5 cursor-not-allowed text-foreground"
                            : ""
                        } ${
                          errors.items?.[index]?.rate
                            ? "border-red-500 focus:border-red-500"
                            : atLoss
                              ? "border-amber-500 focus:border-amber-500"
                              : ""
                        }`}
                        {...register(`items.${index}.rate` as const, {
                          required: "Price is required",
                          valueAsNumber: true,
                          min: {
                            value: 0.01,
                            message: "Price must be greater than 0",
                          },
                        })}
                      />
                      <p className="mt-1 text-xs font-semibold text-foreground">
                        Line total: {formatMoney(lineTotal)}
                      </p>
                      {atLoss ? (
                        <div className="mt-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-2 flex items-start gap-2">
                          <AlertTriangle
                            size={14}
                            className="text-amber-700 dark:text-amber-400 shrink-0 mt-0.5"
                          />
                          <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                            Selling at a loss
                            {canViewPurchasePrice && lineCost != null
                              ? ` — cost ${formatMoney(lineCost)}, below by ${formatMoney(lossPerUnit)} / unit`
                              : " — price is below ERP purchase cost"}
                          </p>
                        </div>
                      ) : null}
                    </LockedFieldClick>

                    {pid &&
                    !line?.variantRequired &&
                    (canViewPurchasePrice || lineCost == null) ? (
                      <LockedFieldClick
                        locked={saleFormLocked}
                        onLockedClick={promptCustomerTypeFirst}
                        className="md:col-span-2 lg:col-span-3"
                      >
                        <label className="mb-2 block ui-form-label">
                          Purchase cost (ERP)
                        </label>
                        <MissingPurchasePriceField
                          rate={lineCost}
                          disabled={saleFormLocked}
                          productName={
                            line?.productName
                              ? `${line.productName}${line.variantName ? ` · ${line.variantName}` : ""}`
                              : undefined
                          }
                          onSave={(cost) =>
                            saveCatalogCost(
                              pid,
                              line?.productName || "",
                              line?.variantId || "",
                              line?.variantName,
                              cost,
                            )
                          }
                        />
                      </LockedFieldClick>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid gap-6 grid-cols-1 md:grid-cols-2">
          <LockedFieldClick
            locked={saleFormLocked}
            onLockedClick={promptCustomerTypeFirst}
          >
            <label className="mb-2 block ui-form-label">Subtotal</label>
            <input
              type="text"
              readOnly
              value={formatMoney(subtotal)}
              className="common-input bg-muted-foreground/5 cursor-not-allowed text-muted-foreground font-semibold"
            />
          </LockedFieldClick>

          <LockedFieldClick
            locked={saleFormLocked}
            onLockedClick={promptCustomerTypeFirst}
          >
            <label className="mb-2 block ui-form-label">Source Payment</label>
            <select
              disabled={saleFormLocked}
              className={`common-input bg-card ${saleFormLocked ? "bg-muted-foreground/5 cursor-not-allowed" : ""} ${errors.sourcePayment ? "border-red-500 focus:border-red-500" : ""}`}
              {...register("sourcePayment")}
            >
              <option value="">Select Source Payment</option>
              {SOURCE_PAYMENT_OPTIONS.map((source) => (
                <option key={source} value={source}>
                  {source}
                </option>
              ))}
            </select>
            {errors.sourcePayment && (
              <p className="mt-1 text-xs text-danger-text font-semibold">
                {errors.sourcePayment.message}
              </p>
            )}
          </LockedFieldClick>

          <LockedFieldClick
            locked={saleFormLocked}
            onLockedClick={promptCustomerTypeFirst}
          >
            <label className="mb-2 block ui-form-label">Payment</label>
            <input
              type="number"
              step="0.01"
              min="0"
              placeholder={
                sourcePayment === CashOutPaymentSource.CASH
                  ? "Full amount (Cash)"
                  : sourcePayment === CashOutPaymentSource.CREDIT
                    ? "0 (Credit)"
                    : "e.g. 5000.50"
              }
              disabled={saleFormLocked}
              readOnly={paymentIsLocked}
              className={`common-input ${saleFormLocked || paymentIsLocked ? "bg-muted-foreground/5 cursor-not-allowed text-muted-foreground font-semibold" : ""} ${errors.payment ? "border-red-500 focus:border-red-500" : ""}`}
              {...register("payment", {
                valueAsNumber: true,
                min: { value: 0, message: "Payment cannot be negative" },
              })}
            />
            {paymentIsLocked ? (
              <p className="mt-1 text-xs text-muted-foreground">
                {sourcePayment === CashOutPaymentSource.CASH
                  ? "Cash sales auto-fill payment with the full subtotal."
                  : editingPosted
                    ? "Posted credit sales keep amounts already collected through Cash In."
                    : "Credit sales set payment to 0; balance equals the subtotal."}
              </p>
            ) : null}
            {errors.payment && (
              <p className="mt-1 text-xs text-danger-text font-semibold">
                {errors.payment.message}
              </p>
            )}
          </LockedFieldClick>

          <LockedFieldClick
            locked={saleFormLocked}
            onLockedClick={promptCustomerTypeFirst}
          >
            <label className="mb-2 block ui-form-label">Balance</label>
            <input
              type="text"
              readOnly
              value={formatMoney(balance)}
              className="common-input bg-muted-foreground/5 cursor-not-allowed text-muted-foreground font-semibold"
            />
          </LockedFieldClick>

          <LockedFieldClick
            locked={saleFormLocked}
            onLockedClick={promptCustomerTypeFirst}
            className="md:col-span-2"
          >
            <label className="mb-2 block ui-form-label">Remarks</label>
            <textarea
              placeholder="e.g. Delivered same day"
              rows={3}
              disabled={saleFormLocked}
              className={`common-input py-3 resize-none ${saleFormLocked ? "bg-muted-foreground/5 cursor-not-allowed" : ""}`}
              {...register("remarks")}
            />
          </LockedFieldClick>
        </div>

        <div className="flex justify-end gap-3 flex-wrap pt-4 border-t border-border-main/60">
          {(!isEditMode || editingDraft) && (
            <LockedFieldClick
              locked={saleFormLocked}
              onLockedClick={promptCustomerTypeFirst}
            >
              <button
                type="button"
                onClick={onSaveDraft}
                disabled={isLoading || saleFormLocked}
                className="flex h-10 px-6 items-center justify-center gap-2 rounded-md border border-border-main bg-card hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold text-foreground text-sm transition-all cursor-pointer shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <Loader2 className="animate-spin" size={16} />
                ) : (
                  <>
                    <FilePenLine size={18} />
                    Save as Draft
                  </>
                )}
              </button>
            </LockedFieldClick>
          )}
          <LockedFieldClick
            locked={saleFormLocked}
            onLockedClick={promptCustomerTypeFirst}
          >
          <button
            type="submit"
            disabled={isLoading || saleFormLocked}
            className="flex h-10 px-6 items-center justify-center gap-2 rounded-md bg-primary hover:opacity-95 font-semibold text-white text-sm transition-all cursor-pointer shadow-sm disabled:opacity-50 disabled:cursor-not-allowed animate-fade-in"
          >
            {isLoading ? (
              <Loader2 className="animate-spin" size={16} />
            ) : (
              <>
                {isEditMode && !editingDraft ? (
                  <Save size={18} />
                ) : (
                  <PlusSquare size={18} />
                )}
                {editingDraft
                  ? "Record as Sale"
                  : isEditMode
                    ? "Save Changes"
                    : "Record Sale"}
              </>
            )}
          </button>
          </LockedFieldClick>
        </div>
      </form>
    </div>
  );
}
