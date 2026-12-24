<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch } from "vue";
import { socket, socketConnected } from "../services/socket";
import type {
  User,
  Message,
  PrivateMessage,
} from "../types/index";
import { getMe } from "../services/api";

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
const currentUser = ref<User | null>(null);
const privateMessages = ref<PrivateMessage[]>([]);
const privateRecipient = ref<User | null>(null);
const privateContent = ref("");
const privateSending = ref(false);
const privateError = ref("");
const joining = ref(false);
const joinTimedOut = ref(false);

const typingUsers = ref(new Map<number, string>());

const connectionLabel = computed(() => {
  if (!socketConnected.value) {
    return "Connexion interrompue";
  }

  if (joining.value) {
    return "Connexion au salon en cours...";
  }

  if (joined.value) {
    return "Connecté au salon";
  }

  return "Non connecté au salon";
});

const typingLabel = computed(() => {
  const names = Array.from(typingUsers.value.values());

  if (names.length === 0) {
    return "";
  }

  if (names.length === 1) {
    return `${names[0]} est en train d'écrire...`;
  }

  return `${names.join(", ")} sont en train d'écrire...`;
});

let lastMessageId: number | undefined;
let blocked = false;
let joinAttempt = 0;


function joinRoom() {
  if (!socket.connected || blocked || joining.value) {
    return;
  }

  if (!Number.isInteger(roomId.value) || roomId.value <= 0) {
    error.value = "Salon invalide";
    return;
  }

  joining.value = true;
  joined.value = false;
  joinTimedOut.value = false;
  error.value = "";

  const attempt = ++joinAttempt;

  socket.timeout(5000).emit("room:join", {
    roomId: roomId.value,
    lastMessageId,
  }, (err: Error | null, response?: Ack) => {
    if (attempt !== joinAttempt) return;

    joining.value = false;

    if (err || !response) {
      joinTimedOut.value = true;
      error.value = "Impossible de rejoindre le salon. Réessaie.";
      return;
    }

    if (!response.ok) {
      error.value = response.reason || "Impossible de rejoindre le salon";
      return;
    }

    lastMessageId = messages.value.reduce(
      (maxId, message) => Math.max(maxId, message.id),
      lastMessageId ?? 0
    );

    joined.value = true;
    error.value = "";
  });
}


function leaveRoom(id: number) {
  stopTyping(id);

  if (socket.connected) {
    socket.emit("room:leave", { roomId: id });
  }

  typingUsers.value.clear();

  joinAttempt++;
  joined.value = false;

  joining.value = false;
  joinTimedOut.value = false;
}

