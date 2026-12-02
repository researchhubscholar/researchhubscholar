import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getWorkspaceAccess, getWorkspaceReadAccess } from "./lib/access/workspace-license";
import { isAdvisorOnly } from "./lib/access/advisor-mode";

export async function middleware(request: NextRequest) {
  const legacyPrefixes = [
    "/admin",
    "/buscar",
    "/configuracao",
    "/conta-suspensa",
    "/coordenador",
    "/departamentos",
    "/laboratorios",
    "/linhas",
    "/onboarding",
    "/professores",
    "/projetos",
    "/publicacoes",
    "/universidade",
    "/api/notify-interest",
  ];

  if (legacyPrefixes.some((path) => request.nextUrl.pathname === path || request.nextUrl.pathname.startsWith(`${path}/`))) {
    const target = request.nextUrl.clone();
    target.pathname = "/";
    target.search = "";
    return NextResponse.redirect(target, 308);
  }

  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Se o ambiente ainda não estiver configurado, não derruba o site inteiro.
  if (!url || !key) {
    // An unconfigured environment must never expose paid pages.
    const protectedPaths = ["/dashboard", "/ideias", "/descobrir", "/biblioteca", "/meu-trabalho", "/orientacao", "/documentos", "/resultados", "/manuscrito", "/geracoes", "/scholar/onboarding", "/acervo"];
    if (protectedPaths.some(path => request.nextUrl.pathname === path || request.nextUrl.pathname.startsWith(path + "/"))) {
      return NextResponse.json({ error: "Serviço temporariamente indisponível." }, { status: 503 });
    }
    return response;
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  // O Scholar só precisa renovar a sessão. Não consulta tabelas do
  // ResearchHub institucional, pois usa um banco Supabase independente.
  const { data: { user } } = await supabase.auth.getUser();
  if (!user && request.nextUrl.pathname.startsWith("/api/literature/")) {
    const denied = NextResponse.json({error:"Entre na sua conta para usar as ferramentas. Experimente o Radar público sem cadastro."},{status:401});
    response.cookies.getAll().forEach(cookie => denied.cookies.set(cookie));
    return denied;
  }
  const privateRoutes = [
    "/dashboard",
    "/descobrir",
    "/ideias",
    "/biblioteca",
    "/meu-trabalho",
    "/licenca",
    "/contratacao",
    "/residencia",
    "/orientacao",
    "/documentos",
    "/resultados",
    "/manuscrito",
    "/geracoes",
    "/conta",
    "/acervo",
    "/operacao",
    "/scholar/onboarding",
  ];
  if(!user && privateRoutes.some(path=>request.nextUrl.pathname===path||request.nextUrl.pathname.startsWith(path+"/"))) {
    const target=request.nextUrl.clone();target.pathname="/login";target.search="";
    const redirected=NextResponse.redirect(target);response.cookies.getAll().forEach(cookie=>redirected.cookies.set(cookie));return redirected;
  }

  // Authentication does not itself grant a purchased ResearchHub license.
  // Public enrollment and license/contract screens remain accessible; onboarding requires a valid license.
  const paidWorkspaceRoutes = [
    "/dashboard", "/ideias", "/descobrir", "/biblioteca", "/meu-trabalho",
    "/documentos", "/resultados", "/manuscrito", "/geracoes", "/orientacao", "/acervo",
    "/scholar/onboarding",
  ];
  if (user && paidWorkspaceRoutes.some(path =>
    request.nextUrl.pathname === path || request.nextUrl.pathname.startsWith(path + "/")
  )) {
    const { allowed, lookupError } = await getWorkspaceAccess(supabase, user.id);
    if (!allowed) {
      if (!lookupError && await getWorkspaceReadAccess(supabase)) {
        if (["/acervo", "/manuscrito", "/documentos"].includes(request.nextUrl.pathname)) return response;
        const target = request.nextUrl.clone(); target.pathname = "/acervo"; target.search = "";
        const redirected = NextResponse.redirect(target);
        response.cookies.getAll().forEach(cookie => redirected.cookies.set(cookie));
        return redirected;
      }
      // Every signed-in invitee needs the inbox before accepting their first code.
      // The page excludes unlicensed owned projects and RLS limits shared records.
      if (request.nextUrl.pathname === "/orientacao") return response;
      const projectId = request.nextUrl.searchParams.get("projeto");
      if (request.nextUrl.pathname === "/manuscrito" && projectId &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(projectId)) {
        // The RPC checks the current grant and the author's plan, including revoke/expiry.
        const advisor = await supabase.rpc("scholar_is_project_advisor", { p_project: projectId });
        if (!advisor.error && advisor.data === true) return response;
      }
      const target = request.nextUrl.clone();
      // Database/network failures should not silently grant workspace entry.
      target.pathname = lookupError ? "/licenca" : "/contratacao";
      if (request.nextUrl.pathname === "/dashboard" && await isAdvisorOnly(supabase, user.id)) {
        target.pathname = "/orientacao";
      }
      target.search = "";
      const redirected = NextResponse.redirect(target);
      response.cookies.getAll().forEach(cookie => redirected.cookies.set(cookie));
      return redirected;
    }
    const projectId = request.nextUrl.searchParams.get("projeto") || request.nextUrl.searchParams.get("id");
    if (projectId && !["/acervo", "/manuscrito", "/documentos"].includes(request.nextUrl.pathname)) {
      const { data: project } = await supabase.from("research_projects").select("archived_at").eq("id", projectId).eq("owner_id", user.id).maybeSingle();
      if (project?.archived_at) {
        const target = request.nextUrl.clone(); target.pathname = "/acervo"; target.search = ""; target.searchParams.set("projeto", projectId);
        const redirected = NextResponse.redirect(target); response.cookies.getAll().forEach(cookie => redirected.cookies.set(cookie)); return redirected;
      }
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/descobrir/:path*",
    "/ideias/:path*",
    "/biblioteca/:path*",
    "/meu-trabalho/:path*",
    "/licenca/:path*",
    "/contratacao/:path*",
    "/residencia/:path*",
    "/orientacao/:path*",
    "/documentos/:path*",
    "/resultados/:path*",
    "/manuscrito/:path*",
    "/geracoes/:path*",
    "/conta/:path*",
    "/acervo/:path*",
    "/operacao/:path*",
    "/api/account/:path*",
    "/scholar/onboarding/:path*",
    "/api/literature/:path*",
    "/admin/:path*",
    "/buscar/:path*",
    "/configuracao/:path*",
    "/conta-suspensa/:path*",
    "/coordenador/:path*",
    "/departamentos/:path*",
    "/laboratorios/:path*",
    "/linhas/:path*",
    "/onboarding/:path*",
    "/professores/:path*",
    "/projetos/:path*",
    "/publicacoes/:path*",
    "/universidade/:path*",
    "/api/notify-interest",
  ],
};
