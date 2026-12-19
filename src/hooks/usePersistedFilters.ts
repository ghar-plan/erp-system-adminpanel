import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import {
  loadListFilters,
  saveListFilters,
} from "@/utils/helpers/common/list-filters-storage";

export function usePersistedFilters<T extends object>(
  key: string,
  fallback: T,
): [T, Dispatch<SetStateAction<T>>] {
  const [filters, setFilters] = useState<T>(() =>
    loadListFilters(key, fallback),
  );

  useEffect(() => {
    saveListFilters(key, filters);
  }, [key, filters]);

  return [filters, setFilters];
}
