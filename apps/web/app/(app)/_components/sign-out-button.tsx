"use client";

import { useMutation } from "@tanstack/react-query";
import { LogOutIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function SignOutButton() {
  const router = useRouter();
  const signOut = useMutation({
    mutationFn: () => authClient.signOut(),
    onSuccess: () => {
      router.push("/sign-in");
      router.refresh();
    },
  });
  return (
    <Button variant="ghost" size="sm" className="justify-start" disabled={signOut.isPending} onClick={() => signOut.mutate()}>
      <LogOutIcon aria-hidden />
      Sign out
    </Button>
  );
}
