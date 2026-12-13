import { prisma } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import { setSessionCookie } from "@/lib/auth";

export async function loginOrRegisterOAuthUser(params: {
  email: string;
  name: string;
  avatarUrl?: string | null;
}) {
  await ensureSeeded();
  const normalizedEmail = params.email.trim().toLowerCase();

  let user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (!user) {
    user = await prisma.user.create({
      data: {
        email: normalizedEmail,
        name: params.name.trim() || normalizedEmail.split("@")[0],
        avatarUrl: params.avatarUrl ?? null,
        passwordHash: "", // OAuth-created account; can set a password later in Settings
        integrations: {
          create: {
            name: "FlowForge Simulator (No API Key)",
            provider: "mock",
            baseUrl: "mock://local",
            apiKey: "",
            defaultModel: "flowforge-sim-1",
            isDefault: true,
          },
        },
      },
    });
  } else if (!user.avatarUrl && params.avatarUrl) {
    user = await prisma.user.update({
      where: { id: user.id },
      data: { avatarUrl: params.avatarUrl },
    });
  }

  await setSessionCookie({ id: user.id, email: user.email, name: user.name });
  return user;
}
