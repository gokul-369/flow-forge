import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { loginOrRegisterOAuthUser } from "@/lib/oauth-user";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const { origin, searchParams } = url;
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const oauthError = searchParams.get("error");

  if (oauthError) {
    return NextResponse.redirect(
      `${origin}/?authError=${encodeURIComponent("Google sign-in was cancelled.")}`
    );
  }

  const cookieStore = await cookies();
  const expectedState = cookieStore.get("ff_oauth_state")?.value;
  cookieStore.delete("ff_oauth_state");

  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(
      `${origin}/?authError=${encodeURIComponent("Invalid Google OAuth state. Please try again.")}`
    );
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      `${origin}/?authError=${encodeURIComponent("Google SSO credentials missing.")}`
    );
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${origin}/api/auth/oauth/google/callback`,
        grant_type: "authorization_code",
      }),
    });
    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenRes.ok || !tokenData.access_token) {
      return NextResponse.redirect(
        `${origin}/?authError=${encodeURIComponent("Failed to exchange Google OAuth code.")}`
      );
    }

    const userRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const profile = (await userRes.json()) as {
      email?: string;
      name?: string;
      picture?: string;
    };

    if (!profile.email) {
      return NextResponse.redirect(
        `${origin}/?authError=${encodeURIComponent("Google account has no verified email.")}`
      );
    }

    await loginOrRegisterOAuthUser({
      email: profile.email,
      name: profile.name || profile.email.split("@")[0],
      avatarUrl: profile.picture ?? null,
      provider: "google",
    });

    return NextResponse.redirect(`${origin}/`);
  } catch {
    return NextResponse.redirect(
      `${origin}/?authError=${encodeURIComponent("Google authentication failed.")}`
    );
  }
}
