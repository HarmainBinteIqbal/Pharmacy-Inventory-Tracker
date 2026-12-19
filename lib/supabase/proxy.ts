import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(name, value, options);
          });
          Object.entries(headers).forEach(([key, value]) => {
            supabaseResponse.headers.set(key, value);
          });
        },
      },
    },
  );

  const { data, error } = await supabase.auth.getClaims();
  if (error) {
    throw error;
  }

  const isAuthenticated = Boolean(data?.claims?.sub);
  const pathname = request.nextUrl.pathname;

  if (!isAuthenticated && pathname.startsWith("/api/")) {
    return copySession(
      supabaseResponse,
      NextResponse.json(
        { error: "You must be signed in to access this resource." },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      ),
    );
  }

  if (!isAuthenticated && pathname !== "/login") {
    return redirectWithSession(request, supabaseResponse, "/login");
  }

  if (isAuthenticated && (pathname === "/login" || pathname === "/")) {
    return redirectWithSession(request, supabaseResponse, "/medicines");
  }

  return supabaseResponse;
}

function redirectWithSession(
  request: NextRequest,
  response: NextResponse,
  pathname: string,
) {
  return copySession(
    response,
    NextResponse.redirect(new URL(pathname, request.url)),
  );
}

function copySession(response: NextResponse, destination: NextResponse) {
  response.cookies.getAll().forEach((cookie) => {
    destination.cookies.set(cookie);
  });

  for (const header of ["cache-control", "expires", "pragma"]) {
    const value = response.headers.get(header);
    if (value) {
      destination.headers.set(header, value);
    }
  }

  return destination;
}
