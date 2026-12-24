<script setup lang="ts">
import { ref, computed } from "vue";
import { useRouter, useRoute } from "vue-router";
import { login, ApiError } from "../services/api";
import { disconnectSocket } from "../services/socket";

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

    disconnectSocket();

    await router.push({ name: "rooms" });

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
<style scoped src="../assets/auth.css"></style>