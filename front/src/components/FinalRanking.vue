<script setup lang="ts">
import type { Player } from "../types";

defineProps<{
  ranking: Player[];
}>();

const MEDALS = ["🥇", "🥈", "🥉"];

function getMedal(index: number): string {
  if (index < MEDALS.length) {
    return MEDALS[index];
  }
  return `${index + 1}.`;
}
</script>

<template>
  <div class="card ranking">
    <h2>🏆 Fin de la partie</h2>
    <ol>
      <li v-for="(player, index) in ranking" :key="player.id" :class="{ winner: index === 0 }">
        <span>{{ getMedal(index) }} {{ player.username }}</span>
        <span>{{ player.score }} pts</span>
      </li>
    </ol>
    <p class="next">Une nouvelle partie va commencer...</p>
  </div>
</template>

<style scoped>
.ranking {
  text-align: center;
}

ol {
  margin: 16px 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

li {
  display: flex;
  justify-content: space-between;
  padding: 10px 16px;
  border-radius: 12px;
  font-weight: 700;
  background: var(--background);
}

li.winner {
  font-size: 20px;
  background: var(--yellow);
}

.next {
  margin: 0;
  color: var(--muted);
}
</style>
