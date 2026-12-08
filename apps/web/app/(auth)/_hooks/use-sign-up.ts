import { useMutation } from "@tanstack/react-query";
import { authClient } from "@/lib/auth-client";
import { authError } from "./use-sign-in";

export function useSignUp() {
  return useMutation({
    mutationFn: async (input: { name: string; email: string; password: string; setupCode: string }) => {
      const { setupCode, ...body } = input;
      const { error } = await authClient.signUp.email(body, { headers: { "x-setup-code": setupCode } });
      if (error) throw authError(error);
    },
  });
}
