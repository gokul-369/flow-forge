import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getPublicOrigin, loginOrRegisterOAuthUser } from "@/lib/oauth-user";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const origin = getPublicOrigin(req);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const oauthError = searchParams.get("error");

  if (oauthError) {
    return NextResponse.redirect(
      `${origin}/login?authError=${encodeURIComponent("GitHub sign-in was cancelled.")}`
    );
  }

  const cookieStore = await cookies();
  const expectedState = cookieStore.get("ff_oauth_state")?.value;
  cookieStore.delete("ff_oauth_state");

  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(
      `${origin}/login?authError=${encodeURIComponent("Invalid GitHub OAuth state. Please try again.")}`
    );
  }

  const clientId = process.env.GITHUB_CLIENT_ID?.trim();
  const clientSecret = process.env.GITHUB_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      `${origin}/login?authError=${encodeURIComponent("GitHub SSO credentials missing.")}`
    );
  }

  try {
    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: `${origin}/api/auth/oauth/github/callback`,
      }),
    });
    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenRes.ok || !tokenData.access_token) {
      return NextResponse.redirect(
        `${origin}/login?authError=${encodeURIComponent("Failed to exchange GitHub OAuth code.")}`
      );
    }

    const headers = {
      Authorization: `Bearer ${tokenData.access_token}`,
      Accept: "application/vnd.github+json",
    };

    const [userRes, emailsRes] = await Promise.all([
      fetch("https://api.github.com/user", { headers }),
      fetch("https://api.github.com/user/emails", { headers }),
    ]);

    const ghUser = (await userRes.json()) as {
      email?: string | null;
      name?: string | null;
      login?: string;
      avatar_url?: string | null;
    };

    let email = ghUser.email ?? null;
    if (!email && emailsRes.ok) {
      const emails = (await emailsRes.json()) as Array<{
        email: string;
        primary: boolean;
        verified: boolean;
      }>;
      const primary = emails.find((e) => e.primary && e.verified) || emails.find((e) => e.verified);
      email = primary?.email ?? null;
    }

    if (!email) {
      return NextResponse.redirect(
        `${origin}/login?authError=${encodeURIComponent("No verified email found on your GitHub account.")}`
      );
    }

    const { jwt } = await loginOrRegisterOAuthUser({
      email,
      name: ghUser.name || ghUser.login || email.split("@")[0],
      avatarUrl: ghUser.avatar_url ?? null,
      provider: "github",
    });

    const res = NextResponse.redirect(`${origin}/dashboard`);
    res.cookies.set("ff_session", jwt, {
      httpOnly: true,
      sameSite: "lax",
      secure: origin.startsWith("https://"),
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch {
    return NextResponse.redirect(
      `${origin}/login?authError=${encodeURIComponent("GitHub authentication failed.")}`
    );
  }
}
