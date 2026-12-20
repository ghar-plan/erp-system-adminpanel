import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, Pencil, Plus, Search, Shield, Trash2 } from "lucide-react";
import useEmployees from "../useHooks";
import { Employee } from "@/utils/helpers/models/employees/employee.dto";
import Pagination from "@/components/particles/table/pagination";
import DataNotFound from "@/components/particles/table/data-not-found";
import Button from "@/components/ui/Button";
import { Can } from "@/components/auth/Can";
import { usePermissions } from "@/hooks/usePermissions";
import useStore from "@/hooks/useStore";
import { PERMISSIONS } from "@/utils/helpers/permissions/permission-constants";
import { siteRoutes } from "@/utils/helpers/enums/routes.enum";
import AssignRolesModal from "../AssignRolesModal";
import {
  EMPLOYEES_FILTERS_KEY,
  loadListFilters,
  saveListFilters,
} from "@/utils/helpers/common/list-filters-storage";

export default function EmployeesListing() {
  const navigate = useNavigate();
  const { getUser } = useStore();
  const currentUser = getUser();
  const { hasPermission } = usePermissions();
  const { getEmployees, setEmployeeStatus, deleteEmployee } = useEmployees();
  const canView = hasPermission(PERMISSIONS.EMPLOYEE_READ);
  const canUpdate = hasPermission(PERMISSIONS.EMPLOYEE_UPDATE);
  const canDelete = hasPermission(PERMISSIONS.EMPLOYEE_DELETE);
  const canManageRoles = hasPermission(PERMISSIONS.ROLES_MANAGE);
  const showActions = canView || canUpdate || canDelete || canManageRoles;
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [viewing, setViewing] = useState<Employee | null>(null);
  const [totalElements, setTotalElements] = useState(0);
  const savedFilters = loadListFilters(EMPLOYEES_FILTERS_KEY, {
    search: "",
    searchVal: "",
    status: "",
    statusVal: "",
    employeeType: "",
    typeVal: "",
    page: 1,
    limit: 10,
  });
  const [searchVal, setSearchVal] = useState(
    String(savedFilters.searchVal || savedFilters.search || ""),
  );
  const [statusVal, setStatusVal] = useState(
    String(savedFilters.statusVal || savedFilters.status || ""),
  );
  const [typeVal, setTypeVal] = useState(
    String(savedFilters.typeVal || savedFilters.employeeType || ""),
  );
  const [filters, setFilters] = useState({
    search: String(savedFilters.search || ""),
    status: String(savedFilters.status || ""),
    employeeType: String(savedFilters.employeeType || ""),
    page: Number(savedFilters.page) || 1,
    limit: Number(savedFilters.limit) || 10,
  });

  useEffect(() => {
    saveListFilters(EMPLOYEES_FILTERS_KEY, {
      ...filters,
      searchVal,
      statusVal,
      typeVal,
    });
  }, [filters, searchVal, statusVal, typeVal]);

  const fetchEmployees = (current = filters) => {
    getEmployees(
      setEmployees,
      {
        limit: current.limit,
        offset: (current.page - 1) * current.limit,
        ...(current.search ? { search: current.search } : {}),
        ...(current.status ? { status: current.status } : {}),
        ...(current.employeeType ? { employeeType: current.employeeType } : {}),
      },
      setTotalElements,
    );
  };

  useEffect(() => {
    fetchEmployees(filters);
  }, []);

  const openRolesModal = (employee: Employee) => {
    setViewing(employee);
  };

  const closeRolesModal = () => {
    setViewing(null);
  };

  const handleApplyFilters = () => {
    const next = {
      ...filters,
      search: searchVal,
      status: statusVal,
      employeeType: typeVal,
      page: 1,
    };
    setFilters(next);
    fetchEmployees(next);
  };

  const handleResetFilters = () => {
    setSearchVal("");
    setStatusVal("");
    setTypeVal("");
    const next = { search: "", status: "", employeeType: "", page: 1, limit: filters.limit };
    setFilters(next);
    fetchEmployees(next);
  };

  const onPageChange = (pageInfo: { selected: number; limit: number }) => {
    const next = { ...filters, page: pageInfo.selected + 1, limit: pageInfo.limit };
    setFilters(next);
    fetchEmployees(next);
  };

  const columns = [
    "Sr No.",
    "Name",
    "Type",
    "Designation",
    "Project / Salary",
    "Mobile",
    "Roles",
    "Status",
    ...(showActions ? ["Actions"] : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 animate-fade-in">
        <div>
          <h1 className="text-2xl sm:text-3xl text-foreground font-bold">Employees</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Permanent office/supervision staff and temporary Chaukidar staff charged to projects.
          </p>
        </div>
        <Can permission={PERMISSIONS.EMPLOYEE_CREATE}>
          <Link
            to={siteRoutes.employeesCreate}
            className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-primary hover:opacity-90 font-bold text-white transition-all duration-200 shadow-sm hover:shadow-md cursor-pointer whitespace-nowrap self-start sm:self-auto text-sm"
          >
            <Plus size={18} />
            Register Employee
          </Link>
        </Can>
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
              placeholder="Search by name, email, designation, mobile..."
              value={searchVal}
              onChange={(e) => setSearchVal(e.target.value)}
              className="common-input pl-10 pr-4 text-sm h-10 w-full"
            />
          </div>
        </div>
        <div className="flex flex-col items-start gap-1 w-full sm:w-auto flex-1 sm:flex-initial min-w-[170px]">
          <label className="text-xs text-foreground font-medium">Type</label>
          <select
            value={typeVal}
            onChange={(e) => setTypeVal(e.target.value)}
            className="common-input text-sm h-10 w-full sm:w-44"
          >
            <option value="">All</option>
            <option value="Permanent">Permanent</option>
            <option value="Temporary">Temporary</option>
          </select>
        </div>
        <div className="flex flex-col items-start gap-1 w-full sm:w-auto flex-1 sm:flex-initial min-w-[170px]">
          <label className="text-xs text-foreground font-medium">Status</label>
          <select
            value={statusVal}
            onChange={(e) => setStatusVal(e.target.value)}
            className="common-input text-sm h-10 w-full sm:w-40"
          >
            <option value="">All</option>
            <option value="enabled">Enabled</option>
            <option value="disabled">Disabled</option>
          </select>
        </div>
        <div className="flex gap-2 w-full sm:w-auto justify-end min-w-[170px]">
          <Button variant="primary" onClick={handleApplyFilters} className="h-10 text-xs px-6 font-semibold flex-1 sm:flex-initial !py-0">
            Apply
          </Button>
          <Button variant="secondary" onClick={handleResetFilters} className="h-10 text-xs px-6 font-semibold flex-1 sm:flex-initial !py-0">
            Reset
          </Button>
        </div>
      </div>

      <div className="w-full flex flex-col gap-4">
        {employees.length > 0 ? (
          <div className="bg-card rounded-xl border border-border-main overflow-hidden shadow-xs animate-slide-up">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-border-main">
                <thead className="bg-muted-foreground/5">
                  <tr className="text-left">
                    {columns.map((column) => (
                      <th
                        className="px-6 py-4 text-xs font-bold text-left text-muted-foreground uppercase tracking-wider whitespace-nowrap"
                        key={column}
                      >
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-main bg-card text-foreground">
                  {employees.map((employee, index) => (
                    <tr key={employee.id} className="hover:bg-muted-foreground/5 transition-colors">
                      <td className="table-td">
                        {(filters.page - 1) * filters.limit + index + 1}
                      </td>
                      <td className="table-td font-semibold">{employee.name || "--"}</td>
                      <td className="table-td">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${
                            employee.employeeType === "Temporary"
                              ? "border-warning-text/20 bg-warning-bg text-warning-text"
                              : "border-info-text/20 bg-info-bg text-info-text"
                          }`}
                        >
                          {employee.employeeType || "Permanent"}
                        </span>
                      </td>
                      <td className="table-td">{employee.designation || "--"}</td>
                      <td className="table-td">
                        {employee.employeeType === "Temporary" ? (
                          <div>
                            <div className="font-semibold text-foreground">
                              {employee.project?.siteName || "--"}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              Salary: {employee.salaryStatus || "Active"} (charged to project)
                            </div>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">Company salary</span>
                        )}
                      </td>
                      <td className="table-td">{employee.mobileNumber || "--"}</td>
                      <td className="px-6 py-4">
                        {(employee.assignedRoles || []).length ? (
                          <div className="flex flex-wrap gap-1.5">
                            {(employee.assignedRoles || []).slice(0, 2).map((role) => (
                              <span
                                key={role.id || role.name}
                                className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${
                                  role.status === false
                                    ? "border-border-main bg-muted-foreground/10 text-muted-foreground"
                                    : "border-primary/20 bg-primary/10 text-primary"
                                }`}
                              >
                                {role.name}
                              </span>
                            ))}
                            {(employee.assignedRoles || []).length > 2 ? (
                              <span className="inline-flex items-center rounded-full border border-border-main bg-muted-foreground/10 px-2.5 py-1 text-xs font-semibold text-muted-foreground">
                                +{(employee.assignedRoles || []).length - 2}
                              </span>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">Employee only</span>
                        )}
                      </td>
                      <td className="table-td">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={employee.user?.status !== false}
                          disabled={
                            !canUpdate ||
                            !employee.userId ||
                            employee.userId === currentUser?.id
                          }
                          title={
                            employee.userId === currentUser?.id
                              ? "You cannot disable your own account"
                              : employee.user?.status === false
                                ? "Enable employee"
                                : "Disable employee"
                          }
                          onClick={() =>
                            canUpdate &&
                            setEmployeeStatus(
                              employee.id,
                              employee.user?.status === false,
                              () => fetchEmployees(filters),
                            )
                          }
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                            employee.user?.status === false
                              ? "bg-muted-foreground/30"
                              : "bg-primary"
                          }`}
                        >
                          <span
                            className={`pointer-events-none absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                              employee.user?.status === false
                                ? "translate-x-0"
                                : "translate-x-5"
                            }`}
                          />
                        </button>
                      </td>
                      {showActions ? (
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex gap-2">
                            {canView ? (
                              <Link
                                to={`/employees/view/${employee.id}`}
                                className="btn-action-view"
                                title="View Details"
                              >
                                <Eye size={16} />
                              </Link>
                            ) : null}
                            {canManageRoles ? (
                              <button
                                type="button"
                                onClick={() => openRolesModal(employee)}
                                className="btn-action-edit"
                                title="Assign Roles"
                              >
                                <Shield size={16} />
                              </button>
                            ) : null}
                            {canUpdate ? (
                              <button
                                type="button"
                                onClick={() => navigate(`/employees/edit/${employee.id}`)}
                                className="btn-action-edit"
                                title="Edit Employee"
                              >
                                <Pencil size={16} />
                              </button>
                            ) : null}
                            {canDelete ? (
                              <button
                                type="button"
                                onClick={() =>
                                  deleteEmployee(employee.id, employee.name, () =>
                                    fetchEmployees(filters),
                                  )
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
        {totalElements > 0 && (
          <Pagination
            count={totalElements}
            page={filters.page}
            limit={filters.limit}
            onPageChange={onPageChange}
          />
        )}
      </div>
      <AssignRolesModal
        employee={viewing}
        onClose={closeRolesModal}
        onSaved={() => fetchEmployees(filters)}
      />
    </div>
  );
}
