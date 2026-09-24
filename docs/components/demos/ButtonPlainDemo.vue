<script setup>
import YdButton from "../../../src/components/base/button/button.vue";
</script>

<template>
  <div style="display: flex; gap: 8px; flex-wrap: wrap">
    <YdButton plain>朴素按钮</YdButton>
    <YdButton variant="primary" plain>主要朴素</YdButton>
    <YdButton variant="success" plain>成功朴素</YdButton>
  </div>
</template>
