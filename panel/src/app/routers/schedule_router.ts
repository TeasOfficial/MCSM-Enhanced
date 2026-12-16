import Router from "@koa/router";
import { FILENAME_BLACKLIST } from "../const";
import { InstancePermission, ROLE } from "../entity/user";
import { $t } from "../i18n";
import permission from "../middleware/permission";
import validator from "../middleware/validator";
import { getInstanceNameSafely } from "../service/instance_name_service";
import { getOperationLoggerOperator, operationLogger } from "../service/operation_logger";
import { getUserUuid } from "../service/passport_service";
import { hasInstancePermissionByUuid, isHaveInstanceByUuid } from "../service/permission_service";
import RemoteRequest from "../service/remote_command";
import RemoteServiceSubsystem from "../service/remote_service";
const router = new Router({ prefix: "/protected_schedule" });

// Routing permission verification middleware
router.use(async (ctx, next) => {
  const instanceUuid = String(ctx.query.uuid);
  const daemonId = String(ctx.query.daemonId);
  const userUuid = getUserUuid(ctx);
  if (!isHaveInstanceByUuid(userUuid, daemonId, instanceUuid)) {
    ctx.status = 403;
    ctx.body = $t("TXT_CODE_permission.forbiddenInstance");
    return;
  }
  if (!hasInstancePermissionByUuid(userUuid, daemonId, instanceUuid, "schedule")) {
    ctx.status = 403;
    ctx.body = $t("TXT_CODE_permission.forbiddenInstanceAction");
    return;
  }
  await next();
});

// [Low-level Permission]
// Get the list of scheduled tasks
router.get(
  "/",
  permission({ level: ROLE.USER }),
  validator({ query: { daemonId: String, uuid: String } }),
  async (ctx) => {
    try {
      const daemonId = String(ctx.query.daemonId);
      const instanceUuid = String(ctx.query.uuid);
      const list = await new RemoteRequest(RemoteServiceSubsystem.getInstance(daemonId)).request(
        "schedule/list",
        {
          instanceUuid
        }
      );
      ctx.body = list;
    } catch (err) {
      ctx.body = err;
    }
  }
);

// [Low-level Permission]
// create a scheduled task
router.post(
  "/",
  permission({ level: ROLE.USER }),
  validator({
    query: { daemonId: String, uuid: String },
    body: { name: String, count: Number, time: String, actions: Array, type: Number }
  }),
  async (ctx) => {
    try {
      const daemonId = String(ctx.query.daemonId);
      const instanceUuid = String(ctx.query.uuid);
      const task = ctx.request.body;

      // Scheduled task name needs file name format check
      const name = String(task.name);
      const userUuid = getUserUuid(ctx);
      FILENAME_BLACKLIST.forEach((ch) => {
        if (name.includes(ch)) throw new Error($t("TXT_CODE_router.schedule.invalidName"));
      });

      const actionPermissions: Record<string, InstancePermission | undefined> = {
        delay: undefined,
        command: "terminal",
        stop: "stop",
        start: "start",
        restart: "restart",
        kill: "kill"
      };
      for (const action of task.actions as Array<{ type?: unknown }>) {
        const actionType = String(action?.type || "");
        if (!(actionType in actionPermissions)) {
          ctx.status = 400;
          ctx.body = new Error($t("TXT_CODE_router.schedule.invalidName"));
          return;
        }
        const requiredPermission = actionPermissions[actionType];
        if (
          requiredPermission &&
          !hasInstancePermissionByUuid(userUuid, daemonId, instanceUuid, requiredPermission)
        ) {
          ctx.status = 403;
          ctx.body = $t("TXT_CODE_permission.forbiddenInstanceAction");
          return;
        }
      }

      operationLogger.log("instance_task_create", {
        ...getOperationLoggerOperator(ctx),
        instance_id: instanceUuid,
        daemon_id: daemonId,
        instance_name: await getInstanceNameSafely(daemonId, instanceUuid),
        task_name: name
      });

      ctx.body = await new RemoteRequest(RemoteServiceSubsystem.getInstance(daemonId)).request(
        "schedule/register",
        {
          instanceUuid,
          name,
          count: Number(task.count),
          time: String(task.time),
          actions: task.actions,
          type: Number(task.type)
        }
      );
    } catch (err) {
      ctx.body = err;
    }
  }
);

// [Low-level Permission]
// delete scheduled task
router.delete(
  "/",
  permission({ level: ROLE.USER }),
  validator({ query: { daemonId: String, uuid: String } }),
  async (ctx) => {
    try {
      const daemonId = String(ctx.query.daemonId);
      const instanceUuid = String(ctx.query.uuid);
      const name = String(ctx.query.task_name);

      operationLogger.log("instance_task_delete", {
        ...getOperationLoggerOperator(ctx),
        instance_id: instanceUuid,
        daemon_id: daemonId,
        instance_name: await getInstanceNameSafely(daemonId, instanceUuid),
        task_name: name
      });

      ctx.body = await new RemoteRequest(RemoteServiceSubsystem.getInstance(daemonId)).request(
        "schedule/delete",
        {
          instanceUuid,
          name
        }
      );
    } catch (err) {
      ctx.body = err;
    }
  }
);

export default router;
