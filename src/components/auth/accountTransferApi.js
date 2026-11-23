// ─────────────────────────────────────────────────────────────
// Account transfer (paid keeper → another account they own)
//
//   GET  /account-transfer/self/                 → { blocked, paid, paid_only_message, outgoing, incoming[] }
//   POST /account-transfer/self/                 { destination_email, confirm_email, password } → 201 { request, logout: true }
//   POST /account-transfer/self/<id>/cancel/     (old account)
//   POST /account-transfer/self/<id>/accept/     (new account — runs the transfer)
//   POST /account-transfer/self/<id>/reject/     (new account)
//
// Errors: { status_code, message, error_code, data }. Always show `message`;
// use `error_code` only to decide where to go next.
// ─────────────────────────────────────────────────────────────
import { baseUrl } from "./config";

export class TransferError extends Error {
  constructor(message, code, status) {
    super(message);
    this.code = code || null;
    this.status = status || 0;
  }
}

const call = async (token, path, { method = "GET", body } = {}) => {
  let res;
  try {
    res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new TransferError("Couldn't reach Aqua AI. Check your connection and try again.", "network", 0);
  }
  const raw = await res.text();
  let json = {};
  try {
    json = raw ? JSON.parse(raw) : {};
  } catch {
    json = {};
  }
  if (!res.ok) {
    throw new TransferError(json?.message || json?.detail || `Something went wrong (HTTP ${res.status}). Please try again.`, json?.error_code, res.status);
  }
  return json;
};

export const fetchTransferStatus = async (token) => {
  const json = await call(token, "/account-transfer/self/");
  const d = json?.data || {};
  return {
    blocked: d.blocked || null, // { code, message } | null
    paid: !!d.paid,
    paidOnlyMessage: d.paid_only_message || "Transferring an account is only available to paid subscribers. Upgrade your plan, then try again.",
    outgoing: d.outgoing || null,
    incoming: Array.isArray(d.incoming) ? d.incoming.filter((r) => !r?.status || r.status === "pending") : [],
  };
};

export const requestTransfer = async (token, { destinationEmail, confirmEmail, password }) => {
  const json = await call(token, "/account-transfer/self/", {
    method: "POST",
    body: { destination_email: destinationEmail.trim(), confirm_email: confirmEmail.trim(), password },
  });
  return { message: json?.message, request: json?.data?.request || null, logout: json?.data?.logout !== false };
};

const act = (action) => async (token, id) => {
  const json = await call(token, `/account-transfer/self/${encodeURIComponent(id)}/${action}/`, { method: "POST" });
  return { message: json?.message, request: json?.data?.request || null };
};

export const cancelTransfer = act("cancel");
export const acceptTransfer = act("accept");
export const rejectTransfer = act("reject");

// Where each error_code sends the person (see the README table)
export const ERROR_STEP = {
  paid_only: "paidOnly",
  provider_account: "blocked",
  provider_destination: "email",
  no_destination: "email",
  ambiguous_destination: "email",
  same_account: "email",
  confirm_email: "confirm",
  wrong_password: "confirm",
  no_password: "confirm",
  destination_email: "confirm",
  already_pending: "reload",
  not_found: "reload",
  not_pending: "reload",
  blocked: "reload",
};

export const formatTransferDate = (iso) => {
  if (!iso) return null;
  const d = new Date(iso);
  return isNaN(d.getTime()) ? null : d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};

export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || "").trim());
