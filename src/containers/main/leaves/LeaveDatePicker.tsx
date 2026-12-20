import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { warningToaster } from "@/utils/helpers/common/alert-service";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function parseDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function todayDateKey() {
  return toDateKey(new Date());
}

function toDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(value: string, amount: number) {
  const date = parseDate(value);
  date.setDate(date.getDate() + amount);
  return toDateKey(date);
}

export function eachDate(startDate: string, endDate: string) {
  const dates: string[] = [];
  let current = startDate;
  while (current <= endDate) {
    dates.push(current);
    current = addDays(current, 1);
  }
  return dates;
}

export function rangeHasBlockedDate(
  startDate: string,
  endDate: string,
  blockedDates: Set<string>,
) {
  return eachDate(startDate, endDate).some((date) => blockedDates.has(date));
}

type LeaveDatePickerProps = {
  value: string;
  onChange: (value: string) => void;
  blockedDates: Set<string>;
  minDate?: string;
  rangeStart?: string;
  disabled?: boolean;
  placeholder?: string;
};

export default function LeaveDatePicker({
  value,
  onChange,
  blockedDates,
  minDate,
  rangeStart,
  disabled = false,
  placeholder = "Select date",
}: LeaveDatePickerProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const initialMonth = value || minDate || toDateKey(new Date());
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const date = parseDate(initialMonth);
    return new Date(date.getFullYear(), date.getMonth(), 1);
  });

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const source = value || minDate || toDateKey(new Date());
    const date = parseDate(source);
    setVisibleMonth(new Date(date.getFullYear(), date.getMonth(), 1));
  }, [open, value, minDate]);

  const days = useMemo(() => {
    const year = visibleMonth.getFullYear();
    const month = visibleMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<string | null> = Array.from({ length: firstWeekday }, () => null);
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push(toDateKey(new Date(year, month, day)));
    }
    return cells;
  }, [visibleMonth]);

  const isPastDate = (date: string) => Boolean(minDate && date < minDate);

  const blockedLeaveMessage = (date: string) => {
    if (blockedDates.has(date)) {
      return "You already have a leave request on this date.";
    }
    if (rangeStart && date >= rangeStart && rangeHasBlockedDate(rangeStart, date, blockedDates)) {
      return "These dates overlap an existing leave request.";
    }
    return "";
  };

  const monthLabel = visibleMonth.toLocaleString("en-US", {
    month: "long",
    year: "numeric",
  });

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        className="common-input flex items-center justify-between text-left disabled:cursor-not-allowed"
      >
        <span className={value ? "text-foreground" : "text-muted-foreground/60"}>
          {value || placeholder}
        </span>
        <CalendarDays size={16} className="text-muted-foreground" />
      </button>

      {open && !disabled ? (
        <div className="absolute z-30 mt-2 w-72 rounded-xl border border-border-main bg-card p-3 shadow-xl">
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              className="rounded-md p-1 text-muted-foreground hover:bg-muted-foreground/10"
              onClick={() =>
                setVisibleMonth(
                  new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() - 1, 1),
                )
              }
            >
              <ChevronLeft size={16} />
            </button>
            <p className="text-sm font-semibold text-foreground">{monthLabel}</p>
            <button
              type="button"
              className="rounded-md p-1 text-muted-foreground hover:bg-muted-foreground/10"
              onClick={() =>
                setVisibleMonth(
                  new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 1),
                )
              }
            >
              <ChevronRight size={16} />
            </button>
          </div>
          <div className="mb-1 grid grid-cols-7 gap-1">
            {WEEKDAYS.map((day) => (
              <span
                key={day}
                className="py-1 text-center text-[11px] font-semibold uppercase text-muted-foreground"
              >
                {day}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {days.map((date, index) => {
              if (!date) {
                return <span key={`empty-${index}`} />;
              }
              const past = isPastDate(date);
              const leaveMessage = blockedLeaveMessage(date);
              const unavailable = past || Boolean(leaveMessage);
              const selected = value === date;
              return (
                <button
                  key={date}
                  type="button"
                  disabled={past}
                  title={leaveMessage || undefined}
                  onClick={() => {
                    if (leaveMessage) {
                      warningToaster(leaveMessage);
                      return;
                    }
                    onChange(date);
                    setOpen(false);
                  }}
                  className={`h-8 rounded-md text-xs font-semibold ${
                    selected
                      ? "bg-primary text-white"
                      : past
                        ? "cursor-not-allowed text-muted-foreground/40"
                        : unavailable
                          ? "text-muted-foreground/50 line-through hover:bg-muted-foreground/10"
                          : "text-foreground hover:bg-primary/10"
                  }`}
                >
                  {Number(date.slice(8))}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
