import {
  Box,
  HelpCircle,
  Laptop,
  Monitor,
  Server,
  Tablet,
} from "lucide-react";
import { SiApple, SiLinux } from "@icons-pack/react-simple-icons";
import type { ComponentType, SVGProps } from "react";
import type { DeviceTypeLike, OSPlatformLike } from "@/types/machine";

type LogoProps = {
  className?: string;
  color?: string;
  title?: string;
};

function WindowsLogo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path d="M0 3.449L9.75 2.1v9.451H0zm10.949-1.2L24 0v11.4H10.949zM0 12.6h9.75v9.451L0 20.699zM10.949 12.6H24V24l-13.051-1.85z" />
    </svg>
  );
}

const OS_LOGO: Record<OSPlatformLike, ComponentType<LogoProps>> = {
  Windows: WindowsLogo,
  Linux: SiLinux,
  MacOS: SiApple,
};

export function OsLogo({
  os,
  className,
}: {
  os: string;
  className?: string;
}) {
  const Logo = OS_LOGO[os as OSPlatformLike] ?? HelpCircle;
  return (
    <Logo
      className={className}
      color="currentColor"
      title={`${os} machine`}
    />
  );
}

const DEVICE_ICON: Record<DeviceTypeLike, typeof Monitor> = {
  Desktop: Monitor,
  Laptop: Laptop,
  Server: Server,
  Tablet: Tablet,
  "Virtual Machine": Box,
};

export function DeviceIcon({
  type,
  className,
}: {
  type: string;
  className?: string;
}) {
  const Icon = DEVICE_ICON[type as DeviceTypeLike] ?? HelpCircle;
  return <Icon className={className} aria-hidden />;
}
