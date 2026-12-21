import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Plus,
  Search,
  Eye,
  Pencil,
  Trash2,
  ShoppingCart,
  CalendarRange,
  TrendingUp,
  TrendingDown,
} from "lucide-react";
import useSales from "../useHooks";
// Resolve Payment / Installment History moved to Commerce Cash In
// import ResolvePaymentModal from "../components/ResolvePaymentModal";
import {
  Sale,
  COMMERCE_ENTRY_STATUS_OPTIONS,
  computeSaleSubtotal,
  formatSaleProductsLabel,
} from "@/utils/helpers/models/sales/sale.dto";
import {
  formatMoney,
  SOURCE_PAYMENT_OPTIONS,
  CashOutPaymentSource,
} from "@/utils/helpers/models/purchases/purchase.dto";
import { customerTypeCategoryLabel } from "@/utils/helpers/models/customer-types/customer-type.dto";
import Pagination from "@/components/particles/table/pagination";
import DataNotFound from "@/components/particles/table/data-not-found";
import Button from "@/components/ui/Button";
import { Can } from "@/components/auth/Can";
import { usePermissions } from "@/hooks/usePermissions";
import { PERMISSIONS } from "@/utils/helpers/permissions/permission-constants";
import { siteRoutes } from "@/utils/helpers/enums/routes.enum";
import { isErpAdminEmail } from "@/utils/helpers/permissions/erp-admin-access";
import useStore from "@/hooks/useStore";
import ProductSearchSelect from "@/components/ui/ProductSearchSelect";
import { loadGharplansProductOptions } from "@/utils/helpers/models/product-sku-options";
import {
  SALES_FILTERS_KEY,
  hasUrlFilterParams,
  loadListFilters,
  resolveRestoredPage,
  saveListFilters,
} from "@/utils/helpers/common/list-filters-storage";

type SalesViewMode = "all" | "brand" | "product";

interface BreakdownRow {
  key: string;
  brandId: string | null;
  brandName: string;
  productId?: string;
  productName?: string;
  salesCount: number;
  totalQuantity: number;
  totalSales: number;
  totalCost: number;
  profit: number;
}

interface SaleFilters {
  search: string;
  customerTypeId: string;
  sourcePayment: string;
  status: string;
  brandId: string;
  productId: string;
  productName: string;
  supplierName: string;
  outstandingOnly: boolean;
  startDate: string;
  endDate: string;
  page: number;
  limit: number;
}

const emptyFilters: SaleFilters = {
  search: "",
  customerTypeId: "",
  sourcePayment: "",
  status: "",
  brandId: "",
  productId: "",
  productName: "",
  supplierName: "",
  outstandingOnly: false,
  startDate: "",
  endDate: "",
  page: 1,
  limit: 10,
};

const SALES_URL_KEYS = [
  "sourcePayment",
  "status",
  "brandId",
  "productId",
  "productName",
  "supplierName",
  "outstandingOnly",
  "startDate",
  "endDate",
  "customerTypeId",
  "view",
  "search",
];

const filtersFromSearchParams = (searchParams: URLSearchParams): SaleFilters => ({
  ...emptyFilters,
  sourcePayment: searchParams.get("sourcePayment") || "",
  status: searchParams.get("status") || "",
  brandId: searchParams.get("brandId") || "",
  productId: searchParams.get("productId") || "",
  productName: searchParams.get("productName") || "",
  supplierName: searchParams.get("supplierName") || "",
  outstandingOnly:
    searchParams.get("outstandingOnly") === "true" ||
    searchParams.get("outstandingOnly") === "1",
  startDate: searchParams.get("startDate") || "",
  endDate: searchParams.get("endDate") || "",
  customerTypeId: searchParams.get("customerTypeId") || "",
  page: 1,
});

const resolveSalesViewMode = (
  value: string | null | undefined,
): SalesViewMode =>
  value === "brand" || value === "product" ? value : "all";

