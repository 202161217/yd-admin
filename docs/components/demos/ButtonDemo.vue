<script setup>
import YdButton from "../../../src/components/base/button/button.vue";
</script>

<template>
  <div style="display: flex; gap: 8px; flex-wrap: wrap; align-items: center">
    <YdButton>默认按钮</YdButton>
    <YdButton variant="primary">主要按钮</YdButton>
    <YdButton variant="success">成功按钮</YdButton>
    <YdButton variant="warning">警告按钮</YdButton>
    <YdButton variant="error">错误按钮</YdButton>
  </div>
</template>
