<script setup lang="ts">
defineProps<{
  mask: string;
  word: string;
}>();
</script>

<template>
  <div class="word">
    <template v-if="word !== ''">
      <span class="label">Ton mot à dessiner</span>
      <span class="letters">{{ word }}</span>
    </template>
    <template v-else>
      <span class="label">Devine le mot ({{ mask.length }} lettres)</span>
      <span class="letters">{{ mask.split("").join(" ") }}</span>
    </template>
  </div>
</template>

<style scoped>
.word {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.label {
  font-size: 14px;
  color: var(--muted);
}

.letters {
  font-family: "Fredoka", sans-serif;
  font-size: 30px;
  letter-spacing: 4px;
  text-transform: uppercase;
}
</style>
