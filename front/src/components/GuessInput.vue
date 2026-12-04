<script setup lang="ts">
import { ref } from "vue";
import type { GuessResult } from "../types";

defineProps<{
  disabled: boolean;
  result: GuessResult | null;
}>();

const emit = defineEmits<{
  guess: [text: string];
}>();

const text = ref("");

function submit() {
  if (text.value.trim() === "") {
    return;
  }
  emit("guess", text.value);
  text.value = "";
}
</script>

<template>
  <form class="guess" @submit.prevent="submit">
    <div class="row">
      <input v-model="text" :disabled="disabled" placeholder="Ta proposition..." maxlength="40" />
      <button class="button" type="submit" :disabled="disabled">Deviner</button>
    </div>
    <p v-if="result" class="result" :class="{ ok: result.ok }">
      <template v-if="result.ok">🎉 Bien joué, tu as trouvé !</template>
      <template v-else>❌ {{ result.reason }}</template>
    </p>
  </form>
</template>

<style scoped>
.guess {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.row {
  display: flex;
  gap: 8px;
}

input {
  flex: 1;
  padding: 12px 16px;
  border: 3px solid var(--border);
  border-radius: 999px;
  font-family: inherit;
  font-size: 16px;
  outline: none;
}

input:focus {
  border-color: var(--purple);
}

button:disabled,
input:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.result {
  margin: 0;
  font-weight: 700;
  color: var(--pink);
}

.result.ok {
  color: var(--green);
}
</style>
