/**
 * Guards Index - 守卫入口
 * 统一导出所有守卫
 */

export { createAuthGuard, defaultAuthGuardOptions } from "./auth";
export type { AuthChecker } from "./auth";
export { createPermissionGuard, createRoleGuard } from "./permission";
export type { PermissionChecker, RoleChecker } from "./permission";
