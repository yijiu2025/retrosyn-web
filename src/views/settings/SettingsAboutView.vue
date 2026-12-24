<script setup lang="ts">
const version = '0.1.0';
</script>

<template>
  <section class="page">
    <article class="card stack-sm">
      <div class="row">
        <span
          class="side-nav__mark"
          style="background: var(--accent); color: #fff; width: 40px; height: 40px; border-radius: 12px; display: inline-flex; align-items: center; justify-content: center; font-weight: 600"
        >RS</span>
        <div>
          <div class="t-16 fw-600">
            RetroSyn
          </div>
          <div class="t-12 muted">
            有机合成分析与实验记录
          </div>
        </div>
      </div>
      <div class="row row--wrap">
        <span class="chip">版本 {{ version }}</span>
        <span class="chip">RSIP v1</span>
        <span class="chip">Android com.retrosyn.app</span>
      </div>
    </article>

    <article class="card stack-sm">
      <div class="t-14 fw-600">
        数据与隐私
      </div>
      <div class="t-12 muted">
        所有项目、路线、步骤、实验与笔记默认保存在本机；云端仅保存你手动上传的备份快照。LLM/推理 API Key 由服务端加密保存并只返回掩码。
      </div>
    </article>

    <article class="card stack-sm">
      <div class="t-14 fw-600">
        开源与致谢
      </div>
      <div class="t-12 muted">
        Ketcher · RDKit · RetroChimera · LiquidGlass-Vue · Lucide
      </div>
    </article>
  </section>
</template>
