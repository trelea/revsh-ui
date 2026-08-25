import { useQuery } from "@tanstack/react-query";
import { listMachines } from "@/lib/api";

export const MACHINES_QUERY_KEY = ["machines"] as const;

const REFETCH_INTERVAL_MS = 10_000;

export function useMachines() {
  return useQuery({
    queryKey: MACHINES_QUERY_KEY,
    queryFn: listMachines,
    refetchInterval: REFETCH_INTERVAL_MS,
  });
}
