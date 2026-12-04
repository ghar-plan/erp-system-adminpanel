import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  FileText,
  MessageSquare,
} from "lucide-react";
import { getFilePathWithBackendUrl } from "@/utils/helpers/common/http-methods";
import { PaymentPlan } from "@/utils/helpers/models/projects/project.dto";
import useComments from "../../comments/useHooks";

type TimelineProps = {
  projectId: string;
  cashflowsIn?: any[];
  cashflowsOut?: any[];
  paymentPlan?: string | null;
  markupPercentage?: number | string | null;
  amount?: number | string | null;
};

type TimelineEvent = {
  id: string;
  type: "CASH IN" | "CASH OUT" | "COMMENT";
  occurredAt: Date;
  dateKey: string;
  data: any;
};

type EntryFilter = "all" | "in" | "out" | "cost" | "vendors";

const eventMatchesFilter = (event: TimelineEvent, filter: EntryFilter) => {
  if (filter === "in") return event.type === "CASH IN";
  if (filter === "out" || filter === "cost") return event.type === "CASH OUT";
  if (filter === "vendors") {
    return event.type === "CASH OUT" && Boolean(event.data?.vendor?.vendorName);
  }
  return true;
};

const filterEmptyMessage: Record<Exclude<EntryFilter, "all">, string> = {
  in: "No cash in entries for this project.",
  out: "No cash out entries for this project.",
  cost: "No cost entries for this project.",
  vendors: "No vendor payments for this project.",
};

const filterHeading: Record<Exclude<EntryFilter, "all">, string> = {
  in: "Cash in entries",
  out: "Cash out entries",
  cost: "Cost entries",
  vendors: "Vendor payments",
};