function handlePlayers(data: {
  roomId: number;
  players: User[];
}) {
  if (data.roomId === roomId.value && !blocked) {
    players.value = data.players;

    for (const userId of typingUsers.value.keys()) {
      if (!data.players.some(player => player.id === userId)) {
        typingUsers.value.delete(userId);
      }
    }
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

  if (joined.value) {
    lastMessageId = Math.max(lastMessageId ?? 0, message.id);
  }
}

function handleDisconnect() {
  joinAttempt++;

  joined.value = false;
  joining.value = false;
  joinTimedOut.value = false;
  sending.value = false;

  players.value = [];
  typingUsers.value.clear();

  privateSending.value = false;
  privateRecipient.value = null;
  privateContent.value = "";
}

function handleKicked(data: { roomId: number }) {
  if (data.roomId !== roomId.value) return;

  blocked = true;
  joinAttempt++;
  joined.value = false;
  sending.value = false;
  players.value = [];
  error.value = "Tu as été exclu de ce salon";
  typingUsers.value.clear();
  privateSending.value = false;
  privateRecipient.value = null;
  privateContent.value = "";
  joining.value = false;
  joinTimedOut.value = false;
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


function handleTyping(event: Event) {
  if (!socket.connected || !joined.value) {
    return;
  }

  const input = event.target as HTMLInputElement;

  socket.emit("chat:typing", {
    roomId: roomId.value,
    isTyping: input.value.trim().length > 0,
  });
}

function stopTyping(id = roomId.value) {
  if (socket.connected && joined.value) {
    socket.emit("chat:typing", {
      roomId: id,
      isTyping: false,
    });
  }
}

function handleTypingEvent(data: {
  roomId: number;
  userId: number;
  username: string;
  isTyping: boolean;
}) {
  if (data.roomId !== roomId.value || blocked) {
    return;
  }

  if (data.isTyping) {
    typingUsers.value.set(data.userId, data.username);
  } else {
    typingUsers.value.delete(data.userId);
  }
}


async function loadCurrentUser() {
  try {
    currentUser.value = await getMe();
  } catch {
    privateError.value = "Impossible de récupérer ton profil";
  }
}

function selectPrivateRecipient(player: User) {
  if (
    !joined.value ||
    !currentUser.value ||
    player.id === currentUser.value.id ||
    privateSending.value
  ) {
    return;
  }

  privateRecipient.value = player;
  privateContent.value = "";
  privateError.value = "";
}

function handlePrivateMessage(message: PrivateMessage) {
  if (message.roomId !== roomId.value || blocked) {
    return;
  }

  privateMessages.value.push(message);
}

function sendPrivateMessage() {
  const text = privateContent.value.trim();
  const recipient = privateRecipient.value;

  if (
    !recipient ||
    !text ||
    !joined.value ||
    !socket.connected ||
    privateSending.value
  ) {
    return;
  }

  privateSending.value = true;
  privateError.value = "";

  const attempt = joinAttempt;

  socket.timeout(5000).emit("private:send", {
    roomId: roomId.value,
    toUserId: recipient.id,
    content: text,
  }, (err: Error | null, response?: Ack) => {
    if (attempt !== joinAttempt) return;

    privateSending.value = false;

    if (err || !response) {
      privateError.value = "Le serveur ne répond pas";
      return;
    }

    if (!response.ok) {
      privateError.value = response.reason || "Message privé refusé";
      return;
    }

    if (privateContent.value.trim() === text) {
      privateContent.value = "";
    }
  });
}

function resetPrivateChat() {
  privateMessages.value = [];
  privateRecipient.value = null;
  privateContent.value = "";
  privateError.value = "";
  privateSending.value = false;
}


onMounted(() => {
  socket.on("connect", joinRoom);
  socket.on("disconnect", handleDisconnect);
  socket.on("room:players", handlePlayers);
  socket.on("chat:message", handleMessage);
  socket.on("room:kicked", handleKicked);
  socket.on("chat:typing", handleTypingEvent);
  socket.on("private:message", handlePrivateMessage);

  loadCurrentUser();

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
  resetPrivateChat();

  joinRoom();
});

onBeforeUnmount(() => {
  socket.off("connect", joinRoom);
  socket.off("disconnect", handleDisconnect);
  socket.off("room:players", handlePlayers);
  socket.off("chat:message", handleMessage);
  socket.off("room:kicked", handleKicked);
  socket.off("chat:typing", handleTypingEvent);
  socket.off("private:message", handlePrivateMessage);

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

        {{ connectionLabel }}
      </span>
    </section>

    <div
  v-if="!socketConnected"
  class="reconnection-banner"
  role="status"
>
  ⚠️ Connexion interrompue. Tentative de reconnexion automatique...
</div>

<div
  v-else-if="joining"
  class="reconnection-banner"
  role="status"
>
  Récupération du salon et des messages...
</div>

<button
  v-if="socketConnected && joinTimedOut"
  class="button"
  type="button"
  @click="joinRoom"
>
  Réessayer
</button>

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
          <button
            v-if="currentUser && player.id !== currentUser.id"
            class="private-button"
            type="button"
            :disabled="!joined || privateSending"
            :aria-label="`Envoyer un message privé à ${player.username}`"
            @click="selectPrivateRecipient(player)"
          >
            💬
          </button>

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

        <div
        v-if="typingLabel"
        class="typing-indicator"
        aria-live="polite"
      >
        <div class="typing-dots">
          <span></span>
          <span></span>
          <span></span>
        </div>

        <span>{{ typingLabel }}</span>
      </div>

        <form class="chat-form" @submit.prevent="sendMessage">
          <input
            v-model="content"
            type="text"
            placeholder="Écrire un message..."
            maxlength="500"
            :disabled="!joined"
            @input="handleTyping"
            @blur="stopTyping()"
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

<section class="card private-chat-card">
  <h2>🔒 Messages privés</h2>

  <div class="private-messages">
    <p v-if="privateMessages.length === 0" class="empty">
      Aucun message privé pour le moment.
    </p>

    <article
      v-for="(message, index) in privateMessages"
      :key="index"
      class="private-message"
    >
      <div class="message-header">
        <strong>
          {{ message.fromUsername }} → {{ message.toUsername }}
        </strong>

        <time>{{ formatTime(message.createdAt) }}</time>
      </div>

      <p>{{ message.content }}</p>
    </article>
  </div>

  <p v-if="privateError" class="error" role="alert">
    ❌ {{ privateError }}
  </p>

  <form
    v-if="privateRecipient"
    class="private-form"
    @submit.prevent="sendPrivateMessage"
  >
    <div class="recipient">
      <span>
        Destinataire :
        <strong>{{ privateRecipient.username }}</strong>
      </span>

      <button
        type="button"
        class="close-private"
        :disabled="privateSending"
        @click="privateRecipient = null; privateContent = ''"
      >
        Annuler
      </button>
    </div>

    <div class="chat-form">
      <input
        v-model="privateContent"
        type="text"
        placeholder="Écrire un message privé..."
        maxlength="500"
        :disabled="!joined || privateSending"
      />

      <button
        type="submit"
        class="button"
        :disabled="!joined || privateSending || !privateContent.trim()"
      >
        Envoyer
      </button>
    </div>
  </form>

  <p v-else class="private-hint">
    Sélectionne un joueur pour lui envoyer un message privé.
  </p>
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

.typing-indicator {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 20px;
  color: var(--muted);
  font-size: 13px;
  font-style: italic;
}

.typing-dots {
  display: flex;
  gap: 4px;
}

.typing-dots span {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--purple);
  animation: typing-bounce 1.2s infinite ease-in-out;
}

.typing-dots span:nth-child(2) {
  animation-delay: 0.15s;
}

.typing-dots span:nth-child(3) {
  animation-delay: 0.3s;
}

@keyframes typing-bounce {
  0%, 60%, 100% {
    transform: translateY(0);
    opacity: 0.5;
  }

  30% {
    transform: translateY(-4px);
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .typing-dots span {
    animation: none;
  }
}

.private-button {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border: none;
  border-radius: 50%;
  background: var(--background);
  color: var(--purple);
  cursor: pointer;
  transition: background 0.2s;
}

.private-button:hover {
  background: var(--border);
}

.private-chat-card {
  grid-column: 1 / -1;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.private-messages {
  min-height: 120px;
  max-height: 260px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.private-message {
  padding: 14px;
  border-left: 4px solid var(--purple);
  border-radius: 10px;
  background: var(--background);
}

.private-message p {
  margin: 8px 0 0;
  overflow-wrap: anywhere;
}

.private-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.recipient {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  color: var(--muted);
  font-size: 14px;
}

.recipient strong {
  color: var(--purple);
}

.close-private {
  border: none;
  background: transparent;
  color: var(--pink);
  font-weight: 700;
  cursor: pointer;
}

.private-hint {
  margin: 0;
  text-align: center;
  color: var(--muted);
  font-size: 14px;
}

.reconnection-banner {
  margin-bottom: 24px;
  padding: 16px;
  border: 2px solid var(--yellow);
  border-radius: var(--radius);
  background: #fff8df;
  color: var(--ink);
  text-align: center;
  font-weight: 700;
}
</style>