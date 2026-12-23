<script setup lang="ts">
import BackHeader from '@/components/BackHeader.vue';
</script>

<template>
  <section class="page">
    <BackHeader
      title="消息"
      :to="{ name: 'projects' }"
    />
    <div class="glass-card stack">
      <p
        class="caption"
        style="margin: 0"
      >
        作业完成、同步、分享与配额通知会显示在这里；当前应用处于本地优先模式，暂无消息。
      </p>
    </div>
  </section>
</template>
