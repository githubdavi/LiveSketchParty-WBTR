<script setup lang="ts">
import { ref, onMounted } from "vue";
import { useRouter } from "vue-router";
import { getMe, getRooms, logout, ApiError } from "../services/api";
import { disconnectSocket, socketConnected } from "../services/socket";
import type { User, Room } from "../types/index";

const router = useRouter();

const user = ref<User | null>(null);
const rooms = ref<Room[]>([]);
const loading = ref(true);
const loggingOut = ref(false);
const error = ref("");

async function loadRooms() {
  loading.value = true;
  error.value = "";

  try {
    const [currentUser, availableRooms] = await Promise.all([
      getMe(),
      getRooms(),
    ]);

    user.value = currentUser;
    rooms.value = availableRooms;
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      disconnectSocket();
      await router.replace({ name: "login" });
      return;
    }

    error.value = err instanceof ApiError
      ? err.message
      : "Impossible de charger les salons";
  } finally {
    loading.value = false;
  }
}

async function handleLogout() {
  loggingOut.value = true;
  error.value = "";

  try {
    await logout();
    disconnectSocket();

    await router.replace({ name: "login" });
  } catch (err) {
    error.value = err instanceof ApiError
      ? err.message
      : "Impossible de se déconnecter";
  } finally {
    loggingOut.value = false;
  }
}

onMounted(loadRooms);
</script>

<template>
  <main class="rooms-page">
    <header class="navbar card">
      <RouterLink to="/rooms" class="logo">
        <span class="live">Live</span><span class="sketch">Sketch</span>
        <span class="party">Party</span>
      </RouterLink>

      <div v-if="user" class="profile">
        <span class="avatar">
          {{ user.username.charAt(0).toUpperCase() }}
        </span>

        <div class="profile-info">
          <strong>{{ user.username }}</strong>
          <span class="role">
            {{ user.role === "ADMIN" ? "Administrateur" : "Joueur" }}
          </span>
        </div>

        <button
          class="logout-button"
          :disabled="loggingOut"
          @click="handleLogout"
        >
          {{ loggingOut ? "Déconnexion..." : "Déconnexion" }}
        </button>
      </div>
    </header>

    <section class="welcome">
      <h1>Bienvenue{{ user ? `, ${user.username}` : "" }} !</h1>
      <p>Choisis un salon pour commencer à jouer.</p>

      <div class="connection-status">
        <span
          class="status-dot"
          :class="{ connected: socketConnected }"
        ></span>

        {{ socketConnected
          ? "Connecté en temps réel"
          : "WebSocket déconnecté" }}
      </div>
    </section>

    <p v-if="error" class="error" role="alert">
      ❌ {{ error }}
    </p>

    <section class="rooms-section">
      <div class="section-header">
        <h2>Les salons</h2>

        <span v-if="!loading" class="room-count">
          {{ rooms.length }} salon{{ rooms.length > 1 ? "s" : "" }}
        </span>
      </div>

      <p v-if="loading" class="empty">
        Chargement des salons...
      </p>

      <p v-else-if="!error && rooms.length === 0" class="empty">
        Aucun salon disponible pour le moment.
      </p>

      <div v-else class="rooms-grid">
        <article
          v-for="room in rooms"
          :key="room.id"
          class="card room-card"
        >
          <div class="room-icon">🎨</div>

          <h3>{{ room.name }}</h3>

          <RouterLink
            :to="{
              name: 'room',
              params: { roomId: room.id }
            }"
            class="button join-button"
          >
            Rejoindre le salon
          </RouterLink>
        </article>
      </div>
    </section>
  </main>
</template>

<style scoped>
.rooms-page {
  max-width: 1200px;
  min-height: 100vh;
  margin: 0 auto;
  padding: 24px;
}

.navbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 20px;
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

.profile {
  display: flex;
  align-items: center;
  gap: 12px;
}

.avatar {
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--purple);
  color: white;
  font-weight: 700;
}

.profile-info {
  display: flex;
  flex-direction: column;
}

.role {
  font-size: 12px;
  color: var(--muted);
}

.logout-button {
  padding: 10px 16px;
  border: 2px solid var(--border);
  border-radius: 999px;
  background: var(--card);
  color: var(--purple);
  font-weight: 700;
  cursor: pointer;
}

.logout-button:hover {
  background: var(--background);
}

.logout-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.welcome {
  margin: 48px 0 36px;
}

.welcome h1 {
  font-size: 40px;
}

.welcome p {
  margin: 10px 0;
  color: var(--muted);
  font-size: 18px;
}

.connection-status {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--muted);
  font-size: 14px;
}

.status-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--pink);
}

.status-dot.connected {
  background: var(--green);
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}

.room-count {
  color: var(--muted);
  font-size: 14px;
}

.rooms-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 24px;
}

.room-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
  padding: 28px;
  border: 2px solid transparent;
  transition: transform 0.2s, border-color 0.2s;
}

.room-card:hover {
  transform: translateY(-4px);
  border-color: var(--purple);
}

.room-icon {
  display: grid;
  place-items: center;
  width: 72px;
  height: 72px;
  border-radius: 20px;
  font-size: 36px;
  background: var(--background);
}

.room-card h3 {
  font-size: 23px;
  text-align: center;
}

.join-button {
  width: 100%;
  text-align: center;
  text-decoration: none;
}

.empty {
  padding: 36px;
  text-align: center;
  color: var(--muted);
}

.error {
  text-align: center;
  color: var(--pink);
  font-weight: 700;
}

@media (max-width: 600px) {
  .rooms-page {
    padding: 16px;
  }

  .navbar {
    justify-content: center;
  }

  .profile {
    flex-wrap: wrap;
    justify-content: center;
  }

  .welcome {
    text-align: center;
  }

  .welcome h1 {
    font-size: 30px;
  }

  .connection-status {
    justify-content: center;
  }
}
</style>
