# yd-admin Optimization - Draft Notes

## Status: awaiting-approval

## Approach

- 25 issues across P0-P3 priorities
- 5 execution waves with parallel opportunities
- Wave 1: CSS Foundation (3 tasks)
- Wave 2: Component Fixes (6 tasks)
- Wave 3: API Additions (5 tasks)
- Wave 4: Improvements (5 tasks)
- Wave 5: Package Structure (4 tasks)
- Final: Review (4 tasks)

## Key Decisions

1. **CSS Token Integration**: Modify vite.config.ts to include token files in build output
2. **Table currentPage**: Accept optional parameter in useTableDataPipeline composable
3. **Dark Theme Fix**: Use currentColor for SVG icons, audit menu styles
4. **Prop Pass-through**: Add userInfoMapping to YdLayout props
5. **Tab Type**: Add tabType prop to YdLayoutHeader

## Files to Modify

- `vite.config.ts` - Build configuration
- `package.json` - sideEffects cleanup
- `src/composables/use-table-data-pipeline.ts` - currentPage support
- `src/components/data-display/table/table.vue` - currentPage prop
- `src/components/navigation/menu/use-menu-renderer.ts` - Icon visibility
- `src/components/layout/layout/layout.vue` - Props pass-through
- `src/components/layout/layout/layout-header.vue` - tabType prop
- `src/components/layout/layout/layout-sidebar.vue` - CSS fixes
- `src/components/feedback/drawer/drawer.vue` - Body padding
- `src/components/base/login/login.vue` - Captcha event
- `src/components/layout/split/split.vue` - Overflow prop
- `src/styles/tokens/themes.css` - Background image variable

## Risks

- CSS changes affect all components
- Theme changes need visual verification
- Table API change needs backward compatibility testing

## Estimated Effort

- Wave 1: 30 minutes
- Wave 2: 45 minutes
- Wave 3: 30 minutes
- Wave 4: 60 minutes
- Wave 5: 45 minutes
- Final: 30 minutes
- **Total: ~4 hours**

## Approval Required

Please review the plan and confirm:

1. Scope is correct (25 issues)
2. Priority ordering is acceptable
3. No missing issues
4. Ready to proceed with implementation

Once approved, execution will begin with Wave 1 tasks in parallel.
