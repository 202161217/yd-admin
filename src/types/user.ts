/**
 * User Types / 用户模型
 */

/**
 * 用户权限（角色 + 权限点）
 *
 * @remarks router 守卫（`guards/permission.ts`）与 layout 菜单权限过滤
 * （经 `composables/use-menu.ts`）共用同一模型；历史上 router 与 layout
 * 各有一份同形定义，收口于此，两侧经类型转发保持既有导入路径不变。
 */
export interface UserPermissions {
  /** 角色列表 */
  roles?: string[];
  /** 权限列表 */
  permissions?: string[];
}