const resolveSalesState = (searchParams: URLSearchParams) => {
  const saved = loadListFilters(SALES_FILTERS_KEY, {
    ...emptyFilters,
    viewMode: "all" as SalesViewMode,
    searchVal: "",
  });
  if (hasUrlFilterParams(searchParams, SALES_URL_KEYS)) {
    const fromUrl = filtersFromSearchParams(searchParams);
    const search = searchParams.get("search") || String(saved.search || "");
    const viewMode = resolveSalesViewMode(
      searchParams.get("view") || saved.viewMode,
    );
    return {
      filters: {
        ...fromUrl,
        search,
        page: resolveRestoredPage(
          searchParams,
          SALES_URL_KEYS,
          { ...saved, view: saved.viewMode },
          { ...fromUrl, search, view: searchParams.get("view") || "" },
        ),
        limit: Number(saved.limit) || 10,
      },
      searchVal: search,
      viewMode,
    };
  }
  const search = String(saved.searchVal || saved.search || "");
  return {
    filters: {
      ...emptyFilters,
      ...saved,
      outstandingOnly: Boolean(saved.outstandingOnly),
      search: String(saved.search || ""),
      page: Number(saved.page) || 1,
      limit: Number(saved.limit) || 10,
    },
    searchVal: search,
    viewMode: resolveSalesViewMode(saved.viewMode),
  };
};

