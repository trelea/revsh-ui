import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  DeviceIcon,
  OsLogo,
} from "@/components/machine-icons";
import type { Machine, VictimState } from "@/types/machine";

function StateDot({ state }: { state: VictimState | null }) {
  const isOnline = state === "Online";
  return (
    <span
      className={`inline-block size-2 shrink-0 rounded-full ${
        isOnline ? "bg-emerald-500" : "bg-zinc-600"
      }`}
      title={state ?? "Unknown"}
    />
  );
}

interface MachineListProps {
  machines: Machine[];
  isLoading: boolean;
  selectedId: string | null;
  onSelect: (machine: Machine) => void;
}

export function MachineList({
  machines,
  isLoading,
  selectedId,
  onSelect,
}: MachineListProps) {
  if (isLoading && machines.length === 0) {
    return (
      <p className="px-3 py-6 text-center text-muted-foreground text-sm">
        Loading machines…
      </p>
    );
  }

  if (machines.length === 0) {
    return (
      <p className="px-3 py-6 text-center text-muted-foreground text-sm">
        No machines have connected yet.
      </p>
    );
  }

  return (
    <ScrollArea className="min-h-0 flex-1">
      <ul className="flex flex-col gap-0.5 px-2 pb-3">
        {machines.map((machine) => {
          const selected = machine.machine_id === selectedId;
          return (
            <li key={machine.id}>
              <button
                type="button"
                onClick={() => onSelect(machine)}
                className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors ${
                  selected
                    ? "bg-accent text-accent-foreground"
                    : "hover:bg-accent/50"
                }`}
              >
                <StateDot state={machine.state} />
                <OsLogo
                  os={machine.os}
                  className="size-4 shrink-0 text-muted-foreground"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-sm">
                    {machine.hostname}
                  </span>
                  <span className="block truncate text-muted-foreground text-xs">
                    {machine.public_ip}
                  </span>
                </span>
                <DeviceIcon
                  type={machine.device_type}
                  className="size-3.5 shrink-0 text-muted-foreground"
                />
                <Badge
                  variant={machine.state === "Online" ? "default" : "outline"}
                  className="text-[10px]"
                >
                  {machine.state ?? "?"}
                </Badge>
              </button>
            </li>
          );
        })}
      </ul>
    </ScrollArea>
  );
}

export function MachineDetails({ machine }: { machine: Machine }) {
  const rows: Array<[string, ReactNode]> = [
    [
      "OS",
      <span key="os" className="flex items-center gap-1.5">
        <OsLogo
          os={machine.os}
          className="size-3.5 shrink-0 text-muted-foreground"
        />
        {`${machine.os} ${machine.os_version}`}
      </span>,
    ],
    [
      "Device",
      <span key="device" className="flex items-center gap-1.5">
        <DeviceIcon
          type={machine.device_type}
          className="size-3.5 shrink-0 text-muted-foreground"
        />
        {machine.device_type}
      </span>,
    ],
    ["Public IP", machine.public_ip],
    ["Local IP", machine.local_ip],
    ["MAC", machine.mac_address],
    ["Machine ID", machine.machine_id],
    ["Updated", new Date(machine.updated_at).toLocaleString()],
  ];

  return (
    <div className="px-4 pb-4">
      <Separator className="mb-3" />
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-xs">
        {rows.map(([label, value]) => (
          <div key={label} className="col-span-2 grid grid-cols-subgrid">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="truncate font-mono">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
