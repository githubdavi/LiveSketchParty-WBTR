
<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch } from "vue";
import { socket, socketConnected } from "../services/socket";
import type { User, Message } from "../types/index";

type Ack = {
  ok: boolean;
  reason?: string;
};

const props = defineProps<{
  roomId: string;
}>();

const roomId = computed(() => Number(props.roomId));

const players = ref<User[]>([]);
const messages = ref<Message[]>([]);
const content = ref("");
const error = ref("");
const joined = ref(false);
const sending = ref(false);

let lastMessageId: number | undefined;
let blocked = false;
let joinAttempt = 0;

function joinRoom() {
  if (
    !socket.connected ||
    blocked ||
    !Number.isInteger(roomId.value) ||
    roomId.value <= 0
  ) {
    return;
  }

  joined.value = false;

  const attempt = ++joinAttempt;

  socket.timeout(5000).emit("room:join", {
    roomId: roomId.value,
    lastMessageId,
  }, (err: Error | null, response?: Ack) => {
    if (attempt !== joinAttempt) return;

    if (err || !response) {
      error.value = "Le serveur ne répond pas";
      return;
    }

    if (!response.ok) {
      error.value = response.reason || "Impossible de rejoindre le salon";
      return;
    }

    joined.value = true;
    error.value = "";

    if (lastMessageId === undefined) {
      lastMessageId = 0;
    }
  });
}

function leaveRoom(id: number) {
  if (socket.connected) {
    socket.emit("room:leave", { roomId: id });
  }

  joinAttempt++;
  joined.value = false;
}

function handlePlayers(data: {
  roomId: number;
  players: User[];
}) {
  if (data.roomId === roomId.value && !blocked) {
    players.value = data.players;
  }
}

function handleMessage(message: Message) {
  if (message.roomId !== roomId.value || blocked) {
    return;
  }

  if (messages.value.some((item) => item.id === message.id)) {
    return;
  }

  messages.value.push(message);
  messages.value.sort((a, b) => a.id - b.id);

  lastMessageId = Math.max(lastMessageId ?? 0, message.id);
}

function handleDisconnect() {
  joinAttempt++;
  joined.value = false;
  sending.value = false;
  players.value = [];
}

function handleKicked(data: { roomId: number }) {
  if (data.roomId !== roomId.value) return;

  blocked = true;
  joinAttempt++;
  joined.value = false;
  sending.value = false;
  players.value = [];
  error.value = "Tu as été exclu de ce salon";
}

function sendMessage() {
  const text = content.value.trim();

  if (
    !socket.connected ||
    !joined.value ||
    !text ||
    sending.value
  ) {
    return;
  }

  sending.value = true;

  const attempt = joinAttempt;

  socket.timeout(5000).emit("chat:send", {
    roomId: roomId.value,
    content: text,
  }, (err: Error | null, response?: Ack) => {
    if (attempt !== joinAttempt) return;

    sending.value = false;

    if (err || !response) {
      error.value = "Le serveur ne répond pas";
      return;
    }

    if (!response.ok) {
      error.value = response.reason || "Message refusé";
      return;
    }

    if (content.value.trim() === text) {
      content.value = "";
    }

    error.value = "";
  });
}

