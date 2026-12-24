import { io } from "socket.io-client";
import { ref } from "vue";
import { API_URL } from "./api";

export const socket = io(API_URL, {
  transports: ["websocket"],
  withCredentials: true,
  autoConnect: false,
  reconnection: true,
});

export const socketConnected = ref(false);
export const socketError = ref("");

socket.on("connect", () => {
  socketConnected.value = true;
  socketError.value = "";
});

socket.on("disconnect", () => {
  socketConnected.value = false;
});

socket.on("connect_error", (error) => {
  socketConnected.value = false;
  socketError.value = error.message;
});

export function connectSocket() {
  if (!socket.connected) {
    socket.connect();
  }
}

export function disconnectSocket() {
  socket.disconnect();
  socketConnected.value = false;
  socketError.value = "";
}