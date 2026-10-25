# CSS Variables Migration Plan

## Hardcoded Colors Found

### Button Component (lines 183-185)

- `#ef4444` - Error color (should be `var(--yd-color-error-500)`)
- `#22c55e` - Success color (should be `var(--yd-color-success-500)`)
- `#f59e0b` - Warning color (should be `var(--yd-color-warning-500)`)

### Other Base Components to Audit

- Input components
- Select components
- Modal/Drawer
- Form components

### Strategy

1. First, audit all components for hardcoded hex colors (excluding utilities)
2. Create mapping table
3. For each component, replace with CSS variable

---

## Commit Strategy

1. **refactor(button): replace hardcoded colors with CSS variables**
2. **refactor(components): replace hardcoded colors with CSS variables** (one per component group)
