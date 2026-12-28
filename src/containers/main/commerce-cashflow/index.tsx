import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Wallet } from "lucide-react";
import useCommerceCashflow from "./useHooks";
import { errorToaster } from "@/utils/helpers/common/alert-service";
import CashInForm, { CommerceCashInFormInputs } from "./components/CashInForm";
import CashOutForm, {
  CommerceCashOutFormInputs,
} from "./components/CashOutForm";
import TransactionsTable from "./components/TransactionsTable";
import Pagination from "@/components/particles/table/pagination";
import { CanIf } from "@/components/auth/Can";
import { usePermissions } from "@/hooks/usePermissions";
import { PERMISSIONS } from "@/utils/helpers/permissions/permission-constants";
import {
  COMMERCE_CASHFLOW_FILTERS_KEY,
  loadListFilters,
  saveListFilters,
} from "@/utils/helpers/common/list-filters-storage";

interface HistoryFilters {
  type: string;
  search: string;
  party: string;
  enteredBy: string;
  startDate: string;
  endDate: string;
  advanceOnly: string;
  page: number;
  limit: number;
}

const emptyFilters: HistoryFilters = {
  type: "ALL",
  search: "",
  party: "",
  enteredBy: "",
  startDate: "",
  endDate: "",
  advanceOnly: "",
  page: 1,
  limit: 10,
};

