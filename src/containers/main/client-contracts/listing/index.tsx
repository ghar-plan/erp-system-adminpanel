import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Search, Pencil, Eye } from "lucide-react";
import useClientContracts from "../useHooks";
import Pagination from "@/components/particles/table/pagination";
import DataNotFound from "@/components/particles/table/data-not-found";
import Button from "@/components/ui/Button";
import { Can } from "@/components/auth/Can";
import { usePermissions } from "@/hooks/usePermissions";
import { PERMISSIONS } from "@/utils/helpers/permissions/permission-constants";
import { siteRoutes } from "@/utils/helpers/enums/routes.enum";
import { groupClientContractsByProject } from "../document-kind";
import {
  CONSTRUCTION_CLIENT_CONTRACTS_FILTERS_KEY,
  loadListFilters,
  saveListFilters,
} from "@/utils/helpers/common/list-filters-storage";

interface ClientContractFilters {
  search: string;
  page: number;
  limit: number;
}

export default function ClientContractsListing() {
  const { hasPermission } = usePermissions();
  const { getAllClientContracts } = useClientContracts();
  const canRead = hasPermission(PERMISSIONS.CONTRACTS_READ);
  const canUpdate = hasPermission(PERMISSIONS.CONTRACTS_UPDATE);
  const showActions = canRead || canUpdate;
  const [contracts, setContracts] = useState<any[]>([]);
  const savedFilters = loadListFilters(
    CONSTRUCTION_CLIENT_CONTRACTS_FILTERS_KEY,
    {
      search: "",
      searchVal: "",
      page: 1,
      limit: 10,
    },
  );
  const [searchVal, setSearchVal] = useState(
    String(savedFilters.searchVal || savedFilters.search || ""),
  );

  const [filters, setFilters] = useState<ClientContractFilters>({
    search: String(savedFilters.search || ""),
    page: Number(savedFilters.page) || 1,
    limit: Number(savedFilters.limit) || 10,
  });

  useEffect(() => {
    saveListFilters(CONSTRUCTION_CLIENT_CONTRACTS_FILTERS_KEY, {
      ...filters,
      searchVal,
    });
  }, [filters, searchVal]);

  const fetchContracts = async () => {
    const data = await getAllClientContracts();
    setContracts(Array.isArray(data) ? data : []);
  };

  useEffect(() => {
    fetchContracts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const groupedProjects = useMemo(() => {
    const grouped = groupClientContractsByProject(contracts);
    const query = filters.search.trim().toLowerCase();
    if (!query) return grouped;
    return grouped.filter((group) =>
      group.projectName.toLowerCase().includes(query),
    );
  }, [contracts, filters.search]);

  const totalElements = groupedProjects.length;
  const pagedProjects = groupedProjects.slice(
    (filters.page - 1) * filters.limit,
    filters.page * filters.limit,
  );

  const handleApplyFilters = () => {
    setFilters((prev) => ({ ...prev, search: searchVal, page: 1 }));
    fetchContracts();
  };

  const handleResetFilters = () => {
    setSearchVal("");
    setFilters({
      search: "",
      page: 1,
      limit: 10,
    });
    fetchContracts();
  };

  const onPageChange = (pageInfo: { selected: number; limit: number }) => {
    setFilters((prev) => ({
      ...prev,
      page: pageInfo.selected + 1,
      limit: pageInfo.limit,
    }));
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
    "Project",
    "Date",
    ...(showActions ? ["Actions"] : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 animate-fade-in  ">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl text-foreground font-bold">
              Client Contracts
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto flex-wrap">
          <Can permission={PERMISSIONS.CONTRACTS_CREATE}>
            <Link
              to={siteRoutes.clientContractsCreate}
              className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-primary hover:opacity-90 font-bold text-white transition-all duration-200 shadow-sm hover:shadow-md cursor-pointer whitespace-nowrap text-sm"
            >
              <Plus size={18} />
              Create Client Contract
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
              placeholder="Search by project..."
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
        {pagedProjects.length > 0 ? (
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
                  {pagedProjects.map((group, index) => (
                    <tr
                      key={group.projectId}
                      className="hover:bg-muted-foreground/5 transition-colors"
                    >
                      <td className="table-td">
                        {(filters.page - 1) * filters.limit + index + 1}
                      </td>
                      <td className="table-td font-semibold text-foreground">
                        {group.projectName}
                      </td>
                      <td className="table-td">{formatDate(group.latestDate)}</td>
                      {showActions ? (
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex gap-2">
                            {canRead ? (
                              <Link
                                to={siteRoutes.clientContractsView.replace(
                                  ":id",
                                  group.projectId,
                                )}
                                className="btn-action-view"
                                title="View Client Contract"
                              >
                                <Eye size={16} />
                              </Link>
                            ) : null}
                            {canUpdate ? (
                              <Link
                                to={siteRoutes.clientContractsEdit.replace(
                                  ":id",
                                  group.editId,
                                )}
                                className="btn-action-edit"
                                title="Edit Client Contract"
                              >
                                <Pencil size={16} />
                              </Link>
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