function formatTime(date: string) {
  return new Date(date).toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

onMounted(() => {
  socket.on("connect", joinRoom);
  socket.on("disconnect", handleDisconnect);
  socket.on("room:players", handlePlayers);
  socket.on("chat:message", handleMessage);
  socket.on("room:kicked", handleKicked);

  joinRoom();
});

watch(roomId, (_newId, oldId) => {
  leaveRoom(oldId);

  players.value = [];
  messages.value = [];
  content.value = "";
  error.value = "";
  sending.value = false;
  lastMessageId = undefined;
  blocked = false;

  joinRoom();
});

onBeforeUnmount(() => {
  socket.off("connect", joinRoom);
  socket.off("disconnect", handleDisconnect);
  socket.off("room:players", handlePlayers);
  socket.off("chat:message", handleMessage);
  socket.off("room:kicked", handleKicked);

  leaveRoom(roomId.value);
});
</script>

<template>
  <main class="room-page">
    <header class="navbar card">
      <RouterLink to="/rooms" class="logo">
        <span class="live">Live</span><span class="sketch">Sketch</span>
        <span class="party">Party</span>
      </RouterLink>

      <RouterLink to="/rooms" class="leave-button">
        Quitter le salon
      </RouterLink>
    </header>

    <section class="room-header">
      <h1>Salon #{{ roomId }}</h1>

      <span class="connection-status">
        <span
          class="status-dot"
          :class="{ connected: socketConnected && joined }"
        ></span>

        {{ joined ? "Connecté au salon" : "Non connecté au salon" }}
      </span>
    </section>

    <p v-if="error" class="error" role="alert">
      ❌ {{ error }}
    </p>

    <div class="game-layout">
      <section class="card canvas-card">
        <h2>Dessin</h2>

        <div class="canvas-placeholder">
          <span>🎨</span>
          <p>En attente du moteur de jeu</p>
        </div>
      </section>

      <aside class="card players-card">
        <h2>Joueurs ({{ players.length }})</h2>

        <p v-if="players.length === 0" class="empty">
          Aucun joueur connecté
        </p>

        <div
          v-for="player in players"
          :key="player.id"
          class="player"
        >
          <span class="avatar">
            {{ player.username.charAt(0).toUpperCase() }}
          </span>

          <div class="player-info">
            <strong>{{ player.username }}</strong>
            <small>
              {{ player.role === "ADMIN" ? "Administrateur" : "Joueur" }}
            </small>
          </div>

          <span class="player-online"></span>
        </div>
      </aside>

      <section class="card chat-card">
        <h2>Chat du salon</h2>

        <div class="messages">
          <p v-if="messages.length === 0" class="empty">
            Aucun message pour le moment.
          </p>

          <article
            v-for="message in messages"
            :key="message.id"
            class="message"
          >
            <div class="message-header">
              <strong>{{ message.user.username }}</strong>
              <time>{{ formatTime(message.createdAt) }}</time>
            </div>

            <p v-if="message.type === 'TEXT'">
              {{ message.content }}
            </p>

            <p v-else>[Image]</p>
          </article>
        </div>

        <form class="chat-form" @submit.prevent="sendMessage">
          <input
            v-model="content"
            type="text"
            placeholder="Écrire un message..."
            maxlength="500"
            :disabled="!joined"
          />

          <button
            class="button"
            type="submit"
            :disabled="!joined || sending || !content.trim()"
          >
            Envoyer
          </button>
        </form>
      </section>
    </div>
  </main>
</template>

<style scoped>
.room-page {
  max-width: 1300px;
  min-height: 100vh;
  margin: 0 auto;
  padding: 24px;
}

.navbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;
}

.logo {
  font-family: "Fredoka", system-ui, sans-serif;
  font-size: 30px;
  font-weight: 700;
  text-decoration: none;
}

.live {
  color: var(--purple);
}

.sketch {
  color: var(--pink);
}

.party {
  display: inline-block;
  margin-left: 6px;
  padding: 0 10px;
  border-radius: 10px;
  background: var(--yellow);
  color: var(--ink);
  transform: rotate(-4deg);
}

.leave-button {
  padding: 10px 18px;
  border: 2px solid var(--border);
  border-radius: 999px;
  color: var(--purple);
  font-weight: 700;
  text-decoration: none;
}

.leave-button:hover {
  background: var(--background);
}

.room-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;
  margin: 32px 0;
}

.connection-status {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--muted);
  font-size: 14px;
}

.status-dot,
.player-online {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--pink);
}

.status-dot.connected,
.player-online {
  background: var(--green);
}

.game-layout {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(220px, 1fr);
  gap: 24px;
}

.canvas-card,
.players-card,
.chat-card {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.canvas-placeholder {
  min-height: 320px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border: 3px dashed var(--border);
  border-radius: var(--radius);
  color: var(--muted);
}

.canvas-placeholder span {
  font-size: 48px;
}

.player {
  display: flex;
  align-items: center;
  gap: 12px;
}

.avatar {
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--purple);
  color: white;
  font-weight: 700;
}

.player-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  overflow-wrap: anywhere;
}

.player-info small {
  color: var(--muted);
}

.player-online {
  flex-shrink: 0;
}

.chat-card {
  grid-column: 1 / -1;
}

.messages {
  height: 260px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px;
  border: 2px solid var(--border);
  border-radius: 12px;
}

.message {
  padding: 12px;
  border-radius: 12px;
  background: var(--background);
}

.message-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.message-header strong {
  color: var(--purple);
  overflow-wrap: anywhere;
}

.message-header time {
  color: var(--muted);
  font-size: 12px;
}

.message p {
  margin: 6px 0 0;
  overflow-wrap: anywhere;
}

.chat-form {
  display: flex;
  gap: 12px;
}

.chat-form input {
  flex: 1;
  min-width: 0;
  padding: 12px 16px;
  border: 3px solid var(--border);
  border-radius: 999px;
  background: var(--card);
  color: var(--ink);
  font-family: inherit;
  font-size: 16px;
  outline: none;
}

.chat-form input:focus {
  border-color: var(--purple);
}

button:disabled,
input:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.empty {
  color: var(--muted);
  text-align: center;
}

.error {
  color: var(--pink);
  font-weight: 700;
  text-align: center;
}

@media (max-width: 760px) {
  .room-page {
    padding: 16px;
  }

  .game-layout {
    grid-template-columns: 1fr;
  }

  .navbar {
    justify-content: center;
  }

  .canvas-placeholder {
    min-height: 240px;
  }
}
</style>