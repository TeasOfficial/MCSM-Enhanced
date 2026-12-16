import {
  INSTANCE_PERMISSION_ALL,
  ROLE,
  sanitizeInstancePermissions,
  User
} from "../../entity/user";
import {
  getInstancePermissions,
  hasInstancePermission,
  isHaveInstance
} from "../permission_service";
import { describe, expect, it } from "vitest";

function userWithPermissions(permissions?: string[]) {
  const user = new User();
  user.permission = ROLE.USER;
  user.instances = [
    {
      daemonId: "daemon-1",
      instanceUuid: "instance-1",
      permissions: permissions as any
    }
  ];
  return user;
}

describe("instance permission service", () => {
  it("treats legacy assignments without permissions as full access", () => {
    const user = userWithPermissions();
    delete user.instances[0].permissions;

    expect(isHaveInstance(user, "daemon-1", "instance-1")).toBe(true);
    expect(getInstancePermissions(user, "daemon-1", "instance-1")).toEqual(INSTANCE_PERMISSION_ALL);
  });

  it("enforces the selected per-instance operations", () => {
    const user = userWithPermissions(["restart", "files"]);

    expect(hasInstancePermission(user, "daemon-1", "instance-1", "restart")).toBe(true);
    expect(hasInstancePermission(user, "daemon-1", "instance-1", "files")).toBe(true);
    expect(hasInstancePermission(user, "daemon-1", "instance-1", "stop")).toBe(false);
    expect(hasInstancePermission(user, "daemon-1", "instance-1", "terminal")).toBe(false);
  });

  it("keeps view-only assignments visible but non-operational", () => {
    const user = userWithPermissions([]);

    expect(isHaveInstance(user, "daemon-1", "instance-1")).toBe(true);
    expect(getInstancePermissions(user, "daemon-1", "instance-1")).toEqual([]);
    expect(hasInstancePermission(user, "daemon-1", "instance-1", "start")).toBe(false);
  });

  it("always grants administrators full instance access", () => {
    const user = new User();
    user.permission = ROLE.ADMIN;

    expect(hasInstancePermission(user, "unknown-daemon", "unknown-instance", "files")).toBe(true);
    expect(getInstancePermissions(user, "unknown-daemon", "unknown-instance")).toEqual(
      INSTANCE_PERMISSION_ALL
    );
  });

  it("rejects malformed or unknown permission values", () => {
    expect(sanitizeInstancePermissions(["restart", "unknown"])).toBeNull();
    expect(sanitizeInstancePermissions([1])).toBeNull();
    expect(sanitizeInstancePermissions("restart")).toBeNull();
    expect(sanitizeInstancePermissions(["files", "restart", "files"])).toEqual([
      "restart",
      "files"
    ]);
  });
});
