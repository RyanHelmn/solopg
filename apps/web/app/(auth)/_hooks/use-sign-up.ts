import { useMutation } from "@tanstack/react-query";
import { authClient } from "@/lib/auth-client";
import { authError } from "./use-sign-in";

export function useSignUp() {
  return useMutation({
    mutationFn: async (input: { name: string; email: string; password: string }) => {
      const { error } = await authClient.signUp.email(input);
      if (error) throw authError(error);
    },
  });
}
