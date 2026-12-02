import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Workspace entitlement is independent of the legacy beta_access flag.
 * Only an explicitly provisioned, current personal or institutional license
 * authorizes entry. Trials are valid ONLY when a real license row exists.
 */
export type WorkspaceLicense = {
  owner_id: string | null;
  organization_id: string | null;
  status: string;
  starts_at: string;
  ends_at: string;
};
export type WorkspaceMembership = { organization_id: string; active: boolean };

export function hasWorkspaceLicense(
  userId: string,
  licenses: WorkspaceLicense[],
  memberships: WorkspaceMembership[],
  now = Date.now(),
): boolean {
  if (!userId || !Array.isArray(licenses) || !Array.isArray(memberships)) return false;
  const memberOrgs = new Set(memberships.filter(m =>
    m && m.active === true && typeof m.organization_id === "string"
  ).map(m => m.organization_id));
  return licenses.some(license => {
    if (!license || !["active", "trial"].includes(license.status)) return false;
    const start = Date.parse(license.starts_at), end = Date.parse(license.ends_at);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start > now || end < now) return false;
    return (license.owner_id === userId && license.organization_id === null) ||
      (license.owner_id === null && typeof license.organization_id === "string" &&
        memberOrgs.has(license.organization_id));
  });
}

/** Check paid author access without treating the legacy beta flag as a license. */
export async function getWorkspaceAccess(db: SupabaseClient, userId: string) {
  const [accessResult, licenseResult, membershipResult] = await Promise.all([
    db.rpc("scholar_product_access_state"),
    db.from("scholar_licenses").select("owner_id,organization_id,status,starts_at,ends_at").in("status", ["active", "trial"]),
    db.from("scholar_memberships").select("organization_id,active").eq("user_id", userId).eq("active", true),
  ]);
  const lookupError = Boolean(accessResult.error || licenseResult.error || membershipResult.error);
  const access = accessResult.data;
  const allowed = !lookupError && access && typeof access === "object" && !Array.isArray(access) && access.allowed === true
    && hasWorkspaceLicense(userId, (licenseResult.data || []) as WorkspaceLicense[], (membershipResult.data || []) as WorkspaceMembership[]);
  return { allowed: Boolean(allowed), lookupError };
}

/** Paid history grants reading only. A missing migration never grants access. */
export async function getWorkspaceReadAccess(db: SupabaseClient) {
  const { data, error } = await db.rpc("scholar_workspace_state");
  return !error && data && typeof data === "object" && !Array.isArray(data) && data.canRead === true;
}

/** Input must already be limited by RLS; an unpaid author cannot open their own tools. */
export function accessibleWorkspaceProjects<T extends { owner_id: string }>(projects: T[], userId: string, paidAccess: boolean): T[] {
  return projects.filter(project => paidAccess || project.owner_id !== userId);
}
