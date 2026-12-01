"use client";
import { purchaseHref, readPurchaseAuthIntent, type PurchaseIntent } from "@/lib/access/purchase-journey";
import { isAdvisorOnly } from "@/lib/access/advisor-mode";
import AuthFrame from "@/components/public/auth-frame";
import AuthoredText from "@/components/i18n/authored-text";


import { useLanguage } from "@/components/i18n/language-provider";
import InterfaceText from "@/components/i18n/interface-text";


import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";

export default function LoginPage() {
  const { t: uiText } = useLanguage();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [purchase, setPurchase] = useState<PurchaseIntent>();
  useEffect(() => { setPurchase(readPurchaseAuthIntent(new URLSearchParams(window.location.search))); }, []);
  const router = useRouter();

  useEffect(() => { setConfirmed(new URLSearchParams(window.location.search).get("confirmed") === "1"); }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const supabase = supabaseBrowser();
    const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) {
      setError(signInError.message === "Invalid login credentials" ? uiText("auth.invalid") : signInError.message);
      setLoading(false);
      return;
    }
    const user = data.user;
    if (!user) {
      setError(uiText("auth.failed"));
      setLoading(false);
      return;
    }
    // Signing in is not a subscription. Route unpaid users directly to checkout
    // before any private onboarding or research tool can render.
    const { data: access, error: accessError } = await supabase.rpc("scholar_product_access_state");
    const hasAccess = !accessError && access && typeof access === "object" &&
      !Array.isArray(access) && access.allowed === true;
    if (purchase) {
      router.push(purchaseHref("/contratacao", purchase));
      router.refresh();
      return;
    }
    // A free invited advisor enters shared projects before any purchase gate.
    if (await isAdvisorOnly(supabase, user.id)) {
      router.push("/orientacao");
      router.refresh();
      return;
    }
    if (!hasAccess) {
      router.push(accessError ? "/licenca" : "/contratacao");
      router.refresh();
      return;
    }
    const { data: profile } = await supabase.from("profiles").select("onboarding_completed, user_type").eq("id", user.id).maybeSingle();
    if (!profile?.onboarding_completed) {
      const profileParam = profile?.user_type === "resident" ? "resident" : user.user_metadata?.scholar_stage || "student";
      router.push(`/scholar/onboarding?perfil=${encodeURIComponent(profileParam)}`);
    } else router.push("/dashboard");
    router.refresh();
  }

  return <AuthFrame variant="login">
    <section>
      {confirmed && <div className="mb-4 bg-teal-soft border border-teal/20 text-teal rounded-card p-4 text-sm"><InterfaceText message="auth.confirmed" /></div>}
      <form onSubmit={handleSubmit} className="auth-card space-y-5">
        <div><p className="auth-kicker"><InterfaceText message="auth.access" /></p><h2 className="auth-card-title mt-2"><InterfaceText message="nav.login" /></h2></div>
        <label className="block auth-field-label" htmlFor="login-email"><InterfaceText message="auth.email" />
          <input id="login-email" name="email" autoComplete="email" required type="email" maxLength={320} value={email} onChange={e => setEmail(e.target.value)} className="w-full mt-2 border px-3 py-2.5" />
        </label>
        <label className="block auth-field-label" htmlFor="login-password"><InterfaceText message="auth.password" />
          <input id="login-password" name="password" autoComplete="current-password" required type="password" maxLength={128} value={password} onChange={e => setPassword(e.target.value)} className="w-full mt-2 border px-3 py-2.5" />
          <Link href="/esqueci-senha" className="text-xs text-teal hover:underline mt-2 inline-block"><InterfaceText message="auth.forgot" /></Link>
        </label>
        {error && <p role="alert" className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-card p-3"><AuthoredText text={error} /></p>}
        <button type="submit" disabled={loading} className="auth-submit disabled:opacity-50">{loading ? uiText("auth.entering") : uiText("auth.enter")}</button>
      </form>
      <p className="auth-switch"><InterfaceText message="auth.noAccount" /> <Link href={purchaseHref("/cadastro", purchase)} className="text-teal font-medium hover:underline"><InterfaceText message="nav.signup" /></Link></p>
    </section>
  </AuthFrame>;
}
