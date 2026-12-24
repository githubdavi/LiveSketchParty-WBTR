import { createRouter, createWebHistory } from "vue-router";
import { getMe, ApiError } from "../services/api";
import { connectSocket, disconnectSocket } from "../services/socket";

import LoginView from "../views/LoginView.vue";
import RegisterView from "../views/RegisterView.vue";
import RoomsView from "../views/RoomsView.vue";
import RoomView from "../views/RoomView.vue";

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: "/",
      redirect: "/rooms",
    },
    {
      path: "/login",
      name: "login",
      component: LoginView,
    },
    {
      path: "/register",
      name: "register",
      component: RegisterView,
    },
    {
      path: "/rooms",
      name: "rooms",
      component: RoomsView,
      meta: { requiresAuth: true },
    },
    {
      path: "/rooms/:roomId",
      name: "room",
      component: RoomView,
      props: true,
      meta: { requiresAuth: true },
    },
  ],
});

router.beforeEach(async (to) => {
  if (!to.meta.requiresAuth) {
    return true;
  }

  try {
    await getMe();
    connectSocket();

    return true;
  } catch (error) {
    disconnectSocket();

    if (error instanceof ApiError && error.status === 401) {
      return { name: "login" };
    }

    return {
      name: "login",
      query: { reason: "unavailable" },
    };
  }
});

export default router;
