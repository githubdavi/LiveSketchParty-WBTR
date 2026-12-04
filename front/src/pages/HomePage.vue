<script setup lang="ts">
import { ref } from "vue";
import DrawingCanvas from "../components/DrawingCanvas.vue";
import type { Stroke } from "../types";

const strokes = ref<Stroke[]>([]);

function addStroke(stroke: Stroke) {
  strokes.value.push(stroke);
}

function clearStrokes() {
  strokes.value = [];
}
</script>

<template>
  <main class="home">
    <header class="hero">
      <h1>
        <span class="live">Live</span><span class="sketch">Sketch</span>
        <span class="party">Party</span>
      </h1>
      <p class="tagline">Dessine, devine, en direct.</p>
    </header>

    <section class="steps">
      <div class="card step">
        <span class="emoji">✏️</span>
        <h3>Dessine</h3>
        <p>À ton tour, un mot secret s'affiche. Fais-le deviner sans écrire de lettres.</p>
      </div>
      <div class="card step">
        <span class="emoji">💬</span>
        <h3>Devine</h3>
        <p>Regarde le dessin apparaître en direct et tape ta proposition.</p>
      </div>
      <div class="card step">
        <span class="emoji">🏆</span>
        <h3>Gagne</h3>
        <p>Plus tu trouves vite, plus tu marques de points.</p>
      </div>
    </section>

    <section class="card practice">
      <h2>Échauffe-toi</h2>
      <p class="hint">Teste le pinceau avant de rejoindre une partie.</p>
      <DrawingCanvas :strokes="strokes" :can-draw="true" @stroke="addStroke" @clear="clearStrokes" />
    </section>
  </main>
</template>

<style scoped>
.home {
  max-width: 900px;
  margin: 0 auto;
  padding: 40px 16px;
  display: flex;
  flex-direction: column;
  gap: 32px;
}

.hero {
  text-align: center;
}

.hero h1 {
  font-size: 56px;
  line-height: 1.1;
}

.live {
  color: var(--purple);
}

.sketch {
  color: var(--pink);
}

.party {
  display: inline-block;
  margin-left: 8px;
  padding: 0 14px;
  border-radius: 12px;
  color: var(--ink);
  background: var(--yellow);
  transform: rotate(-4deg);
}

.tagline {
  margin-top: 12px;
  font-size: 20px;
  color: var(--muted);
}

.steps {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}

.step {
  text-align: center;
}

.step p {
  margin-bottom: 0;
  color: var(--muted);
}

.emoji {
  font-size: 36px;
}

.practice {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.hint {
  margin: 0;
  color: var(--muted);
}

@media (max-width: 700px) {
  .hero h1 {
    font-size: 40px;
  }

  .steps {
    grid-template-columns: 1fr;
  }
}
</style>
