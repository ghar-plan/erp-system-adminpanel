import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Search, Eye, Trash2, Download, FileText, Receipt, Pencil } from "lucide-react";
import useDocuments from "../useHooks";
import {
  DocumentType,
  ErpDocument,
  documentTypeLabel,
} from "@/utils/helpers/models/documents/document.dto";
import { formatMoney } from "@/utils/helpers/money";
import Pagination from "@/components/particles/table/pagination";
import DataNotFound from "@/components/particles/table/data-not-found";
import Button from "@/components/ui/Button";
import { usePermissions } from "@/hooks/usePermissions";
import { PERMISSIONS } from "@/utils/helpers/permissions/permission-constants";
import { siteRoutes } from "@/utils/helpers/enums/routes.enum";
import {
  DOCUMENTS_FILTERS_KEY,
  loadListFilters,
  saveListFilters,
} from "@/utils/helpers/common/list-filters-storage";

type Props = {
  /** When set, the list is locked to that document type. */
  type?: DocumentType;
};

export default function DocumentsListing({ type }: Props) {
  const { hasPermission } = usePermissions();
  const { getDocuments, getDocumentCount, deleteDocument, downloadPdf } =
    useDocuments();
  const canQuotation = hasPermission(PERMISSIONS.QUOTATIONS_CREATE);
  const canBill = hasPermission(PERMISSIONS.BILLS_CREATE);
  const canUpdateQuotation = hasPermission(PERMISSIONS.QUOTATIONS_UPDATE);
  const canUpdateBill = hasPermission(PERMISSIONS.BILLS_UPDATE);
  const canView =
    hasPermission(PERMISSIONS.QUOTATIONS_READ) ||
    hasPermission(PERMISSIONS.BILLS_READ) ||
    canQuotation ||
    canBill;
  const canDelete =
    hasPermission(PERMISSIONS.QUOTATIONS_DELETE) ||
    hasPermission(PERMISSIONS.BILLS_DELETE);
  const showActions =
    canView || canDelete || canQuotation || canBill || canUpdateQuotation || canUpdateBill;

  const isBill = type === DocumentType.BILL;
  const showsBoth = !type;
  const title = showsBoth ? "Quotations & Bills" : isBill ? "Bills" : "Quotations";
  const createRoute = isBill
    ? siteRoutes.documentsBills
    : siteRoutes.documentsQuotations;
  const canCreateForType = isBill ? canBill : canQuotation;

  const [rows, setRows] = useState<ErpDocument[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [quotationCount, setQuotationCount] = useState(0);
  const [billCount, setBillCount] = useState(0);
  const documentsFiltersKey = `${DOCUMENTS_FILTERS_KEY}.${type || "all"}`;
  const savedFilters = loadListFilters(documentsFiltersKey, {
    search: "",
    searchVal: "",
    typeFilter: type || "",
    page: 1,
    limit: 10,
  });
  const [searchVal, setSearchVal] = useState(
    String(savedFilters.searchVal || savedFilters.search || ""),
  );
  const [typeFilter, setTypeFilter] = useState(
    String(savedFilters.typeFilter || type || ""),
  );
  const [filters, setFilters] = useState({
    search: String(savedFilters.search || ""),
    page: Number(savedFilters.page) || 1,
    limit: Number(savedFilters.limit) || 10,
  });

  useEffect(() => {
    saveListFilters(documentsFiltersKey, {
      ...filters,
      searchVal,
      typeFilter,
    });
  }, [documentsFiltersKey, filters, searchVal, typeFilter]);

  const fetchRows = (current = filters, nextType = typeFilter) => {
    const queryParams: any = {
      limit: current.limit,
      offset: (current.page - 1) * current.limit,
    };
    if (nextType) queryParams.type = nextType;
    if (current.search) queryParams.search = current.search;
    getDocuments(setRows, queryParams, setTotalElements);
    if (!type) {
      const countParams = current.search ? { search: current.search } : {};
      Promise.all([
        getDocumentCount({ ...countParams, type: DocumentType.QUOTATION }),
        getDocumentCount({ ...countParams, type: DocumentType.BILL }),
      ]).then(([quotations, bills]) => {
        setQuotationCount(quotations);
        setBillCount(bills);
      });
    }
  };

  useEffect(() => {
    fetchRows(filters, typeFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type]);

  const handleApplyFilters = () => {
    const next = { ...filters, search: searchVal, page: 1 };
    setFilters(next);
    fetchRows(next, typeFilter);
  };

  const handleResetFilters = () => {
    setSearchVal("");
    const nextType = type || "";
    setTypeFilter(nextType);
    const next = { search: "", page: 1, limit: 10 };
    setFilters(next);
    fetchRows(next, nextType);
  };

  const onPageChange = (pageInfo: { selected: number; limit: number }) => {
    const next = {
      ...filters,
      page: pageInfo.selected + 1,
      limit: pageInfo.limit,
    };
    setFilters(next);
    fetchRows(next);
  };

  const formatDate = (dateString?: string | Date | null) => {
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

  const columns = [
    "Sr No.",
    ...(showsBoth ? ["Type"] : []),
    showsBoth ? "Number" : isBill ? "Bill No" : "Quotation No",
    "Customer",
    "Phone",
    "Date",
    "Total",
    ...(showActions ? ["Actions"] : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 animate-fade-in">
        <div>
          <h1 className="text-2xl sm:text-3xl text-foreground font-bold">
            {title}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {showsBoth ? (
            <>
              {canQuotation ? (
                <Link
                  to={siteRoutes.documentsQuotations}
                  className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-primary hover:opacity-90 font-bold text-white transition-all duration-200 shadow-sm hover:shadow-md cursor-pointer whitespace-nowrap text-sm"
                >
                  <Plus size={18} />
                  Generate Quotation
                </Link>
              ) : null}
              {canBill ? (
                <Link
                  to={siteRoutes.documentsBills}
                  className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-primary hover:opacity-90 font-bold text-white transition-all duration-200 shadow-sm hover:shadow-md cursor-pointer whitespace-nowrap text-sm"
                >
                  <Plus size={18} />
                  Generate Bill
                </Link>
              ) : null}
            </>
          ) : canCreateForType ? (
            <Link
              to={createRoute}
              className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-primary hover:opacity-90 font-bold text-white transition-all duration-200 shadow-sm hover:shadow-md cursor-pointer whitespace-nowrap text-sm"
            >
              <Plus size={18} />
              {isBill ? "Generate Bill" : "Generate Quotation"}
            </Link>
          ) : null}
        </div>
      </div>

      <div className="grid gap-5 grid-cols-2 sm:grid-cols-3 md:grid-cols-6 animate-fade-in">
        {showsBoth ? (
          <>
            <div className="bg-card border border-border-main p-4 rounded-xl shadow-xs flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-info-bg text-info-text flex items-center justify-center">
                <FileText size={20} />
              </div>
              <div>
                <span className="text-[10px] font-bold text-muted-foreground block uppercase tracking-wider">
                  Total Quotations
                </span>
                <span className="text-xl font-bold text-foreground mt-0.5 block">
                  {quotationCount}
                </span>
              </div>
            </div>
            <div className="bg-card border border-border-main p-4 rounded-xl shadow-xs flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-warning-bg text-warning-text flex items-center justify-center">
                <Receipt size={20} />
              </div>
              <div>
                <span className="text-[10px] font-bold text-muted-foreground block uppercase tracking-wider">
                  Total Bills
                </span>
                <span className="text-xl font-bold text-foreground mt-0.5 block">
                  {billCount}
                </span>
              </div>
            </div>
          </>
        ) : (
          <div className="bg-card border border-border-main p-4 rounded-xl shadow-xs flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <FileText size={20} />
            </div>
            <div>
              <span className="text-[10px] font-bold text-muted-foreground block uppercase tracking-wider">
                Total {title}
              </span>
              <span className="text-xl font-bold text-foreground mt-0.5 block">
                {totalElements}
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="bg-muted-foreground/5 border border-border-main p-4 rounded-xl animate-fade-in shadow-xs flex flex-wrap items-end justify-start md:justify-end gap-3 w-full">
        <div className="flex flex-col items-start gap-1 w-full sm:max-w-sm flex-1 md:max-w-md min-w-[260px]">
          <label className="text-xs text-foreground font-medium">Search</label>
          <div className="relative w-full">
            <Search
              className="absolute left-3.5 top-1/2 transform -translate-y-1/2 text-muted-foreground/80"
              size={16}
            />
            <input
              type="search"
              placeholder="Search by number, name, phone..."
              value={searchVal}
              onChange={(e) => setSearchVal(e.target.value)}
              className="common-input pl-10 pr-4 text-sm h-10 w-full"
            />
          </div>
        </div>
        {showsBoth ? (
          <div className="flex flex-col items-start gap-1 w-full sm:w-auto min-w-[160px]">
            <label htmlFor="documentType" className="text-xs text-foreground font-medium">
              Type
            </label>
            <select
              id="documentType"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="common-input text-sm h-10 w-full sm:w-44 bg-card"
            >
              <option value="">All</option>
              <option value={DocumentType.QUOTATION}>Quotation</option>
              <option value={DocumentType.BILL}>Bill</option>
            </select>
          </div>
        ) : null}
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

      <div className="w-full flex flex-col gap-4">
        {rows.length > 0 ? (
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
                  {rows.map((row, index) => (
                    <tr
                      key={row.id}
                      className="hover:bg-muted-foreground/5 transition-colors"
                    >
                      <td className="table-td">
                        {(filters.page - 1) * filters.limit + index + 1}
                      </td>
                      {showsBoth ? (
                        <td className="table-td">
                          <span
                            className={`px-2.5 py-1 text-[10px] font-bold tracking-wide rounded-md uppercase ${
                              row.type === DocumentType.BILL
                                ? "bg-warning-bg text-warning-text border border-panel-border"
                                : "bg-info-bg text-info-text border border-panel-border"
                            }`}
                          >
                            {documentTypeLabel(row.type)}
                          </span>
                        </td>
                      ) : null}
                      <td className="table-td font-semibold">
                        {row.documentNo}
                      </td>
                      <td className="table-td">{row.customerName || "--"}</td>
                      <td className="table-td">{row.customerPhone || "--"}</td>
                      <td className="table-td">{formatDate(row.date)}</td>
                      <td className="table-td">{formatMoney(row.total)}</td>
                      {showActions ? (
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex gap-2">
                            {canView ? (
                              <Link
                                to={`/documents/view/${row.id}`}
                                className="btn-action-view"
                                title="View"
                              >
                                <Eye size={16} />
                              </Link>
                            ) : null}
                            {(row.type === DocumentType.BILL
                              ? canUpdateBill
                              : canUpdateQuotation) ? (
                              <Link
                                to={`/documents/edit/${row.id}`}
                                className="btn-action-edit"
                                title="Edit"
                              >
                                <Pencil size={16} />
                              </Link>
                            ) : null}
                            {canView ? (
                              <button
                                type="button"
                                className="btn-action-download"
                                title="Download PDF"
                                onClick={() =>
                                  downloadPdf(
                                    row.id,
                                    `${row.type}-${row.documentNo}.pdf`,
                                  )
                                }
                              >
                                <Download size={16} />
                              </button>
                            ) : null}
                            {canDelete ? (
                              <button
                                type="button"
                                className="btn-action-delete"
                                title="Delete"
                                onClick={() =>
                                  deleteDocument(
                                    row.id,
                                    `${documentTypeLabel(row.type)} ${row.documentNo}`,
                                    () => fetchRows(filters),
                                  )
                                }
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
    </div>
  );
}
