function publicApiUrl() {
  const raw = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!raw || raw === "same" || raw === "/") return "";
  return raw.replace(/\/$/, "");
}

export const API_URL = publicApiUrl();

export type SubscriptionSnapshot = {
  planName: string;
  status: string;
  expiresOn: string | null;
  health: "ok" | "trial" | "expiring" | "past_due" | "expired" | "suspended" | "cancelled";
  blocked: boolean;
  message: string | null;
};

export type SessionUser = {
  id: string;
  tenantId: string;
  name: string;
  email: string;
  role: string;
  instituteName: string;
  studentId?: string | null;
  subscription?: SubscriptionSnapshot | null;
  supportSession?: boolean;
};

export type PortalStudent = {
  id: string;
  registrationNo: string;
  name: string;
  classId: string;
  className: string;
  status: string;
};

export type Institute = {
  tenantId: string;
  name: string;
  targetLine: string;
  phone: string;
  website: string | null;
  email: string | null;
  address: string;
  country: string;
  timezone: string;
  dateFormat: string;
  currency: string;
  currencySymbol: string;
  logoUrl: string | null;
};

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}/api${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const raw = Array.isArray(data.message) ? data.message.join(", ") : data.message;
    const message =
      response.status === 404
        ? "The school API was not reached from this page. Rebuild the web app with API_PROXY_URL pointing at the API, then reload."
        : !raw || raw === "Internal server error"
          ? "The request could not be completed. Reload the page and try again."
          : raw;
    throw new Error(message);
  }
  return data as T;
}
