import React, { useState } from "react";
import { AlertCircle, Loader2, Save } from "lucide-react";
import { Link } from "react-router-dom";
import { Can } from "@/components/auth/Can";
import { PERMISSIONS } from "@/utils/helpers/permissions/permission-constants";
import { siteRoutes } from "@/utils/helpers/enums/routes.enum";
import { formatMoney } from "@/utils/helpers/money";
import { errorToaster } from "@/utils/helpers/common/alert-service";

type Props = {
  /** Catalog purchase/cost rate; null = not set; undefined = still loading */
  rate: number | null | undefined;
  productName?: string;
  onSave: (rate: number) => Promise<boolean>;
  /** Compact inline layout for table cells */
  compact?: boolean;
  className?: string;
  disabled?: boolean;
};

/**
 * Shows the ERP purchase/cost price, or a red "not set" state with inline entry.
 */
export default function MissingPurchasePriceField({
  rate,
  productName,
  onSave,
  compact = false,
  className = "",
  disabled = false,
}: Props) {
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);

  if (rate === undefined) {
    return (
      <p className={`text-xs text-muted-foreground ${className}`}>
        Checking purchase price…
      </p>
    );
  }

  if (rate != null && Number.isFinite(rate) && rate > 0) {
    return (
      <div className={className}>
        <input
          type="text"
          readOnly
          value={formatMoney(rate)}
          className="common-input bg-muted-foreground/5 cursor-not-allowed"
        />
        <p className="mt-1 text-xs text-muted-foreground">
          From Product Prices (ERP cost)
        </p>
      </div>
    );
  }

  const handleSave = async () => {
    const value = Number(draft);
    if (!draft.trim() || !Number.isFinite(value) || value <= 0) {
      errorToaster("Enter a purchase price greater than 0");
      return;
    }
    setSaving(true);
    const ok = await onSave(value);
    setSaving(false);
    if (ok) setDraft("");
  };

  return (
    <div
      className={`rounded-lg border border-red-500/50 bg-red-500/5 p-3 space-y-2 ${className}`}
    >
      <div className="flex items-start gap-2">
        <AlertCircle
          size={compact ? 14 : 16}
          className="text-red-600 dark:text-red-400 shrink-0 mt-0.5"
        />
        <div className="min-w-0">
          <p className="text-xs font-bold text-red-700 dark:text-red-400 uppercase tracking-wider">
            Purchase price not set
          </p>
          <p className="text-[11px] text-red-700/80 dark:text-red-400/80 mt-0.5">
            {productName
              ? `Enter ERP cost for “${productName}”. This product cannot be sold until the cost is saved.`
              : "Enter the ERP cost for this product. It cannot be sold until the cost is saved."}
          </p>
        </div>
      </div>

      <Can
        permission={PERMISSIONS.PRODUCT_PRICES_UPDATE}
        fallback={
          <Link
            to={siteRoutes.productCatalog}
            className="inline-flex text-xs font-semibold text-red-700 dark:text-red-400 underline underline-offset-2 hover:opacity-80"
          >
            Open Product Prices to set cost
          </Link>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="number"
            step="0.01"
            min="0.01"
            placeholder="e.g. 450"
            value={draft}
            disabled={disabled}
            onChange={(e) => {
              const cleaned = e.target.value
                .replace(/[^\d.]/g, "")
                .replace(/(\..*)\./g, "$1");
              setDraft(cleaned);
            }}
            className="common-input text-sm h-9 w-full max-w-[160px] border-red-500/60 focus:border-red-500"
          />
          <button
            type="button"
            disabled={saving || disabled}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
          >
            {saving ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Save size={14} />
            )}
            Save price
          </button>
        </div>
      </Can>
    </div>
  );
}
