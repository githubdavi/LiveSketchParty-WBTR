<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { useRoute } from "vue-router";
import { socket } from "../socket";
import DrawingCanvas from "../components/DrawingCanvas.vue";
import GameTimer from "../components/GameTimer.vue";
import WordDisplay from "../components/WordDisplay.vue";
import ScoreBoard from "../components/ScoreBoard.vue";
import GuessInput from "../components/GuessInput.vue";
import FinalRanking from "../components/FinalRanking.vue";
import type { GuessResult, Player, Stroke } from "../types";

type PlayersData = { players: Player[] };
type TurnData = { drawerId: number; mask: string; endsAt: number };
type WordData = { word: string };
type DrawData = { stroke: Stroke };
type WrongGuessData = { username: string; text: string };
type CorrectData = { userId: number; username: string; players: Player[] };
type TurnEndData = { word: string; players: Player[] };
type EndData = { ranking: Player[] };
type ImageMessage = { username: string; dataUrl: string };

const WAITING_MESSAGE = "En attente d'au moins 2 joueurs...";

const route = useRoute();
const roomId = Number(route.params.roomId);

const players = ref<Player[]>([]);
const drawerId = ref<number | null>(null);
const mask = ref("");
const word = ref("");
const endsAt = ref(0);
const strokes = ref<Stroke[]>([]);
const foundIds = ref<number[]>([]);
const guessResult = ref<GuessResult | null>(null);
const wrongGuesses = ref<string[]>([]);
const message = ref(WAITING_MESSAGE);
const ranking = ref<Player[]>([]);
const canvas = ref<InstanceType<typeof DrawingCanvas> | null>(null);
const shareResult = ref<GuessResult | null>(null);
const images = ref<ImageMessage[]>([]);

const isDrawer = computed(() => word.value !== "");
const isTurnRunning = computed(() => mask.value !== "");

const canGuess = computed(() => {
  if (!isTurnRunning.value || isDrawer.value) {
    return false;
  }
  if (guessResult.value && guessResult.value.ok) {
    return false;
  }
  return true;
});

function resetTurn() {
  drawerId.value = null;
  mask.value = "";
  word.value = "";
  endsAt.value = 0;
  strokes.value = [];
  foundIds.value = [];
  guessResult.value = null;
  wrongGuesses.value = [];
}

function onPlayers(data: PlayersData) {
  players.value = data.players;
}

function onTurn(data: TurnData) {
  resetTurn();
  drawerId.value = data.drawerId;
  mask.value = data.mask;
  endsAt.value = data.endsAt;
  message.value = "";
  ranking.value = [];
}

function onWord(data: WordData) {
  word.value = data.word;
}

function onDraw(data: DrawData) {
  strokes.value.push(data.stroke);
}

function onClear() {
  strokes.value = [];
}

function onWrongGuess(data: WrongGuessData) {
  wrongGuesses.value.push(`${data.username} : ${data.text}`);
}

function onCorrect(data: CorrectData) {
  foundIds.value.push(data.userId);
  players.value = data.players;
  message.value = `${data.username} a trouvé le mot !`;
}

function onTurnEnd(data: TurnEndData) {
  resetTurn();
  players.value = data.players;
  message.value = `Le mot était : ${data.word}`;
}

function onEnd(data: EndData) {
  ranking.value = data.ranking;
}

function onWaiting() {
  resetTurn();
  ranking.value = [];
  message.value = WAITING_MESSAGE;
}

function onImage(data: ImageMessage) {
  images.value.push(data);
}

function shareDrawing() {
  if (!canvas.value) {
    return;
  }

  const dataUrl = canvas.value.toImage();
  socket.emit("chat:image", { roomId: roomId, dataUrl: dataUrl }, (result: GuessResult) => {
    shareResult.value = result;
  });
}

function sendStroke(stroke: Stroke) {
  strokes.value.push(stroke);
  socket.emit("game:draw", { roomId: roomId, stroke: stroke });
}

