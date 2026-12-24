<script setup lang="ts">
import { ref, computed } from "vue";
import { useRouter, useRoute } from "vue-router";
import { login, ApiError } from "../services/api";

const router = useRouter();
const route = useRoute();

const username = ref("");
const password = ref("");
const error = ref("");
const loading = ref(false);

const errorMessage = computed(() => {
  if (loading.value) return "";

  return error.value || (
    route.query.reason === "unavailable"
      ? "Le serveur est actuellement indisponible."
      : ""
  );
});

async function handleLogin() {
  error.value = "";
  loading.value = true;

  try {
    await login({
      username: username.value.trim(),
      password: password.value,
    });

    await router.push({ name: "rooms" });
  } catch (err) {
    error.value = err instanceof ApiError
      ? err.message
      : "Impossible de se connecter au serveur";
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <main class="auth">
    <header class="hero">
      <h1>
        <span class="live">Live</span><span class="sketch">Sketch</span>
        <span class="party">Party</span>
      </h1>
      <p class="tagline">Dessine, devine, en direct.</p>
    </header>

    <section class="card auth-card">
      <div class="intro">
        <h2>Connexion</h2>
        <p class="hint">Connecte-toi pour rejoindre une partie.</p>
      </div>

      <form class="form" @submit.prevent="handleLogin">
        <div class="field">
          <label for="username">Nom d'utilisateur</label>
          <input
            id="username"
            v-model="username"
            type="text"
            placeholder="Ton identifiant"
            autocomplete="username"
            :disabled="loading"
            required
          />
        </div>

        <div class="field">
          <label for="password">Mot de passe</label>
          <input
            id="password"
            v-model="password"
            type="password"
            placeholder="Ton mot de passe"
            autocomplete="current-password"
            :disabled="loading"
            required
          />
        </div>

        <p v-if="errorMessage" class="error" role="alert">
          ❌ {{ errorMessage }}
        </p>

        <button class="button" type="submit" :disabled="loading">
          {{ loading ? "Connexion en cours..." : "Se connecter" }}
        </button>
      </form>

      <p class="switch">
        Pas encore de compte ?
        <RouterLink to="/register">S'inscrire</RouterLink>
      </p>
    </section>
  </main>
</template>

<style scoped>
.auth {
  min-height: 100vh;
  max-width: 452px;
  margin: 0 auto;
  padding: 40px 16px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 32px;
}

.hero {
  text-align: center;
}

.hero h1 {
  font-size: 48px;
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
  margin: 12px 0 0;
  font-size: 20px;
  color: var(--muted);
}

.auth-card {
  display: flex;
  flex-direction: column;
  gap: 24px;
  padding: 28px;
}

.intro {
  text-align: center;
}

.hint {
  margin: 4px 0 0;
  color: var(--muted);
}

.form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

label {
  font-weight: 700;
}

input {
  width: 100%;
  padding: 12px 16px;
  border: 3px solid var(--border);
  border-radius: 999px;
  font-family: inherit;
  font-size: 16px;
  color: var(--ink);
  background: var(--card);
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

.error {
  margin: 0;
  text-align: center;
  font-weight: 700;
  color: var(--pink);
}

.switch {
  margin: 0;
  text-align: center;
  color: var(--muted);
}

.switch a {
  font-weight: 700;
  color: var(--purple);
}

.switch a:hover {
  color: var(--purple-dark);
}

@media (max-width: 480px) {
  .hero h1 {
    font-size: 40px;
  }
}
</style>