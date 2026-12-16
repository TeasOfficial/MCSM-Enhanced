import Koa from "koa";
import { InstancePermission } from "../entity/user";
import { $t } from "../i18n";
import { getUserUuid } from "../service/passport_service";
import { hasInstancePermissionByUuid } from "../service/permission_service";

type InstanceTarget = {
  daemonId: string;
  instanceUuid: string;
};

function collectTargets(ctx: Koa.ParameterizedContext): InstanceTarget[] {
  const targets: InstanceTarget[] = [];
  const queryDaemonId = String(ctx.query.daemonId || "");
  const queryInstanceUuid = String(ctx.query.uuid || ctx.query.instanceId || "");
  const bodyDaemonId = String(ctx.request.body?.daemonId || "");
  const bodyInstanceUuid = String(ctx.request.body?.uuid || ctx.request.body?.instanceId || "");

  if (queryDaemonId && queryInstanceUuid) {
    targets.push({ daemonId: queryDaemonId, instanceUuid: queryInstanceUuid });
  }
  if (bodyDaemonId && bodyInstanceUuid) {
    targets.push({ daemonId: bodyDaemonId, instanceUuid: bodyInstanceUuid });
  }
  return targets;
}

export default (permission: InstancePermission) => {
  return async (ctx: Koa.ParameterizedContext, next: () => Promise<void>) => {
    const userUuid = getUserUuid(ctx);
    const targets = collectTargets(ctx);
    if (
      targets.length === 0 ||
      !targets.every(({ daemonId, instanceUuid }) =>
        hasInstancePermissionByUuid(userUuid, daemonId, instanceUuid, permission)
      )
    ) {
      ctx.status = 403;
      ctx.body = $t("TXT_CODE_permission.forbiddenInstanceAction");
      return;
    }
    await next();
  };
};
