import { ReactElement } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import MainLayout from "@/components/layouts/main-layout";
import Dashboard from "@/containers/main/dashboard";
import ProjectsListing from "@/containers/main/projects/listing";
import ProjectsCreate from "@/containers/main/projects/create";
import ProjectsView from "@/containers/main/projects/view";
import ProjectsEdit from "@/containers/main/projects/edit";
import Comments from "@/containers/main/comments";
import VendorListing from "@/containers/main/vendors/list";
import VendorCreate from "@/containers/main/vendors/create";
import VendorEdit from "@/containers/main/vendors/edit";
import VendorView from "@/containers/main/vendors/view";
import Cashflow from "@/containers/main/cashflow";
import CashflowView from "@/containers/main/cashflow/view";
import ActivitiesListing from "@/containers/main/activities/listing";
import ActivityCreate from "@/containers/main/activities/create";
import ActivityEdit from "@/containers/main/activities/edit";
import ProspectsListing from "@/containers/main/prospects/listing";
import ProspectCreate from "@/containers/main/prospects/create";
import ProspectView from "@/containers/main/prospects/view";
import { siteRoutes } from "@/utils/helpers/enums/routes.enum";
import Reports from "@/containers/main/reports/vendorList/listing";
import MyProfile from "@/containers/main/profile";
import ProjectLedger from "@/containers/main/reports/projectList/listing";
import ContractsListing from "@/containers/main/contracts/listing";
import ContractCreate from "@/containers/main/contracts/create";
import ContractEdit from "@/containers/main/contracts/edit";
import ClientContractsListing from "@/containers/main/client-contracts/listing";
import ClientContractCreate from "@/containers/main/client-contracts/create";
import ClientContractView from "@/containers/main/client-contracts/view";
import ClientContractEdit from "@/containers/main/client-contracts/edit";
import RolesListing from "@/containers/main/roles/listing";
import RoleEdit from "@/containers/main/roles/edit";
import ClientsListing from "@/containers/main/clients/listing";
import ClientsView from "@/containers/main/clients/view";
import PermissionsListing from "@/containers/main/permissions/listing";
import Unauthorized from "@/containers/main/unauthorized";
import EmployeesListing from "@/containers/main/employees/listing";
import EmployeesCreate from "@/containers/main/employees/create";
import EmployeesView from "@/containers/main/employees/view";
import EmployeesEdit from "@/containers/main/employees/edit";
import AttendancePage from "@/containers/main/attendance";
import LeavesPage from "@/containers/main/leaves";
import PermissionGuard from "@/components/auth/PermissionGuard";
import { PERMISSIONS } from "@/utils/helpers/permissions/permission-constants";

// Design module
import DesignProjectListing from "@/containers/main/design/projects/listing";
import DesignProjectsCreate from "@/containers/main/design/projects/create";
import DesignProjectView from "@/containers/main/design/projects/view";
import DesignProjectsEdit from "@/containers/main/design/projects/edit";
import DesignComments from "@/containers/main/design/comments";
import DesignActivitiesListing from "@/containers/main/design/activities/listing";
import DesignVendorListing from "@/containers/main/design/vendors/list";
import DesignVendorCreate from "@/containers/main/design/vendors/create";
import DesignVendorEdit from "@/containers/main/design/vendors/edit";
import DesignVendorView from "@/containers/main/design/vendors/view";
import DesignCashflow from "@/containers/main/design/cashflow";
import DesignCashflowView from "@/containers/main/design/cashflow/view";
import DesignProspectsListing from "@/containers/main/design/prospects/listing";
import DesignProspectCreate from "@/containers/main/design/prospects/create";
import DesignProspectView from "@/containers/main/design/prospects/view";
import DesignContractsListing from "@/containers/main/design/contracts/listing";
import DesignContractCreate from "@/containers/main/design/contracts/create";
import DesignContractEdit from "@/containers/main/design/contracts/edit";
import DesignClientContractsListing from "@/containers/main/design/client-contracts/listing";
import DesignClientContractCreate from "@/containers/main/design/client-contracts/create";
import DesignClientContractEdit from "@/containers/main/design/client-contracts/edit";
import DesignProjectLedger from "@/containers/main/design/reports/projectList/listing";
import DesignVendorListReport from "@/containers/main/design/reports/vendorList/listing";

