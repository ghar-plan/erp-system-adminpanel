import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  BookOpen,
  Banknote,
  Scale,
  ShoppingCart,
  ReceiptText,
  Eye,
  Search,
  FileText,
  Share2,
  Loader2,
  Package,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import PurchaseLedger from "./purchase-ledger";
import { usePermissions } from "@/hooks/usePermissions";
import Button from "@/components/ui/Button";
import Pagination from "@/components/particles/table/pagination";
import DataNotFound from "@/components/particles/table/data-not-found";
import { Sales_APIS } from "@/libs/apis/sales.api";
import { CustomerTypes_APIS } from "@/libs/apis/customer-types.api";
import {
  CustomerType,
  customerTypeCategoryLabel,
} from "@/utils/helpers/models/customer-types/customer-type.dto";
import {
  formatMoney,
  SOURCE_PAYMENT_OPTIONS,
} from "@/utils/helpers/models/purchases/purchase.dto";
import { siteRoutes } from "@/utils/helpers/enums/routes.enum";
import { CanIf } from "@/components/auth/Can";
import { PERMISSIONS } from "@/utils/helpers/permissions/permission-constants";
import {
  downloadLedgerPdf,
  sanitizePdfFileName,
  shareLedgerPdf,
} from "@/utils/helpers/models/ledger/ledger-pdf";
import {
  CUSTOMER_LEDGER_FILTERS_KEY,
  CUSTOMER_LEDGER_TAB_KEY,
  loadListFilters,
  resolveRestoredPage,
  saveListFilters,
} from "@/utils/helpers/common/list-filters-storage";

interface LedgerEntry {
  id: string;
  saleId?: string;
  entryType?: "SALE" | "PAYMENT";
  date: string;
  customerName: string | null;
  customerTypeName?: string | null;
  telephone: string | null;
  productName: string;
  particulars?: string;
  quantity: number;
  rate?: number | null;
  lineTotal?: number | null;
  cashOut?: number;
  cashIn?: number;
  amount: number;
  payment: number;
  balance: number;
  sourcePayment: string;
  remarks: string | null;
  runningBalance: number;
  paymentParts?: number[];
  mergedCount?: number;
}

interface LedgerSummary {
  totalEntries: number;
  totalAmount: number;
  totalPayment: number;
  totalBalance: number;
  grossProfit: number;
}

interface LedgerCustomerType {
  id: string;
  name: string;
  category: string;
  pickupPointName: string | null;
}

