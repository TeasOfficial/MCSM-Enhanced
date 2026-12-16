import { IUser } from "./entity_interface";

export enum UserPassWordType {
  md5 = 0,
  bcrypt = 1
}

export interface IUserApp {
  instanceUuid: string;
  daemonId: string;
  instanceInfo?: any;
  permissions?: InstancePermission[];
}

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

export function sanitizeInstancePermissions(value: unknown): InstancePermission[] | null {
  if (!Array.isArray(value)) return null;
  const requested = new Set<string>();
  for (const permission of value) {
    if (typeof permission !== "string") return null;
    if (!INSTANCE_PERMISSIONS.includes(permission as InstancePermission)) return null;
    requested.add(permission);
  }
  return INSTANCE_PERMISSIONS.filter((permission) => requested.has(permission));
}

export class User implements IUser {
  uuid: string = "";
  userName: string = "";
  passWord: string = "";
  passWordType: number = UserPassWordType.bcrypt;
  salt: string = "";
  permission: number = 0;
  registerTime: string = "";
  loginTime: string = "";
  instances: Array<IUserApp> = [];
  apiKey: string = "";
  isInit: boolean = false;
  secret = "";
  open2FA = false;
  ssoSub = "";
  ssoBound = false;
}

export enum ROLE {
  ADMIN = 10,
  USER = 1,
  GUEST = 0,
  BAN = -1
}
