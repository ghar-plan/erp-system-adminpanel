import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen,
  Banknote,
  Scale,
  Eye,
  Search,
  FileText,
  Share2,
  Loader2,
  Package,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import Button from "@/components/ui/Button";
import Pagination from "@/components/particles/table/pagination";
import DataNotFound from "@/components/particles/table/data-not-found";
import { Purchases_APIS } from "@/libs/apis/purchases.api";
import { PurchaseSuppliers_APIS } from "@/libs/apis/purchase-suppliers.api";
import { formatMoney, SOURCE_PAYMENT_OPTIONS } from "@/utils/helpers/models/purchases/purchase.dto";
import { siteRoutes } from "@/utils/helpers/enums/routes.enum";
import { CanIf } from "@/components/auth/Can";
import { PERMISSIONS } from "@/utils/helpers/permissions/permission-constants";
import {
  downloadLedgerPdf,
  sanitizePdfFileName,
  shareLedgerPdf,
} from "@/utils/helpers/models/ledger/ledger-pdf";
import {
  PURCHASE_LEDGER_FILTERS_KEY,
  loadListFilters,
  saveListFilters,
} from "@/utils/helpers/common/list-filters-storage";

interface LedgerEntry {
  id: string;
  purchaseId?: string;
  entryType?: "PURCHASE" | "PAYMENT";
  date: string;
  supplierName: string;
  productName: string;
  particulars?: string;
  quantity: number;
  rate?: number | null;
  lineTotal?: number | null;
  cashIn?: number | null;
  cashOut?: number | null;
  amount: number | null;
  payment: number | null;
  balance: number | null;
  sourcePayment: string;
  remarks: string | null;
  runningBalance: number | null;
}

interface LedgerSummary {
  totalEntries: number;
  totalAmount: number | null;
  totalPayment: number | null;
  totalBalance: number | null;
  grossProfit: number | null;
}

interface SupplierOption {
  id: string;
  name: string;
}

