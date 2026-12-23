import type { User, Room, Credentials } from "../types/index";

export const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:3000";

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);

  if (options.body) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_URL}/api${path}`, {
    ...options,
    headers,
    credentials: "include",
  });

  if (!response.ok) {
    const data = await response.json().catch(() => null);

    throw new ApiError(
      response.status,
      data?.message || "Une erreur est survenue"
    );
  }

  return response.json();
}

export function register(credentials: Credentials) {
  return request<User>("/auth/register", {
    method: "POST",
    body: JSON.stringify(credentials),
  });
}

export function login(credentials: Credentials) {
  return request<User>("/auth/login", {
    method: "POST",
    body: JSON.stringify(credentials),
  });
}

export function logout() {
  return request<{ message: string }>("/auth/logout", {
    method: "POST",
  });
}

export function getMe() {
  return request<User>("/auth/me");
}

export function getRooms() {
  return request<Room[]>("/rooms");
}
