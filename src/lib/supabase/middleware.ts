import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    console.error(
      "[proxy] Missing Supabase env vars — NEXT_PUBLIC_SUPABASE_URL present:",
      Boolean(supabaseUrl),
      "NEXT_PUBLIC_SUPABASE_ANON_KEY present:",
      Boolean(supabaseAnonKey),
    );
    return new NextResponse(
      "Server misconfigured: Supabase env vars are missing at runtime. Check Vercel Project Settings > Environment Variables (Production must be checked), then redeploy.",
      { status: 500 },
    );
  }

  let user = null;
  try {
    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    });

    // Refreshes the session token if expired — required for Server
    // Components, which cannot write cookies themselves.
    const result = await supabase.auth.getUser();
    user = result.data.user;
  } catch (err) {
    console.error(
      "[proxy] Supabase client threw:",
      err instanceof Error ? err.message : err,
      err instanceof Error ? err.stack : undefined,
    );
    return new NextResponse(
      `Server error initializing Supabase: ${err instanceof Error ? err.message : String(err)}`,
      { status: 500 },
    );
  }

  const isAuthRoute = request.nextUrl.pathname.startsWith("/login");
  const isPublicRoute =
    isAuthRoute || request.nextUrl.pathname.startsWith("/auth");

  if (!user && !isPublicRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  if (user && isAuthRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
