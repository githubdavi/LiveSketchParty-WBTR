<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { register, ApiError } from "../services/api";
import { disconnectSocket } from "../services/socket";

const router = useRouter();

const username = ref("");
const password = ref("");
const confirmPassword = ref("");
const error = ref("");
const loading = ref(false);

async function handleRegister() {
  error.value = "";

  const name = username.value.trim();

  if (name.length < 3 || name.length > 30) {
    error.value = "L'identifiant doit contenir entre 3 et 30 caractères";
    return;
  }

  if (password.value.length < 8) {
    error.value = "Le mot de passe doit contenir au moins 8 caractères";
    return;
  }

  if (new TextEncoder().encode(password.value).length > 72) {
    error.value = "Le mot de passe est trop long";
    return;
  }

  if (password.value !== confirmPassword.value) {
    error.value = "Les mots de passe ne correspondent pas";
    return;
  }

  loading.value = true;

  try {
    await register({
      username: name,
      password: password.value,
    });

    disconnectSocket();

    await router.push({ name: "rooms" });
  } catch (err) {
    error.value = err instanceof ApiError
      ? err.message
      : "Impossible de créer le compte";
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
        <h2>Inscription</h2>
        <p class="hint">
          Crée ton compte pour commencer à jouer.
        </p>
      </div>

      <form class="form" @submit.prevent="handleRegister">
        <div class="field">
          <label for="username">Nom d'utilisateur</label>
          <input
            id="username"
            v-model="username"
            type="text"
            placeholder="Ton identifiant"
            autocomplete="username"
            minlength="3"
            maxlength="30"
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
            placeholder="8 caractères minimum"
            autocomplete="new-password"
            minlength="8"
            :disabled="loading"
            required
          />
        </div>

        <div class="field">
          <label for="confirmPassword">
            Confirmer le mot de passe
          </label>
          <input
            id="confirmPassword"
            v-model="confirmPassword"
            type="password"
            placeholder="Répète ton mot de passe"
            autocomplete="new-password"
            :disabled="loading"
            required
          />
        </div>

        <p v-if="error" class="error" role="alert">
          ❌ {{ error }}
        </p>

        <button class="button" type="submit" :disabled="loading">
          {{ loading ? "Inscription en cours..." : "Créer mon compte" }}
        </button>
      </form>

      <p class="switch">
        Déjà un compte ?
        <RouterLink to="/login">Se connecter</RouterLink>
      </p>
    </section>
  </main>
</template>

<style scoped src="../assets/auth.css"></style>
