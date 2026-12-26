import { prisma } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import { setSessionCookie } from "@/lib/auth";

/** Resolve the public origin behind reverse proxies (Dokploy/Traefik/Cloudflare) or locally. */
export function getPublicOrigin(req: Request): string {
  const fwdHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = fwdHost || req.headers.get("host")?.split(",")[0]?.trim();
  const fwdProto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();

  if (host && !host.startsWith("0.0.0.0")) {
    const isLocal = host.startsWith("localhost") || host.startsWith("127.0.0.1");
    const proto = fwdProto || (isLocal ? "http" : "https");
    return `${proto}://${host}`;
  }

  const configured = (process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL)?.trim();
  if (configured) return configured.replace(/\/+$/, "");

  return new URL(req.url).origin;
}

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
