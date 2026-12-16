import {
  getFirstAllowedInstancePath,
  getRequiredInstancePermission
} from "@/tools/instancePermission";
import { getInstancePermissionList, type UserInstance } from "@/types/user";
import { describe, expect, it } from "vitest";

describe("instance permission helpers", () => {
  it("defaults legacy assignments to full access", () => {
    const instances: UserInstance[] = [
      {
        daemonId: "daemon-1",
        instanceUuid: "instance-1",
        hostIp: "",
        status: 0,
        nickname: "Legacy"
      }
    ];
    expect(getInstancePermissionList(instances, "daemon-1", "instance-1")).toHaveLength(10);
  });

  it("keeps view-only assignments distinct from missing assignments", () => {
    const instances: UserInstance[] = [
      {
        daemonId: "daemon-1",
        instanceUuid: "instance-1",
        hostIp: "",
        status: 0,
        nickname: "View only",
        permissions: []
      }
    ];
    expect(getInstancePermissionList(instances, "daemon-1", "instance-1")).toEqual([]);
    expect(getInstancePermissionList(instances, "daemon-1", "missing")).toEqual([]);
  });

  it("maps workspace routes to the corresponding instance permission", () => {
    expect(getRequiredInstancePermission("/instances/terminal")).toBe("terminal");
    expect(getRequiredInstancePermission("/instances/terminal/files")).toBe("files");
    expect(getRequiredInstancePermission("/instances/terminal/serverConfig/fileEdit")).toBe(
      "config"
    );
    expect(getRequiredInstancePermission("/instances/schedule")).toBe("schedule");
  });

  it("chooses the first allowed workspace tab", () => {
    expect(getFirstAllowedInstancePath(["files", "schedule"])).toBe("/instances/terminal/files");
    expect(getFirstAllowedInstancePath([])).toBe("/customer");
  });
});
