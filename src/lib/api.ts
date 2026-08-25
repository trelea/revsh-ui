import type { Machine } from "@/types/machine";

const BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000/api/v1";

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...init?.headers,
      },
    });
  } catch {
    throw new ApiError(0, "Network error: could not reach the server");
  }

  if (!response.ok) {
    const message = await response
      .text()
      .then((body) => {
        try {
          return JSON.parse(body).message ?? body;
        } catch {
          return body || response.statusText;
        }
      })
      .catch(() => response.statusText);
    throw new ApiError(response.status, message);
  }

  return response.json() as Promise<T>;
}

export function listMachines(): Promise<Machine[]> {
  return apiFetch<Machine[]>("/machines");
}

export function execCommand(
  machineId: string,
  command: string,
): Promise<boolean> {
  return apiFetch<boolean>(
    `/machines/exec?machine_id=${encodeURIComponent(machineId)}`,
    { method: "POST", body: JSON.stringify({ command }) },
  );
}

export const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL ??
  BASE_URL.replace(/\/api\/v1\/?$/, "");
