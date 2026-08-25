import { useMutation } from "@tanstack/react-query";
import { execCommand } from "@/lib/api";

export function useSendCommand() {
  return useMutation({
    mutationFn: ({
      machineId,
      command,
    }: {
      machineId: string;
      command: string;
    }) => execCommand(machineId, command),
  });
}
