"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAppSelector } from "@/store";
import { LoginScreen } from "@/components/LoginScreen";

export default function LoginPage() {
  const router = useRouter();
  const { user, authChecked } = useAppSelector((s) => s.studio);

  useEffect(() => {
    if (authChecked && user) {
      router.replace("/dashboard");
    }
  }, [authChecked, user, router]);

  return <LoginScreen />;
}
