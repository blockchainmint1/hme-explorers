import { notFound } from "@tanstack/react-router";
import { ApiUnavailableError } from "./http";

export async function loadResource<T>(read: () => Promise<T>): Promise<T> {
  try {
    return await read();
  } catch (error) {
    if (error instanceof ApiUnavailableError && (error.status === 400 || error.status === 404))
      throw notFound();
    throw error;
  }
}
