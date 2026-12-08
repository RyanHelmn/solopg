import { useMutation } from "@tanstack/react-query";
import { ApiError } from "@/lib/api";
import { authClient } from "@/lib/auth-client";

export function authError(error: { status: number; message?: string }) {
  if (error.status === 429) return new ApiError(429, "Too many attempts. Wait a few seconds and try again.");
  return new ApiError(error.status, error.message || "Something went wrong. Try again.");
}

export function useSignIn() {
  return useMutation({
    mutationFn: async (input: { email: string; password: string }) => {
      const { error } = await authClient.signIn.email(input);
      if (error) throw authError(error);
    },
  });
}