export default function SalesListing() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { hasPermission } = usePermissions();
  const { getUser } = useStore();
  const {
    getSales,
    getSalesSummary,
    getSalesBreakdown,
    deleteSale,
    getCustomerTypes,
    getBrands,
    getVendors,
  } = useSales();
  const canView = hasPermission(PERMISSIONS.SALES_READ);
  const canUpdate = hasPermission(PERMISSIONS.SALES_UPDATE);
  const canDelete =
    hasPermission(PERMISSIONS.SALES_DELETE) &&
    isErpAdminEmail(getUser()?.email);
  const showActions = canView || canUpdate || canDelete;

  const [sales, setSales] = useState<Sale[]>([]);
  const [breakdownRows, setBreakdownRows] = useState<BreakdownRow[]>([]);
  const initialSalesState = resolveSalesState(searchParams);
  const [viewMode, setViewMode] = useState<SalesViewMode>(
    initialSalesState.viewMode,
  );
  const [totalElements, setTotalElements] = useState(0);
  const [figures, setFigures] = useState<{
    startDate: string | null;
    endDate: string | null;
    minDate: string | null;
    maxDate: string | null;
    count: number;
    totalSales: number;
    totalCost: number;
    profit: number;
  } | null>(null);
  const [customerTypes, setCustomerTypes] = useState<{ id: string; name: string }[]>([]);
  const [brands, setBrands] = useState<{ id: string; name: string }[]>([]);
  const [vendors, setVendors] = useState<{ id: string; name: string }[]>([]);
  // const [resolveSale, setResolveSale] = useState<Sale | null>(null);
  // const [isResolveModalOpen, setIsResolveModalOpen] = useState(false);

  const [searchVal, setSearchVal] = useState(initialSalesState.searchVal);
  const [filters, setFilters] = useState<SaleFilters>(
    initialSalesState.filters,
  );

  useEffect(() => {
    saveListFilters(SALES_FILTERS_KEY, { ...filters, viewMode, searchVal });
  }, [filters, viewMode, searchVal]);

  // Payment Details & Installment History — use Commerce Cash In instead
  // const canResolveSale = (sale: Sale) => {
  //   if (isDraftEntry(sale?.status)) return false;
  //   const balance = Number(sale?.balance || 0);
  //   const payment = Number(sale?.payment || 0);
  //   const source = String(sale?.sourcePayment || "");
  //   return (
  //     balance > 0 ||
  //     payment > 0 ||
  //     source === CashOutPaymentSource.CREDIT ||
  //     source === CashOutPaymentSource.PARTIAL ||
  //     source === CashOutPaymentSource.ADVANCE
  //   );
  // };

  const syncUrl = (next: SaleFilters, nextView: SalesViewMode = viewMode) => {
    const params = new URLSearchParams();
    if (nextView !== "all") params.set("view", nextView);
    if (next.sourcePayment) params.set("sourcePayment", next.sourcePayment);
    if (next.status) params.set("status", next.status);
    if (next.brandId) params.set("brandId", next.brandId);
    if (next.productId) {
      params.set("productId", next.productId);
      if (next.productName) params.set("productName", next.productName);
    }
    if (next.supplierName) params.set("supplierName", next.supplierName);
    if (next.outstandingOnly) params.set("outstandingOnly", "true");
    if (next.startDate) params.set("startDate", next.startDate);
    if (next.endDate) params.set("endDate", next.endDate);
    if (next.customerTypeId) params.set("customerTypeId", next.customerTypeId);
    setSearchParams(params, { replace: true });
  };

  const buildFilterQueryParams = (currentFilters: SaleFilters) => {
    const queryParams: any = {};
    if (currentFilters.search) queryParams.search = currentFilters.search;
    if (currentFilters.customerTypeId)
      queryParams.customerTypeId = currentFilters.customerTypeId;
    if (currentFilters.sourcePayment)
      queryParams.sourcePayment = currentFilters.sourcePayment;
    if (currentFilters.status) queryParams.entryStatus = currentFilters.status;
    if (currentFilters.brandId) queryParams.brandId = currentFilters.brandId;
    if (currentFilters.productId)
      queryParams.productId = currentFilters.productId;
    if (currentFilters.supplierName)
      queryParams.supplierName = currentFilters.supplierName;
    if (currentFilters.outstandingOnly) queryParams.outstandingOnly = "true";
    if (currentFilters.startDate) queryParams.startDate = currentFilters.startDate;
    if (currentFilters.endDate) queryParams.endDate = currentFilters.endDate;
    return queryParams;
  };

  const fetchSales = (
    currentFilters: SaleFilters,
    targetView: SalesViewMode = viewMode,
  ) => {
    const filterParams = buildFilterQueryParams(currentFilters);
    const listParams = {
      ...filterParams,
      limit: currentFilters.limit,
      offset: (currentFilters.page - 1) * currentFilters.limit,
    };

    getSales(setSales, listParams, setTotalElements);
    getSalesSummary(filterParams).then((summary) => setFigures(summary));
    if (targetView !== "all") {
      getSalesBreakdown({ ...filterParams, groupBy: targetView }).then((rows) =>
        setBreakdownRows(rows),
      );
    }
  };

  useEffect(() => {
    getCustomerTypes(setCustomerTypes);
    getBrands(setBrands);
    getVendors(setVendors);
    const initial = resolveSalesState(searchParams);
    setFilters(initial.filters);
    setSearchVal(initial.searchVal);
    setViewMode(initial.viewMode);
    fetchSales(initial.filters, initial.viewMode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyFilters = (
    next: SaleFilters,
    nextView: SalesViewMode = viewMode,
  ) => {
    setFilters(next);
    setViewMode(nextView);
    syncUrl(next, nextView);
    fetchSales(next, nextView);
  };

  const handleViewModeChange = (nextView: SalesViewMode) => {
    applyFilters({ ...filters, search: searchVal, page: 1 }, nextView);
  };

  const handleApplyFilters = () => {
    applyFilters({ ...filters, search: searchVal, page: 1 });
  };

  const handleResetFilters = () => {
    setSearchVal("");
    applyFilters({ ...emptyFilters });
  };

  const applyQuickFilter = (patch: Partial<SaleFilters>) => {
    applyFilters({ ...filters, ...patch, search: searchVal, page: 1 });
  };

  const getSourceBadgeClass = (source: string) => {
    switch (source) {
      case CashOutPaymentSource.CASH:
        return "bg-success-bg text-success-text border border-panel-border";
      case CashOutPaymentSource.CREDIT:
        return "bg-danger-bg text-danger-text border border-panel-border";
      case CashOutPaymentSource.PARTIAL:
        return "bg-warning-bg text-warning-text border border-panel-border";
      case CashOutPaymentSource.ADVANCE:
        return "bg-info-bg text-info-text border border-panel-border";
      default:
        return "bg-panel-bg text-muted-foreground border border-panel-border";
    }
  };

  const onPageChange = (pageInfo: { selected: number; limit: number }) => {
    const nextPage = pageInfo.selected + 1;
    const updatedFilters = {
      ...filters,
      search: searchVal,
      page: nextPage,
      limit: pageInfo.limit,
    };
    setFilters(updatedFilters);
    fetchSales(updatedFilters);
  };

  const handleDelete = async (id: string, name: string) => {
    await deleteSale(id, name, () => fetchSales(filters));
  };

  const formatDate = (dateString?: string | Date | null) => {
    if (!dateString) return "--";
    try {
      return new Date(dateString).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch (e) {
      return "--";
    }
  };

  const columns = [
    "Sr No.",
    "Date",
    // Status / Brand / Customer Type / Customer Name — shown on sale detail only
    "Products",
    "Qty",
    "Amount",
    "Gross Profit",
    "Payment",
    "Balance",
    "Source",
    ...(showActions ? ["Actions"] : []),
  ];

  const isCreditQuick =
    filters.sourcePayment === CashOutPaymentSource.CREDIT &&
    !filters.outstandingOnly;
  const isOutstandingQuick = filters.outstandingOnly;

  const periodLabel = figures?.startDate || figures?.endDate
    ? `${figures?.startDate ? formatDate(figures.startDate) : "Start"} – ${
        figures?.endDate ? formatDate(figures.endDate) : "Present"
      }`
    : figures?.minDate
      ? `${formatDate(figures.minDate)} – ${formatDate(figures.maxDate || figures.minDate)}`
      : "All dates";
  const profitValue = Number(figures?.profit || 0);
  const profitPositive = profitValue > 0;
  const profitNegative = profitValue < 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 animate-fade-in">
        <div>
          <h1 className="text-2xl sm:text-3xl text-foreground font-bold">
            Sales
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Filter credit and outstanding dues to follow up regularly.
          </p>
        </div>
        <Can permission={PERMISSIONS.SALES_CREATE}>
          <Link
            to={siteRoutes.sales}
            className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-primary hover:opacity-90 font-bold text-white transition-all duration-200 shadow-sm hover:shadow-md cursor-pointer whitespace-nowrap text-sm"
          >
            <Plus size={18} />
            Record Sale
          </Link>
        </Can>
      </div>

      {/* Dates, sales, and profit for the current filters */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-3 animate-fade-in">
        <div className="bg-card border border-border-main p-4 rounded-xl shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <CalendarRange size={20} />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-bold text-muted-foreground block uppercase tracking-wider">
              Dates
            </span>
            <span className="text-sm font-bold text-foreground mt-0.5 block leading-snug">
              {periodLabel}
            </span>
            <span className="text-[11px] text-muted-foreground">
              {figures?.count ?? totalElements} sale{(figures?.count ?? totalElements) === 1 ? "" : "s"}
            </span>
          </div>
        </div>
        <div className="bg-card border border-border-main p-4 rounded-xl shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-violet-500/10 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
            <ShoppingCart size={20} />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-bold text-muted-foreground block uppercase tracking-wider">
              Sales
            </span>
            <span className="text-xl font-bold text-foreground mt-0.5 block">
              {formatMoney(figures?.totalSales || 0)}
            </span>
            <span className="text-[11px] text-muted-foreground">
              Amount billed in this view
            </span>
          </div>
        </div>
        <div className="bg-card border border-border-main p-4 rounded-xl shadow-xs flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
              profitNegative
                ? "bg-red-500/10 text-red-600 dark:text-red-400"
                : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
            }`}
          >
            {profitNegative ? <TrendingDown size={20} /> : <TrendingUp size={20} />}
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-bold text-muted-foreground block uppercase tracking-wider">
              {profitNegative ? "Gross Loss" : "Gross Profit"}
            </span>
            <span
              className={`text-xl font-bold mt-0.5 block ${
                profitPositive
                  ? "text-emerald-600 dark:text-emerald-400"
                  : profitNegative
                    ? "text-red-600 dark:text-red-400"
                    : "text-foreground"
              }`}
            >
              {formatMoney(Math.abs(profitValue))}
            </span>
            <span className="text-[11px] text-muted-foreground">
              (Selling − Purchase cost) × Qty
            </span>
          </div>
        </div>
      </div>

      {/* Quick follow-up chips & view switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 animate-fade-in">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mr-1">
            Quick:
          </span>
          <button
            type="button"
            onClick={() =>
              applyQuickFilter({
                sourcePayment: CashOutPaymentSource.CREDIT,
                outstandingOnly: false,
              })
            }
            className={`px-3 py-1.5 rounded-md text-xs font-bold border transition-all cursor-pointer ${
              isCreditQuick
                ? "bg-danger-bg text-danger-text border-panel-border"
                : "bg-card text-foreground border-border-main hover:bg-muted-foreground/5"
            }`}
          >
            Credit Sales
          </button>
          <button
            type="button"
            onClick={() =>
              applyQuickFilter({
                outstandingOnly: true,
                sourcePayment: "",
              })
            }
            className={`px-3 py-1.5 rounded-md text-xs font-bold border transition-all cursor-pointer ${
              isOutstandingQuick
                ? "bg-warning-bg text-warning-text border-panel-border"
                : "bg-card text-foreground border-border-main hover:bg-muted-foreground/5"
            }`}
          >
            Outstanding Balance
          </button>
          <button
            type="button"
            onClick={() =>
              applyQuickFilter({
                sourcePayment: CashOutPaymentSource.PARTIAL,
                outstandingOnly: false,
              })
            }
            className={`px-3 py-1.5 rounded-md text-xs font-bold border transition-all cursor-pointer ${
              filters.sourcePayment === CashOutPaymentSource.PARTIAL &&
              !filters.outstandingOnly
                ? "bg-warning-bg text-warning-text border-panel-border"
                : "bg-card text-foreground border-border-main hover:bg-muted-foreground/5"
            }`}
          >
            Partial Payments
          </button>
        </div>

        <div className="inline-flex items-center rounded-lg border border-border-main bg-card p-1 gap-1">
          {(
            [
              { key: "all", label: "All Sales" },
              { key: "brand", label: "Brand-wise" },
              { key: "product", label: "Product-wise" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleViewModeChange(tab.key)}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
                viewMode === tab.key
                  ? "bg-primary text-white shadow-xs"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted-foreground/5"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="relative z-20 bg-muted-foreground/5 border border-border-main p-4 rounded-xl animate-fade-in shadow-xs flex flex-wrap items-end justify-start md:justify-end gap-3 w-full">
        <div className="flex flex-col items-start gap-1 w-full sm:max-w-sm flex-1 md:max-w-md min-w-[260px]">
          <label htmlFor="search" className="text-xs text-foreground font-medium whitespace-nowrap">
            Search
          </label>
          <div className="relative w-full">
            <Search className="absolute left-3.5 top-1/2 transform -translate-y-1/2 text-muted-foreground/80" size={16} />
            <input
              type="search"
              placeholder="Search by customer or product..."
              value={searchVal}
              onChange={(e) => setSearchVal(e.target.value)}
              className="common-input pl-10 pr-4 text-sm h-10 w-full"
            />
          </div>
        </div>

        <div className="flex flex-col items-start gap-1 w-full sm:w-auto flex-1 sm:flex-initial min-w-[190px]">
          <label htmlFor="customerTypeId" className="text-xs text-foreground font-medium whitespace-nowrap">
            Customer Type
          </label>
          <select
            id="customerTypeId"
            value={filters.customerTypeId}
            onChange={(e) => setFilters((prev) => ({ ...prev, customerTypeId: e.target.value }))}
            className="common-input text-sm h-10 w-full sm:w-52 bg-card"
          >
            <option value="">All Customer Types</option>
            {customerTypes.map((ct: any) => (
              <option key={ct.id} value={ct.id}>
                {ct.name} ({customerTypeCategoryLabel(ct.category)})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col items-start gap-1 w-full sm:w-auto flex-1 sm:flex-initial min-w-[170px]">
          <label htmlFor="sourcePayment" className="text-xs text-foreground font-medium whitespace-nowrap">
            Payment Source
          </label>
          <select
            id="sourcePayment"
            value={filters.sourcePayment}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, sourcePayment: e.target.value }))
            }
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

        <div className="flex flex-col items-start gap-1 w-full sm:w-auto flex-1 sm:flex-initial min-w-[150px]">
          <label htmlFor="saleStatus" className="text-xs text-foreground font-medium whitespace-nowrap">
            Entry Status
          </label>
          <select
            id="saleStatus"
            value={filters.status}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, status: e.target.value }))
            }
            className="common-input text-sm h-10 w-full sm:w-40 bg-card"
          >
            <option value="">All</option>
            {COMMERCE_ENTRY_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col items-start gap-1 w-full sm:w-auto flex-1 sm:flex-initial min-w-[170px]">
          <label htmlFor="brandId" className="text-xs text-foreground font-medium whitespace-nowrap">
            Brand
          </label>
          <select
            id="brandId"
            value={filters.brandId}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, brandId: e.target.value }))
            }
            className="common-input text-sm h-10 w-full sm:w-44 bg-card"
          >
            <option value="">All Brands</option>
            {brands.map((brand) => (
              <option key={brand.id} value={brand.id}>
                {brand.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col items-start gap-1 w-full sm:w-auto flex-1 sm:flex-initial min-w-[230px] sm:w-64">
          <label className="text-xs text-foreground font-medium whitespace-nowrap">
            Product
          </label>
          <div className="w-full">
            <ProductSearchSelect
              value={filters.productId}
              selectedName={filters.productName}
              onSelect={(productId, productName) =>
                setFilters((prev) => ({
                  ...prev,
                  productId,
                  productName,
                }))
              }
              onLoad={(params) => loadGharplansProductOptions(params)}
              placeholder="All Products"
              searchPlaceholder="Search product..."
              buttonClassName="h-10 text-sm bg-card"
              dropdownClassName="min-w-full sm:w-80"
            />
          </div>
        </div>

        <div className="flex flex-col items-start gap-1 w-full sm:w-auto flex-1 sm:flex-initial min-w-[170px]">
          <label htmlFor="supplierName" className="text-xs text-foreground font-medium whitespace-nowrap">
            Vendor
          </label>
          <select
            id="supplierName"
            value={filters.supplierName}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, supplierName: e.target.value }))
            }
            className="common-input text-sm h-10 w-full sm:w-44 bg-card"
          >
            <option value="">All Vendors</option>
            {vendors.map((vendor) => (
              <option key={vendor.id} value={vendor.name}>
                {vendor.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col items-start gap-1 w-full sm:w-auto flex-1 sm:flex-initial min-w-[170px]">
          <label htmlFor="outstandingOnly" className="text-xs text-foreground font-medium whitespace-nowrap">
            Balance Status
          </label>
          <select
            id="outstandingOnly"
            value={filters.outstandingOnly ? "outstanding" : ""}
            onChange={(e) =>
              setFilters((prev) => ({
                ...prev,
                outstandingOnly: e.target.value === "outstanding",
              }))
            }
            className="common-input text-sm h-10 w-full sm:w-44 bg-card"
          >
            <option value="">All Balances</option>
            <option value="outstanding">Outstanding only</option>
          </select>
        </div>

        <div className="flex flex-col items-start gap-1 w-full sm:w-auto flex-1 sm:flex-initial min-w-[150px]">
          <label htmlFor="startDate" className="text-xs text-foreground font-medium">
            From
          </label>
          <input
            id="startDate"
            type="date"
            value={filters.startDate}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, startDate: e.target.value }))
            }
            className="common-input text-sm h-10 w-full sm:w-40 bg-card"
          />
        </div>

        <div className="flex flex-col items-start gap-1 w-full sm:w-auto flex-1 sm:flex-initial min-w-[150px]">
          <label htmlFor="endDate" className="text-xs text-foreground font-medium">
            To
          </label>
          <input
            id="endDate"
            type="date"
            value={filters.endDate}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, endDate: e.target.value }))
            }
            className="common-input text-sm h-10 w-full sm:w-40 bg-card"
          />
        </div>

        <div className="flex gap-2 w-full sm:w-auto justify-end min-w-[170px]">
          <Button
            variant="primary"
            onClick={handleApplyFilters}
            className="h-10 text-xs px-6 font-semibold flex-1 sm:flex-initial !py-0"
          >
            Apply
          </Button>
          <Button
            variant="secondary"
            onClick={handleResetFilters}
            className="h-10 text-xs px-6 font-semibold flex-1 sm:flex-initial !py-0"
          >
            Reset
          </Button>
        </div>
      </div>

      {/* Table */}
      {viewMode !== "all" ? (
        <div className="w-full flex flex-col gap-4">
          {breakdownRows.length > 0 ? (
            <div className="bg-card rounded-xl border border-border-main overflow-hidden shadow-xs animate-slide-up">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-border-main">
                  <thead className="bg-muted-foreground/5">
                    <tr className="text-left">
                      <th className="px-6 py-4 text-xs font-bold text-left text-muted-foreground uppercase tracking-wider whitespace-nowrap">
                        Sr No.
                      </th>
                      {viewMode === "product" ? (
                        <th className="px-6 py-4 text-xs font-bold text-left text-muted-foreground uppercase tracking-wider whitespace-nowrap">
                          Product
                        </th>
                      ) : null}
                      <th className="px-6 py-4 text-xs font-bold text-left text-muted-foreground uppercase tracking-wider whitespace-nowrap">
                        Brand
                      </th>
                      <th className="px-6 py-4 text-xs font-bold text-left text-muted-foreground uppercase tracking-wider whitespace-nowrap">
                        Transactions
                      </th>
                      <th className="px-6 py-4 text-xs font-bold text-left text-muted-foreground uppercase tracking-wider whitespace-nowrap">
                        Qty Sold
                      </th>
                      <th className="px-6 py-4 text-xs font-bold text-left text-muted-foreground uppercase tracking-wider whitespace-nowrap">
                        Total Sales
                      </th>
                      <th className="px-6 py-4 text-xs font-bold text-left text-muted-foreground uppercase tracking-wider whitespace-nowrap">
                        Cost
                      </th>
                      <th
                        className="px-6 py-4 text-xs font-bold text-left text-muted-foreground uppercase tracking-wider whitespace-nowrap"
                        title="(Selling Price − Purchase Cost) × Quantity"
                      >
                        Gross Profit
                      </th>
                      <th className="px-6 py-4 text-xs font-bold text-left text-muted-foreground uppercase tracking-wider whitespace-nowrap">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-main bg-card text-foreground">
                    {breakdownRows.map((row, index) => {
                      const rowProfit = Number(row.profit || 0);
                      return (
                        <tr
                          key={row.key || index}
                          className="hover:bg-muted-foreground/5 transition-colors"
                        >
                          <td className="table-td">{index + 1}</td>
                          {viewMode === "product" ? (
                            <td className="table-td font-semibold text-foreground">
                              {row.productName || "--"}
                            </td>
                          ) : null}
                          <td className="table-td">{row.brandName || "Unbranded"}</td>
                          <td className="table-td">{row.salesCount}</td>
                          <td className="table-td">
                            {Number(row.totalQuantity || 0).toLocaleString("en-US")}
                          </td>
                          <td className="table-td font-semibold text-foreground">
                            {formatMoney(row.totalSales)}
                          </td>
                          <td className="table-td">{formatMoney(row.totalCost)}</td>
                          <td
                            className={`table-td font-semibold ${
                              rowProfit > 0
                                ? "text-emerald-600 dark:text-emerald-400"
                                : rowProfit < 0
                                  ? "text-red-600 dark:text-red-400"
                                  : "text-foreground"
                            }`}
                          >
                            {rowProfit < 0 ? "-" : ""}
                            {formatMoney(Math.abs(rowProfit))}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            {viewMode === "brand" && row.brandId ? (
                              <button
                                type="button"
                                onClick={() =>
                                  applyFilters(
                                    {
                                      ...filters,
                                      brandId: row.brandId || "",
                                      page: 1,
                                    },
                                    "all",
                                  )
                                }
                                className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                              >
                                View Transactions
                              </button>
                            ) : viewMode === "product" && row.productId ? (
                              <button
                                type="button"
                                onClick={() =>
                                  applyFilters(
                                    {
                                      ...filters,
                                      productId: row.productId || "",
                                      productName: row.productName || "",
                                      page: 1,
                                    },
                                    "all",
                                  )
                                }
                                className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                              >
                                View Transactions
                              </button>
                            ) : (
                              <span className="text-xs text-muted-foreground">--</span>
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
            <DataNotFound show={true} />
          )}
        </div>
      ) : (
      <div className="w-full flex flex-col gap-4">
        {sales.length > 0 ? (
          <div className="bg-card rounded-xl border border-border-main overflow-hidden shadow-xs animate-slide-up">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-border-main">
                <thead className="bg-muted-foreground/5">
                  <tr className="text-left">
                    {columns.map((column, index) => (
                      <th
                        className="px-6 py-4 text-xs font-bold text-left text-muted-foreground uppercase tracking-wider whitespace-nowrap"
                        key={index}
                      >
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-main bg-card text-foreground">
                  {sales.map((sale, index) => (
                    <tr key={sale.id} className="hover:bg-muted-foreground/5 transition-colors">
                      <td className="table-td">
                        {(filters.page - 1) * filters.limit + index + 1}
                      </td>
                      <td className="table-td">{formatDate(sale?.date)}</td>
                      {/* Status / Brand / Customer Type / Customer Name — detail only
                      <td className="table-td">
                        <span
                          className={`px-2.5 py-1 text-xs font-bold tracking-wide rounded-md ${
                            isDraftEntry(sale?.status)
                              ? "bg-warning-bg text-warning-text border border-panel-border"
                              : "bg-success-bg text-success-text border border-panel-border"
                          }`}
                        >
                          {isDraftEntry(sale?.status) ? "Draft" : "Posted"}
                        </span>
                      </td>
                      <td className="table-td">{formatSaleBrandsLabel(sale)}</td>
                      <td className="table-td font-semibold text-foreground">
                        {sale?.customerType?.name || "--"}
                      </td>
                      <td className="table-td">{sale?.customerName || "--"}</td>
                      */}
                      <td className="table-td max-w-[260px]">
                        <span className="line-clamp-2" title={formatSaleProductsLabel(sale)}>
                          {formatSaleProductsLabel(sale)}
                        </span>
                      </td>
                      <td className="table-td">{sale?.quantity ?? "--"}</td>
                      <td className="table-td">
                        {formatMoney(
                          sale?.items?.length
                            ? computeSaleSubtotal(sale.items)
                            : Number(sale?.payment || 0) +
                                Number(sale?.balance || 0),
                        )}
                      </td>
                      <td
                        className={`table-td font-semibold ${
                          Number(sale?.profit || 0) > 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : Number(sale?.profit || 0) < 0
                              ? "text-red-600 dark:text-red-400"
                              : "text-foreground"
                        }`}
                        title="(Selling Price − Purchase Cost) × Quantity"
                      >
                        {Number(sale?.profit || 0) < 0 ? "-" : ""}
                        {formatMoney(Math.abs(Number(sale?.profit || 0)))}
                      </td>
                      <td className="table-td">{formatMoney(sale?.payment)}</td>
                      <td className="table-td font-semibold">
                        {formatMoney(sale?.balance)}
                      </td>
                      <td className="table-td">
                        <span
                          className={`px-2.5 py-1 text-xs font-bold tracking-wide rounded-md ${getSourceBadgeClass(
                            sale?.sourcePayment || "",
                          )}`}
                        >
                          {sale?.sourcePayment || "--"}
                        </span>
                      </td>
                      {showActions ? (
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex gap-2">
                            {/* Resolve Payment / Installment History → Commerce Cash In
                            {canUpdate && canResolveSale(sale) ? (
                              <button ... />
                            ) : null}
                            */}
                            {canView ? (
                              <Link
                                to={`/sales/view/${sale.id}`}
                                className="btn-action-view"
                                title="View Details"
                              >
                                <Eye size={16} />
                              </Link>
                            ) : null}
                            {canUpdate ? (
                              <Link
                                to={`/sales/edit/${sale.id}`}
                                className="btn-action-edit"
                                title="Edit Sale"
                              >
                                <Pencil size={16} />
                              </Link>
                            ) : null}
                            {canDelete ? (
                              <button
                                onClick={() => handleDelete(sale.id, sale.customerName || sale.productName)}
                                className="btn-action-delete"
                                title="Delete"
                              >
                                <Trash2 size={16} />
                              </button>
                            ) : null}
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <DataNotFound show={true} />
        )}

        {totalElements > 0 && (
          <Pagination
            count={totalElements}
            page={filters.page}
            limit={filters.limit}
            onPageChange={onPageChange}
          />
        )}
      </div>
      )}

      {/* Payment Details & Installment History — handled via Commerce Cash In
      {isResolveModalOpen && resolveSale ? (
        <ResolvePaymentModal ... />
      ) : null}
      */}

    </div>
  );
}