const formatMoney = (value?: number | string | null) => {
  const amount = Number(value);
  if (value === null || value === undefined || Number.isNaN(amount)) {
    return "PKR 0";
  }
  return `PKR ${amount.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
};

const parseDate = (value?: string | Date | null) => {
  if (!value) return null;
  if (typeof value === "string") {
    const dateOnly = value.slice(0, 10);
    if (
      /^\d{4}-\d{2}-\d{2}$/.test(dateOnly) &&
      (value.length === 10 || /T00:00:00/.test(value))
    ) {
      const [year, month, day] = dateOnly.split("-").map(Number);
      return new Date(year, month - 1, day);
    }
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const dateKeyFrom = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const getEventDateTime = (
  entryDateVal?: string | Date | null,
  createdAtVal?: string | Date | null,
): Date => {
  const parsedEntry = parseDate(entryDateVal);
  const parsedCreated = parseDate(createdAtVal);

  if (!parsedEntry && !parsedCreated) {
    return new Date(0);
  }
  if (!parsedEntry) {
    return parsedCreated!;
  }
  if (!parsedCreated) {
    return parsedEntry;
  }

  const hasEntryTime =
    parsedEntry.getHours() !== 0 ||
    parsedEntry.getMinutes() !== 0 ||
    parsedEntry.getSeconds() !== 0 ||
    parsedEntry.getMilliseconds() !== 0;

  if (hasEntryTime) {
    return parsedEntry;
  }

  const combined = new Date(parsedEntry);
  combined.setHours(
    parsedCreated.getHours(),
    parsedCreated.getMinutes(),
    parsedCreated.getSeconds(),
    parsedCreated.getMilliseconds(),
  );
  return combined;
};

const formatTime = (date?: Date | null) => {
  if (!date || Number.isNaN(date.getTime()) || date.getTime() === 0) return "";
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
};

const formatHeadingDate = (key: string) => {
  if (key === "unknown") return "Date not recorded";
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
};

const Field = ({ label, value }: { label: string; value?: ReactNode }) => {
  if (value === null || value === undefined || value === "") return null;
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className="text-sm font-semibold text-foreground mt-0.5 break-words">
        {value}
      </p>
    </div>
  );
};

const lineTotal = (item: any) =>
  Number(item?.amount || 0) * Number(item?.quantity || 1);

const isCreditOrPartial = (source?: string | null) =>
  source === "Credit" || source === "Partial";

export default function ProjectTimeline({
  projectId,
  cashflowsIn = [],
  cashflowsOut = [],
  paymentPlan,
  markupPercentage,
  amount,
}: TimelineProps) {
  const { fetchCommentsPage } = useComments();
  const [comments, setComments] = useState<any[]>([]);
  const [entryFilter, setEntryFilter] = useState<EntryFilter>("all");
  const entriesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!projectId) return;
    fetchCommentsPage(projectId, { offset: 0, limit: 200 }).then(({ data }) => {
      setComments(Array.isArray(data) ? data : []);
    });
  }, [projectId]);

  const events = useMemo<TimelineEvent[]>(() => {
    const inEvents: TimelineEvent[] = cashflowsIn.map((item) => {
      const occurredAt = getEventDateTime(item.entryDate, item.created_at);
      return {
        id: `in-${item.id}`,
        type: "CASH IN",
        occurredAt,
        dateKey: dateKeyFrom(occurredAt),
        data: item,
      };
    });

    const outEvents: TimelineEvent[] = cashflowsOut.map((item) => {
      const occurredAt = getEventDateTime(item.entryDate, item.created_at);
      return {
        id: `out-${item.id}`,
        type: "CASH OUT",
        occurredAt,
        dateKey: dateKeyFrom(occurredAt),
        data: item,
      };
    });

    const commentEvents: TimelineEvent[] = comments
      .filter((item) => !item.isDeleted && !item.deleted_at)
      .map((item) => {
        const occurredAt = parseDate(item.created_at) || new Date(0);
        return {
          id: `comment-${item.id}`,
          type: "COMMENT",
          occurredAt,
          dateKey: dateKeyFrom(occurredAt),
          data: item,
        };
      });

    return [...inEvents, ...outEvents, ...commentEvents].sort(
      (a, b) => b.occurredAt.getTime() - a.occurredAt.getTime(),
    );
  }, [cashflowsIn, cashflowsOut, comments]);

  const grouped = useMemo(() => {
    const map = new Map<string, TimelineEvent[]>();
    for (const event of events) {
      if (!eventMatchesFilter(event, entryFilter)) continue;
      const list = map.get(event.dateKey) || [];
      list.push(event);
      map.set(event.dateKey, list);
    }
    return Array.from(map.entries());
  }, [events, entryFilter]);

  const showEntries = (filter: Exclude<EntryFilter, "all">) => {
    setEntryFilter((current) => (current === filter ? "all" : filter));
    entriesRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const tileClass = (filter: Exclude<EntryFilter, "all">) =>
    `w-full text-left rounded-xl border bg-panel-bg p-4 cursor-pointer transition-colors ${
      entryFilter === filter
        ? "border-primary ring-2 ring-primary/30"
        : "border-border-main hover:border-primary/40"
    }`;

  const totalIn = cashflowsIn.reduce((sum, item) => sum + Number(item.amount || 0), 0);

  // Money actually paid out (Cash / Advance / Partial paid portion, etc.)
  const totalOut = cashflowsOut.reduce((sum, item) => {
    if (item.paidAmount !== null && item.paidAmount !== undefined) {
      return sum + Number(item.paidAmount || 0);
    }
    // Legacy rows without payment fields: treat non-credit/partial as fully paid
    if (isCreditOrPartial(item.paymentSource)) {
      return sum;
    }
    return sum + lineTotal(item);
  }, 0);

  // Unpaid Credit / Partial balances
  const creditPartialPayments = cashflowsOut.reduce((sum, item) => {
    if (!isCreditOrPartial(item.paymentSource)) return sum;
    if (item.remainingAmount !== null && item.remainingAmount !== undefined) {
      return sum + Number(item.remainingAmount || 0);
    }
    return sum + Math.max(0, lineTotal(item) - Number(item.paidAmount || 0));
  }, 0);

  // Total Cost = Total Cash Out + Credit/Partial Payments
  const totalCost = Math.round(totalOut + creditPartialPayments);

  const isLumpSum = paymentPlan === PaymentPlan.LUMP_SUM;
  const decidedAmount = Number(amount || 0);
  const lumpSumRemaining = Math.max(0, decidedAmount - totalIn);
  const lumpSumOverpaid = Math.max(0, totalIn - decidedAmount);

  const isCostPlus = paymentPlan === PaymentPlan.MARKUP;
  const marginRate = Number(markupPercentage);
  const marginProfit =
    isCostPlus && Number.isFinite(marginRate)
      ? Math.round(totalCost * (marginRate / 100))
      : null;

  // Cash position: received from client − total cost (own pocket if negative).
  const profitLoss = Math.round(totalIn - totalCost);
  const isInLoss = profitLoss < 0;
  const isInProfit = profitLoss > 0;
  const expectedProfit =
    isLumpSum && decidedAmount > 0
      ? Math.round(decidedAmount - totalCost)
      : null;

  const vendors = Array.from(
    new Set(
      cashflowsOut
        .map((item) => item.vendor?.vendorName)
        .filter(Boolean),
    ),
  );

  const summaryCols =
    isCostPlus && marginProfit !== null
      ? "sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
      : "sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5";

  return (
    <div
      className={`rounded-xl p-6 shadow-xs border ${
        isInLoss
          ? "bg-red-50 dark:bg-red-950/30 border-red-300 dark:border-red-800"
          : "bg-card border-border-main"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-foreground">Project Cashflow</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Chronological record of cash in, cash out, vendors, activities, and project updates.
          </p>
        </div>
        <div
          className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-bold uppercase tracking-wider self-start ${
            isInLoss
              ? "bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300"
              : isInProfit
                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300"
                : "bg-muted-foreground/10 text-muted-foreground"
          }`}
        >
          {isInLoss ? "In Loss" : isInProfit ? "In Profit" : "Break Even"}
          <span className="normal-case tracking-normal">
            {isInLoss ? "−" : ""}
            {formatMoney(Math.abs(profitLoss))}
          </span>
        </div>
      </div>

      {isLumpSum ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5">
          <div className="rounded-xl border border-border-main bg-panel-bg p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Lump Sum Amount (Decided)
            </p>
            <p className="text-lg font-bold text-foreground mt-1">
              {formatMoney(decidedAmount)}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Total agreed project amount
            </p>
          </div>
          <div className="rounded-xl border border-border-main bg-panel-bg p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Received From Client
            </p>
            <p className="text-lg font-bold text-success-text mt-1">
              {formatMoney(totalIn)}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {cashflowsIn.length} installment{cashflowsIn.length === 1 ? "" : "s"} received
            </p>
          </div>
          <div className="rounded-xl border border-border-main bg-panel-bg p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Amount Left
            </p>
            <p className="text-lg font-bold text-warning-text mt-1">
              {formatMoney(lumpSumRemaining)}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {lumpSumOverpaid > 0
                ? `Overpaid by ${formatMoney(lumpSumOverpaid)}`
                : lumpSumRemaining === 0 && decidedAmount > 0
                  ? "Fully received"
                  : "Remaining to receive"}
            </p>
          </div>
        </div>
      ) : null}

      <div className={`grid grid-cols-1 ${summaryCols} gap-3 ${isLumpSum ? "mt-3" : "mt-5"}`}>
        <button
          type="button"
          onClick={() => showEntries("in")}
          className={tileClass("in")}
          title="Show cash in entries"
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Total Cash In
          </p>
          <p className="text-lg font-bold text-success-text mt-1">{formatMoney(totalIn)}</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {cashflowsIn.length} installment{cashflowsIn.length === 1 ? "" : "s"}
          </p>
        </button>
        <button
          type="button"
          onClick={() => showEntries("out")}
          className={tileClass("out")}
          title="Show cash out entries"
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Total Cash Out
          </p>
          <p className="text-lg font-bold text-warning-text mt-1">{formatMoney(totalOut)}</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {cashflowsOut.length} payment{cashflowsOut.length === 1 ? "" : "s"}
          </p>
        </button>
        <button
          type="button"
          onClick={() => showEntries("cost")}
          className={tileClass("cost")}
          title="Show cost entries"
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Total Cost
          </p>
          <p className="text-lg font-bold text-foreground mt-1">{formatMoney(totalCost)}</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Cash out + credit/partial
          </p>
        </button>
        {isCostPlus && marginProfit !== null ? (
          <div className="rounded-xl border border-border-main bg-panel-bg p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Margin Profit
            </p>
            <p className="text-lg font-bold text-primary mt-1">{formatMoney(marginProfit)}</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Cost x {Number.isFinite(marginRate) ? marginRate : 0}% margin
            </p>
          </div>
        ) : null}
        <div
          className={`rounded-xl border p-4 ${
            isInLoss
              ? "border-red-300 bg-red-100/80 dark:border-red-800 dark:bg-red-950/40"
              : isInProfit
                ? "border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/30"
                : "border-border-main bg-panel-bg"
          }`}
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            {isInLoss ? "Loss" : isInProfit ? "Profit" : "Profit / Loss"}
          </p>
          <p
            className={`text-lg font-bold mt-1 ${
              isInLoss
                ? "text-red-600 dark:text-red-400"
                : isInProfit
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-foreground"
            }`}
          >
            {isInLoss ? "−" : ""}
            {formatMoney(Math.abs(profitLoss))}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Received − total cost
            {expectedProfit !== null
              ? ` · Expected if fully paid: ${
                  expectedProfit < 0 ? "−" : ""
                }${formatMoney(Math.abs(expectedProfit))}`
              : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={() => showEntries("vendors")}
          className={tileClass("vendors")}
          title="Show vendor payments"
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Vendors Paid
          </p>
          <p className="text-lg font-bold text-foreground mt-1">{vendors.length}</p>
          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
            {vendors.length ? vendors.join(", ") : "No vendor payments yet"}
          </p>
        </button>
      </div>

      <hr className="border-border-main my-5" />

      <div ref={entriesRef} className="scroll-mt-4">
      {entryFilter !== "all" ? (
        <div className="flex items-center justify-between gap-3 mb-4">
          <p className="text-sm font-semibold text-foreground">
            {filterHeading[entryFilter]}
          </p>
          <button
            type="button"
            onClick={() => setEntryFilter("all")}
            className="text-xs font-semibold text-primary hover:underline cursor-pointer"
          >
            Show all
          </button>
        </div>
      ) : null}

      {grouped.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {entryFilter === "all"
            ? "No timeline activity has been recorded for this project yet."
            : filterEmptyMessage[entryFilter]}
        </p>
      ) : (
        <div className="space-y-8">
          {grouped.map(([key, dayEvents]) => {
            const dayIn = dayEvents
              .filter((event) => event.type === "CASH IN")
              .reduce((sum, event) => sum + Number(event.data.amount || 0), 0);
            const dayOut = dayEvents
              .filter((event) => event.type === "CASH OUT")
              .reduce(
                (sum, event) =>
                  sum + Number(event.data.amount || 0) * Number(event.data.quantity || 1),
                0,
              );

            return (
              <div key={key} className="relative pl-6">
                <div className="absolute left-0 top-1.5 h-3 w-3 rounded-full bg-primary" />
                <div className="absolute left-[5px] top-5 bottom-0 w-px bg-border-main" />

                <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-1 mb-4">
                  <h3 className="text-sm font-bold text-foreground">
                    {formatHeadingDate(key)}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    In {formatMoney(dayIn)} - Out {formatMoney(dayOut)}
                  </p>
                </div>

                <div className="space-y-3">
                  {dayEvents.map((event) => {
                    if (event.type === "CASH IN") {
                      const receiptUrl = event.data.media?.url
                        ? getFilePathWithBackendUrl(event.data.media.url)
                        : "";
                      return (
                        <div
                          key={event.id}
                          className="rounded-xl border border-success-text/20 bg-success-bg/40 p-4 space-y-3"
                        >
                          <div className="flex items-center justify-between gap-3 flex-wrap">
                            <div className="flex items-center gap-2">
                              <ArrowDownCircle size={18} className="text-success-text" />
                              <span className="text-sm font-bold text-success-text">
                                Cash In
                              </span>
                              {formatTime(event.occurredAt) && (
                                <span className="text-xs text-muted-foreground font-normal">
                                  - {formatTime(event.occurredAt)}
                                </span>
                              )}
                            </div>
                            <span className="text-sm font-bold text-success-text">
                              {formatMoney(event.data.amount)}
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            <Field label="Installment" value={event.data.installment} />
                            <Field label="Entered By" value={event.data.enteredBy} />
                            <Field label="Source of Payment" value={event.data.paymentSource} />
                            <Field label="Cheque No" value={event.data.chequeNo} />
                            <Field label="Transaction ID" value={event.data.transactionId} />
                            {receiptUrl ? (
                              <Field
                                label="Receipt"
                                value={
                                  <a
                                    href={receiptUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-primary hover:underline"
                                  >
                                    <FileText size={14} />
                                    View Receipt
                                  </a>
                                }
                              />
                            ) : null}
                          </div>
                        </div>
                      );
                    }

                    if (event.type === "CASH OUT") {
                      const quantity = Number(event.data.quantity || 1);
                      const unitPrice = Number(event.data.amount || 0);
                      const total = unitPrice * quantity;
                      const receiptUrl = event.data.media?.url
                        ? getFilePathWithBackendUrl(event.data.media.url)
                        : "";
                      return (
                        <div
                          key={event.id}
                          className="rounded-xl border border-warning-text/20 bg-warning-bg/40 p-4 space-y-3"
                        >
                          <div className="flex items-center justify-between gap-3 flex-wrap">
                            <div className="flex items-center gap-2">
                              <ArrowUpCircle size={18} className="text-warning-text" />
                              <span className="text-sm font-bold text-warning-text">
                                Cash Out
                              </span>
                              {formatTime(event.occurredAt) && (
                                <span className="text-xs text-muted-foreground font-normal">
                                  - {formatTime(event.occurredAt)}
                                </span>
                              )}
                            </div>
                            <span className="text-sm font-bold text-warning-text">
                              {formatMoney(total)}
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            <Field label="Vendor" value={event.data.vendor?.vendorName} />
                            <Field
                              label="Activity"
                              value={
                                event.data.activity?.workStage
                                  ? `${event.data.activity?.name || "--"} (${event.data.activity.workStage})`
                                  : event.data.activity?.name
                              }
                            />
                            <Field label="Item / Description" value={event.data.items} />
                            <Field label="Category" value={event.data.category} />
                            <Field
                              label="Quantity"
                              value={
                                event.data.quantity
                                  ? `${event.data.quantity}${event.data.uom ? ` ${event.data.uom}` : ""}`
                                  : undefined
                              }
                            />
                            <Field label="Price (Per Item)" value={formatMoney(unitPrice)} />
                            <Field label="Entered By" value={event.data.enteredBy} />
                            <Field label="Source of Payment" value={event.data.paymentSource} />
                            <Field label="Cheque No" value={event.data.chequeNo} />
                            <Field label="Transaction ID" value={event.data.transactionId} />
                            {receiptUrl ? (
                              <Field
                                label="Receipt"
                                value={
                                  <a
                                    href={receiptUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-primary hover:underline"
                                  >
                                    <FileText size={14} />
                                    View Receipt
                                  </a>
                                }
                              />
                            ) : null}
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={event.id}
                        className="rounded-xl border border-border-main bg-panel-bg p-4"
                      >
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <div className="flex items-center gap-2">
                            <MessageSquare size={16} className="text-primary" />
                            <span className="text-sm font-bold text-foreground">Update</span>
                          </div>
                          {formatTime(event.occurredAt) && (
                            <span className="text-xs text-muted-foreground">
                              {formatTime(event.occurredAt)}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mb-1">
                          {event.data.user?.fullName || event.data.user?.email || "User"}
                        </p>
                        <p className="text-sm text-foreground whitespace-pre-wrap">
                          {event.data.message}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
      </div>
    </div>
  );
}