function sendClear() {
  strokes.value = [];
  socket.emit("game:clear", { roomId: roomId });
}

function sendGuess(text: string) {
  socket.emit("game:guess", { roomId: roomId, text: text }, (result: GuessResult) => {
    guessResult.value = result;
  });
}

onMounted(() => {
  socket.on("room:players", onPlayers);
  socket.on("game:turn", onTurn);
  socket.on("game:word", onWord);
  socket.on("game:draw", onDraw);
  socket.on("game:clear", onClear);
  socket.on("game:guess", onWrongGuess);
  socket.on("game:correct", onCorrect);
  socket.on("game:turnEnd", onTurnEnd);
  socket.on("game:end", onEnd);
  socket.on("game:waiting", onWaiting);
  socket.on("chat:image", onImage);

  socket.emit("room:join", { roomId: roomId });
});

onUnmounted(() => {
  socket.emit("room:leave", { roomId: roomId });

  socket.off("room:players", onPlayers);
  socket.off("game:turn", onTurn);
  socket.off("game:word", onWord);
  socket.off("game:draw", onDraw);
  socket.off("game:clear", onClear);
  socket.off("game:guess", onWrongGuess);
  socket.off("game:correct", onCorrect);
  socket.off("game:turnEnd", onTurnEnd);
  socket.off("game:end", onEnd);
  socket.off("game:waiting", onWaiting);
  socket.off("chat:image", onImage);
});
</script>

<template>
  <main class="game">
    <header class="card top">
      <template v-if="isTurnRunning">
        <WordDisplay :mask="mask" :word="word" />
        <GameTimer :ends-at="endsAt" />
      </template>
      <h2 v-else>Pause</h2>
    </header>

    <p v-if="message !== ''" class="message">{{ message }}</p>

    <FinalRanking v-if="ranking.length > 0" :ranking="ranking" />

    <div class="layout">
      <section class="card board">
        <DrawingCanvas
          ref="canvas"
          :strokes="strokes"
          :can-draw="isDrawer"
          @stroke="sendStroke"
          @clear="sendClear"
        />
        <div class="share">
          <button class="button" :disabled="strokes.length === 0" @click="shareDrawing">
            📤 Partager le dessin dans le chat
          </button>
          <span v-if="shareResult && !shareResult.ok" class="error">{{ shareResult.reason }}</span>
        </div>
      </section>

      <aside class="side">
        <ScoreBoard :players="players" :drawer-id="drawerId" :found-ids="foundIds" />

        <div class="card">
          <GuessInput :disabled="!canGuess" :result="guessResult" @guess="sendGuess" />
          <ul class="guesses">
            <li v-for="(guess, index) in wrongGuesses" :key="index">{{ guess }}</li>
          </ul>
        </div>

        <div v-if="images.length > 0" class="card">
          <h3>Dessins partagés</h3>
          <div v-for="(image, index) in images" :key="index" class="image">
            <span>{{ image.username }}</span>
            <img :src="image.dataUrl" alt="Dessin partagé" />
          </div>
        </div>
      </aside>
    </div>
  </main>
</template>

<style scoped>
.game {
  max-width: 1200px;
  margin: 0 auto;
  padding: 24px 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
}

.message {
  margin: 0;
  text-align: center;
  font-size: 18px;
  font-weight: 700;
  color: var(--purple);
}

.layout {
  display: grid;
  grid-template-columns: 1fr 320px;
  gap: 16px;
}

.side {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.guesses {
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
  max-height: 200px;
  overflow-y: auto;
  color: var(--muted);
}

.share {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 12px;
}

.share button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.error {
  color: var(--pink);
  font-weight: 700;
}

.image {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 12px;
  color: var(--muted);
}

.image img {
  width: 100%;
  border: 2px solid var(--border);
  border-radius: 8px;
}

@media (max-width: 900px) {
  .layout {
    grid-template-columns: 1fr;
  }
}
</style>
