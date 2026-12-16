export const INSTANCE_PERMISSIONS = [
  "start",
  "stop",
  "restart",
  "kill",
  "update",
  "terminal",
  "files",
  "config",
  "schedule",
  "mods"
] as const;

export type InstancePermission = (typeof INSTANCE_PERMISSIONS)[number];

export const INSTANCE_PERMISSION_ALL: InstancePermission[] = [...INSTANCE_PERMISSIONS];

export function normalizeInstancePermissions(
  value: unknown,
  fallback: InstancePermission[] = INSTANCE_PERMISSION_ALL
): InstancePermission[] {
  if (value == null) return [...fallback];
  if (!Array.isArray(value)) return [];
  const requested = new Set(value.filter((permission) => typeof permission === "string"));
  return INSTANCE_PERMISSIONS.filter((permission) => requested.has(permission));
}

export function getInstancePermissionList(
  instances: UserInstance[] | undefined,
  daemonId: string,
  instanceUuid: string
) {
  const assignment = instances?.find(
    (instance) => instance.daemonId === daemonId && instance.instanceUuid === instanceUuid
  );
  if (!assignment) return [];
  return normalizeInstancePermissions(assignment.permissions);
}

export interface UserInstance {
  instanceUuid: string;
  daemonId: string;
  hostIp: string;
  remarks?: string;
  status: number;
  nickname: string;
  ie?: string;
  oe?: string;
  endTime?: number;
  lastDatetime?: number;
  stopCommand?: string;
  processType?: string;
  docker?: Record<string, any>;
  info?: Record<string, any>;
  permissions?: InstancePermission[];
}

export interface BaseUserInfo {
  uuid: string;
  userName: string;
  loginTime: string;
  registerTime: string;
  instances: UserInstance[];
  permission: number;
  apiKey: string;
  isInit: boolean;
  secret: string;
  open2FA: boolean;
  ssoSub: string;
  ssoBound: boolean;
}

export interface EditUserInfo extends BaseUserInfo {
  passWord?: string;
}

export interface LoginUserInfo extends BaseUserInfo {
  token: string;
}
