export type OSPlatform = "Windows" | "Linux" | "MacOS";

export type OSPlatformLike = OSPlatform | (string & {});

export type DeviceTypeLike =
  | "Desktop"
  | "Laptop"
  | "Server"
  | "Tablet"
  | "Virtual Machine"
  | (string & {});

export type VictimState = "Online" | "Offline";

export interface Machine {
  id: string;
  machine_id: string;
  os: OSPlatform;
  os_version: string;
  device_type: string;
  hostname: string;
  public_ip: string;
  local_ip: string;
  mac_address: string;
  state: VictimState | null;
  created_at: string;
  updated_at: string;
}
