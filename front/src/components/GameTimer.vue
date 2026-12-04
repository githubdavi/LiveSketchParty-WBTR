<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from "vue";

const props = defineProps<{
  endsAt: number;
}>();

const secondsLeft = ref(0);
let timer = 0;

function update() {
  const remaining = Math.round((props.endsAt - Date.now()) / 1000);
  if (remaining < 0) {
    secondsLeft.value = 0;
  } else {
    secondsLeft.value = remaining;
  }
}

watch(() => props.endsAt, update);

onMounted(() => {
  update();
  timer = window.setInterval(update, 1000);
});

onUnmounted(() => {
  window.clearInterval(timer);
});
</script>

<template>
  <div class="timer" :class="{ hurry: secondsLeft <= 10 }">⏱️ {{ secondsLeft }}</div>
</template>

<style scoped>
.timer {
  display: inline-block;
  min-width: 90px;
  padding: 8px 16px;
  border-radius: 999px;
  font-family: "Fredoka", sans-serif;
  font-size: 24px;
  text-align: center;
  color: #fff;
  background: var(--purple);
}

.timer.hurry {
  background: var(--pink);
}
</style>
