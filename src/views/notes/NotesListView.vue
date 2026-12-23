<script setup lang="ts">
// 笔记列表骨架
</script>

<template>
  <section class="page">
    <header class="page__header">
      <h1>笔记</h1>
    </header>
    <div class="page__empty">暂无笔记</div>
  </section>
</template>

<style scoped>
.page__header h1 {
  margin: 0 0 var(--rs-space-2);
  font-size: var(--rs-font-heading);
  font-weight: 500;
}

.page__empty {
  padding: var(--rs-space-3);
  border: 1px solid var(--rs-border);
  border-radius: var(--rs-radius);
  color: var(--rs-muted);
  text-align: center;
}
</style>
