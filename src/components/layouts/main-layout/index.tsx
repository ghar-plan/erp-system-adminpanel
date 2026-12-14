import React, { ReactNode, useEffect, useMemo, useState } from "react";
import { useLocation, Link } from "react-router-dom";
import { useAppSelector } from "@/store/hooks";
import Navbar from "@/components/navigation/Navbar";
import Sidebar from "@/components/navigation/Sidebar";
import Footer from "@/components/navigation/Footer";
import { siteRoutes } from "@/utils/helpers/enums/routes.enum";
import {
  LayoutDashboard,
  Compass,
  UserCog,
  List,
  Banknote,
  UserSearch,
  BarChart3,
  ChevronDown,
  ChevronRight,
  FileSignature,
  FileText,
  Shield,
  ClipboardList,
  Store,
  KeyRound,
  UserCheck,
  Users,
  Building2,
  MessageSquare,
  Clock,
  CalendarDays,
  HardHat,
  Hammer,
  Wallet,
  UserPlus,
  FileSpreadsheet,
  ShoppingCart,
  Tags,
  ReceiptText,
  Landmark,
  Package,
  Timer,
  BookOpen,
} from "lucide-react";
import { usePermissions } from "@/hooks/usePermissions";
import {
  filterMenuByPermissions,
  menuConfig,
  type MenuLeaf,
} from "@/navigation/menu.config";

interface LayoutProps {
  children: ReactNode;
}

const MENU_ICONS: Record<string, React.ReactNode> = {
  dashboard: <LayoutDashboard size={20} />,
  design: <Compass size={20} />,
  construction: <HardHat size={20} />,
  commerce: <ShoppingCart size={20} />,
  "roles-permissions": <Shield size={20} />,
  attendance: <Clock size={20} />,
  leaves: <CalendarDays size={20} />,
};

const CHILD_ICONS: Record<string, React.ReactNode> = {
  permissions: <KeyRound size={16} />,
  roles: <UserCheck size={16} />,
  users: <Users size={16} />,
  clients: <Building2 size={16} />,
  employees: <Users size={16} />,
  // Design
  "design-projects": <Compass size={16} />,
  "design-comments": <MessageSquare size={16} />,
  "design-vendors": <UserCog size={16} />,
  "design-activity": <Hammer size={16} />,
  "design-cashflow": <Wallet size={16} />,
  "design-prospects": <UserPlus size={16} />,
  "design-contracts": <FileSignature size={16} />,
  "design-reports": <BarChart3 size={16} />,
  "design-vendor-contract": <FileSignature size={16} />,
  "design-client-contract": <FileText size={16} />,
  "design-project-list": <ClipboardList size={16} />,
  "design-vendor-list": <FileSpreadsheet size={16} />,
  // Construction (legacy modules)
  "construction-projects": <Compass size={16} />,
  "construction-comments": <MessageSquare size={16} />,
  "construction-vendors": <UserCog size={16} />,
  "construction-activity": <List size={16} />,
  "construction-cashflow": <Banknote size={16} />,
  "construction-prospects": <UserSearch size={16} />,
  "construction-contracts": <FileSignature size={16} />,
  "construction-reports": <BarChart3 size={16} />,
  "construction-vendor-contract": <FileSignature size={16} />,
  "construction-client-contract": <FileText size={16} />,
  "construction-project-list": <ClipboardList size={16} />,
  "construction-vendor-list": <Store size={16} />,
  // Commerce
  purchases: <ReceiptText size={16} />,
  "customer-types": <Tags size={16} />,
  "customer-ledger": <BookOpen size={16} />,
  sales: <ShoppingCart size={16} />,
  "commerce-cashflow": <Wallet size={16} />,
  quotations: <FileText size={16} />,
  bills: <ReceiptText size={16} />,
  "fixed-costs": <Landmark size={16} />,
  stocks: <Package size={16} />,
  "time-span": <Timer size={16} />,
  "product-prices": <Tags size={16} />,
  "commerce-prospects": <UserPlus size={16} />,
};

