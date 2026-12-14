import React, { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { X } from "lucide-react";
import logo from "../../assets/images/logo/logo.png";
import useStore from "../../hooks/useStore";

interface SidebarProps {
  children: ReactNode;
}

const Sidebar: React.FC<SidebarProps> = ({ children }) => {
  const isSidebarExpanded = useSelector(
    (state: any) => state.sharedReducer?.isSidebarExpanded ?? true,
  );

  const { setExpandSidebar } = useStore();
  const location = useLocation();

  React.useEffect(() => {
    if (window.innerWidth < 768) {
      setExpandSidebar(false);
    }
  }, [location.pathname]);

  React.useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 768) {
        setExpandSidebar(false);
      } else {
        setExpandSidebar(true);
      }
    };

    // Initial check on mount
    handleResize();

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const handleExpandSidebar = () => {
    setExpandSidebar(!isSidebarExpanded);
  };
  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isSidebarExpanded && (
        <div
          className="fixed inset-0 bg-black/50 z-20 md:hidden"
          onClick={() => setExpandSidebar(false)}
        />
      )}

      <aside
        className={`erp-sidebar absolute top-0 left-0 md:relative h-screen z-30 transition-all duration-300 ease-out overflow-hidden text-white ${
          isSidebarExpanded
            ? "w-full xs:w-2/3 sm:w-1/2 md:w-[272px] md:min-w-[272px] shadow-[8px_0_32px_-24px_rgba(15,23,42,0.55)]"
            : "w-0 md:w-0 md:min-w-0 shadow-none"
        }`}
      >
        <div className="min-w-[272px] h-full">
          <nav className="h-full flex flex-col bg-transparent">
            <div className="relative flex h-20 items-center border-b border-white/10 px-5">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15">
                  <img
                    src={logo}
                    className="h-8 w-8 object-contain"
                    alt="Gharplans"
                  />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-semibold leading-none tracking-tight text-white">
                    Gharplans
                  </p>
                  <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/50">
                    ERP
                  </p>
                </div>
              </div>
              <button
                onClick={handleExpandSidebar}
                aria-label="Close sidebar"
                className="absolute z-10 top-1/2 right-4 -translate-y-1/2 flex md:hidden h-8 w-8 items-center justify-center cursor-pointer rounded-lg text-white/80 hover:bg-white/10 hover:text-white transition-colors"
              >
                <X size={16} />
              </button>
            </div>
            <ul className="app-scroll app-scroll--sidebar min-h-0 flex-1 py-3 overflow-y-auto overflow-x-hidden">
              {children}
            </ul>
          </nav>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
