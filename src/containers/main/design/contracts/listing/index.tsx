import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
} from "lucide-react";
import useDesignContracts from "../useHooks";
import Pagination from "@/components/particles/table/pagination";
import DataNotFound from "@/components/particles/table/data-not-found";
import Button from "@/components/ui/Button";
import { Can } from "@/components/auth/Can";
import { usePermissions } from "@/hooks/usePermissions";
import { PERMISSIONS } from "@/utils/helpers/permissions/permission-constants";
import { siteRoutes } from "@/utils/helpers/enums/routes.enum";
import ActivityTimelineBadge from "@/containers/main/contracts/ActivityTimelineBadge";
import { durationDays, formatDurationLabel } from "@/containers/main/contracts/activity-timeline";
import { getFilePathWithBackendUrl } from "@/utils/helpers/common/http-methods";
import {
  DESIGN_CONTRACTS_FILTERS_KEY,
  loadListFilters,
  saveListFilters,
} from "@/utils/helpers/common/list-filters-storage";

interface ContractFilters {
  search: string;
  page: number;
  limit: number;
}

export default function DesignContractsListing() {
  const { hasPermission } = usePermissions();
  const { getContracts, deleteContract } = useDesignContracts();
  const canUpdate = hasPermission(PERMISSIONS.DESIGN_CONTRACTS_UPDATE);
  const canDelete = hasPermission(PERMISSIONS.DESIGN_CONTRACTS_DELETE);
  const showActions = canUpdate || canDelete;
  const [contracts, setContracts] = useState<any[]>([]);
  const [totalElements, setTotalElements] = useState(0);

  const savedFilters = loadListFilters(DESIGN_CONTRACTS_FILTERS_KEY, {
    search: "",
    searchVal: "",
    page: 1,
    limit: 10,
  });
  const [searchVal, setSearchVal] = useState(
    String(savedFilters.searchVal || savedFilters.search || ""),
  );

  const [filters, setFilters] = useState<ContractFilters>({
    search: String(savedFilters.search || ""),
    page: Number(savedFilters.page) || 1,
    limit: Number(savedFilters.limit) || 10,
  });

  useEffect(() => {
    saveListFilters(DESIGN_CONTRACTS_FILTERS_KEY, {
      ...filters,
      searchVal,
    });
  }, [filters, searchVal]);

  const fetchContracts = (currentFilters: ContractFilters) => {
    const queryParams: any = {
      limit: currentFilters.limit,
      offset: (currentFilters.page - 1) * currentFilters.limit,
    };
    if (currentFilters.search) queryParams.search = currentFilters.search;
    queryParams.type = "vendor";

    getContracts(setContracts, queryParams, setTotalElements);
  };

  useEffect(() => {
    fetchContracts(filters);
  }, []);

  const handleApplyFilters = () => {
    const updatedFilters = { ...filters, search: searchVal, page: 1 };
    setFilters(updatedFilters);
    fetchContracts(updatedFilters);
  };

  const handleResetFilters = () => {
    setSearchVal("");
    const cleared = {
      search: "",
      page: 1,
      limit: 10,
    };
    setFilters(cleared);
    fetchContracts(cleared);
  };

  const onPageChange = (pageInfo: { selected: number; limit: number }) => {
    const nextPage = pageInfo.selected + 1;
    setFilters((prev) => ({
      ...prev,
      page: nextPage,
      limit: pageInfo.limit,
    }));
    fetchContracts({
      ...filters,
      page: nextPage,
      limit: pageInfo.limit,
    });
  };

  const handleDelete = async (id: string) => {
    await deleteContract(id, () => fetchContracts(filters));
  };

  const formatDate = (dateString: string | Date) => {
    try {
      const dateObj = new Date(dateString);
      return dateObj.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch (e) {
      return "N/A";
    }
  };

  const columns = [
    "Sr No.",
    "Vendor",
    "Project",
    "Job",
    "Description",
    "Amount",
    "Start Date",
    "End Date",
    "Duration",
    "Activity Timeline",
    "Date",
    ...(showActions ? ["Actions"] : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 animate-fade-in  ">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl text-foreground font-bold">
              Design Vendor Contracts
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto flex-wrap">
          <Can permission={PERMISSIONS.DESIGN_CONTRACTS_CREATE}>
            <Link
              to={siteRoutes.designContractsCreate}
              className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-primary hover:opacity-90 font-bold text-white transition-all duration-200 shadow-sm hover:shadow-md cursor-pointer whitespace-nowrap text-sm"
            >
              <Plus size={18} />
              Create Vendor Contract
            </Link>
          </Can>
        </div>
      </div>

      <div className="bg-muted-foreground/5 border border-border-main p-4 rounded-xl animate-fade-in shadow-xs flex flex-wrap items-end justify-start md:justify-end gap-3 w-full">
        <div className="flex flex-col items-start gap-1 w-full sm:max-w-sm flex-1 md:max-w-md min-w-[260px]">
          <label
            htmlFor="search"
            className="text-xs text-foreground font-medium whitespace-nowrap"
          >
            Search
          </label>
          <div className="relative w-full">
            <Search
              className="absolute left-3.5 top-1/2 transform -translate-y-1/2 text-muted-foreground/80"
              size={16}
            />
            <input
              type="search"
              name="search"
              placeholder="Search by description..."
              value={searchVal}
              onChange={(e) => setSearchVal(e.target.value)}
              className="common-input pl-10 pr-4 text-sm h-10 w-full"
            />
          </div>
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

      <div className="w-full flex flex-col gap-4">
        {contracts.length > 0 ? (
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
                  {contracts.map((contract, index) => (
                    <tr
                      key={contract.id}
                      className="hover:bg-muted-foreground/5 transition-colors"
                    >
                      <td className="table-td">
                        {(filters.page - 1) * filters.limit + index + 1}
                      </td>
                      <td className="table-td font-semibold text-foreground">
                        {contract.vendor?.vendorName || "—"}
                      </td>
                      <td className="table-td font-semibold text-foreground">
                        {contract.project?.siteName || "—"}
                      </td>
                      <td className="table-td font-semibold text-foreground">
                        {contract.job?.name || "—"}{contract.workStage?.name ? ` / ${contract.workStage.name}` : ""}
                      </td>
                      <td className="table-td max-w-[240px]">
                        <div className="flex items-center gap-3 min-w-0">
                          {contract.media?.url ? (
                            <a
                              href={getFilePathWithBackendUrl(contract.media.url)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="shrink-0"
                              title="View image"
                            >
                              <img
                                src={getFilePathWithBackendUrl(contract.media.url)}
                                alt=""
                                className="w-10 h-10 rounded-lg object-cover border border-border-main"
                              />
                            </a>
                          ) : null}
                          <span
                            className="truncate"
                            title={contract.description}
                          >
                            {contract.description || "—"}
                          </span>
                        </div>
                      </td>
                      <td className="table-td font-mono font-medium text-primary">
                        PKR {Number(contract.amount).toLocaleString()}
                      </td>
                      <td className="table-td">
                        {contract.startDate ? formatDate(contract.startDate) : "—"}
                      </td>
                      <td className="table-td">
                        {contract.endDate ? formatDate(contract.endDate) : "—"}
                      </td>
                      <td className="table-td">
                        {formatDurationLabel(
                          durationDays(contract.startDate, contract.endDate),
                        )}
                      </td>
                      <td className="table-td">
                        <ActivityTimelineBadge
                          startDate={contract.startDate}
                          endDate={contract.endDate}
                        />
                      </td>
                      <td className="table-td">{formatDate(contract.created_at)}</td>
                      {showActions ? (
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex gap-2">
                          {canUpdate ? (
                            <Link
                              to={siteRoutes.designContractsEdit.replace(":id", contract.id)}
                              className="btn-action-edit"
                              title="Edit Contract"
                            >
                              <Pencil size={16} />
                            </Link>
                          ) : null}
                          {canDelete ? (
                            <button
                              onClick={() => handleDelete(contract.id)}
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
    </div>
  );
}
