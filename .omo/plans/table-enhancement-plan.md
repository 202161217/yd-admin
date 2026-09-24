# YdTable Enhancement Work Plan

## 1. Server-Side Pagination Virtual Scroll

### Goals

- Add `serverPagination` prop - enables server mode where API returns total count
- Add `remote` prop - controls whether to fetch data remotely
- Emit `server-page-change` with pagination params

### Implementation

- Add props: `serverPagination: boolean`, `remote: boolean`, `total: number`
- Replace client-side `sortedData` with remote data when `serverPagination` is true
- Update computed `total` to use prop when provided
- Emit new event: `server-page-change` with `{ page, pageSize, sortFields }`

## 2. Column Resize

### Goals

- Make table columns resizable via drag handle

### Implementation

- Add prop: `columnResizable: boolean`
- Add resize handle to each column header
- Track column widths in reactive state
- Emit `column-resize` event with `{ key, width }`

## 3. Multi-Column Sort

### Goals

- Support multiple columns sorting simultaneously

### Implementation

- Change `sortKey`/`sortOrder` to `sortFields: Record<string, 'asc' | 'desc'>`
- Update emit to `sort-change` event with sort fields object
- Add sort priority indicator (numbers) in UI

---

## Commit Strategy

1. **feat(table): add server-side pagination virtual scroll support**
2. **feat(table): add column resize functionality**
3. **feat(table): add multi-column sort support**
