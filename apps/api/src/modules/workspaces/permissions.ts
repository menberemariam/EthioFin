import { MembershipRole } from "@prisma/client";

export type WorkspacePermission =
  | "workspace.read"
  | "workspace.update"
  | "members.read"
  | "members.manage"
  | "financial.read"
  | "financial.write"
  | "reports.read";

export const ROLE_PERMISSIONS: Record<
  MembershipRole,
  readonly WorkspacePermission[]
> = {
  OWNER: [
    "workspace.read",
    "workspace.update",
    "members.read",
    "members.manage",
    "financial.read",
    "financial.write",
    "reports.read",
  ],
  MANAGER: [
    "workspace.read",
    "workspace.update",
    "members.read",
    "financial.read",
    "financial.write",
    "reports.read",
  ],
  CASHIER: ["workspace.read", "financial.read", "financial.write"],
  ACCOUNTANT: [
    "workspace.read",
    "members.read",
    "financial.read",
    "financial.write",
    "reports.read",
  ],
  VIEWER: ["workspace.read", "members.read", "financial.read", "reports.read"],
};

export function roleCan(
  role: MembershipRole,
  permission: WorkspacePermission,
): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}
