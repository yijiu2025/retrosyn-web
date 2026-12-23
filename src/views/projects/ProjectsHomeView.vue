<script setup lang="ts">
// 项目首页骨架：后续按 docs/retrosyn/06-ui-pages-and-buttons.md 实现项目列表与新建入口
</script>

<template>
  <section class="page">
    <header class="page__header">
      <h1>项目</h1>
    </header>
    <div class="page__empty">暂无项目</div>
  </section>
</template>

<style scoped>
.page__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--rs-space-2);
}

.page__header h1 {
  margin: 0;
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
