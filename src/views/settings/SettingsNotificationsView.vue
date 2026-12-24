<script setup lang="ts">
import { ref } from 'vue';

const KEYS = {
  job: 'retrosyn-notify-job',
  sync: 'retrosyn-notify-sync',
  experiment: 'retrosyn-notify-experiment'
};

const job = ref(localStorage.getItem(KEYS.job) !== '0');
const sync = ref(localStorage.getItem(KEYS.sync) !== '0');
const experiment = ref(localStorage.getItem(KEYS.experiment) !== '0');
const message = ref('');

function save(): void {
  localStorage.setItem(KEYS.job, job.value ? '1' : '0');
  localStorage.setItem(KEYS.sync, sync.value ? '1' : '0');
  localStorage.setItem(KEYS.experiment, experiment.value ? '1' : '0');
  message.value = '通知设置已保存';
}
</script>

<template>
  <section class="page">
    <article class="card stack-sm">
      <label class="row row--between">
        <div>
          <div class="t-14 fw-600">作业完成 / 失败</div>
          <div class="t-12 muted">预测与搜索任务完成时提醒</div>
        </div>
        <input
          v-model="job"
          type="checkbox"
          @change="save"
        >
      </label>
      <label class="row row--between">
        <div>
          <div class="t-14 fw-600">同步完成 / 失败</div>
          <div class="t-12 muted">云端备份上传结果提醒</div>
        </div>
        <input
          v-model="sync"
          type="checkbox"
          @change="save"
        >
      </label>
      <label class="row row--between">
        <div>
          <div class="t-14 fw-600">实验提醒</div>
          <div class="t-12 muted">进行中的实验与时间线提醒</div>
        </div>
        <input
          v-model="experiment"
          type="checkbox"
          @change="save"
        >
      </label>
    </article>
    <div
      v-if="message"
      class="success-text"
    >
      {{ message }}
    </div>
  </section>
</template>