export default function CommerceCashflow() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { hasAnyPermission, isSuperAdmin } = usePermissions();
  const canRead = hasAnyPermission([
    PERMISSIONS.COMMERCE_CASH_FLOW_READ,
    PERMISSIONS.COMMERCE_CASH_FLOW_IN,
    PERMISSIONS.COMMERCE_CASH_FLOW_OUT,
    PERMISSIONS.SALES_READ,
    PERMISSIONS.PURCHASES_READ,
  ]);
  const canCashIn = hasAnyPermission([
    PERMISSIONS.COMMERCE_CASH_FLOW_IN,
    PERMISSIONS.SALES_CREATE,
    PERMISSIONS.SALES_UPDATE,
  ]);
  const canCashOut = hasAnyPermission([
    PERMISSIONS.COMMERCE_CASH_FLOW_OUT,
    PERMISSIONS.PURCHASES_CREATE,
    PERMISSIONS.PURCHASES_UPDATE,
  ]);
  const {
    getCombinedList,
    getFilterOptions,
    getOutstandingSales,
    getOutstandingPurchases,
    recordCashIn,
    recordCashOut,
    updateCashIn,
    updateCashOut,
    getInById,
    getOutById,
  } = useCommerceCashflow();

  const [sales, setSales] = useState<any[]>([]);
  const [purchases, setPurchases] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [totals, setTotals] = useState({ totalIn: 0, totalOut: 0 });
  const [totalElements, setTotalElements] = useState(0);
  const [filterOptions, setFilterOptions] = useState({
    parties: [] as string[],
    enteredBy: [] as string[],
  });
  const [submittingIn, setSubmittingIn] = useState(false);
  const [submittingOut, setSubmittingOut] = useState(false);
  const [editDataIn, setEditDataIn] = useState<any>(null);
  const [editDataOut, setEditDataOut] = useState<any>(null);
  const formsSectionRef = useRef<HTMLDivElement>(null);
  const cashInFormRef = useRef<HTMLDivElement>(null);
  const cashOutFormRef = useRef<HTMLDivElement>(null);

  const scrollEditFormIntoView = (type: "in" | "out") => {
    // Main layout scrolls inside <main>, not window
    requestAnimationFrame(() => {
      const target =
        type === "in" ? cashInFormRef.current : cashOutFormRef.current;
      (target || formsSectionRef.current)?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  };

  const savedFilters = loadListFilters(
    COMMERCE_CASHFLOW_FILTERS_KEY,
    emptyFilters,
  );
  const [draftFilters, setDraftFilters] = useState<HistoryFilters>(savedFilters);
  const [appliedFilters, setAppliedFilters] =
    useState<HistoryFilters>(savedFilters);

  useEffect(() => {
    saveListFilters(COMMERCE_CASHFLOW_FILTERS_KEY, appliedFilters);
  }, [appliedFilters]);

  const fetchHistory = async (filters: HistoryFilters) => {
    const queryParams: Record<string, string | number> = {
      offset: (filters.page - 1) * filters.limit,
      limit: filters.limit,
    };
    if (filters.type && filters.type !== "ALL") queryParams.type = filters.type;
    if (filters.search.trim()) queryParams.search = filters.search.trim();
    if (filters.party.trim()) queryParams.party = filters.party.trim();
    if (filters.enteredBy.trim()) {
      queryParams.enteredBy = filters.enteredBy.trim();
    }
    if (filters.startDate) queryParams.startDate = filters.startDate;
    if (filters.endDate) queryParams.endDate = filters.endDate;
    if (filters.advanceOnly) queryParams.advanceOnly = filters.advanceOnly;

    await getCombinedList(
      setTransactions,
      queryParams,
      setTotalElements,
      setTotals,
    );
  };

  const refreshLookups = async () => {
    await Promise.all([
      getOutstandingSales(setSales),
      getOutstandingPurchases(setPurchases),
      getFilterOptions(setFilterOptions),
    ]);
  };

  const refresh = async () => {
    await Promise.all([
      refreshLookups(),
      fetchHistory(appliedFilters),
    ]);
  };

  useEffect(() => {
    if (!canRead) return;
    refreshLookups();
  }, [canRead]);

  useEffect(() => {
    if (!canRead) return;
    fetchHistory(appliedFilters);
  }, [
    canRead,
    appliedFilters.page,
    appliedFilters.limit,
    appliedFilters.type,
    appliedFilters.search,
    appliedFilters.party,
    appliedFilters.enteredBy,
    appliedFilters.startDate,
    appliedFilters.endDate,
    appliedFilters.advanceOnly,
  ]);

  const handleApplyFilters = () => {
    const next = { ...draftFilters, page: 1 };
    setDraftFilters(next);
    setAppliedFilters(next);
  };

  const handleResetFilters = () => {
    setDraftFilters(emptyFilters);
    setAppliedFilters(emptyFilters);
  };

  const onPageChange = (pageInfo: { selected: number; limit: number }) => {
    const next = {
      ...appliedFilters,
      page: pageInfo.selected + 1,
      limit: pageInfo.limit,
    };
    setAppliedFilters(next);
    setDraftFilters((prev) => ({
      ...prev,
      page: next.page,
      limit: next.limit,
    }));
  };

  const clearEditParams = () => {
    const next = new URLSearchParams(searchParams);
    next.delete("editIn");
    next.delete("editOut");
    if (!next.get("tab")) next.set("tab", "cashflow");
    setSearchParams(next, { replace: true });
  };

  const startEditIn = async (id: string) => {
    if (!isSuperAdmin) return;
    await getInById(id, (data: any) => {
      if (!data) {
        errorToaster("Cash in entry not found");
        return;
      }
      if (data.canEdit === false) {
        errorToaster(data.editBlockedReason || "This cash in cannot be edited");
        return;
      }
      setEditDataOut(null);
      setEditDataIn(data);
      scrollEditFormIntoView("in");
    });
  };

  const startEditOut = async (id: string) => {
    if (!isSuperAdmin) return;
    await getOutById(id, (data: any) => {
      if (!data) {
        errorToaster("Cash out entry not found");
        return;
      }
      if (data.canEdit === false) {
        errorToaster(data.editBlockedReason || "This cash out cannot be edited");
        return;
      }
      setEditDataIn(null);
      setEditDataOut(data);
      scrollEditFormIntoView("out");
    });
  };

  useEffect(() => {
    const editIn = searchParams.get("editIn");
    const editOut = searchParams.get("editOut");
    if (editIn) startEditIn(editIn);
    else if (editOut) startEditOut(editOut);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, isSuperAdmin]);

  const handleCashIn = async (data: CommerceCashInFormInputs) => {
    setSubmittingIn(true);
    const payload = {
      customerTypeId: data.customerTypeId,
      installment: "Full Payment",
      amount: Number(data.amount),
      entryDate: data.entryDate,
      enteredBy: data.enteredBy,
      paymentSource: data.paymentSource || "Cash",
      ...(data.mediaId ? { mediaId: data.mediaId } : {}),
    };
    const ok = editDataIn
      ? await updateCashIn(editDataIn.id, payload, () => {
          setEditDataIn(null);
          clearEditParams();
          refresh();
        })
      : await recordCashIn(payload, () => refresh());
    setSubmittingIn(false);
    return ok;
  };

  const handleCashOut = async (data: CommerceCashOutFormInputs) => {
    setSubmittingOut(true);
    const payload = {
      supplierName: data.supplierName.trim(),
      installment: data.installment?.trim() || "Full Payment",
      amount: Number(data.amount),
      entryDate: data.entryDate,
      enteredBy: data.enteredBy,
      paymentSource: data.paymentSource || "Cash",
      ...(data.mediaId ? { mediaId: data.mediaId } : {}),
    };
    const ok = editDataOut
      ? await updateCashOut(editDataOut.id, payload, () => {
          setEditDataOut(null);
          clearEditParams();
          refresh();
        })
      : await recordCashOut(payload, () => refresh());
    setSubmittingOut(false);
    return ok;
  };

  if (!canRead) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        You do not have permission to view commerce cashflow.
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-start gap-3">
        <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
          <Wallet size={22} />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">
            Commerce Cash In / Cash Out
          </h1>
          <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
            Settle sale receivables (Cash In) and purchase payables (Cash Out).
            Partial, credit, and advance balances adjust against the linked sale
            or purchase.
          </p>
        </div>
      </div>

      <div
        ref={formsSectionRef}
        className="grid grid-cols-1 xl:grid-cols-2 gap-6 scroll-mt-4"
      >
        <CanIf
          permissions={[
            PERMISSIONS.COMMERCE_CASH_FLOW_IN,
            PERMISSIONS.SALES_CREATE,
            PERMISSIONS.SALES_UPDATE,
          ]}
          mode="any"
          fallback={
            <div className="rounded-xl border border-dashed border-border-main p-8 text-sm text-muted-foreground">
              Commerce Cash In permission required to record Cash In.
            </div>
          }
        >
          {canCashIn ? (
            <div ref={cashInFormRef} className="scroll-mt-4">
              <CashInForm
                sales={sales}
                onSubmit={handleCashIn}
                submitting={submittingIn}
                editData={editDataIn}
                onCancelEdit={() => {
                  setEditDataIn(null);
                  clearEditParams();
                }}
              />
            </div>
          ) : null}
        </CanIf>

        <CanIf
          permissions={[
            PERMISSIONS.COMMERCE_CASH_FLOW_OUT,
            PERMISSIONS.PURCHASES_CREATE,
            PERMISSIONS.PURCHASES_UPDATE,
          ]}
          mode="any"
          fallback={
            <div className="rounded-xl border border-dashed border-border-main p-8 text-sm text-muted-foreground">
              Commerce Cash Out permission required to record Cash Out.
            </div>
          }
        >
          {canCashOut ? (
            <div ref={cashOutFormRef} className="scroll-mt-4">
              <CashOutForm
                purchases={purchases}
                onSubmit={handleCashOut}
                submitting={submittingOut}
                editData={editDataOut}
                onCancelEdit={() => {
                  setEditDataOut(null);
                  clearEditParams();
                }}
              />
            </div>
          ) : null}
        </CanIf>
      </div>

      <div className="space-y-4">
        <TransactionsTable
          transactions={transactions}
          totals={totals}
          filterOptions={filterOptions}
          filterType={draftFilters.type}
          setFilterType={(v) =>
            setDraftFilters((prev) => ({ ...prev, type: v }))
          }
          filterSearch={draftFilters.search}
          setFilterSearch={(v) =>
            setDraftFilters((prev) => ({ ...prev, search: v }))
          }
          filterParty={draftFilters.party}
          setFilterParty={(v) =>
            setDraftFilters((prev) => ({ ...prev, party: v }))
          }
          filterStartDate={draftFilters.startDate}
          setFilterStartDate={(v) =>
            setDraftFilters((prev) => ({ ...prev, startDate: v }))
          }
          filterEndDate={draftFilters.endDate}
          setFilterEndDate={(v) =>
            setDraftFilters((prev) => ({ ...prev, endDate: v }))
          }
          filterAdvanceOnly={draftFilters.advanceOnly}
          setFilterAdvanceOnly={(v) =>
            setDraftFilters((prev) => ({ ...prev, advanceOnly: v }))
          }
          onApplyFilters={handleApplyFilters}
          onResetFilters={handleResetFilters}
          onEdit={(tx) => {
            if (tx.type === "CASH IN") startEditIn(tx.id);
            else startEditOut(tx.id);
          }}
        />

        {totalElements > 0 ? (
          <Pagination
            count={totalElements}
            page={appliedFilters.page}
            limit={appliedFilters.limit}
            onPageChange={onPageChange}
          />
        ) : null}
      </div>
    </div>
  );
}
