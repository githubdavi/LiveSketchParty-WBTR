<script setup lang="ts">
import { computed } from "vue";
import type { Player } from "../types";

const props = defineProps<{
  players: Player[];
  drawerId: number | null;
  foundIds: number[];
}>();

const sortedPlayers = computed(() => {
  return props.players.slice().sort((a, b) => b.score - a.score);
});
</script>

<template>
  <div class="card scores">
    <h3>Joueurs</h3>
    <ul>
      <li
        v-for="player in sortedPlayers"
        :key="player.id"
        :class="{ found: foundIds.includes(player.id) }"
      >
        <span class="name">
          <span v-if="player.id === drawerId">✏️</span>
          <span v-if="foundIds.includes(player.id)">✅</span>
          {{ player.username }}
        </span>
        <span class="points">{{ player.score }} pts</span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
ul {
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

li {
  display: flex;
  justify-content: space-between;
  padding: 8px 12px;
  border-radius: 10px;
  background: var(--background);
}

li.found {
  background: #d9f7f0;
}

.name {
  font-weight: 700;
}

.points {
  color: var(--muted);
}
</style>
