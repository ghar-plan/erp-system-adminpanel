import { useEffect, useState } from "react";
import { History } from "lucide-react";
import { ActivityLogs_APIS } from "@/libs/apis/activity-logs.api";
import { usePermissions } from "@/hooks/usePermissions";

type ActivityEntry = {
  id: string;
  userName: string;
  action: "create" | "update" | "delete" | string;
  summary: string;
  createdAt: string;
};

function formatWhen(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString();
}

export default function ActivityHistory({
  entityId,
}: {
  entityId?: string | null;
}) {
  const { isSuperAdmin } = usePermissions();
  const [entries, setEntries] = useState<ActivityEntry[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!isSuperAdmin || !entityId) return;
    let cancelled = false;
    setLoaded(false);
    ActivityLogs_APIS.byEntity(entityId).then((response) => {
      if (cancelled) return;
      const rows = Array.isArray(response?.data) ? response.data : [];
      setEntries(rows);
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [entityId, isSuperAdmin]);

  if (!isSuperAdmin || !entityId) return null;

  const created =
    entries.find((entry) => entry.action === "create") || entries[0];
  const updates = entries.filter((entry) => entry.action !== "create");
  const lastUpdate = updates[updates.length - 1];
  const newestFirst = [...entries].reverse();

  return (
    <section className="bg-card rounded-xl border border-border-main p-6 space-y-4">
      <div>
        <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
          <History size={18} className="text-primary" />
          Activity
        </h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          Who created this record, who changed it, and the full history.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-border-main p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Created by
          </p>
          <p className="mt-1 text-sm font-semibold text-foreground">
            {created?.userName || "Not recorded yet"}
          </p>
          {created ? (
            <p className="text-xs text-muted-foreground">{formatWhen(created.createdAt)}</p>
          ) : null}
        </div>
        <div className="rounded-lg border border-border-main p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Last updated by
          </p>
          <p className="mt-1 text-sm font-semibold text-foreground">
            {lastUpdate?.userName || "No updates yet"}
          </p>
          {lastUpdate ? (
            <p className="text-xs text-muted-foreground">{formatWhen(lastUpdate.createdAt)}</p>
          ) : null}
        </div>
      </div>
      {newestFirst.length ? (
        <ol className="space-y-3">
          {newestFirst.map((entry) => (
            <li key={entry.id} className="flex gap-3">
              <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
              <div>
                <p className="text-sm font-medium text-foreground">
                  <span className="font-semibold">{entry.userName}</span>
                  {" · "}
                  {entry.summary}
                </p>
                <p className="text-xs text-muted-foreground">{formatWhen(entry.createdAt)}</p>
              </div>
            </li>
          ))}
        </ol>
      ) : loaded ? (
        <p className="text-sm text-muted-foreground">
          No activity has been recorded for this entry yet. Changes saved from now on will appear here.
        </p>
      ) : null}
    </section>
  );
}
