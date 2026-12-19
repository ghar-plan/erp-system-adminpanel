import React, { useEffect, useMemo, useState } from "react";
import {
  Search,
  Save,
  Loader2,
  TimerReset,
  Infinity,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import useTimeSpan from "../useHooks";
import {
  ProductSku,
  ProductSkuGroup,
  groupSkusByProduct,
} from "@/utils/helpers/models/product-sku";
import { formatSkuDetails } from "@/utils/helpers/models/product-sku-options";
import {
  ProductLifespan,
  formatLifespanLabel,
} from "@/utils/helpers/models/product-lifespans/product-lifespan.dto";
import Pagination from "@/components/particles/table/pagination";
import DataNotFound from "@/components/particles/table/data-not-found";
import Button from "@/components/ui/Button";
import { Can } from "@/components/auth/Can";
import { PERMISSIONS } from "@/utils/helpers/permissions/permission-constants";
import { errorToaster } from "@/utils/helpers/common/alert-service";
import {
  TIME_SPAN_FILTERS_KEY,
  loadListFilters,
  saveListFilters,
} from "@/utils/helpers/common/list-filters-storage";

type RowDraft = {
  years: string;
  months: string;
  days: string;
};

type TimeSpanStatusFilter = "all" | "missing" | "set";

const emptyDraft = (): RowDraft => ({ years: "", months: "", days: "" });

const toPart = (value: string) => {
  if (!value.trim()) return 0;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
};

const groupTimeSpanStatus = (
  group: ProductSkuGroup,
  map: Record<string, ProductLifespan>,
): "missing" | "partial" | "set" => {
  const setCount = group.variants.filter((v) => !!map[v.skuKey]).length;
  if (setCount <= 0) return "missing";
  if (setCount >= group.variants.length) return "set";
  return "partial";
};

export default function TimeSpanListing() {
  const {
    getProducts,
    getAllProducts,
    getLifespanMap,
    upsertLifespan,
    clearLifespan,
  } = useTimeSpan();

  const [products, setProducts] = useState<ProductSku[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [lifespanMap, setLifespanMap] = useState<
    Record<string, ProductLifespan>
  >({});
  const [drafts, setDrafts] = useState<Record<string, RowDraft>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const groups = useMemo(() => groupSkusByProduct(products), [products]);
  const [filteredGroupsCache, setFilteredGroupsCache] = useState<
    ProductSkuGroup[] | null
  >(null);

  const savedFilters = loadListFilters(TIME_SPAN_FILTERS_KEY, {
    searchVal: "",
    appliedSearch: "",
    statusFilter: "all" as TimeSpanStatusFilter,
    appliedStatus: "all" as TimeSpanStatusFilter,
    page: 1,
    limit: 10,
  });
  const restoredStatus = (value: unknown): TimeSpanStatusFilter =>
    value === "missing" || value === "set" ? value : "all";
  const [searchVal, setSearchVal] = useState(
    String(savedFilters.searchVal || savedFilters.appliedSearch || ""),
  );
  const [appliedSearch, setAppliedSearch] = useState(
    String(savedFilters.appliedSearch || ""),
  );
  const [statusFilter, setStatusFilter] = useState<TimeSpanStatusFilter>(
    restoredStatus(savedFilters.statusFilter || savedFilters.appliedStatus),
  );
  const [appliedStatus, setAppliedStatus] = useState<TimeSpanStatusFilter>(
    restoredStatus(savedFilters.appliedStatus),
  );
  const [page, setPage] = useState(Number(savedFilters.page) || 1);
  const [limit, setLimit] = useState(Number(savedFilters.limit) || 10);

  useEffect(() => {
    saveListFilters(TIME_SPAN_FILTERS_KEY, {
      searchVal,
      appliedSearch,
      statusFilter,
      appliedStatus,
      page,
      limit,
    });
  }, [searchVal, appliedSearch, statusFilter, appliedStatus, page, limit]);

  const applyStatusPage = (
    allGroups: ProductSkuGroup[],
    currentPage: number,
    currentLimit: number,
    status: TimeSpanStatusFilter,
  ) => {
    const start = (currentPage - 1) * currentLimit;
    const pageGroups = allGroups.slice(start, start + currentLimit);
    setProducts(pageGroups.flatMap((g) => g.variants));
    setTotalElements(allGroups.length);
    if (status === "missing") {
      const expand: Record<string, boolean> = {};
      pageGroups.forEach((g) => {
        expand[g.productId] = true;
      });
      setExpanded((prev) => ({ ...prev, ...expand }));
    }
  };

  const loadProducts = async (
    currentPage = page,
    currentLimit = limit,
    search = appliedSearch,
    status: TimeSpanStatusFilter = appliedStatus,
    mapOverride?: Record<string, ProductLifespan>,
    options: { manageLoading?: boolean } = { manageLoading: true },
  ) => {
    const manageLoading = options.manageLoading !== false;
    if (manageLoading) setLoading(true);
    try {
      if (status === "all") {
        setFilteredGroupsCache(null);
        await getProducts(
          setProducts,
          {
            limit: currentLimit,
            offset: (currentPage - 1) * currentLimit,
            ...(search ? { name: search } : {}),
          },
          setTotalElements,
        );
        return;
      }

      const map = mapOverride || lifespanMap;
      const { skus } = await getAllProducts(search ? { name: search } : {});
      const allGroups = groupSkusByProduct(skus).filter((group) => {
        const groupStatus = groupTimeSpanStatus(group, map);
        if (status === "missing") {
          return groupStatus === "missing" || groupStatus === "partial";
        }
        return groupStatus === "set";
      });
      setFilteredGroupsCache(allGroups);
      applyStatusPage(allGroups, currentPage, currentLimit, status);
    } finally {
      if (manageLoading) setLoading(false);
    }
  };

  useEffect(() => {
    const bootstrap = async () => {
      setLoading(true);
      try {
        const map = await getLifespanMap();
        setLifespanMap(map);
        await loadProducts(page, limit, appliedSearch, appliedStatus, map, {
          manageLoading: false,
        });
      } finally {
        setLoading(false);
      }
    };
    bootstrap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setDrafts((prev) => {
      const next = { ...prev };
      for (const sku of products) {
        const pid = sku.skuKey;
        if (next[pid]) continue;
        const saved = lifespanMap[pid];
        next[pid] = {
          years: saved?.years ? String(saved.years) : "",
          months: saved?.months ? String(saved.months) : "",
          days: saved?.days ? String(saved.days) : "",
        };
      }
      return next;
    });
  }, [products, lifespanMap]);

  const handleApplyFilters = () => {
    setAppliedSearch(searchVal);
    setAppliedStatus(statusFilter);
    setPage(1);
    loadProducts(1, limit, searchVal, statusFilter);
  };

  const handleResetFilters = () => {
    setSearchVal("");
    setAppliedSearch("");
    setStatusFilter("all");
    setAppliedStatus("all");
    setFilteredGroupsCache(null);
    setPage(1);
    loadProducts(1, limit, "", "all");
  };

  const onPageChange = (pageInfo: { selected: number; limit: number }) => {
    const nextPage = pageInfo.selected + 1;
    setPage(nextPage);
    setLimit(pageInfo.limit);
    if (appliedStatus !== "all" && filteredGroupsCache) {
      applyStatusPage(
        filteredGroupsCache,
        nextPage,
        pageInfo.limit,
        appliedStatus,
      );
      return;
    }
    loadProducts(nextPage, pageInfo.limit, appliedSearch, appliedStatus);
  };

  const refreshAfterSave = async () => {
    const map = await getLifespanMap();
    setLifespanMap(map);
    if (appliedStatus !== "all") {
      await loadProducts(page, limit, appliedSearch, appliedStatus, map);
    }
  };

  const updateDraft = (productId: string, patch: Partial<RowDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [productId]: {
        ...emptyDraft(),
        ...prev[productId],
        ...patch,
      },
    }));
  };

  const handleSave = async (sku: ProductSku) => {
    const pid = sku.skuKey;
    const draft = drafts[pid] || emptyDraft();
    const years = toPart(draft.years);
    const months = toPart(draft.months);
    const days = toPart(draft.days);

    if (
      (draft.years && years <= 0) ||
      (draft.months && months <= 0) ||
      (draft.days && days <= 0)
    ) {
      errorToaster("Duration values must be whole numbers of at least 1");
      return;
    }

    setSavingId(pid);
    const ok = await upsertLifespan({
      productId: sku.productId,
      productName: sku.productName,
      variantId: sku.variantId,
      variantName: sku.variantName,
      years,
      months,
      days,
    });
    setSavingId(null);

    if (ok) {
      setDrafts((prev) => ({
        ...prev,
        [pid]: {
          years: years ? String(years) : "",
          months: months ? String(months) : "",
          days: days ? String(days) : "",
        },
      }));
      await refreshAfterSave();
    }
  };

  const handleSetLifetime = async (sku: ProductSku) => {
    const pid = sku.skuKey;
    setSavingId(pid);
    const existing = lifespanMap[pid];
    let ok = false;
    if (existing) {
      ok = await clearLifespan(sku.productId, sku.variantId);
    } else {
      ok = await upsertLifespan({
        productId: sku.productId,
        productName: sku.productName,
        variantId: sku.variantId,
        variantName: sku.variantName,
        years: 0,
        months: 0,
        days: 0,
      });
    }
    setSavingId(null);
    if (ok) {
      setDrafts((prev) => ({ ...prev, [pid]: emptyDraft() }));
      await refreshAfterSave();
    }
  };

  const toggleExpanded = (productId: string) =>
    setExpanded((prev) => ({ ...prev, [productId]: !prev[productId] }));

  const renderVariantRow = (sku: ProductSku) => {
    const pid = sku.skuKey;
    const draft = drafts[pid] || emptyDraft();
    const saved = lifespanMap[pid];
    const statusLabel = formatLifespanLabel(
      saved?.years,
      saved?.months,
      saved?.days,
    );
    const isLifetime = statusLabel === "Lifetime";
    const isSaving = savingId === pid;

    return (
      <tr key={pid} className="align-top">
        <td className="px-3 py-3 text-sm font-medium break-words whitespace-normal">
          {sku.variantName || <span className="text-muted-foreground">—</span>}
        </td>
        <td className="px-3 py-3 text-xs text-muted-foreground break-words whitespace-normal">
          {formatSkuDetails(sku) || "—"}
        </td>
        <td className="px-3 py-3">
          <div className="flex flex-wrap items-end gap-2">
            {[
              { key: "years" as const, label: "Years", value: draft.years },
              { key: "months" as const, label: "Months", value: draft.months },
              { key: "days" as const, label: "Days", value: draft.days },
            ].map((field) => (
              <div key={field.key} className="flex flex-col gap-1">
                <span className="text-[10px] font-semibold text-muted-foreground uppercase">
                  {field.label}
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  placeholder="0"
                  value={field.value}
                  onChange={(e) => {
                    const cleaned = e.target.value.replace(/[^\d]/g, "");
                    updateDraft(pid, { [field.key]: cleaned });
                  }}
                  className="common-input text-sm h-9 w-[72px] text-center appearance-none"
                />
              </div>
            ))}
          </div>
        </td>
        <td className="px-3 py-3">
          <span
            className={`inline-flex max-w-full items-center gap-1.5 px-2.5 py-1 text-xs font-bold tracking-wide rounded-md whitespace-normal break-words ${
              isLifetime
                ? "bg-info-bg text-info-text border border-panel-border"
                : "bg-warning-bg text-warning-text border border-panel-border"
            }`}
          >
            {isLifetime ? (
              <Infinity size={12} className="shrink-0" />
            ) : (
              <TimerReset size={12} className="shrink-0" />
            )}
            {statusLabel}
          </span>
        </td>
        <td className="px-3 py-3">
          <Can permission={PERMISSIONS.PRODUCT_LIFESPANS_UPDATE}>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => handleSave(sku)}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
                title="Save time span"
              >
                {isSaving ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Save size={14} />
                )}
                Save
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => handleSetLifetime(sku)}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-border-main bg-card text-foreground text-xs font-semibold hover:bg-muted-foreground/5 disabled:opacity-50 cursor-pointer"
                title="Set as lifetime"
              >
                <Infinity size={14} />
                Lifetime
              </button>
            </div>
          </Can>
        </td>
      </tr>
    );
  };

  return (
    <div className="space-y-6">
      <div className="animate-fade-in">
        <h1 className="text-2xl sm:text-3xl text-foreground font-bold">
          Time Span
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Set life span as Years + Months + Days (e.g. 1 Year 3 Months 7 Days).
          Leave all empty for lifetime.
        </p>
      </div>

      <div className="bg-muted-foreground/5 border border-border-main p-4 rounded-xl animate-fade-in shadow-xs flex flex-wrap items-end justify-start md:justify-end gap-3 w-full">
        <div className="flex flex-col items-start gap-1 w-full sm:max-w-sm flex-1 md:max-w-md min-w-[260px]">
          <label
            htmlFor="search"
            className="text-xs text-foreground font-medium whitespace-nowrap"
          >
            Search products
          </label>
          <div className="relative w-full">
            <Search
              className="absolute left-3.5 top-1/2 transform -translate-y-1/2 text-muted-foreground/80"
              size={16}
            />
            <input
              type="search"
              placeholder="Search by product name..."
              value={searchVal}
              onChange={(e) => setSearchVal(e.target.value)}
              className="common-input pl-10 pr-4 text-sm h-10 w-full"
            />
          </div>
        </div>
        <div className="flex flex-col items-start gap-1 w-full sm:w-auto min-w-[200px]">
          <label
            htmlFor="timeSpanStatus"
            className="text-xs text-foreground font-medium whitespace-nowrap"
          >
            Time span status
          </label>
          <select
            id="timeSpanStatus"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as TimeSpanStatusFilter)
            }
            className="common-input text-sm h-10 w-full cursor-pointer"
          >
            <option value="all">All products</option>
            <option value="missing">Time span not added</option>
            <option value="set">Time span added</option>
          </select>
        </div>
        <div className="flex gap-2 w-full sm:w-auto justify-end min-w-[170px]">
          <Button
            variant="primary"
            onClick={handleApplyFilters}
            disabled={loading}
            className="h-10 text-xs px-6 font-semibold flex-1 sm:flex-initial !py-0"
          >
            Apply
          </Button>
          <Button
            variant="secondary"
            onClick={handleResetFilters}
            disabled={loading}
            className="h-10 text-xs px-6 font-semibold flex-1 sm:flex-initial !py-0"
          >
            Reset
          </Button>
        </div>
      </div>

      <div className="w-full flex flex-col gap-4">
        {loading ? null : products.length > 0 ? (
          <div className="bg-card rounded-xl border border-border-main overflow-hidden shadow-xs animate-slide-up">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-border-main">
                <thead className="bg-muted-foreground/5">
                  <tr className="text-left">
                    {["", "Sr", "Product", "Variants", "Time span set"].map(
                      (column, idx) => (
                        <th
                          key={idx}
                          className="px-6 py-4 text-xs font-bold text-left text-muted-foreground uppercase tracking-wider whitespace-nowrap"
                        >
                          {column}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-main bg-card text-foreground">
                  {groups.map((group, index) => {
                    const isExpanded = !!expanded[group.productId];
                    const variantCount = group.variants.length;
                    const setCount = group.variants.filter(
                      (v) => !!lifespanMap[v.skuKey],
                    ).length;
                    const allSet = setCount === variantCount;

                    return (
                      <React.Fragment key={group.productId}>
                        <tr
                          className="hover:bg-muted-foreground/5 transition-colors cursor-pointer"
                          onClick={() => toggleExpanded(group.productId)}
                        >
                          <td className="table-td w-10 text-muted-foreground">
                            {isExpanded ? (
                              <ChevronDown size={16} />
                            ) : (
                              <ChevronRight size={16} />
                            )}
                          </td>
                          <td className="table-td">
                            {(page - 1) * limit + index + 1}
                          </td>
                          <td className="table-td font-semibold text-foreground">
                            {group.productName}
                          </td>
                          <td className="table-td">
                            <span className="px-2.5 py-1 text-xs font-bold tracking-wide rounded-md bg-info-bg text-info-text border border-panel-border">
                              {variantCount}{" "}
                              {variantCount === 1 ? "variant" : "variants"}
                            </span>
                          </td>
                          <td className="table-td">
                            <span
                              className={`px-2.5 py-1 text-xs font-bold tracking-wide rounded-md border ${
                                allSet
                                  ? "bg-success-bg text-success-text border-panel-border"
                                  : setCount > 0
                                    ? "bg-warning-bg text-warning-text border-panel-border"
                                    : "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/30"
                              }`}
                            >
                              {setCount} / {variantCount} set
                              {!allSet ? " — missing" : ""}
                            </span>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr className="bg-muted-foreground/[0.03]">
                            <td colSpan={5} className="px-6 py-4">
                              <div className="space-y-2">
                                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                  Variant time spans
                                </p>
                                <div className="overflow-x-auto rounded-lg border border-border-main">
                                  <table className="min-w-full text-sm">
                                    <thead className="bg-muted-foreground/5">
                                      <tr>
                                        {[
                                          "Variant",
                                          "Details",
                                          "Duration (Y / M / D)",
                                          "Status",
                                          "Actions",
                                        ].map((column) => (
                                          <th
                                            key={column}
                                            className="px-3 py-2 text-left text-xs font-bold text-muted-foreground whitespace-nowrap"
                                          >
                                            {column}
                                          </th>
                                        ))}
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border-main">
                                      {group.variants.map(renderVariantRow)}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <DataNotFound show={true} />
        )}

        {!loading && totalElements > 0 && (
          <Pagination
            count={totalElements}
            page={page}
            limit={limit}
            onPageChange={onPageChange}
          />
        )}
      </div>
    </div>
  );
}
