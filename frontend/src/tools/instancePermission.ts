import {
  getInstancePermissionList,
  type InstancePermission,
  type UserInstance
} from "@/types/user";

const INSTANCE_ROUTE_PERMISSIONS: Array<[string, InstancePermission]> = [
  ["/instances/terminal/serverConfig/fileEdit", "config"],
  ["/instances/terminal/serverConfig", "config"],
  ["/instances/terminal/files", "files"],
  ["/instances/terminal/mods", "mods"],
  ["/instances/terminal", "terminal"],
  ["/instances/schedule", "schedule"]
];

const FALLBACK_ROUTES: Array<[InstancePermission, string]> = [
  ["terminal", "/instances/terminal"],
  ["files", "/instances/terminal/files"],
  ["config", "/instances/terminal/serverConfig"],
  ["schedule", "/instances/schedule"],
  ["mods", "/instances/terminal/mods"]
];

export function getRequiredInstancePermission(path: string): InstancePermission | undefined {
  return INSTANCE_ROUTE_PERMISSIONS.find(([route]) => route === path)?.[1];
}

export function getInstancePermissionsForTarget(
  instances: UserInstance[] | undefined,
  daemonId: string,
  instanceId: string
) {
  return getInstancePermissionList(instances, daemonId, instanceId);
}

export function getFirstAllowedInstancePath(permissions: InstancePermission[]): string {
  return (
    FALLBACK_ROUTES.find(([permission]) => permissions.includes(permission))?.[1] ?? "/customer"
  );
}
