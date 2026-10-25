# Form Schema Generation Plan

## Goals

- Add schema-based form generation
- Support dynamic form rendering from JSON schema
- Provide composable for form state management

## Implementation

### 1. FormSchema Types (`src/components/form/types.ts` or new file)

```typescript
interface FormSchemaField {
  field: string;
  label?: string;
  component: string;
  componentProps?: Record<string, unknown>;
  rules?: FormRule[];
  show?: boolean | string; // conditional visibility
  disabled?: boolean | string;
  span?: number; // grid span
  slots?: Record<string, string>;
}

interface FormSchema {
  layout?: "horizontal" | "vertical" | "inline";
  labelCol?: { span: number };
  wrapperCol?: { span: number };
  fields: FormSchemaField[];
}
```

### 2. useFormSchema Composable

- `const { formData, validate, resetFields } = useFormSchema(schema: FormSchema)`
- Reactive form state from schema
- Built-in validation
- Grid layout rendering

### 3. YdAutoForm Component

- Accept `schema` prop
- Render form fields based on schema configuration
- Support dynamic field addition/removal

---

## Commit Strategy

1. **feat(form): add FormSchema type definitions**
2. **feat(form): implement useFormSchema composable**
3. **feat(form): implement YdAutoForm component**
