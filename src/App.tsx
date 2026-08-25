import { Suspense, lazy, useMemo, useState } from "react";
import { Radar } from "lucide-react";
import {
  MachineDetails,
  MachineList,
} from "@/components/dashboard/machine-list";
import { OsLogo } from "@/components/machine-icons";
import { Badge } from "@/components/ui/badge";
import { useMachines } from "@/hooks/use-machines";
import type { Machine } from "@/types/machine";

const TerminalPanel = lazy(() =>
  import("@/components/terminal/terminal").then((m) => ({
    default: m.TerminalPanel,
  })),
);

export function App() {
  const { data: machines = [], isLoading } = useMachines();
  const [selectedMachineId, setSelectedMachineId] = useState<string | null>(
    null,
  );

  const selectedMachine: Machine | null = useMemo(
    () =>
      machines.find((machine) => machine.machine_id === selectedMachineId) ??
      null,
    [machines, selectedMachineId],
  );

  const onlineCount = machines.filter((m) => m.state === "Online").length;

  return (
    <div className="flex h-svh overflow-hidden bg-background text-foreground">
      <aside className="flex w-[20%] min-w-64 max-w-sm flex-col border-r">
        <header className="flex items-center gap-2.5 px-4 py-4">
          <Radar className="size-5 text-primary" />
          <div className="min-w-0 flex-1">
            <h1 className="font-semibold text-sm leading-tight">revsh</h1>
            <p className="text-muted-foreground text-xs leading-tight">
              remote shell console
            </p>
          </div>
          <Badge variant="secondary" className="text-[10px]">
            {onlineCount}/{machines.length} online
          </Badge>
        </header>

        <MachineList
          machines={machines}
          isLoading={isLoading}
          selectedId={selectedMachineId}
          onSelect={(machine) => setSelectedMachineId(machine.machine_id)}
        />

        {selectedMachine && (
          <MachineDetails machine={selectedMachine} />
        )}
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        {selectedMachine ? (
          <>
            <div className="flex items-center justify-between border-b px-4 py-2.5">
              <h2 className="flex items-center gap-2 truncate font-medium text-sm">
                <OsLogo
                  os={selectedMachine.os}
                  className="size-4 shrink-0 text-muted-foreground"
                />
                <span className="truncate">
                  {selectedMachine.hostname}
                  <span className="ml-2 font-normal text-muted-foreground text-xs">
                    {selectedMachine.os} · {selectedMachine.public_ip}
                  </span>
                </span>
              </h2>
              <Badge
                variant={
                  selectedMachine.state === "Online" ? "default" : "outline"
                }
                className="text-[10px]"
              >
                {selectedMachine.state ?? "Unknown"}
              </Badge>
            </div>
            <Suspense
              fallback={
                <div className="flex flex-1 items-center justify-center text-muted-foreground text-sm">
                  Loading terminal…
                </div>
              }
            >
              <TerminalPanel machine={selectedMachine} />
            </Suspense>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center">
            <div className="text-center text-muted-foreground">
              <Radar className="mx-auto mb-3 size-10 opacity-40" />
              <p className="text-sm">
                Select a machine to open a remote shell session
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