// Commerce module
import PurchasesListing from "@/containers/main/purchases/listing";
import PurchaseCreate from "@/containers/main/purchases/create";
import PurchaseEdit from "@/containers/main/purchases/edit";
import PurchaseView from "@/containers/main/purchases/view";
import CustomerTypesListing from "@/containers/main/customer-types/listing";
import CustomerTypeCreate from "@/containers/main/customer-types/create";
import CustomerTypeEdit from "@/containers/main/customer-types/edit";
import CustomerLedger from "@/containers/main/customer-ledger";
import SalesListing from "@/containers/main/sales/listing";
import SaleCreate from "@/containers/main/sales/create";
import SaleEdit from "@/containers/main/sales/edit";
import SaleView from "@/containers/main/sales/view";
import CommerceCashflowView from "@/containers/main/commerce-cashflow/view";
import CommerceHub from "@/containers/main/commerce-hub";
import ProductCatalogHub from "@/containers/main/product-catalog";
import FixedCostsListing from "@/containers/main/fixed-costs/listing";
import FixedCostCreate from "@/containers/main/fixed-costs/create";
import FixedCostEdit from "@/containers/main/fixed-costs/edit";
import FixedCostView from "@/containers/main/fixed-costs/view";
import StocksListing from "@/containers/main/stocks/listing";
import QuotationCreate from "@/containers/main/documents/quotation-create";
import BillCreate from "@/containers/main/documents/bill-create";
import QuotationsList from "@/containers/main/documents/quotations-list";
import BillsList from "@/containers/main/documents/bills-list";
import DocumentView from "@/containers/main/documents/view";
import DocumentEdit from "@/containers/main/documents/edit/edit";

function guard(
  element: ReactElement,
  permission?: string,
  permissions?: string[],
  mode: "any" | "all" = "any",
  explicit = false,
) {
  return (
    <PermissionGuard
      permission={permission}
      permissions={permissions}
      mode={mode}
      explicit={explicit}
    >
      {element}
    </PermissionGuard>
  );
}