export default function CustomerLedger() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { hasPermission } = usePermissions();
  const canSales =
    hasPermission(PERMISSIONS.LEDGER_SALES) ||
    hasPermission(PERMISSIONS.SALES_READ);
  const canPurchases =
    hasPermission(PERMISSIONS.LEDGER_PURCHASES) ||
    hasPermission(PERMISSIONS.PURCHASES_READ);
  const savedLedgerTab = loadListFilters(CUSTOMER_LEDGER_TAB_KEY, {
    tab: "sales" as "sales" | "purchases",
  }).tab;
  const requestedTab =
    searchParams.get("tab") === "purchases" ||
    (!searchParams.get("tab") && savedLedgerTab === "purchases")
      ? "purchases"
      : "sales";
  const tab =
    requestedTab === "purchases" && canPurchases
      ? "purchases"
      : canSales
        ? "sales"
        : "purchases";

  const setTab = (next: "sales" | "purchases") => {
    saveListFilters(CUSTOMER_LEDGER_TAB_KEY, { tab: next });
    const params = new URLSearchParams(searchParams);
    params.set("tab", next);
    if (next === "sales") params.delete("supplierName");
    else params.delete("customerTypeId");
    setSearchParams(params, { replace: true });
  };
  const [customerTypes, setCustomerTypes] = useState<CustomerType[]>([]);
  const savedLedger = loadListFilters(CUSTOMER_LEDGER_FILTERS_KEY, {
    customerTypeId: "",
    startDate: "",
    endDate: "",
    sourcePayment: "",
    page: 1,
    limit: 25,
  });
  const urlCustomerTypeId = searchParams.get("customerTypeId") || "";
  const urlSourcePayment = searchParams.get("sourcePayment") || "";
  const initialCustomerTypeId =
    urlCustomerTypeId || String(savedLedger.customerTypeId || "");
  const initialSourcePayment =
    urlSourcePayment || String(savedLedger.sourcePayment || "");
  // Draft = form values. Applied = last API query (title/summary follow applied only).
  const [draftCustomerTypeId, setDraftCustomerTypeId] = useState(
    initialCustomerTypeId,
  );
  const [draftStartDate, setDraftStartDate] = useState(
    String(savedLedger.startDate || ""),
  );
  const [draftEndDate, setDraftEndDate] = useState(
    String(savedLedger.endDate || ""),
  );
  const [draftSourcePayment, setDraftSourcePayment] = useState(
    initialSourcePayment,
  );
  const [appliedCustomerTypeId, setAppliedCustomerTypeId] = useState(
    initialCustomerTypeId,
  );
  const [appliedStartDate, setAppliedStartDate] = useState(
    String(savedLedger.startDate || ""),
  );
  const [appliedEndDate, setAppliedEndDate] = useState(
    String(savedLedger.endDate || ""),
  );
  const [appliedSourcePayment, setAppliedSourcePayment] = useState(
    initialSourcePayment,
  );
  const [page, setPage] = useState(Number(savedLedger.page) || 1);
  const [limit, setLimit] = useState(Number(savedLedger.limit) || 25);

  useEffect(() => {
    saveListFilters(CUSTOMER_LEDGER_FILTERS_KEY, {
      customerTypeId: appliedCustomerTypeId,
      startDate: appliedStartDate,
      endDate: appliedEndDate,
      sourcePayment: appliedSourcePayment,
      page,
      limit,
    });
  }, [
    appliedCustomerTypeId,
    appliedStartDate,
    appliedEndDate,
    appliedSourcePayment,
    page,
    limit,
  ]);
  const [totalElements, setTotalElements] = useState(0);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [summary, setSummary] = useState<LedgerSummary>({
    totalEntries: 0,
    totalAmount: 0,
    totalPayment: 0,
    totalBalance: 0,
    grossProfit: 0,
  });
  const [ledgerCustomerType, setLedgerCustomerType] =
    useState<LedgerCustomerType | null>(null);
  const [loading, setLoading] = useState(false);
  const [hasQueried, setHasQueried] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [sharingPdf, setSharingPdf] = useState(false);

  const fetchLedger = async (
    nextPage = page,
    nextLimit = limit,
    customerTypeId = appliedCustomerTypeId,
    from = appliedStartDate,
    to = appliedEndDate,
    paymentSource = appliedSourcePayment,
  ) => {
    setLoading(true);
    setHasQueried(true);
    try {
      const params: Record<string, any> = {
        limit: nextLimit,
        offset: (nextPage - 1) * nextLimit,
      };
      if (customerTypeId) params.customerTypeId = customerTypeId;
      if (from) params.startDate = from;
      if (to) params.endDate = to;
      if (paymentSource) params.sourcePayment = paymentSource;

      const response: any = await Sales_APIS.getLedger(params);
      if (response?.status && response.data) {
        setEntries(response.data.entries || []);
        setSummary(
          response.data.summary || {
            totalEntries: 0,
            totalAmount: 0,
            totalPayment: 0,
            totalBalance: 0,
            grossProfit: 0,
          },
        );
        setLedgerCustomerType(response.data.customerType || null);
        setTotalElements(response.data.total || 0);
        setPage(nextPage);
        setLimit(nextLimit);
      } else {
        setEntries([]);
        setTotalElements(0);
        setLedgerCustomerType(null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!canSales) return;
    CustomerTypes_APIS.getAllWithoutPagination().then((response: any) => {
      if (response?.status && Array.isArray(response.data)) {
        const list: CustomerType[] = response.data;
        setCustomerTypes(list);

        const fromUrl = searchParams.get("customerTypeId");
        const sourceFromUrl = searchParams.get("sourcePayment") || "";
        const saved = loadListFilters(CUSTOMER_LEDGER_FILTERS_KEY, {
          customerTypeId: "",
          startDate: "",
          endDate: "",
          sourcePayment: "",
          page: 1,
          limit: 25,
        });
        const preferredTypeId = fromUrl || String(saved.customerTypeId || "");
        const urlMatch =
          preferredTypeId && list.some((ct) => ct.id === preferredTypeId)
            ? preferredTypeId
            : "";
        const nextSource =
          sourceFromUrl || String(saved.sourcePayment || "");
        const nextStart = String(saved.startDate || "");
        const nextEnd = String(saved.endDate || "");
        const nextPage = resolveRestoredPage(
          searchParams,
          ["customerTypeId", "sourcePayment"],
          saved,
          {
            customerTypeId: fromUrl || "",
            sourcePayment: sourceFromUrl,
          },
        );
        const nextLimit = Number(saved.limit) || limit;
        setDraftCustomerTypeId(urlMatch);
        setDraftSourcePayment(nextSource);
        setDraftStartDate(nextStart);
        setDraftEndDate(nextEnd);
        setAppliedCustomerTypeId(urlMatch);
        setAppliedSourcePayment(nextSource);
        setAppliedStartDate(nextStart);
        setAppliedEndDate(nextEnd);
        fetchLedger(nextPage, nextLimit, urlMatch, nextStart, nextEnd, nextSource);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Deep-link / browser back: sync from URL and fetch once (not on draft dropdown changes).
  useEffect(() => {
    if (searchParams.get("tab") === "purchases") return;
    const fromUrl = searchParams.get("customerTypeId") || "";
    const sourceFromUrl = searchParams.get("sourcePayment") || "";
    if (!fromUrl && !sourceFromUrl) {
      return;
    }
    if (
      fromUrl === appliedCustomerTypeId &&
      sourceFromUrl === appliedSourcePayment
    ) {
      return;
    }
    setDraftCustomerTypeId(fromUrl);
    setDraftSourcePayment(sourceFromUrl);
    setAppliedCustomerTypeId(fromUrl);
    setAppliedSourcePayment(sourceFromUrl);
    fetchLedger(
      1,
      limit,
      fromUrl,
      appliedStartDate,
      appliedEndDate,
      sourceFromUrl,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleApply = () => {
    const nextCustomerTypeId = draftCustomerTypeId;
    const nextStart = draftStartDate;
    const nextEnd = draftEndDate;
    const nextSource = draftSourcePayment;

    setAppliedCustomerTypeId(nextCustomerTypeId);
    setAppliedStartDate(nextStart);
    setAppliedEndDate(nextEnd);
    setAppliedSourcePayment(nextSource);

    const params = new URLSearchParams(searchParams);
    params.set("tab", "sales");
    if (nextCustomerTypeId) params.set("customerTypeId", nextCustomerTypeId);
    else params.delete("customerTypeId");
    if (nextSource) params.set("sourcePayment", nextSource);
    else params.delete("sourcePayment");
    setSearchParams(params, { replace: true });

    fetchLedger(1, limit, nextCustomerTypeId, nextStart, nextEnd, nextSource);
  };

  const handleReset = () => {
    setDraftCustomerTypeId("");
    setDraftStartDate("");
    setDraftEndDate("");
    setDraftSourcePayment("");
    setAppliedCustomerTypeId("");
    setAppliedStartDate("");
    setAppliedEndDate("");
    setAppliedSourcePayment("");
    setPage(1);
    const params = new URLSearchParams(searchParams);
    params.set("tab", "sales");
    params.delete("customerTypeId");
    params.delete("sourcePayment");
    setSearchParams(params, { replace: true });
    fetchLedger(1, limit, "", "", "", "");
  };

  const onPageChange = (pageInfo: { selected: number; limit: number }) => {
    const nextPage = pageInfo.selected + 1;
    fetchLedger(
      nextPage,
      pageInfo.limit,
      appliedCustomerTypeId,
      appliedStartDate,
      appliedEndDate,
      appliedSourcePayment,
    );
  };

  const formatDate = (dateString?: string | null) => {
    if (!dateString) return "--";
    try {
      return new Date(dateString).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch {
      return "--";
    }
  };

  const isAllCustomers = !appliedCustomerTypeId;
  const titleName = isAllCustomers
    ? "All Customers & Pickup Points"
    : ledgerCustomerType?.name ||
      customerTypes.find((ct) => ct.id === appliedCustomerTypeId)?.name ||
      "Customer / Pickup Point";

  const buildPdfParams = () => {
    const params: Record<string, any> = {};
    if (appliedCustomerTypeId) params.customerTypeId = appliedCustomerTypeId;
    if (appliedStartDate) params.startDate = appliedStartDate;
    if (appliedEndDate) params.endDate = appliedEndDate;
    if (appliedSourcePayment) params.sourcePayment = appliedSourcePayment;
    return params;
  };

  const buildPdfFileName = () => {
    const dateStr = new Date().toISOString().split("T")[0].replace(/-/g, "_");
    return `Ledger_${sanitizePdfFileName(titleName)}_${dateStr}.pdf`;
  };

  const handleDownloadPdf = async () => {
    setExportingPdf(true);
    try {
      await downloadLedgerPdf({
        endpoint: Sales_APIS.exportLedgerPdfUrl(),
        params: buildPdfParams(),
        fileName: buildPdfFileName(),
      });
    } finally {
      setExportingPdf(false);
    }
  };

  const handleSharePdf = async () => {
    setSharingPdf(true);
    try {
      const periodText =
        appliedStartDate || appliedEndDate
          ? `${appliedStartDate || "Start"} to ${appliedEndDate || "Present"}`
          : "All Dates";
      await shareLedgerPdf({
        endpoint: Sales_APIS.exportLedgerPdfUrl(),
        params: buildPdfParams(),
        fileName: buildPdfFileName(),
        shareTitle: `Ledger Statement — ${titleName}`,
        shareText: `Ledger Statement for ${titleName} (${periodText})\nAmount: ${formatMoney(summary.totalAmount)}\nCash In: ${formatMoney(summary.totalPayment)}\nReceivables: ${formatMoney(summary.totalBalance)}`,
      });
    } finally {
      setSharingPdf(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
            Ledger
          </h1>
          <p className="text-muted-foreground mt-1 text-sm sm:text-base">
            {tab === "purchases"
              ? "Purchases, payments, and running balance for every supplier."
              : "Sales, payments, and running balance for every customer and pickup point."}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-border-main">
        {canSales ? (
          <button
            type="button"
            onClick={() => setTab("sales")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold rounded-t-lg border-b-2 transition-all cursor-pointer ${
              tab === "sales"
                ? "border-primary text-primary bg-primary/5"
                : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/40"
            }`}
          >
            <ShoppingCart size={16} />
            Sales Ledger
          </button>
        ) : null}
        {canPurchases ? (
          <button
            type="button"
            onClick={() => setTab("purchases")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold rounded-t-lg border-b-2 transition-all cursor-pointer ${
              tab === "purchases"
                ? "border-primary text-primary bg-primary/5"
                : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/40"
            }`}
          >
            <ReceiptText size={16} />
            Purchase Ledger
          </button>
        ) : null}
      </div>

      {tab === "purchases" ? (
        <PurchaseLedger />
      ) : (
      <>
      {/* Filters */}
      <div className="bg-muted-foreground/5 border border-border-main p-4 rounded-xl shadow-xs flex flex-wrap items-end justify-start md:justify-end gap-3 w-full">
        <div className="flex flex-col items-start gap-1 w-full sm:w-auto flex-1 sm:flex-initial min-w-[260px]">
          <label
            htmlFor="customerTypeId"
            className="text-xs text-foreground font-medium whitespace-nowrap"
          >
            Customer / Pickup Point
          </label>
          <select
            id="customerTypeId"
            value={draftCustomerTypeId}
            onChange={(e) => setDraftCustomerTypeId(e.target.value)}
            className="common-input text-sm h-10 w-full sm:w-72 bg-card"
          >
            <option value="">All</option>
            {customerTypes.map((ct) => (
              <option key={ct.id} value={ct.id}>
                {ct.name}
                {ct.category
                  ? ` (${customerTypeCategoryLabel(ct.category)})`
                  : ""}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col items-start gap-1 w-full sm:w-auto flex-1 sm:flex-initial min-w-[160px]">
          <label
            htmlFor="startDate"
            className="text-xs text-foreground font-medium"
          >
            From
          </label>
          <input
            id="startDate"
            type="date"
            value={draftStartDate}
            onChange={(e) => setDraftStartDate(e.target.value)}
            className="common-input text-sm h-10 w-full sm:w-44 bg-card"
          />
        </div>

        <div className="flex flex-col items-start gap-1 w-full sm:w-auto flex-1 sm:flex-initial min-w-[160px]">
          <label
            htmlFor="endDate"
            className="text-xs text-foreground font-medium"
          >
            To
          </label>
          <input
            id="endDate"
            type="date"
            value={draftEndDate}
            onChange={(e) => setDraftEndDate(e.target.value)}
            className="common-input text-sm h-10 w-full sm:w-44 bg-card"
          />
        </div>

        <div className="flex flex-col items-start gap-1 w-full sm:w-auto flex-1 sm:flex-initial min-w-[170px]">
          <label
            htmlFor="sourcePayment"
            className="text-xs text-foreground font-medium whitespace-nowrap"
          >
            Payment Source
          </label>
          <select
            id="sourcePayment"
            value={draftSourcePayment}
            onChange={(e) => setDraftSourcePayment(e.target.value)}
            className="common-input text-sm h-10 w-full sm:w-44 bg-card"
          >
            <option value="">All Sources</option>
            {SOURCE_PAYMENT_OPTIONS.map((source) => (
              <option key={source} value={source}>
                {source}
              </option>
            ))}
          </select>
        </div>

        <div className="flex gap-2 w-full sm:w-auto justify-end min-w-[170px]">
          <Button
            variant="primary"
            onClick={handleApply}
            className="h-10 text-xs px-6 font-semibold flex-1 sm:flex-initial !py-0"
            disabled={loading}
          >
            <Search size={14} className="mr-1.5" />
            Apply
          </Button>
          <Button
            variant="secondary"
            onClick={handleReset}
            className="h-10 text-xs px-6 font-semibold flex-1 sm:flex-initial !py-0"
          >
            Reset
          </Button>
        </div>
      </div>

      {hasQueried ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <BookOpen size={16} className="text-primary" />
              <span>
                {isAllCustomers ? (
                  <>All customers and pickup points</>
                ) : (
                  <>
                    Ledger for{" "}
                    <span className="font-semibold text-foreground">
                      {titleName}
                    </span>
                    {ledgerCustomerType?.category
                      ? ` · ${customerTypeCategoryLabel(ledgerCustomerType.category)}`
                      : ""}
                  </>
                )}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                onClick={handleDownloadPdf}
                disabled={exportingPdf || sharingPdf || loading}
                className="h-9 text-xs px-4 font-semibold !py-0"
              >
                {exportingPdf ? (
                  <Loader2 size={14} className="mr-1.5 animate-spin" />
                ) : (
                  <FileText size={14} className="mr-1.5" />
                )}
                Export PDF
              </Button>
              <Button
                variant="primary"
                onClick={handleSharePdf}
                disabled={exportingPdf || sharingPdf || loading}
                className="h-9 text-xs px-4 font-semibold !py-0"
              >
                {sharingPdf ? (
                  <Loader2 size={14} className="mr-1.5 animate-spin" />
                ) : (
                  <Share2 size={14} className="mr-1.5" />
                )}
                Share Ledger
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-card border border-border-main p-4 rounded-xl shadow-xs">
              <div className="flex items-center gap-2 text-muted-foreground mb-2">
                {Number(summary.grossProfit || 0) < 0 ? (
                  <TrendingDown size={16} />
                ) : (
                  <TrendingUp size={16} />
                )}
                <span className="text-[10px] font-bold uppercase tracking-wider">
                  {Number(summary.grossProfit || 0) < 0 ? "Gross Loss" : "Gross Profit"}
                </span>
              </div>
              <p
                className={`text-2xl font-bold ${
                  Number(summary.grossProfit || 0) < 0
                    ? "text-red-600"
                    : "text-success-text"
                }`}
              >
                {formatMoney(Math.abs(Number(summary.grossProfit || 0)))}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                (Selling − Purchase cost) × Qty
              </p>
            </div>
            <div className="bg-card border border-border-main p-4 rounded-xl shadow-xs">
              <div className="flex items-center gap-2 text-muted-foreground mb-2">
                <Package size={16} />
                <span className="text-[10px] font-bold uppercase tracking-wider">
                  Amount
                </span>
              </div>
              <p className="text-2xl font-bold text-foreground">
                {formatMoney(summary.totalAmount)}
              </p>
            </div>
            <div className="bg-card border border-border-main p-4 rounded-xl shadow-xs">
              <div className="flex items-center gap-2 text-muted-foreground mb-2">
                <Banknote size={16} />
                <span className="text-[10px] font-bold uppercase tracking-wider">
                  Cash In
                </span>
              </div>
              <p className="text-2xl font-bold text-success-text">
                {formatMoney(summary.totalPayment)}
              </p>
            </div>
            <div className="bg-card border border-border-main p-4 rounded-xl shadow-xs">
              <div className="flex items-center gap-2 text-muted-foreground mb-2">
                <Scale size={16} />
                <span className="text-[10px] font-bold uppercase tracking-wider">
                  Receivables
                </span>
              </div>
              <p className="text-2xl font-bold text-foreground">
                {formatMoney(summary.totalBalance)}
              </p>
            </div>
          </div>

          <div className="w-full flex flex-col gap-4">
            {entries.length > 0 ? (
              <div className="bg-card rounded-xl border border-border-main overflow-hidden shadow-xs animate-slide-up">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-border-main">
                    <thead className="bg-muted-foreground/5">
                      <tr className="text-left">
                        <th className="px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-wider whitespace-nowrap">
                          Date
                        </th>
                        <th className="px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-wider">
                          Particulars
                        </th>
                        <th className="px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-wider whitespace-nowrap text-right">
                          Quantity
                        </th>
                        <th className="px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-wider whitespace-nowrap text-right">
                          Rate
                        </th>
                        <th className="px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-wider whitespace-nowrap text-right">
                          Amount
                        </th>
                        <th className="px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-wider whitespace-nowrap text-right">
                          Cash In
                        </th>
                        <th className="px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-wider whitespace-nowrap text-right">
                          Running Balance
                        </th>
                        <th className="px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-wider whitespace-nowrap text-center">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-main bg-card text-foreground">
                      {entries.map((entry) => {
                        const cashOutVal = Number(
                          entry.cashOut ?? entry.amount ?? 0,
                        );
                        const cashInVal = Number(
                          entry.cashIn ?? entry.payment ?? 0,
                        );
                        return (
                          <tr
                            key={entry.id}
                            className="hover:bg-muted-foreground/5 transition-colors"
                          >
                            <td className="px-4 py-3 text-sm whitespace-nowrap">
                              {formatDate(entry.date)}
                            </td>
                            <td className="px-4 py-3 text-sm">
                              <div className="flex flex-wrap items-center gap-2">
                                {isAllCustomers && entry.customerTypeName ? (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-primary/10 text-primary">
                                    {entry.customerTypeName}
                                  </span>
                                ) : null}
                                <span className="font-medium text-foreground">
                                  {entry.entryType === "SALE"
                                    ? entry.productName || entry.particulars || "--"
                                    : entry.particulars ||
                                      entry.productName ||
                                      "--"}
                                </span>
                              </div>
                              {entry.remarks ? (
                                <p className="text-xs text-muted-foreground mt-0.5">
                                  {entry.remarks}
                                </p>
                              ) : null}
                              {entry.telephone ? (
                                <p className="text-xs text-muted-foreground mt-0.5">
                                  {entry.telephone}
                                </p>
                              ) : null}
                            </td>
                            <td className="px-4 py-3 text-sm text-right font-mono whitespace-nowrap">
                              {entry.entryType === "SALE"
                                ? Number(entry.quantity || 0).toLocaleString()
                                : "--"}
                            </td>
                            <td className="px-4 py-3 text-sm text-right font-mono whitespace-nowrap">
                              {entry.entryType === "SALE" &&
                              entry.rate != null &&
                              Number(entry.rate) > 0
                                ? formatMoney(Number(entry.rate))
                                : "--"}
                            </td>
                            <td className="px-4 py-3 text-sm text-right font-mono font-semibold text-warning-text whitespace-nowrap">
                              {cashOutVal > 0 ? formatMoney(cashOutVal) : "--"}
                            </td>
                            <td className="px-4 py-3 text-sm text-right font-mono font-semibold text-success-text whitespace-nowrap">
                              {cashInVal > 0 ? formatMoney(cashInVal) : "--"}
                            </td>
                            <td className="px-4 py-3 text-sm text-right font-mono font-bold whitespace-nowrap">
                              {formatMoney(entry.runningBalance)}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-center">
                              {entry.entryType !== "PAYMENT" &&
                              (entry.saleId || entry.id) ? (
                                <CanIf
                                  permissions={[
                                    PERMISSIONS.LEDGER_SALES,
                                    PERMISSIONS.SALES_READ,
                                  ]}
                                  mode="any"
                                >
                                  <Link
                                    to={siteRoutes.salesView.replace(
                                      ":id",
                                      entry.saleId || entry.id,
                                    )}
                                    className="btn-action-edit inline-flex"
                                    title="View sale"
                                  >
                                    <Eye size={16} />
                                  </Link>
                                </CanIf>
                              ) : (
                                <span className="text-xs text-muted-foreground">
                                  —
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <DataNotFound show={!loading} />
            )}

            {totalElements > 0 && (
              <Pagination
                count={totalElements}
                page={page}
                limit={limit}
                onPageChange={onPageChange}
              />
            )}
          </div>
        </>
      ) : null}
      </>
      )}
    </div>
  );
}
