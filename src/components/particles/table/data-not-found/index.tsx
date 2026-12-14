import { FC } from "react";
import { Inbox } from "lucide-react";

interface DataNotFoundProps {
  show: boolean;
  message?: string;
}

const DataNotFound: FC<DataNotFoundProps> = ({
  show,
  message = "No records found",
}) => {
  if (!show) return null;

  return (
    <div className="w-full flex flex-col items-center justify-center px-4 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-primary/15 bg-primary/10 text-primary">
        <Inbox size={22} strokeWidth={1.75} />
      </div>
      <p className="text-sm font-semibold text-foreground">{message}</p>
      <p className="mt-1 text-xs text-muted-foreground">
        There is no data to display right now.
      </p>
    </div>
  );
};

export default DataNotFound;
