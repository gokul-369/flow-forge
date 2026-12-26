import { prisma } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import { setSessionCookie } from "@/lib/auth";

export async function loginOrRegisterOAuthUser(params: {
  email: string;
  name: string;
  avatarUrl?: string | null;
  provider: "google" | "github";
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
        authProvider: params.provider,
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
  } else {
    const updateData: { avatarUrl?: string; authProvider?: string } = {};
    const hasCustomUploadedPhoto = Boolean(user.avatarUrl?.startsWith("data:"));
    if (params.avatarUrl && !hasCustomUploadedPhoto && user.avatarUrl !== params.avatarUrl) {
      updateData.avatarUrl = params.avatarUrl;
    }
    if (!user.passwordHash && user.authProvider !== params.provider) {
      updateData.authProvider = params.provider;
    }
    if (Object.keys(updateData).length > 0) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: updateData,
      });
    }
  }

  const jwt = await setSessionCookie({ id: user.id, email: user.email, name: user.name });
  return { user, jwt };
}