export default function PurchaseLedger() {
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const savedLedger = loadListFilters(PURCHASE_LEDGER_FILTERS_KEY, {
    supplier: "",
    productSearch: "",
    startDate: "",
    endDate: "",
    sourcePayment: "",
    page: 1,
    limit: 25,
  });
  // Draft = form values. Applied = last API query (title/summary follow applied only).
  const [draftSupplier, setDraftSupplier] = useState(
    String(savedLedger.supplier || ""),
  );
  const [draftProductSearch, setDraftProductSearch] = useState(
    String(savedLedger.productSearch || ""),
  );
  const [draftStartDate, setDraftStartDate] = useState(
    String(savedLedger.startDate || ""),
  );
  const [draftEndDate, setDraftEndDate] = useState(
    String(savedLedger.endDate || ""),
  );
  const [draftSourcePayment, setDraftSourcePayment] = useState(
    String(savedLedger.sourcePayment || ""),
  );
  const [appliedSupplier, setAppliedSupplier] = useState(
    String(savedLedger.supplier || ""),
  );
  const [appliedProductSearch, setAppliedProductSearch] = useState(
    String(savedLedger.productSearch || ""),
  );
  const [appliedStartDate, setAppliedStartDate] = useState(
    String(savedLedger.startDate || ""),
  );
  const [appliedEndDate, setAppliedEndDate] = useState(
    String(savedLedger.endDate || ""),
  );
  const [appliedSourcePayment, setAppliedSourcePayment] = useState(
    String(savedLedger.sourcePayment || ""),
  );
  const [page, setPage] = useState(Number(savedLedger.page) || 1);
  const [limit, setLimit] = useState(Number(savedLedger.limit) || 25);

  useEffect(() => {
    saveListFilters(PURCHASE_LEDGER_FILTERS_KEY, {
      supplier: appliedSupplier,
      productSearch: appliedProductSearch,
      startDate: appliedStartDate,
      endDate: appliedEndDate,
      sourcePayment: appliedSourcePayment,
      page,
      limit,
    });
  }, [
    appliedSupplier,
    appliedProductSearch,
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
  const [loading, setLoading] = useState(false);
  const [hasQueried, setHasQueried] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [sharingPdf, setSharingPdf] = useState(false);

  const fetchLedger = async (
    nextPage = page,
    nextLimit = limit,
    supplierName = appliedSupplier,
    from = appliedStartDate,
    to = appliedEndDate,
    paymentSource = appliedSourcePayment,
    product = appliedProductSearch,
  ) => {
    setLoading(true);
    setHasQueried(true);
    try {
      const params: Record<string, any> = {
        limit: nextLimit,
        offset: (nextPage - 1) * nextLimit,
      };
      if (supplierName) params.supplierName = supplierName;
      if (product?.trim()) params.search = product.trim();
      if (from) params.startDate = from;
      if (to) params.endDate = to;
      if (paymentSource) params.sourcePayment = paymentSource;

      const response: any = await Purchases_APIS.getLedger(params);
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
        setTotalElements(response.data.total || 0);
        setPage(nextPage);
        setLimit(nextLimit);
      } else {
        setEntries([]);
        setTotalElements(0);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    PurchaseSuppliers_APIS.getAll().then((response: any) => {
      if (response?.status && Array.isArray(response.data)) {
        setSuppliers(response.data);
      }
    });
    fetchLedger(
      Number(savedLedger.page) || 1,
      Number(savedLedger.limit) || limit,
      String(savedLedger.supplier || ""),
      String(savedLedger.startDate || ""),
      String(savedLedger.endDate || ""),
      String(savedLedger.sourcePayment || ""),
      String(savedLedger.productSearch || ""),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleApply = () => {
    const nextSupplier = draftSupplier;
    const nextProduct = draftProductSearch;
    const nextStart = draftStartDate;
    const nextEnd = draftEndDate;
    const nextSource = draftSourcePayment;

    setAppliedSupplier(nextSupplier);
    setAppliedProductSearch(nextProduct);
    setAppliedStartDate(nextStart);
    setAppliedEndDate(nextEnd);
    setAppliedSourcePayment(nextSource);

    fetchLedger(
      1,
      limit,
      nextSupplier,
      nextStart,
      nextEnd,
      nextSource,
      nextProduct,
    );
  };

  const handleReset = () => {
    setDraftSupplier("");
    setDraftProductSearch("");
    setDraftStartDate("");
    setDraftEndDate("");
    setDraftSourcePayment("");
    setAppliedSupplier("");
    setAppliedProductSearch("");
    setAppliedStartDate("");
    setAppliedEndDate("");
    setAppliedSourcePayment("");
    setPage(1);
    fetchLedger(1, limit, "", "", "", "", "");
  };

  const onPageChange = (pageInfo: { selected: number; limit: number }) => {
    fetchLedger(
      pageInfo.selected + 1,
      pageInfo.limit,
      appliedSupplier,
      appliedStartDate,
      appliedEndDate,
      appliedSourcePayment,
      appliedProductSearch,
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

  const isAllSuppliers = !appliedSupplier;
  const canExportAmounts = summary.totalAmount !== null;

  const buildPdfParams = () => {
    const params: Record<string, any> = {};
    if (appliedSupplier) params.supplierName = appliedSupplier;
    if (appliedProductSearch.trim())
      params.search = appliedProductSearch.trim();
    if (appliedStartDate) params.startDate = appliedStartDate;
    if (appliedEndDate) params.endDate = appliedEndDate;
    if (appliedSourcePayment) params.sourcePayment = appliedSourcePayment;
    return params;
  };

  const buildPdfFileName = () => {
    const dateStr = new Date().toISOString().split("T")[0].replace(/-/g, "_");
    return `Purchase_Ledger_${sanitizePdfFileName(appliedSupplier || "All_Suppliers")}_${dateStr}.pdf`;
  };

  const handleDownloadPdf = async () => {
    setExportingPdf(true);
    try {
      await downloadLedgerPdf({
        endpoint: Purchases_APIS.exportLedgerPdfUrl(),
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
      const party = appliedSupplier || "All Suppliers";
      const periodText =
        appliedStartDate || appliedEndDate
          ? `${appliedStartDate || "Start"} to ${appliedEndDate || "Present"}`
          : "All Dates";
      await shareLedgerPdf({
        endpoint: Purchases_APIS.exportLedgerPdfUrl(),
        params: buildPdfParams(),
        fileName: buildPdfFileName(),
        shareTitle: `Purchase Ledger — ${party}`,
        shareText: `Purchase Ledger Statement for ${party} (${periodText})\nMaterial Purchased: ${formatMoney(summary.totalAmount)}\nCash Out (Paid): ${formatMoney(summary.totalPayment)}\nPayable: ${formatMoney(summary.totalBalance)}`,
      });
    } finally {
      setSharingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-muted-foreground/5 border border-border-main p-4 rounded-xl shadow-xs flex flex-wrap items-end justify-start md:justify-end gap-3 w-full">
        <div className="flex flex-col items-start gap-1 w-full sm:w-auto flex-1 sm:flex-initial min-w-[260px]">
          <label htmlFor="supplierName" className="text-xs text-foreground font-medium whitespace-nowrap">
            Supplier
          </label>
          <select
            id="supplierName"
            value={draftSupplier}
            onChange={(e) => setDraftSupplier(e.target.value)}
            className="common-input text-sm h-10 w-full sm:w-72 bg-card"
          >
            <option value="">All</option>
            {suppliers.map((supplier) => (
              <option key={supplier.id} value={supplier.name}>
                {supplier.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col items-start gap-1 w-full sm:w-auto flex-1 sm:flex-initial min-w-[220px]">
          <label
            htmlFor="purchaseProductSearch"
            className="text-xs text-foreground font-medium whitespace-nowrap"
          >
            Product
          </label>
          <div className="relative w-full sm:w-64">
            <Package
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
            />
            <input
              id="purchaseProductSearch"
              type="text"
              value={draftProductSearch}
              onChange={(e) => setDraftProductSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleApply();
              }}
              placeholder="Search product..."
              className="common-input text-sm h-10 w-full pl-9 bg-card"
            />
          </div>
        </div>

        <div className="flex flex-col items-start gap-1 w-full sm:w-auto min-w-[160px]">
          <label htmlFor="purchaseStartDate" className="text-xs text-foreground font-medium">
            From
          </label>
          <input
            id="purchaseStartDate"
            type="date"
            value={draftStartDate}
            onChange={(e) => setDraftStartDate(e.target.value)}
            className="common-input text-sm h-10 w-full sm:w-44 bg-card"
          />
        </div>

        <div className="flex flex-col items-start gap-1 w-full sm:w-auto min-w-[160px]">
          <label htmlFor="purchaseEndDate" className="text-xs text-foreground font-medium">
            To
          </label>
          <input
            id="purchaseEndDate"
            type="date"
            value={draftEndDate}
            onChange={(e) => setDraftEndDate(e.target.value)}
            className="common-input text-sm h-10 w-full sm:w-44 bg-card"
          />
        </div>

        <div className="flex flex-col items-start gap-1 w-full sm:w-auto min-w-[170px]">
          <label htmlFor="purchaseSourcePayment" className="text-xs text-foreground font-medium whitespace-nowrap">
            Payment Source
          </label>
          <select
            id="purchaseSourcePayment"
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
                {isAllSuppliers ? (
                  "All suppliers"
                ) : (
                  <>
                    Ledger for{" "}
                    <span className="font-semibold text-foreground">
                      {appliedSupplier}
                    </span>
                  </>
                )}
              </span>
            </div>

            {canExportAmounts ? (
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
            ) : null}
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
                {summary.grossProfit == null
                  ? "--"
                  : formatMoney(Math.abs(Number(summary.grossProfit || 0)))}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                (Selling − Purchase cost) × Qty
              </p>
            </div>
            <div className="bg-card border border-border-main p-4 rounded-xl shadow-xs">
              <div className="flex items-center gap-2 text-muted-foreground mb-2">
                <Package size={16} />
                <span className="text-[10px] font-bold uppercase tracking-wider">
                  Material Purchased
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
                  Cash Out (Paid)
                </span>
              </div>
              <p className="text-2xl font-bold text-warning-text">
                {formatMoney(summary.totalPayment)}
              </p>
            </div>
            <div className="bg-card border border-border-main p-4 rounded-xl shadow-xs">
              <div className="flex items-center gap-2 text-muted-foreground mb-2">
                <Scale size={16} />
                <span className="text-[10px] font-bold uppercase tracking-wider">
                  Payable
                </span>
              </div>
              <p className="text-2xl font-bold text-foreground">
                {formatMoney(summary.totalBalance)}
              </p>
            </div>
          </div>

          {entries.length > 0 ? (
            <div className="bg-card rounded-xl border border-border-main overflow-hidden shadow-xs">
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
                        <span className="block">Material Purchased</span>
                        <span className="block text-[10px] font-medium normal-case tracking-normal">
                          Purchase amount
                        </span>
                      </th>
                      <th className="px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-wider whitespace-nowrap text-right">
                        <span className="block">Cash Out (Paid)</span>
                        <span className="block text-[10px] font-medium normal-case tracking-normal">
                          Payment to supplier
                        </span>
                      </th>
                      <th className="px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-wider whitespace-nowrap text-right">
                        Balance
                      </th>
                      <th className="px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-wider whitespace-nowrap text-center">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-main bg-card text-foreground">
                    {entries.map((entry) => {
                      const billVal = entry.cashIn ?? entry.amount;
                      const paidVal = entry.cashOut ?? entry.payment;
                      return (
                        <tr key={entry.id} className="hover:bg-muted-foreground/5 transition-colors">
                          <td className="px-4 py-3 text-sm whitespace-nowrap">
                            {formatDate(entry.date)}
                          </td>
                          <td className="px-4 py-3 text-sm">
                            <div className="flex flex-wrap items-center gap-2">
                              {isAllSuppliers && entry.supplierName ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-primary/10 text-primary">
                                  {entry.supplierName}
                                </span>
                              ) : null}
                              <span className="font-medium text-foreground">
                                {entry.entryType === "PURCHASE"
                                  ? entry.productName || entry.particulars || "--"
                                  : entry.particulars || entry.productName || "--"}
                              </span>
                            </div>
                            {entry.entryType === "PURCHASE" ? (
                              <p className="text-xs text-muted-foreground mt-0.5">
                                Qty {Number(entry.quantity || 0)}
                                {entry.rate != null
                                  ? ` × Price ${formatMoney(entry.rate)}`
                                  : ""}
                              </p>
                            ) : null}
                            {entry.remarks ? (
                              <p className="text-xs text-muted-foreground mt-0.5">
                                {entry.remarks}
                              </p>
                            ) : null}
                          </td>
                          <td className="px-4 py-3 text-sm text-right font-mono font-semibold whitespace-nowrap">
                            {billVal && billVal > 0 ? formatMoney(billVal) : "--"}
                          </td>
                          <td className="px-4 py-3 text-sm text-right font-mono font-semibold text-warning-text whitespace-nowrap">
                            {paidVal && paidVal > 0 ? formatMoney(paidVal) : "--"}
                          </td>
                          <td className="px-4 py-3 text-sm text-right font-mono font-bold whitespace-nowrap">
                            {formatMoney(entry.runningBalance)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-center">
                            <CanIf
                              permissions={[
                                PERMISSIONS.LEDGER_PURCHASES,
                                PERMISSIONS.PURCHASES_READ,
                              ]}
                              mode="any"
                            >
                              <Link
                                to={siteRoutes.purchasesView.replace(
                                  ":id",
                                  entry.purchaseId || entry.id,
                                )}
                                className="btn-action-edit inline-flex"
                                title="View purchase"
                              >
                                <Eye size={16} />
                              </Link>
                            </CanIf>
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
        </>
      ) : null}
    </div>
  );
}