const MainLayout: React.FC<LayoutProps> = ({ children }) => {
  const location = useLocation();
  const isSidebarExpanded = useAppSelector(
    (state) => state.sharedReducer?.isSidebarExpanded ?? true,
  );
  const { hasPermission, hasAnyPermission, hasExplicitPermission } =
    usePermissions();

  const menuItems = useMemo(
    () =>
      filterMenuByPermissions(
        menuConfig,
        hasPermission,
        hasAnyPermission,
        hasExplicitPermission,
      ).map((entry) => ({
        ...entry,
        icon: MENU_ICONS[entry.key] ?? null,
      })),
    [hasPermission, hasAnyPermission, hasExplicitPermission],
  );

  const [openDropdowns, setOpenDropdowns] = useState<Record<string, boolean>>({
    Stakeholders: false,
    Design: false,
    "Design-Contracts": false,
    "Design-Reports": false,
    Construction: false,
    "Construction-Contracts": false,
    "Construction-Reports": false,
    Commerce: false,
  });

  const toggleDropdown = (text: string) => {
    setOpenDropdowns((prev) => ({ ...prev, [text]: !prev[text] }));
  };

  const isActive = (path?: string) => {
    if (!path) return false;
    if (path === siteRoutes.dashboard) {
      return (
        location.pathname === siteRoutes.home ||
        location.pathname === siteRoutes.dashboard
      );
    }
    return (
      location.pathname === path || location.pathname.startsWith(path + "/")
    );
  };

  const isChildActive = (children: MenuLeaf[]): boolean => {
    return children.some((child) =>
      child.children?.length
        ? isChildActive(child.children)
        : isActive(child.path),
    );
  };

  // Keep the active module group expanded after refresh / direct navigation.
  useEffect(() => {
    setOpenDropdowns((prev) => {
      const next = { ...prev };
      let changed = false;

      for (const item of menuItems) {
        if (!item.children?.length) continue;
        if (!isChildActive(item.children)) continue;

        if (!next[item.text]) {
          next[item.text] = true;
          changed = true;
        }

        for (const child of item.children) {
          if (!child.children?.length || !isChildActive(child.children)) {
            continue;
          }
          const nestedKey = `${item.text}-${child.title}`;
          if (!next[nestedKey]) {
            next[nestedKey] = true;
            changed = true;
          }
        }
      }

      return changed ? next : prev;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, menuItems]);

  return (
    <div className="h-screen bg-background text-foreground flex transition-colors duration-200">
      <Sidebar>
        {menuItems.map((item) => {
          const hasChildren = !!item.children?.length;
          const isOpen = openDropdowns[item.text];
          const activeParent = hasChildren
            ? isChildActive(item.children!)
            : isActive(item.path);

          return (
            <li key={item.key} className="mx-2.5 mb-1 list-none">
              {hasChildren ? (
                <div>
                  <button
                    onClick={() => toggleDropdown(item.text)}
                    className={`w-full group flex items-center justify-between px-3 py-2.5 rounded-xl transition-colors duration-200 cursor-pointer ${
                      activeParent
                        ? "bg-white/10 text-white"
                        : "text-white/70 hover:bg-white/[0.07] hover:text-white"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`transition-colors duration-200 ${activeParent ? "text-tertiary" : "text-white/70 group-hover:text-white"}`}
                      >
                        {item.icon}
                      </span>
                      <span
                        className={`font-medium transition-opacity duration-200 ${
                          isSidebarExpanded ? "opacity-100" : "opacity-0 md:opacity-0"
                        }`}
                      >
                        {item.text}
                      </span>
                    </div>
                    {isSidebarExpanded && (
                      <span className="transition-transform duration-200">
                        {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                      </span>
                    )}
                  </button>

                  {isOpen && isSidebarExpanded && (
                    <ul className="mt-1 ml-4 space-y-0.5 border-l border-white/10 pl-2">
                      {item.children!.map((child) => {
                        const nestedChildren = child.children || [];
                        const hasNested = nestedChildren.length > 0;
                        const nestedKey = `${item.text}-${child.title}`;
                        const nestedOpen = !!openDropdowns[nestedKey];
                        const nestedActive = hasNested
                          ? isChildActive(nestedChildren)
                          : isActive(child.path);

                        if (hasNested) {
                          return (
                            <li key={`${child.title}-${child.path}`}>
                              <button
                                type="button"
                                onClick={() => toggleDropdown(nestedKey)}
                                className={`w-full group/child flex items-center justify-between gap-2.5 px-2.5 py-2 text-sm rounded-lg transition-colors duration-200 cursor-pointer ${
                                  nestedActive
                                    ? "bg-white/10 text-white font-medium"
                                    : "text-white/60 hover:text-white hover:bg-white/[0.06]"
                                }`}
                              >
                                <span className="flex items-center gap-2.5 min-w-0">
                                  <span
                                    className={`shrink-0 ${nestedActive ? "text-tertiary" : "text-white/55"}`}
                                  >
                                    {child.icon
                                      ? CHILD_ICONS[child.icon]
                                      : null}
                                  </span>
                                  <span className="truncate">{child.title}</span>
                                </span>
                                {nestedOpen ? (
                                  <ChevronDown size={14} />
                                ) : (
                                  <ChevronRight size={14} />
                                )}
                              </button>
                              {nestedOpen ? (
                                <ul className="mt-1 ml-3 space-y-0.5 border-l border-white/10 pl-2">
                                  {nestedChildren.map((nested) => (
                                    <li key={nested.path}>
                                      <Link
                                        to={nested.path}
                                        className={`group/nested flex items-center gap-2.5 px-2.5 py-2 text-sm rounded-lg transition-colors duration-200 cursor-pointer ${
                                          isActive(nested.path)
                                            ? "bg-white/[0.12] text-white font-medium ring-1 ring-inset ring-white/10"
                                            : "text-white/60 hover:text-white hover:bg-white/[0.06]"
                                        }`}
                                      >
                                        <span
                                          className={`shrink-0 ${isActive(nested.path) ? "text-tertiary" : "text-white/55"}`}
                                        >
                                          {nested.icon
                                            ? CHILD_ICONS[nested.icon]
                                            : null}
                                        </span>
                                        <span>{nested.title}</span>
                                      </Link>
                                    </li>
                                  ))}
                                </ul>
                              ) : null}
                            </li>
                          );
                        }

                        return (
                          <li key={child.path}>
                            <Link
                              to={child.path}
                              className={`group/child flex items-center gap-2.5 px-2.5 py-2 text-sm rounded-lg transition-colors duration-200 cursor-pointer ${
                                isActive(child.path)
                                  ? "bg-white/[0.12] text-white font-medium ring-1 ring-inset ring-white/10"
                                  : "text-white/60 hover:text-white hover:bg-white/[0.06]"
                              }`}
                            >
                              <span
                                className={`shrink-0 transition-colors duration-200 ${
                                  isActive(child.path)
                                    ? "text-tertiary"
                                    : "text-white/55 group-hover/child:text-white"
                                }`}
                              >
                                {child.icon ? CHILD_ICONS[child.icon] : null}
                              </span>
                              <span>{child.title}</span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              ) : (
                <Link
                  to={item.path}
                  className={`group flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors duration-200 cursor-pointer ${
                    isActive(item.path)
                      ? "bg-white/[0.12] text-white ring-1 ring-inset ring-white/10"
                      : "text-white/70 hover:bg-white/[0.07] hover:text-white"
                  }`}
                >
                  <span
                    className={`transition-colors duration-200 ${
                      isActive(item.path) ? "text-tertiary" : "text-white/70 group-hover:text-white"
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span
                    className={`font-medium transition-opacity duration-200 ${
                      isSidebarExpanded ? "opacity-100" : "opacity-0 md:opacity-0"
                    }`}
                  >
                    {item.text}
                  </span>
                </Link>
              )}
            </li>
          );
        })}
      </Sidebar>

      <div className="flex-1 flex flex-col overflow-hidden">
        <Navbar />
        <main className="app-scroll flex-1 overflow-y-auto bg-background p-4 sm:p-6 transition-colors duration-200">
          <div className="">{children}</div>
        </main>
        <Footer />
      </div>
    </div>
  );
};

export default MainLayout;