const DashboardRoutes = () => {
  return (
    <MainLayout>
      <Routes>
        <Route
          path={siteRoutes.dashboard}
          element={guard(<Dashboard />, PERMISSIONS.DASHBOARD_READ)}
        />
        <Route
          path={siteRoutes.projects}
          element={guard(<ProjectsListing />, PERMISSIONS.CONSTRUCTION_SITE_READ)}
        />
        <Route
          path={siteRoutes.projectsCreate}
          element={guard(<ProjectsCreate />, PERMISSIONS.CONSTRUCTION_SITE_CREATE)}
        />
        <Route
          path={siteRoutes.projectsView}
          element={guard(<ProjectsView />, PERMISSIONS.CONSTRUCTION_SITE_READ)}
        />
        <Route
          path={siteRoutes.projectsEdit}
          element={guard(<ProjectsEdit />, PERMISSIONS.CONSTRUCTION_SITE_UPDATE)}
        />
        <Route
          path={siteRoutes.comments}
          element={guard(<Comments />, undefined, [
            PERMISSIONS.COMMENTS_READ,
            PERMISSIONS.CONSTRUCTION_SITE_READ,
          ])}
        />
        <Route
          path={siteRoutes.reportsProjectList}
          element={guard(<ProjectLedger />, PERMISSIONS.REPORTS_PROJECT_LIST)}
        />
        <Route
          path={siteRoutes.activity}
          element={guard(<ActivitiesListing />, PERMISSIONS.ACTIVITY_READ)}
        />
        <Route
          path={siteRoutes.activityCreate}
          element={guard(<ActivityCreate />, PERMISSIONS.ACTIVITY_CREATE)}
        />
        <Route
          path={siteRoutes.activityEdit}
          element={guard(<ActivityEdit />, PERMISSIONS.ACTIVITY_UPDATE)}
        />
        <Route
          path={siteRoutes.vendors}
          element={guard(<VendorListing />, PERMISSIONS.VENDORS_READ)}
        />
        <Route
          path={siteRoutes.vendorsCreate}
          element={guard(<VendorCreate />, PERMISSIONS.VENDORS_CREATE)}
        />
        <Route
          path={siteRoutes.vendorsView}
          element={guard(<VendorView />, PERMISSIONS.VENDORS_READ)}
        />
        <Route
          path={siteRoutes.vendorsEdit}
          element={guard(<VendorEdit />, PERMISSIONS.VENDORS_UPDATE)}
        />
        <Route
          path={siteRoutes.cashflow}
          element={guard(<Cashflow />, undefined, [
            PERMISSIONS.CASH_FLOW_READ,
            PERMISSIONS.CASH_FLOW_EXPORT,
            PERMISSIONS.CASH_FLOW_PRINT,
            PERMISSIONS.CASH_FLOW_IN,
            PERMISSIONS.CASH_FLOW_OUT,
            PERMISSIONS.CASH_FLOW_UPDATE,
            PERMISSIONS.CASH_FLOW_DELETE,
          ])}
        />
        <Route
          path={siteRoutes.cashflowView}
          element={guard(<CashflowView />, PERMISSIONS.CASH_FLOW_READ)}
        />
        <Route
          path={siteRoutes.prospects}
          element={guard(<ProspectsListing />, PERMISSIONS.PROSPECT_READ)}
        />
        <Route
          path={siteRoutes.prospectsCreate}
          element={guard(<ProspectCreate />, PERMISSIONS.PROSPECT_CREATE)}
        />
        <Route
          path={siteRoutes.prospectsView}
          element={guard(<ProspectView />, PERMISSIONS.PROSPECT_READ)}
        />
        <Route
          path={siteRoutes.prospectsEdit}
          element={guard(<ProspectCreate />, PERMISSIONS.PROSPECT_UPDATE)}
        />
        {/* Shop prospects — same screens, module inferred from /shop/prospects */}
        <Route
          path={siteRoutes.shopProspects}
          element={guard(
            <ProspectsListing />,
            undefined,
            [
              PERMISSIONS.COMMERCE_PROSPECT_READ,
              PERMISSIONS.COMMERCE_PROSPECT_CREATE,
              PERMISSIONS.COMMERCE_PROSPECT_UPDATE,
              PERMISSIONS.COMMERCE_PROSPECT_DELETE,
            ],
            "any",
          )}
        />
        <Route
          path={siteRoutes.shopProspectsCreate}
          element={guard(
            <ProspectCreate />,
            PERMISSIONS.COMMERCE_PROSPECT_CREATE,
          )}
        />
        <Route
          path={siteRoutes.shopProspectsView}
          element={guard(
            <ProspectView />,
            undefined,
            [
              PERMISSIONS.COMMERCE_PROSPECT_READ,
              PERMISSIONS.COMMERCE_PROSPECT_CREATE,
              PERMISSIONS.COMMERCE_PROSPECT_UPDATE,
            ],
            "any",
          )}
        />
        <Route
          path={siteRoutes.shopProspectsEdit}
          element={guard(
            <ProspectCreate />,
            PERMISSIONS.COMMERCE_PROSPECT_UPDATE,
          )}
        />
        <Route
          path={siteRoutes.reportsVendorList}
          element={guard(<Reports />, PERMISSIONS.REPORTS_VENDOR_LIST)}
        />
        <Route path={siteRoutes.profile} element={<MyProfile />} />
        <Route
          path={siteRoutes.contracts}
          element={guard(<ContractsListing />, PERMISSIONS.CONTRACTS_READ)}
        />
        <Route
          path={siteRoutes.contractsCreate}
          element={guard(<ContractCreate />, PERMISSIONS.CONTRACTS_CREATE)}
        />
        <Route
          path={siteRoutes.contractsEdit}
          element={guard(<ContractEdit />, PERMISSIONS.CONTRACTS_UPDATE)}
        />
        <Route
          path={siteRoutes.clientContracts}
          element={guard(<ClientContractsListing />, PERMISSIONS.CONTRACTS_READ)}
        />
        <Route
          path={siteRoutes.clientContractsCreate}
          element={guard(<ClientContractCreate />, PERMISSIONS.CONTRACTS_CREATE)}
        />
        <Route
          path={siteRoutes.clientContractsView}
          element={guard(<ClientContractView />, PERMISSIONS.CONTRACTS_READ)}
        />
        <Route
          path={siteRoutes.clientContractsEdit}
          element={guard(<ClientContractEdit />, PERMISSIONS.CONTRACTS_UPDATE)}
        />
        <Route
          path={siteRoutes.roles}
          element={guard(<RolesListing />, PERMISSIONS.ROLES_READ)}
        />
        <Route
          path={siteRoutes.rolesCreate}
          element={guard(<RoleEdit />, PERMISSIONS.ROLES_CREATE)}
        />
        <Route
          path={siteRoutes.rolesEdit}
          element={guard(
            <RoleEdit />,
            undefined,
            [PERMISSIONS.ROLES_READ, PERMISSIONS.ROLES_UPDATE],
            "any",
          )}
        />
        <Route
          path={siteRoutes.users}
          element={<Navigate to={siteRoutes.employees} replace />}
        />
        <Route
          path={siteRoutes.usersCreate}
          element={<Navigate to={siteRoutes.employees} replace />}
        />
        <Route
          path={siteRoutes.clients}
          element={guard(<ClientsListing />, PERMISSIONS.CLIENTS_READ)}
        />
        <Route
          path={siteRoutes.clientsView}
          element={guard(<ClientsView />, PERMISSIONS.CLIENTS_READ)}
        />
        <Route
          path={siteRoutes.permissions}
          element={guard(<PermissionsListing />, PERMISSIONS.PERMISSIONS_READ)}
        />
        <Route
          path={siteRoutes.employees}
          element={guard(<EmployeesListing />, PERMISSIONS.EMPLOYEE_READ)}
        />
        <Route
          path={siteRoutes.employeesCreate}
          element={guard(<EmployeesCreate />, PERMISSIONS.EMPLOYEE_CREATE)}
        />
        <Route
          path={siteRoutes.employeesView}
          element={guard(<EmployeesView />, PERMISSIONS.EMPLOYEE_READ)}
        />
        <Route
          path={siteRoutes.employeesEdit}
          element={guard(<EmployeesEdit />, PERMISSIONS.EMPLOYEE_UPDATE)}
        />
        <Route
          path={siteRoutes.attendance}
          element={guard(<AttendancePage />, undefined, [
            PERMISSIONS.ATTENDANCE_CREATE,
            PERMISSIONS.ATTENDANCE_READ,
            PERMISSIONS.ATTENDANCE_READ_ALL,
          ])}
        />
        <Route
          path={siteRoutes.leaves}
          element={guard(<LeavesPage />, undefined, [
            PERMISSIONS.LEAVE_CREATE,
            PERMISSIONS.LEAVE_READ,
            PERMISSIONS.LEAVE_READ_ALL,
            PERMISSIONS.LEAVE_APPROVE,
            PERMISSIONS.LEAVE_REJECT,
          ])}
        />
        {/* Design module */}
        <Route
          path={siteRoutes.designProjects}
          element={guard(<DesignProjectListing />, PERMISSIONS.DESIGN_PROJECTS_READ)}
        />
        <Route
          path={siteRoutes.designProjectsCreate}
          element={guard(<DesignProjectsCreate />, PERMISSIONS.DESIGN_PROJECTS_CREATE)}
        />
        <Route
          path={siteRoutes.designProjectsView}
          element={guard(<DesignProjectView />, PERMISSIONS.DESIGN_PROJECTS_READ)}
        />
        <Route
          path={siteRoutes.designProjectsEdit}
          element={guard(<DesignProjectsEdit />, PERMISSIONS.DESIGN_PROJECTS_UPDATE)}
        />
        <Route
          path={siteRoutes.designComments}
          element={guard(<DesignComments />, undefined, [
            PERMISSIONS.DESIGN_COMMENTS_READ,
            PERMISSIONS.DESIGN_PROJECTS_READ,
          ])}
        />
        <Route
          path={siteRoutes.designActivity}
          element={guard(<DesignActivitiesListing />, PERMISSIONS.DESIGN_ACTIVITY_READ)}
        />
        <Route
          path={siteRoutes.designVendors}
          element={guard(<DesignVendorListing />, PERMISSIONS.DESIGN_VENDORS_READ)}
        />
        <Route
          path={siteRoutes.designVendorsCreate}
          element={guard(<DesignVendorCreate />, PERMISSIONS.DESIGN_VENDORS_CREATE)}
        />
        <Route
          path={siteRoutes.designVendorsView}
          element={guard(<DesignVendorView />, PERMISSIONS.DESIGN_VENDORS_READ)}
        />
        <Route
          path={siteRoutes.designVendorsEdit}
          element={guard(<DesignVendorEdit />, PERMISSIONS.DESIGN_VENDORS_UPDATE)}
        />
        <Route
          path={siteRoutes.designCashflow}
          element={guard(<DesignCashflow />, undefined, [
            PERMISSIONS.DESIGN_CASH_FLOW_READ,
            PERMISSIONS.DESIGN_CASH_FLOW_EXPORT,
            PERMISSIONS.DESIGN_CASH_FLOW_PRINT,
            PERMISSIONS.DESIGN_CASH_FLOW_IN,
            PERMISSIONS.DESIGN_CASH_FLOW_OUT,
            PERMISSIONS.DESIGN_CASH_FLOW_UPDATE,
            PERMISSIONS.DESIGN_CASH_FLOW_DELETE,
          ])}
        />
        <Route
          path={siteRoutes.designCashflowView}
          element={guard(<DesignCashflowView />, PERMISSIONS.DESIGN_CASH_FLOW_READ)}
        />
        <Route
          path={siteRoutes.designProspects}
          element={guard(<DesignProspectsListing />, PERMISSIONS.DESIGN_PROSPECT_READ)}
        />
        <Route
          path={siteRoutes.designProspectsCreate}
          element={guard(<DesignProspectCreate />, PERMISSIONS.DESIGN_PROSPECT_CREATE)}
        />
        <Route
          path={siteRoutes.designProspectsView}
          element={guard(<DesignProspectView />, PERMISSIONS.DESIGN_PROSPECT_READ)}
        />
        <Route
          path={siteRoutes.designProspectsEdit}
          element={guard(<DesignProspectCreate />, PERMISSIONS.DESIGN_PROSPECT_UPDATE)}
        />
        <Route
          path={siteRoutes.designContracts}
          element={guard(<DesignContractsListing />, PERMISSIONS.DESIGN_CONTRACTS_READ)}
        />
        <Route
          path={siteRoutes.designContractsCreate}
          element={guard(<DesignContractCreate />, PERMISSIONS.DESIGN_CONTRACTS_CREATE)}
        />
        <Route
          path={siteRoutes.designContractsEdit}
          element={guard(<DesignContractEdit />, PERMISSIONS.DESIGN_CONTRACTS_UPDATE)}
        />
        <Route
          path={siteRoutes.designClientContracts}
          element={guard(<DesignClientContractsListing />, PERMISSIONS.DESIGN_CONTRACTS_READ)}
        />
        <Route
          path={siteRoutes.designClientContractsCreate}
          element={guard(<DesignClientContractCreate />, PERMISSIONS.DESIGN_CONTRACTS_CREATE)}
        />
        <Route
          path={siteRoutes.designClientContractsEdit}
          element={guard(<DesignClientContractEdit />, PERMISSIONS.DESIGN_CONTRACTS_UPDATE)}
        />
        <Route
          path={siteRoutes.designReportsProjectList}
          element={guard(<DesignProjectLedger />, PERMISSIONS.DESIGN_REPORTS_PROJECT_LIST)}
        />
        <Route
          path={siteRoutes.designReportsVendorList}
          element={guard(<DesignVendorListReport />, PERMISSIONS.DESIGN_REPORTS_VENDOR_LIST)}
        />

        {/* Commerce hub — Sale / Purchase / Cash In-Out tabs (Sale default) */}
        <Route
          path={siteRoutes.commerceHub}
          element={guard(
            <CommerceHub />,
            undefined,
            [
              PERMISSIONS.SALES_CREATE,
              PERMISSIONS.SALES_READ,
              PERMISSIONS.PURCHASES_CREATE,
              PERMISSIONS.PURCHASES_READ,
              PERMISSIONS.COMMERCE_CASH_FLOW_READ,
              PERMISSIONS.COMMERCE_CASH_FLOW_IN,
              PERMISSIONS.COMMERCE_CASH_FLOW_OUT,
            ],
            "any",
          )}
        />
        {/* Legacy entry points redirect into the hub tabs */}
        <Route
          path={siteRoutes.purchases}
          element={<Navigate to={`${siteRoutes.commerceHub}?tab=purchases`} replace />}
        />
        <Route
          path={siteRoutes.sales}
          element={<Navigate to={siteRoutes.commerceHub} replace />}
        />
        <Route
          path={siteRoutes.commerceCashflow}
          element={
            <Navigate to={`${siteRoutes.commerceHub}?tab=cashflow`} replace />
          }
        />
        <Route
          path={siteRoutes.purchasesList}
          element={guard(<PurchasesListing />, PERMISSIONS.PURCHASES_READ)}
        />
        <Route
          path={siteRoutes.purchasesCreate}
          element={guard(<PurchaseCreate />, PERMISSIONS.PURCHASES_CREATE)}
        />
        <Route
          path={siteRoutes.purchasesView}
          element={guard(
            <PurchaseView />,
            undefined,
            [PERMISSIONS.PURCHASES_READ, PERMISSIONS.LEDGER_PURCHASES],
            "any",
          )}
        />
        <Route
          path={siteRoutes.purchasesEdit}
          element={
            <PermissionGuard superAdminOnly>
              <PurchaseEdit />
            </PermissionGuard>
          }
        />
        <Route
          path={siteRoutes.customerTypes}
          element={guard(<CustomerTypesListing />, PERMISSIONS.CUSTOMER_TYPES_READ)}
        />
        <Route
          path={siteRoutes.customerTypesCreate}
          element={guard(<CustomerTypeCreate />, PERMISSIONS.CUSTOMER_TYPES_CREATE)}
        />
        <Route
          path={siteRoutes.customerTypesEdit}
          element={guard(<CustomerTypeEdit />, PERMISSIONS.CUSTOMER_TYPES_UPDATE)}
        />
        <Route
          path={siteRoutes.customerLedger}
          element={guard(
            <CustomerLedger />,
            undefined,
            [
              PERMISSIONS.LEDGER_SALES,
              PERMISSIONS.LEDGER_PURCHASES,
              PERMISSIONS.SALES_READ,
              PERMISSIONS.PURCHASES_READ,
            ],
            "any",
          )}
        />
        <Route
          path={siteRoutes.salesList}
          element={guard(<SalesListing />, PERMISSIONS.SALES_READ)}
        />
        <Route
          path={siteRoutes.salesCreate}
          element={guard(<SaleCreate />, PERMISSIONS.SALES_CREATE)}
        />
        <Route
          path={siteRoutes.salesView}
          element={guard(
            <SaleView />,
            undefined,
            [PERMISSIONS.SALES_READ, PERMISSIONS.LEDGER_SALES],
            "any",
          )}
        />
        <Route
          path={siteRoutes.salesEdit}
          element={
            <PermissionGuard superAdminOnly>
              <SaleEdit />
            </PermissionGuard>
          }
        />
        <Route
          path={siteRoutes.commerceCashflowView}
          element={guard(
            <CommerceCashflowView />,
            undefined,
            [
              PERMISSIONS.COMMERCE_CASH_FLOW_READ,
              PERMISSIONS.COMMERCE_CASH_FLOW_IN,
              PERMISSIONS.COMMERCE_CASH_FLOW_OUT,
              PERMISSIONS.SALES_READ,
              PERMISSIONS.PURCHASES_READ,
            ],
            "any",
          )}
        />
        <Route
          path={siteRoutes.documentsQuotations}
          element={guard(<QuotationCreate />, PERMISSIONS.QUOTATIONS_CREATE)}
        />
        <Route
          path={siteRoutes.documentsQuotationsList}
          element={guard(
            <QuotationsList />,
            undefined,
            [
              PERMISSIONS.QUOTATIONS_READ,
              PERMISSIONS.QUOTATIONS_CREATE,
              PERMISSIONS.QUOTATIONS_UPDATE,
              PERMISSIONS.QUOTATIONS_DELETE,
              PERMISSIONS.BILLS_READ,
              PERMISSIONS.BILLS_CREATE,
              PERMISSIONS.BILLS_UPDATE,
              PERMISSIONS.BILLS_DELETE,
            ],
            "any",
          )}
        />
        <Route
          path={siteRoutes.documentsBills}
          element={guard(<BillCreate />, PERMISSIONS.BILLS_CREATE)}
        />
        <Route
          path={siteRoutes.documentsBillsList}
          element={guard(
            <BillsList />,
            undefined,
            [
              PERMISSIONS.QUOTATIONS_READ,
              PERMISSIONS.QUOTATIONS_CREATE,
              PERMISSIONS.BILLS_READ,
              PERMISSIONS.BILLS_CREATE,
            ],
            "any",
          )}
        />
        <Route
          path={siteRoutes.documentsEdit}
          element={guard(
            <DocumentEdit />,
            undefined,
            [PERMISSIONS.QUOTATIONS_UPDATE, PERMISSIONS.BILLS_UPDATE],
            "any",
          )}
        />
        <Route
          path={siteRoutes.documentsView}
          element={guard(
            <DocumentView />,
            undefined,
            [
              PERMISSIONS.QUOTATIONS_READ,
              PERMISSIONS.QUOTATIONS_CREATE,
              PERMISSIONS.BILLS_READ,
              PERMISSIONS.BILLS_CREATE,
            ],
            "any",
          )}
        />
        <Route
          path={siteRoutes.fixedCosts}
          element={
            <Navigate to={siteRoutes.fixedCostsList} replace />
          }
        />
        <Route
          path={siteRoutes.fixedCostsList}
          element={guard(
            <FixedCostsListing />,
            undefined,
            [PERMISSIONS.FIXED_COSTS_READ, PERMISSIONS.FIXED_COSTS_CREATE],
            "any",
          )}
        />
        <Route
          path={siteRoutes.fixedCostsCreate}
          element={guard(<FixedCostCreate />, PERMISSIONS.FIXED_COSTS_CREATE)}
        />
        <Route
          path={siteRoutes.fixedCostsView}
          element={guard(<FixedCostView />, PERMISSIONS.FIXED_COSTS_READ)}
        />
        <Route
          path={siteRoutes.fixedCostsEdit}
          element={guard(<FixedCostEdit />, PERMISSIONS.FIXED_COSTS_UPDATE)}
        />
        <Route
          path={siteRoutes.stocks}
          element={guard(<StocksListing />, PERMISSIONS.STOCKS_READ)}
        />
        <Route
          path={siteRoutes.productCatalog}
          element={guard(
            <ProductCatalogHub />,
            undefined,
            [
              PERMISSIONS.PRODUCT_PRICES_READ,
              PERMISSIONS.PRODUCT_LIFESPANS_READ,
            ],
            "any",
          )}
        />
        <Route
          path={siteRoutes.timeSpan}
          element={
            <Navigate
              to={`${siteRoutes.productCatalog}?tab=timespan`}
              replace
            />
          }
        />
        <Route
          path={siteRoutes.productPrices}
          element={<Navigate to={siteRoutes.productCatalog} replace />}
        />

        <Route path={siteRoutes.unauthorized} element={<Unauthorized />} />
      </Routes>
    </MainLayout>
  );
};

export default DashboardRoutes;
