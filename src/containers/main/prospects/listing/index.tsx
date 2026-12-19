import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Plus,
  Search,
  Eye,
  Pencil,
  Trash2,
  Users,
  Activity,
} from "lucide-react";
import useProspects from "../useHooks";
import Pagination from "@/components/particles/table/pagination";
import DataNotFound from "@/components/particles/table/data-not-found";
import Button from "@/components/ui/Button";
import { Can } from "@/components/auth/Can";
import { usePermissions } from "@/hooks/usePermissions";
import {
  defaultProspectTypeForModule,
  prospectCreatePath,
  prospectEditPath,
  prospectViewPath,
  resolveProspectModule,
  type ProspectTypeValue,
} from "@/utils/helpers/models/prospects/prospect-module";
import { prospectPermissionsForModule } from "@/utils/helpers/models/prospects/prospect-permissions";
import {
  CONSTRUCTION_PROSPECTS_FILTERS_KEY,
  SHOP_PROSPECTS_FILTERS_KEY,
  loadListFilters,
  saveListFilters,
} from "@/utils/helpers/common/list-filters-storage";

type ProspectTypeFilter = ProspectTypeValue | "";

interface Prospect {
  id: string;
  name: string;
  phone: string;
  email: string;
  notes: string;
  status: "New" | "Contacted" | "Qualified" | "Negotiation" | "Lost" | "Converted";
  prospectType?: ProspectTypeValue | null;
  project?: string;
  leadSource?: string;
  created_at: string;
}

