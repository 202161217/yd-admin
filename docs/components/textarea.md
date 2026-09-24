<script setup>
import { ref } from 'vue'
import YdTextarea from '../../src/components/base/textarea/textarea.vue'
const text = ref('')
</script>

# Textarea 文本域

多行文本输入。

:::demo
<YdTextarea v-model="text" placeholder="请输入内容" />
:::

## 属性

| 属性名  | 类型     | 默认值 | 说明   |
| ------- | -------- | ------ | ------ |
| v-model | `string` | -      | 绑定值 |
| rows    | `number` | `4`    | 行数   |
