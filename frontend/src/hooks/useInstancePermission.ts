import { useAppStateStore } from "@/stores/useAppStateStore";
import {
  getInstancePermissionList,
  INSTANCE_PERMISSION_ALL,
  type InstancePermission,
  type UserInstance
} from "@/types/user";

export function useInstancePermission() {
  const { state, isAdmin } = useAppStateStore();

  const getPermissions = (daemonId?: string, instanceId?: string): InstancePermission[] => {
    if (isAdmin.value) return [...INSTANCE_PERMISSION_ALL];
    if (!daemonId || !instanceId) return [];
    return getInstancePermissionList(
      state.userInfo?.instances as UserInstance[] | undefined,
      daemonId,
      instanceId
    );
  };

  const hasPermission = (permission: InstancePermission, daemonId?: string, instanceId?: string) =>
    getPermissions(daemonId, instanceId).includes(permission);

  return { getPermissions, hasPermission };
}