export default function ProspectsListing() {
  const { hasPermission } = usePermissions();
  const { pathname } = useLocation();
  const module = resolveProspectModule(pathname);
  const modulePerms = useMemo(
    () => prospectPermissionsForModule(module),
    [module],
  );
  const moduleDefaultType = useMemo(
    () => defaultProspectTypeForModule(module),
    [module],
  );
  const { getProspects, deleteProspect } = useProspects();
  const canView = hasPermission(modulePerms.read);
  const canUpdate = hasPermission(modulePerms.update);
  const canDelete = hasPermission(modulePerms.delete);
  const showActions = canView || canUpdate || canDelete;
  const [prospects, setProspects] = useState<Prospect[]>([]);

  const prospectsFiltersKey =
    module === "shop"
      ? SHOP_PROSPECTS_FILTERS_KEY
      : CONSTRUCTION_PROSPECTS_FILTERS_KEY;
  const savedFilters = loadListFilters(prospectsFiltersKey, {
    search: "",
    status: "",
    prospectType: moduleDefaultType as ProspectTypeFilter,
    page: 1,
    limit: 10,
  });

  // Applied (active) filter state — triggers API call
  const [activeSearch, setActiveSearch] = useState(
    String(savedFilters.search || ""),
  );
  const [activeStatus, setActiveStatus] = useState(
    String(savedFilters.status || ""),
  );
  const [activeProspectType, setActiveProspectType] =
    useState<ProspectTypeFilter>(
      (savedFilters.prospectType as ProspectTypeFilter) || moduleDefaultType,
    );

  // Draft states inside the filters card
  const [draftSearch, setDraftSearch] = useState(
    String(savedFilters.search || ""),
  );
  const [draftStatus, setDraftStatus] = useState(
    String(savedFilters.status || ""),
  );
  const [draftProspectType, setDraftProspectType] =
    useState<ProspectTypeFilter>(
      (savedFilters.prospectType as ProspectTypeFilter) || moduleDefaultType,
    );

  // Pagination states
  const [page, setPage] = useState(Number(savedFilters.page) || 1);
  const [limit, setLimit] = useState(Number(savedFilters.limit) || 10);

  useEffect(() => {
    saveListFilters(prospectsFiltersKey, {
      search: activeSearch,
      status: activeStatus,
      prospectType: activeProspectType,
      page,
      limit,
    });
  }, [
    prospectsFiltersKey,
    activeSearch,
    activeStatus,
    activeProspectType,
    page,
    limit,
  ]);

  const fetchProspectsList = (
    search = activeSearch,
    status = activeStatus,
    prospectType = activeProspectType,
  ) => {
    const params: any = {};
    if (search) params.search = search;
    if (status) params.status = status;
    if (prospectType) params.prospectType = prospectType;
    getProspects(setProspects, params);
  };

  // Initial load — restore saved filters for Construction / Shop
  useEffect(() => {
    const saved = loadListFilters(prospectsFiltersKey, {
      search: "",
      status: "",
      prospectType: moduleDefaultType as ProspectTypeFilter,
      page: 1,
      limit: 10,
    });
    const nextType =
      (saved.prospectType as ProspectTypeFilter) || moduleDefaultType;
    setActiveSearch(String(saved.search || ""));
    setActiveStatus(String(saved.status || ""));
    setActiveProspectType(nextType);
    setDraftSearch(String(saved.search || ""));
    setDraftStatus(String(saved.status || ""));
    setDraftProspectType(nextType);
    setPage(Number(saved.page) || 1);
    setLimit(Number(saved.limit) || 10);
    fetchProspectsList(
      String(saved.search || ""),
      String(saved.status || ""),
      nextType,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moduleDefaultType]);

  const handleApplyFilters = () => {
    setActiveSearch(draftSearch);
    setActiveStatus(draftStatus);
    setActiveProspectType(draftProspectType);
    setPage(1);
    fetchProspectsList(draftSearch, draftStatus, draftProspectType);
  };

  const handleResetFilters = () => {
    setDraftSearch("");
    setDraftStatus("");
    setDraftProspectType(moduleDefaultType);
    setActiveSearch("");
    setActiveStatus("");
    setActiveProspectType(moduleDefaultType);
    setPage(1);
    fetchProspectsList("", "", moduleDefaultType);
  };

  const handleDelete = async (id: string, name: string) => {
    await deleteProspect(id, name, () => {
      fetchProspectsList();
    });
  };

  const onPageChange = (pageInfo: { selected: number; limit: number }) => {
    setPage(pageInfo.selected + 1);
    setLimit(pageInfo.limit);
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

  const getStatusBadge = (status: string) => {
    let classes =
      "bg-slate-50 text-slate-600 dark:bg-slate-900/20 dark:text-slate-400";
    if (status === "New") {
      classes =
        "bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400";
    } else if (status === "Contacted") {
      classes =
        "bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400";
    } else if (status === "Qualified") {
      classes =
        "bg-green-50 text-green-600 dark:bg-green-900/20 dark:text-green-400";
    } else if (status === "Negotiation") {
      classes =
        "bg-cyan-50 text-cyan-700 dark:bg-cyan-900/20 dark:text-cyan-400";
    } else if (status === "Lost") {
      classes = "bg-red-50 text-red-600 dark:bg-red-900/20 dark:text-red-400";
    } else if (status === "Converted") {
      classes =
        "bg-purple-50 text-purple-600 dark:bg-purple-900/20 dark:text-purple-400";
    }

    return (
      <span
        className={`inline-flex items-center font-bold text-[10px] tracking-wider px-2.5 py-1 rounded-full uppercase ${classes}`}
      >
        {status}
      </span>
    );
  };

  // Client-side pagination only (data is already filtered by backend)
  const paginatedProspects = prospects.slice((page - 1) * limit, page * limit);
  const count = prospects.length;

  const columns = [
    "Sr No.",
    "Name",
    "Phone",
    "Email",
    "Prospect Type",
    "Project",
    "Lead Source",
    "Status",
    "Date of Entry",
    ...(showActions ? ["Actions"] : []),
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 animate-fade-in">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl text-foreground font-bold">
              Potential Prospects
            </h1>
          </div>
        </div>

        <Can permission={modulePerms.create}>
          <Link
            to={prospectCreatePath(module)}
            className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-primary hover:opacity-90 font-bold text-white transition-all duration-200 shadow-sm hover:shadow-md cursor-pointer whitespace-nowrap text-sm"
          >
            <Plus size={18} />
            Create Prospect
          </Link>
        </Can>
      </div>

      {/* Stats Cards Grid */}
      <div className="grid gap-5 grid-cols-2 sm:grid-cols-3 md:grid-cols-6 animate-fade-in">
        <div className="bg-card border border-border-main p-4 rounded-xl shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
            <Users size={20} />
          </div>
          <div>
            <span className="text-[10px] font-bold text-muted-foreground block uppercase tracking-wider">
              Total Leads
            </span>
            <span className="text-xl font-bold text-foreground mt-0.5 block">
              {count}
            </span>
          </div>
        </div>
      </div>

      {/* Filters Toolbar Card */}
      <div className="bg-muted-foreground/5 border border-border-main p-4 rounded-xl animate-fade-in shadow-xs flex flex-wrap items-end justify-start md:justify-end gap-3 w-full">
        {/* Search */}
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
              placeholder="Search by name, phone, email, date..."
              value={draftSearch}
              onChange={(e) => setDraftSearch(e.target.value)}
              className="common-input pl-10 pr-4 text-sm h-10 w-full"
            />
          </div>
        </div>

        {/* Prospect Type Dropdown */}
        <div className="flex flex-col items-start gap-1 w-full sm:w-auto flex-1 sm:flex-initial min-w-[170px]">
          <label
            htmlFor="prospectType"
            className="text-xs text-foreground font-medium whitespace-nowrap"
          >
            Prospect Type
          </label>
          <select
            id="prospectType"
            value={draftProspectType}
            onChange={(e) =>
              setDraftProspectType(e.target.value as ProspectTypeFilter)
            }
            className="common-input text-sm h-10 w-full sm:w-52 bg-card text-sm"
          >
            <option value="">All Types</option>
            <option value="Construction Prospect">Construction Prospect</option>
            <option value="Design Prospect">Design Prospect</option>
            <option value="Shop Prospect">Shop Prospect</option>
          </select>
        </div>

        {/* Status Dropdown */}
        <div className="flex flex-col items-start gap-1 w-full sm:w-auto flex-1 sm:flex-initial min-w-[170px]">
          <label
            htmlFor="status"
            className="text-xs text-foreground font-medium whitespace-nowrap"
          >
            Status
          </label>
          <select
            id="status"
            value={draftStatus}
            onChange={(e) => setDraftStatus(e.target.value)}
            className="common-input text-sm h-10 w-full sm:w-44 bg-card text-sm"
          >
            <option value="">All Statuses</option>
            <option value="New">New</option>
            <option value="Contacted">Contacted</option>
            <option value="Qualified">Qualified</option>
            <option value="Negotiation">Negotiation</option>
            <option value="Lost">Lost</option>
            <option value="Converted">Converted</option>
          </select>
        </div>

        {/* Action Buttons */}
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

      {/* Table / Grid Container */}
      <div className="w-full flex flex-col gap-4">
        {paginatedProspects.length > 0 ? (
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
                  {paginatedProspects.map((prospect, index) => (
                    <tr
                      key={prospect.id}
                      className="hover:bg-muted-foreground/5 transition-colors"
                    >
                      <td className="table-td">
                        {(page - 1) * limit + index + 1}
                      </td>
                      <td className="table-td font-semibold text-foreground">
                        {prospect?.name || "--"}
                      </td>
                      <td className="table-td font-medium">
                        {prospect?.phone || "--"}
                      </td>
                      <td className="table-td">{prospect?.email || "--"}</td>
                      <td className="table-td font-medium">
                        {prospect?.prospectType || "--"}
                      </td>
                      <td className="table-td font-medium">
                        {prospect?.project || "--"}
                      </td>
                      <td className="table-td font-medium">
                        {prospect?.leadSource || "--"}
                      </td>
                      <td className="table-td">
                        {getStatusBadge(prospect?.status || "")}
                      </td>
                      <td className="table-td">
                        {prospect?.created_at
                          ? formatDate(prospect.created_at)
                          : "--"}
                      </td>
                      {showActions ? (
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex gap-2">
                          {canView ? (
                            <Link
                              to={prospectViewPath(module, prospect.id)}
                              className="btn-action-view"
                              title="View Details"
                            >
                              <Eye size={16} />
                            </Link>
                          ) : null}
                          {canUpdate ? (
                            <Link
                              to={prospectEditPath(module, prospect.id)}
                              className="btn-action-edit"
                              title="Edit Prospect"
                            >
                              <Pencil size={16} />
                            </Link>
                          ) : null}
                          {canDelete ? (
                            <button
                              onClick={() =>
                                handleDelete(prospect.id, prospect.name)
                              }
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

        {count > 0 && (
          <Pagination
            count={count}
            page={page}
            limit={limit}
            onPageChange={onPageChange}
          />
        )}
      </div>
    </div>
  );
}
