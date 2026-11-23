/**
 * AccountTransfer.js — move a paid keeper account into another account the
 * person owns (website version of the app's Settings → Transfer account).
 *
 *   <AccountTransfer token={token} onSignedOut={handleLogout} />
 *
 * Shows:
 *   • "Account transfer waiting" card with Accept / Reject when another
 *     account wants to move into this one (incoming[])
 *   • a "Transfer account" row that opens the step-by-step modal:
 *       blocked (breeder/consultant) → paid-only → waiting (cancel) → email → confirm → sent
 *
 * API: GET/POST /account-transfer/self/, POST …/<id>/cancel|accept|reject/
 * Errors: always show `message`; `error_code` only picks the next step.
 */
import React, { useCallback, useContext, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { FiRepeat, FiX, FiEye, FiEyeOff, FiAlertTriangle, FiClock, FiCheck, FiShield, FiBriefcase, FiStar, FiChevronRight } from "react-icons/fi";
import { AuthContext } from "./authcontext";
import { fetchTransferStatus, requestTransfer, cancelTransfer, acceptTransfer, rejectTransfer, ERROR_STEP, formatTransferDate, isEmail } from "./accountTransferApi";
import "./AccountDangerZone.css";
import "./AccountTransfer.css";

const SUPPORT_EMAIL = "support@aquaai.uk";

/* ── small pieces ── */
function Field({ value, onChange, placeholder, type = "text", secure, invalid, autoFocus, onEnter, autoComplete }) {
  const [show, setShow] = useState(false);
  return (
    <div className={`atx-field ${invalid ? "atx-field--bad" : ""}`}>
      <input
        type={secure ? (show ? "text" : "password") : type === "email-confirm" ? "email" : type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        autoComplete={autoComplete}
        spellCheck={false}
        onKeyDown={(e) => e.key === "Enter" && onEnter?.()}
        onPaste={type === "email-confirm" ? (e) => e.preventDefault() : undefined}
      />
      {secure && (
        <button type="button" className="atx-eye" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"}>
          {show ? <FiEyeOff size={16} /> : <FiEye size={16} />}
        </button>
      )}
    </div>
  );
}

function ConfirmDialog({ title, body, confirmLabel, danger, busy, onConfirm, onClose }) {
  return (
    <motion.div className="adz-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={busy ? undefined : onClose}>
      <motion.div className="adz-modal atx-modal atx-modal--small" initial={{ scale: 0.92, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.92, y: 20 }} onClick={(e) => e.stopPropagation()}>
        <h3 className="atx-title">{title}</h3>
        <p className="atx-body">{body}</p>
        <div className="atx-actions">
          <button className={`atx-btn ${danger ? "atx-btn--danger" : "atx-btn--primary"}`} disabled={busy} onClick={onConfirm}>
            {busy ? "Working…" : confirmLabel}
          </button>
          <button className="atx-link" disabled={busy} onClick={onClose}>
            Cancel
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ── The step-by-step modal (old account) ── */
function TransferModal({ token, onClose, onSignedOut, onChanged }) {
  const navigate = useNavigate();
  const [step, setStep] = useState("loading");
  const [status, setStatus] = useState(null);
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [confirmEmail, setConfirmEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [askCancel, setAskCancel] = useState(false);
  const [signOutAfter, setSignOutAfter] = useState(false);

  const load = useCallback(async () => {
    setStep("loading");
    setError("");
    try {
      const s = await fetchTransferStatus(token);
      setStatus(s);
      if (s.blocked) {
        setMessage(s.blocked.message);
        setStep("blocked");
      } else if (s.outgoing) setStep("waiting");
      else if (!s.paid) {
        setMessage(s.paidOnlyMessage);
        setStep("paidOnly");
      } else setStep("email");
    } catch (e) {
      setMessage(e.message);
      setStep("loadError");
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const close = () => {
    if (busy) return;
    if (signOutAfter) onSignedOut?.();
    else onClose();
  };

  const goConfirm = () => {
    if (!isEmail(email)) return setError("Enter the email address of the account you're transferring to.");
    setError("");
    setConfirmEmail("");
    setPassword("");
    setStep("confirm");
  };

  const submit = async () => {
    if (confirmEmail.trim().toLowerCase() !== email.trim().toLowerCase()) return setError("The two email addresses don't match. Type the same email twice.");
    if (!password) return setError("Enter this account's password.");
    setBusy(true);
    setError("");
    try {
      const res = await requestTransfer(token, { destinationEmail: email, confirmEmail, password });
      setMessage(res.message || "");
      setSignOutAfter(res.logout);
      setStep("sent");
      onChanged?.();
    } catch (e) {
      setPassword("");
      const next = ERROR_STEP[e.code];
      if (next === "paidOnly" || next === "blocked") {
        setMessage(e.message);
        setStep(next);
      } else if (next === "email") {
        setStep("email");
        setError(e.message);
      } else if (next === "reload") {
        await load();
        setError(e.message);
      } else setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const doCancel = async () => {
    setBusy(true);
    try {
      await cancelTransfer(token, status.outgoing.id);
      setAskCancel(false);
      onChanged?.();
      await load();
    } catch (e) {
      setAskCancel(false);
      setError(e.message);
      if (ERROR_STEP[e.code] === "reload") load();
    } finally {
      setBusy(false);
    }
  };

  let icon, iconClass, title, body, actions;
  if (step === "loading") {
    body = <div className="atx-spinner" aria-label="Loading" />;
  } else if (step === "loadError") {
    icon = <FiAlertTriangle size={26} />;
    iconClass = "atx-icon--muted";
    title = "Couldn't load";
    body = <p className="atx-body">{message}</p>;
    actions = (
      <>
        <button className="atx-btn atx-btn--primary" onClick={load}>
          Try again
        </button>
        <button className="atx-link" onClick={close}>
          Close
        </button>
      </>
    );
  } else if (step === "blocked") {
    icon = <FiBriefcase size={26} />;
    iconClass = "atx-icon--warn";
    title = "Can't transfer from here";
    body = <p className="atx-body">{message}</p>;
    actions = (
      <>
        <a className="atx-btn atx-btn--primary" href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Account transfer")}`}>
          Email support
        </a>
        <button className="atx-link" onClick={close}>
          Close
        </button>
      </>
    );
  } else if (step === "paidOnly") {
    icon = <FiStar size={26} />;
    title = "Paid subscribers only";
    body = <p className="atx-body">{message}</p>;
    actions = (
      <>
        <button className="atx-btn atx-btn--primary" onClick={() => navigate("/plans")}>
          See plans
        </button>
        <button className="atx-link" onClick={close}>
          Not now
        </button>
      </>
    );
  } else if (step === "waiting") {
    const req = status.outgoing;
    const exp = formatTransferDate(req.expires_at);
    icon = <FiClock size={26} />;
    title = "Transfer waiting";
    body = (
      <p className="atx-body">
        You asked to transfer this account to <strong>{req.destination_email}</strong>. Nothing moves until they accept it.{exp ? ` The request expires on ${exp}.` : ""}
      </p>
    );
    actions = (
      <>
        <button className="atx-btn atx-btn--danger" onClick={() => setAskCancel(true)}>
          Cancel the transfer
        </button>
        <button className="atx-link" onClick={close}>
          Close
        </button>
      </>
    );
  } else if (step === "email") {
    icon = <FiRepeat size={26} />;
    title = "Transfer this account";
    body = (
      <>
        <p className="atx-body">
          Move this account's plan, credit and records to another Aqua AI account you own. That account has to accept the transfer. This account is then closed, and you sign in with the other
          one.
        </p>
        <Field
          value={email}
          onChange={(v) => {
            setEmail(v);
            setError("");
          }}
          placeholder="Email of the account to transfer to"
          type="email"
          autoComplete="off"
          autoFocus
          invalid={!!error}
          onEnter={goConfirm}
        />
      </>
    );
    actions = (
      <>
        <button className="atx-btn atx-btn--primary" disabled={!email.trim()} onClick={goConfirm}>
          Continue
        </button>
        <button className="atx-link" onClick={close}>
          Cancel
        </button>
      </>
    );
  } else if (step === "confirm") {
    icon = <FiShield size={26} />;
    iconClass = "atx-icon--danger";
    title = "Confirm the transfer";
    body = (
      <>
        <p className="atx-body">To confirm, type the email of the account you're transferring to again, and enter this account's password. You'll be signed out afterwards.</p>
        <p className="atx-to">
          Transferring to <strong>{email.trim()}</strong>
        </p>
        <Field
          value={confirmEmail}
          onChange={(v) => {
            setConfirmEmail(v);
            setError("");
          }}
          placeholder="Type the email again"
          type="email-confirm"
          autoComplete="off"
          autoFocus
          invalid={!!confirmEmail && confirmEmail.trim().toLowerCase() !== email.trim().toLowerCase() && !!error}
        />
        <Field
          value={password}
          onChange={(v) => {
            setPassword(v);
            setError("");
          }}
          placeholder="This account's password"
          secure
          autoComplete="current-password"
          onEnter={submit}
        />
        <p className="atx-hint">Signed up with Google? Set a password first with "Forgot password" on the sign-in page.</p>
      </>
    );
    actions = (
      <>
        <button className="atx-btn atx-btn--danger" disabled={busy || !confirmEmail.trim() || !password} onClick={submit}>
          {busy ? "Sending…" : "Confirm transfer"}
        </button>
        <button
          className="atx-link"
          disabled={busy}
          onClick={() => {
            setError("");
            setStep("email");
          }}
        >
          Back
        </button>
      </>
    );
  } else if (step === "sent") {
    icon = <FiCheck size={28} />;
    iconClass = "atx-icon--solid";
    title = "Request sent";
    body = (
      <p className="atx-body">
        {message ||
          `${email.trim()} needs to accept the transfer. Nothing moves until then, and the request expires in 7 days. You'll now be signed out: sign in with ${email.trim()} to accept it, or sign back in here to cancel.`}
      </p>
    );
    actions = (
      <button className="atx-btn atx-btn--primary" onClick={close}>
        OK
      </button>
    );
  }

  return (
    <>
      <motion.div className="adz-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={step === "sent" ? undefined : close}>
        <motion.div className="adz-modal atx-modal" initial={{ scale: 0.92, y: 24 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.92, y: 24 }} onClick={(e) => e.stopPropagation()}>
          {step !== "sent" && (
            <button className="adz-modal-close" onClick={close} aria-label="Close">
              <FiX />
            </button>
          )}
          {icon && <div className={`atx-icon ${iconClass || ""}`}>{icon}</div>}
          {title && <h3 className="atx-title">{title}</h3>}
          {body}
          {error && (
            <div className="adz-error">
              <FiAlertTriangle size={13} /> {error}
            </div>
          )}
          {actions && <div className="atx-actions">{actions}</div>}
        </motion.div>
      </motion.div>
      <AnimatePresence>
        {askCancel && status?.outgoing && (
          <ConfirmDialog
            title="Cancel the transfer?"
            body={`Your request to transfer this account to ${status.outgoing.destination_email} will be withdrawn. Nothing will move.`}
            confirmLabel="Cancel transfer"
            danger
            busy={busy}
            onConfirm={doCancel}
            onClose={() => setAskCancel(false)}
          />
        )}
      </AnimatePresence>
    </>
  );
}

/* ── Incoming request card (new account) ── */
function IncomingCard({ req, token, onDone }) {
  const { refreshPermissions } = useContext(AuthContext);
  const [ask, setAsk] = useState(null); // "accept" | "reject"
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null); // { ok, text }
  const exp = formatTransferDate(req.expires_at);

  const run = async () => {
    const kind = ask;
    setBusy(true);
    try {
      const res = await (kind === "accept" ? acceptTransfer : rejectTransfer)(token, req.id);
      if (kind === "accept") {
        try {
          await refreshPermissions?.();
        } catch {}
      }
      setResult({ ok: true, text: res.message || (kind === "accept" ? "Done. The account has moved into yours." : "Rejected. Nothing has changed.") });
    } catch (e) {
      setResult({ ok: false, text: e.message });
    } finally {
      setBusy(false);
      setAsk(null);
    }
  };

  if (result) {
    return (
      <div className={`atx-incoming ${result.ok ? "" : "atx-incoming--err"}`}>
        <p className="atx-incoming-result">
          {result.ok ? <FiCheck /> : <FiAlertTriangle />} {result.text}
        </p>
        <button className="atx-link" onClick={onDone}>
          OK
        </button>
      </div>
    );
  }

  return (
    <div className="atx-incoming">
      <p className="atx-incoming-title">
        <span>{req.source_email}</span> wants to transfer their account to you
      </p>
      {Array.isArray(req.summary) && req.summary.length > 0 && (
        <>
          <p className="atx-incoming-lead">If you accept, this moves into your account:</p>
          <ul className="atx-summary">
            {req.summary.map((line, i) => (
              <li key={i}>
                <FiCheck size={14} /> {line}
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="atx-incoming-exp">{exp ? `Expires on ${exp}. ` : ""}If you don't know them, reject it.</p>
      <div className="atx-incoming-actions">
        <button className="atx-btn atx-btn--primary" onClick={() => setAsk("accept")}>
          Accept account transfer
        </button>
        <button className="atx-btn atx-btn--danger-outline" onClick={() => setAsk("reject")}>
          Reject account transfer
        </button>
      </div>
      <AnimatePresence>
        {ask && (
          <ConfirmDialog
            title={ask === "accept" ? "Accept this transfer?" : "Reject this transfer?"}
            body={
              ask === "accept"
                ? `${req.source_email}'s plan, credit and records move into this account, and their old account is closed. This can't be undone.`
                : `Nothing changes, and ${req.source_email} will be told.`
            }
            confirmLabel={ask === "accept" ? "Accept" : "Reject"}
            danger={ask === "reject"}
            busy={busy}
            onConfirm={run}
            onClose={() => setAsk(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

/* ── Main: drop into the profile / account settings page ── */
export default function AccountTransfer({ token, onSignedOut }) {
  const [status, setStatus] = useState(null);
  const [open, setOpen] = useState(false);

  const refresh = useCallback(async () => {
    if (!token) return;
    try {
      setStatus(await fetchTransferStatus(token));
    } catch {
      /* the modal shows its own error */
    }
  }, [token]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const outgoing = status?.outgoing;
  const incoming = status?.incoming || [];

  return (
    <div className="atx-section" id="account-transfer">
      {incoming.map((req) => (
        <IncomingCard key={req.id} req={req} token={token} onDone={refresh} />
      ))}

      <button className="atx-row" onClick={() => setOpen(true)}>
        <span className="atx-row-icon">
          <FiRepeat size={16} />
        </span>
        <span className="atx-row-text">
          <span className="atx-row-label">Transfer account</span>
          <span className="atx-row-desc">{outgoing ? `Waiting for ${outgoing.destination_email} to accept` : "Move this account to another account you own"}</span>
        </span>
        <FiChevronRight className="atx-row-chev" />
      </button>

      <AnimatePresence>{open && <TransferModal token={token} onClose={() => setOpen(false)} onSignedOut={onSignedOut} onChanged={refresh} />}</AnimatePresence>
    </div>
  );
}
