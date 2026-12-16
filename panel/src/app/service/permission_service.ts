import userSystem from "./user_service";
import {
  INSTANCE_PERMISSION_ALL,
  InstancePermission,
  sanitizeInstancePermissions,
  User
} from "../entity/user";

function findInstanceAssignment(user: User, daemonId: string, instanceUuid: string) {
  if (!user?.instances) return undefined;
  return user.instances.find(
    (instance) => instance.daemonId === daemonId && instance.instanceUuid === instanceUuid
  );
}

export function isHaveInstance(user: User, daemonId: string, instanceUuid: string) {
  if (isTopPermission(user)) return true;
  return Boolean(findInstanceAssignment(user, daemonId, instanceUuid));
}

export function getInstancePermissions(
  user: User,
  daemonId: string,
  instanceUuid: string
): InstancePermission[] {
  if (isTopPermission(user)) return [...INSTANCE_PERMISSION_ALL];
  const assignment = findInstanceAssignment(user, daemonId, instanceUuid);
  if (!assignment) return [];
  if (assignment.permissions == null) return [...INSTANCE_PERMISSION_ALL];
  return sanitizeInstancePermissions(assignment.permissions) ?? [];
}

export function hasInstancePermission(
  user: User,
  daemonId: string,
  instanceUuid: string,
  permission: InstancePermission
) {
  return getInstancePermissions(user, daemonId, instanceUuid).includes(permission);
}

export function isTopPermission(user: User) {
  if (!user) return false;
  return user.permission >= 10;
}

export function isTopPermissionByUuid(uuid: string) {
  const user = userSystem.getInstance(uuid);
  if (!user) return false;
  return isTopPermission(user);
}

export function isHaveInstanceByUuid(uuid: string, daemonId: string, instanceUuid: string) {
  const user = userSystem.getInstance(uuid);
  if (!user) return false;
  return isHaveInstance(user, daemonId, instanceUuid);
}

export function hasInstancePermissionByUuid(
  uuid: string,
  daemonId: string,
  instanceUuid: string,
  permission: InstancePermission
) {
  const user = userSystem.getInstance(uuid);
  if (!user) return false;
  return hasInstancePermission(user, daemonId, instanceUuid, permission);
}

export function getUserByUserName(userName: string) {
  return userSystem.getUserByUserName(userName);
}
