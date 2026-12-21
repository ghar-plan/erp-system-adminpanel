export function loadListFilters<T extends object>(key: string, fallback: T): T {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return fallback;
    return { ...fallback, ...parsed };
  } catch {
    return fallback;
  }
}

export function saveListFilters(key: string, value: object) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage failures so listing screens still work.
  }
}

export function hasUrlFilterParams(
  searchParams: URLSearchParams,
  keys: string[],
) {
  return keys.some((key) => {
    const value = searchParams.get(key);
    return value !== null && value !== "";
  });
}

export function readSavedPage(
  saved: { page?: unknown } | null | undefined,
  fallback = 1,
): number {
  const page = Number(saved?.page);
  if (!Number.isFinite(page) || page < 1) return fallback;
  return Math.floor(page);
}

function normalizeFilterValue(value: unknown, key: string): string {
  if (key === "outstandingOnly") {
    return value === true || value === "true" || value === "1" ? "true" : "";
  }
  if (typeof value === "boolean") return value ? "true" : "";
  return String(value ?? "").trim();
}

export function resolveRestoredPage(
  searchParams: URLSearchParams,
  keys: string[],
  saved: Record<string, unknown>,
  urlFilters: Record<string, unknown> = {},
): number {
  const savedPage = readSavedPage(saved);
  if (!hasUrlFilterParams(searchParams, keys)) {
    return savedPage;
  }

  const specifiedKeys = keys.filter((key) => {
    const value = searchParams.get(key);
    return value !== null && value !== "";
  });

  const matches = specifiedKeys.every((key) => {
    const urlValue =
      urlFilters[key] !== undefined ? urlFilters[key] : searchParams.get(key);
    return (
      normalizeFilterValue(urlValue, key) ===
      normalizeFilterValue(saved[key], key)
    );
  });

  return matches ? savedPage : 1;
}

export const CONSTRUCTION_CASHFLOW_FILTERS_KEY =
  "erp.construction.cashflow.filters";
export const CONSTRUCTION_PROJECT_FILTERS_KEY =
  "erp.construction.projects.filters";
export const DESIGN_CASHFLOW_FILTERS_KEY = "erp.design.cashflow.filters";
export const DESIGN_PROJECT_FILTERS_KEY = "erp.design.projects.filters";
export const COMMERCE_CASHFLOW_FILTERS_KEY = "erp.commerce.cashflow.filters";
export const SALES_FILTERS_KEY = "erp.sales.filters";
export const PURCHASES_FILTERS_KEY = "erp.purchases.filters";
export const CUSTOMER_TYPES_FILTERS_KEY = "erp.customer-types.filters";
export const CUSTOMER_LEDGER_FILTERS_KEY = "erp.customer-ledger.filters";
export const PURCHASE_LEDGER_FILTERS_KEY = "erp.purchase-ledger.filters";
export const STOCKS_FILTERS_KEY = "erp.stocks.filters";
export const FIXED_COSTS_FILTERS_KEY = "erp.fixed-costs.filters";
export const DOCUMENTS_FILTERS_KEY = "erp.documents.filters";
export const PRODUCT_PRICES_FILTERS_KEY = "erp.product-prices.filters";
export const TIME_SPAN_FILTERS_KEY = "erp.time-span.filters";
export const CONSTRUCTION_VENDORS_FILTERS_KEY =
  "erp.construction.vendors.filters";
export const DESIGN_VENDORS_FILTERS_KEY = "erp.design.vendors.filters";
export const CONSTRUCTION_PROSPECTS_FILTERS_KEY =
  "erp.construction.prospects.filters";
export const SHOP_PROSPECTS_FILTERS_KEY = "erp.shop.prospects.filters";
export const DESIGN_PROSPECTS_FILTERS_KEY = "erp.design.prospects.filters";
export const CONSTRUCTION_CONTRACTS_FILTERS_KEY =
  "erp.construction.contracts.filters";
export const DESIGN_CONTRACTS_FILTERS_KEY = "erp.design.contracts.filters";
export const CONSTRUCTION_CLIENT_CONTRACTS_FILTERS_KEY =
  "erp.construction.client-contracts.filters";
export const DESIGN_CLIENT_CONTRACTS_FILTERS_KEY =
  "erp.design.client-contracts.filters";
export const CONSTRUCTION_ACTIVITIES_FILTERS_KEY =
  "erp.construction.activities.filters";
export const DESIGN_ACTIVITIES_FILTERS_KEY = "erp.design.activities.filters";
export const CONSTRUCTION_PROJECT_LEDGER_FILTERS_KEY =
  "erp.construction.project-ledger.filters";
export const DESIGN_PROJECT_LEDGER_FILTERS_KEY =
  "erp.design.project-ledger.filters";
export const CONSTRUCTION_VENDOR_REPORT_FILTERS_KEY =
  "erp.construction.vendor-report.filters";
export const DESIGN_VENDOR_REPORT_FILTERS_KEY =
  "erp.design.vendor-report.filters";
export const ROLES_FILTERS_KEY = "erp.roles.filters";
export const PERMISSIONS_FILTERS_KEY = "erp.permissions.filters";
export const USERS_FILTERS_KEY = "erp.users.filters";
export const CLIENTS_FILTERS_KEY = "erp.clients.filters";
export const EMPLOYEES_FILTERS_KEY = "erp.employees.filters";
export const DASHBOARD_FILTERS_KEY = "erp.dashboard.filters";
export const ATTENDANCE_FILTERS_KEY = "erp.attendance.filters";
export const LEAVES_FILTERS_KEY = "erp.leaves.filters";
export const CONSTRUCTION_COMMENTS_FILTERS_KEY =
  "erp.construction.comments.filters";
export const DESIGN_COMMENTS_FILTERS_KEY = "erp.design.comments.filters";
export const COMMERCE_HUB_TAB_KEY = "erp.commerce.hub.tab";
export const PRODUCT_CATALOG_TAB_KEY = "erp.product-catalog.tab";
export const CUSTOMER_LEDGER_TAB_KEY = "erp.customer-ledger.tab";
export const EMPLOYEE_VIEW_FILTERS_KEY = "erp.employee-view.filters";
