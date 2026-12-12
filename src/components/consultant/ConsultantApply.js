import React, { useState, useEffect, useRef, useCallback, useContext } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Spinner } from "react-bootstrap";
import {
  FaBuilding,
  FaGlobe,
  FaInstagram,
  FaFacebook,
  FaPhone,
  FaMapMarkerAlt,
  FaStar,
  FaCheckCircle,
  FaChevronRight,
  FaShieldAlt,
  FaUserMd,
  FaClipboardList,
  FaCheck,
  FaTimes,
  FaLeaf,
  FaStethoscope,
  FaSearch,
  FaCloudUploadAlt,
  FaFileAlt,
  FaTrashAlt,
  FaPlus,
  FaCalendarAlt,
  FaHashtag,
  FaUniversity,
  FaAward,
  FaExternalLinkAlt,
} from "react-icons/fa";
import { RiArrowLeftLine } from "react-icons/ri";
import { baseUrl } from "../auth/config";
import "./ConsultantApply.css";
import ThemeToggle from "../ThemeToggle";
import { AuthContext } from "../auth/authcontext";

/* ─────────────────────────────────────────────────────
   STEPS — 6 steps, no plan/subscription
───────────────────────────────────────────────────── */
const STEPS_META = [
  { title: "Business Info", subtitle: "Tell us about your consultancy", icon: FaBuilding },
  { title: "Online Presence", subtitle: "Where can clients find you?", icon: FaGlobe },
  { title: "Expertise", subtitle: "Your experience & specialisation", icon: FaUserMd },
  { title: "Insurance", subtitle: "Upload your insurance certificate", icon: FaShieldAlt },
  { title: "Qualifications", subtitle: "Add your consultant certificates", icon: FaAward },
  { title: "Review & Submit", subtitle: "Confirm your details", icon: FaClipboardList },
];

// Step indexes (keeps validation readable if steps move)
const S_INSURANCE = 3;
const S_QUALIFICATIONS = 4;

// Flip to false to make a document optional
const REQUIRE_INSURANCE = true;
const REQUIRE_CERTIFICATE = true;

/* ─────────────────────────────────────────────────────
   DOCUMENT HELPERS
───────────────────────────────────────────────────── */
const MAX_FILE_MB = 10;
const ACCEPTED_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const ACCEPT_ATTR = ".pdf,.jpg,.jpeg,.png,.webp";

const checkFile = (file) => {
  if (!file) return "Please choose a file.";
  const okType = ACCEPTED_TYPES.includes(file.type) || /\.(pdf|jpe?g|png|webp)$/i.test(file.name);
  if (!okType) return "Please upload a PDF, JPG or PNG file.";
  if (file.size > MAX_FILE_MB * 1024 * 1024) return `That file is too big. The limit is ${MAX_FILE_MB} MB.`;
  return "";
};

const fileSize = (bytes) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

// The GET endpoints may return one object, a list, or a paginated list. Normalise to a list.
const asList = (json) => {
  const d = json?.data ?? json?.results ?? json;
  if (Array.isArray(d)) return d;
  if (Array.isArray(d?.results)) return d.results;
  if (d && typeof d === "object" && Object.keys(d).length) return [d];
  return [];
};
const docUrl = (d) => d?.document_url || d?.document || d?.file_url || d?.file || d?.url || "";
const docStatus = (d) => String(d?.status || d?.verification_status || "pending").toLowerCase();
const docDate = (d) => d?.uploaded_at || d?.created_at || d?.updated_at || "";
const fmtDate = (v) => {
  if (!v) return "";
  const dt = new Date(v);
  return isNaN(dt) ? v : dt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};
const STATUS_LABEL = { pending: "Under review", approved: "Approved", verified: "Approved", rejected: "Rejected", expired: "Expired" };

const readError = async (res, fallback) => {
  try {
    const j = await res.json();
    if (j?.message) return j.message;
    if (j?.detail) return j.detail;
    const first = j?.errors ? Object.values(j.errors)[0] : Object.values(j || {})[0];
    if (Array.isArray(first) && first[0]) return String(first[0]);
    if (typeof first === "string") return first;
  } catch {
    /* not JSON */
  }
  return fallback;
};

const EMPTY_CERT = { title: "", issuingBody: "", issueDate: "", expiryDate: "", number: "", file: null };

const TOTAL_STEPS = STEPS_META.length;

/* ─────────────────────────────────────────────────────
   SUB-COMPONENTS (reuse breeder patterns)
───────────────────────────────────────────────────── */
const MobileStepHeader = ({ step, total, onBack }) => (
  <div className="br-mobile-header">
    <button className="br-mobile-back" onClick={onBack} disabled={step === 0}>
      <RiArrowLeftLine size={18} />
    </button>
    <div className="br-mobile-progress-wrap">
      <div className="br-mobile-step-label">
        Step {step + 1} of {total}
      </div>
      <div className="br-mobile-bar-track">
        <motion.div
          className="br-mobile-bar-fill"
          initial={false}
          animate={{ width: `${((step + 1) / total) * 100}%` }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
    </div>
    <div className="br-mobile-dots">
      {Array.from({ length: total }).map((_, i) => (
        <div key={i} className={`br-mobile-dot ${i === step ? "active" : i < step ? "done" : ""}`} />
      ))}
    </div>
  </div>
);

const Field = ({ icon: Icon, children, isTextarea }) => (
  <div className={`br-field ${isTextarea ? "br-field-textarea" : ""}`}>
    <span className="br-field-icon">
      <Icon />
    </span>
    {children}
  </div>
);

const StatusPill = ({ status }) => <span className={`ca-status ca-status-${status}`}>{STATUS_LABEL[status] || status}</span>;

// Drag-and-drop or click-to-choose file box. Shows the chosen file once picked.
const FileDrop = ({ file, onPick, onClear, label, hint }) => {
  const inputRef = useRef(null);
  const [over, setOver] = useState(false);

  const pick = (f) => {
    if (f) onPick(f);
    if (inputRef.current) inputRef.current.value = "";
  };

  if (file) {
    return (
      <div className="ca-file">
        <div className="ca-file-icon">
          <FaFileAlt />
        </div>
        <div className="ca-file-text">
          <div className="ca-file-name">{file.name}</div>
          <div className="ca-file-meta">{fileSize(file.size)}</div>
        </div>
        <button type="button" className="ca-icon-btn" onClick={onClear} aria-label="Remove file">
          <FaTrashAlt size={12} />
        </button>
      </div>
    );
  }

  return (
    <label
      className={`ca-drop ${over ? "over" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        pick(e.dataTransfer.files?.[0]);
      }}
    >
      <input ref={inputRef} type="file" accept={ACCEPT_ATTR} hidden onChange={(e) => pick(e.target.files?.[0])} />
      <FaCloudUploadAlt className="ca-drop-icon" />
      <div className="ca-drop-title">{label}</div>
      <div className="ca-drop-hint">{hint || `PDF, JPG or PNG · up to ${MAX_FILE_MB} MB`}</div>
    </label>
  );
};

/* ─────────────────────────────────────────────────────
   MAIN COMPONENT
───────────────────────────────────────────────────── */
export default function ConsultantApply() {
  const navigate = useNavigate();
  const { token: authToken } = useContext(AuthContext);
  const [searchParams] = useSearchParams();

  const token = authToken ?? searchParams.get("token");

  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Form fields — matches app CreateBusinessProfileScreen exactly
  const [companyName, setCompanyName] = useState("");
  const [bio, setBio] = useState("");
  const [website, setWebsite] = useState("");
  const [instagram, setInstagram] = useState("");
  const [facebook, setFacebook] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [years, setYears] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [agreeGuidelines, setAgreeGuidelines] = useState(false);

  // Insurance + qualification documents
  const [insuranceFile, setInsuranceFile] = useState(null);
  const [insuranceUploaded, setInsuranceUploaded] = useState(false);
  const [existingInsurance, setExistingInsurance] = useState(null); // latest upload on the account, if any
  const [certs, setCerts] = useState([]); // { ...EMPTY_CERT, id, uploaded }
  const [existingCerts, setExistingCerts] = useState([]);
  const [certDraft, setCertDraft] = useState(EMPTY_CERT);
  const [certFormOpen, setCertFormOpen] = useState(true);
  const [certError, setCertError] = useState("");
  const [submitLabel, setSubmitLabel] = useState("Submitting…");
  const appliedRef = useRef(false); // application saved; a retry only re-sends failed uploads

  // Services (fetched but optional — commented out in app too)
  const [servicesList, setServicesList] = useState([]);
  const [selectedServices, setSelectedServices] = useState([]);
  const [loadingServices, setLoadingServices] = useState(false);

  // Fetch services for potential future use
  useEffect(() => {
    if (!token) return;
    (async () => {
      setLoadingServices(true);
      try {
        const res = await fetch(`${baseUrl}/consultants/services/`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const json = await res.json();
        setServicesList(Object.values(json?.data || {}).flat());
      } catch {
        /* silent */
      } finally {
        setLoadingServices(false);
      }
    })();
  }, [token]);

  // Load any documents already on the account (e.g. someone coming back to re-apply)
  const loadDocuments = useCallback(async () => {
    if (!token) return;
    const headers = { Authorization: `Bearer ${token}` };
    try {
      const res = await fetch(`${baseUrl}/consultants/insurance/`, { headers });
      if (res.ok) {
        const list = asList(await res.json()).filter((d) => docUrl(d) || d?.id);
        list.sort((a, b) => new Date(docDate(b) || 0) - new Date(docDate(a) || 0));
        setExistingInsurance(list[0] || null);
      }
    } catch {
      /* silent */
    }
    try {
      const res = await fetch(`${baseUrl}/consultants/certificate/`, { headers });
      if (res.ok) setExistingCerts(asList(await res.json()).filter((d) => d?.title || docUrl(d)));
    } catch {
      /* silent */
    }
  }, [token]);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  useEffect(() => {
    if (existingCerts.length && !certs.length) setCertFormOpen(false);
  }, [existingCerts.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const hasInsurance = !!insuranceFile || (existingInsurance && docStatus(existingInsurance) !== "rejected");
  const usableExistingCerts = existingCerts.filter((c) => !["rejected", "expired"].includes(docStatus(c)));
  const hasCertificate = certs.length > 0 || usableExistingCerts.length > 0;

  const pickInsurance = (f) => {
    const msg = checkFile(f);
    if (msg) return setError(msg);
    setError("");
    setInsuranceFile(f);
    setInsuranceUploaded(false);
  };

  const setDraft = (key) => (e) => setCertDraft((d) => ({ ...d, [key]: e.target.value }));

  const addCert = () => {
    const d = certDraft;
    if (!d.title.trim()) return setCertError("Please enter the certificate title.");
    if (!d.issuingBody.trim()) return setCertError("Please enter who issued the certificate.");
    if (d.issueDate && d.expiryDate && d.expiryDate <= d.issueDate) return setCertError("The expiry date must be after the issue date.");
    if (d.expiryDate && new Date(d.expiryDate) < new Date(new Date().toDateString()))
      return setCertError("This certificate has expired. Please add a current one.");
    const fileMsg = checkFile(d.file);
    if (fileMsg) return setCertError(fileMsg === "Please choose a file." ? "Please upload a copy of the certificate." : fileMsg);
    setCerts((list) => [...list, { ...d, title: d.title.trim(), issuingBody: d.issuingBody.trim(), number: d.number.trim(), id: Date.now(), uploaded: false }]);
    setCertDraft(EMPTY_CERT);
    setCertError("");
    setCertFormOpen(false);
    setError("");
  };

  const removeCert = (id) => setCerts((list) => list.filter((c) => c.id !== id));

  const draftStarted = Object.entries(certDraft).some(([, v]) => (typeof v === "string" ? v.trim() : v));

  const toggleService = (id) => setSelectedServices((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  /* ── Validation ─────────────────────────────────── */
  const validateStep = () => {
    if (step === 0 && (!companyName.trim() || !bio.trim())) {
      setError("Please fill in your Company Name and Bio.");
      return false;
    }
    if (step === 0 && bio.trim().length <= 10) {
      setError("Please tell us a bit more — your bio needs to be more than 10 characters.");
      return false;
    }
    if (step === 1 && !website.trim()) {
      setError("Please enter your website to continue.");
      return false;
    }
    if (step === S_INSURANCE && REQUIRE_INSURANCE && !hasInsurance) {
      setError("Please upload your insurance certificate to continue.");
      return false;
    }
    if (step === S_QUALIFICATIONS && draftStarted) {
      setError("You have a certificate that isn't added yet. Press “Add certificate” or clear it.");
      return false;
    }
    if (step === S_QUALIFICATIONS && REQUIRE_CERTIFICATE && !hasCertificate) {
      setError("Please add at least one qualification certificate to continue.");
      return false;
    }
    if (step === TOTAL_STEPS - 1 && (!agreeTerms || !agreeGuidelines)) {
      setError("You must agree to the Terms and Guidelines to continue.");
      return false;
    }
    setError("");
    return true;
  };

  const handleNext = () => {
    if (validateStep()) setStep((s) => Math.min(s + 1, TOTAL_STEPS - 1));
  };
  const handleBack = () => {
    setError("");
    setStep((s) => Math.max(s - 1, 0));
  };

  /* ── Submit ─────────────────────────────────────── */
  const handleSubmit = async () => {
    if (!validateStep()) return;
    setSubmitting(true);
    setError("");
    const auth = { Authorization: `Bearer ${token}` };

    // 1. Application details (skipped on a retry if they were already saved)
    if (!appliedRef.current) {
      setSubmitLabel("Submitting…");
      try {
        const payload = {
          company_name: companyName,
          bio,
          website,
          instagram,
          facebook,
          business_phone: phone,
          business_address: address,
          years_experience: Number(years) || 0,
          specialization,
          certifications: [...existingCerts.map((c) => c.title), ...certs.map((c) => c.title)].filter(Boolean),
          agree_terms: true,
          agree_guidelines: true,
        };

        const res = await fetch(`${baseUrl}/consultants/apply/`, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...auth },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          setError(await readError(res, "Submission failed. Please check your details."));
          setSubmitting(false);
          return;
        }
        appliedRef.current = true;
      } catch {
        setError("Something went wrong. Please try again.");
        setSubmitting(false);
        return;
      }
    }

    // 2. Documents. Each one is sent once; a retry only sends what failed.
    const failed = [];

    if (insuranceFile && !insuranceUploaded) {
      setSubmitLabel("Uploading insurance…");
      try {
        const fd = new FormData();
        fd.append("document", insuranceFile);
        const res = await fetch(`${baseUrl}/consultants/insurance/`, { method: "POST", headers: auth, body: fd });
        if (res.ok) setInsuranceUploaded(true);
        else failed.push(`insurance certificate (${await readError(res, "upload failed")})`);
      } catch {
        failed.push("insurance certificate");
      }
    }

    const toSend = certs.filter((c) => !c.uploaded);
    for (let i = 0; i < toSend.length; i++) {
      const c = toSend[i];
      setSubmitLabel(toSend.length > 1 ? `Uploading certificate ${i + 1} of ${toSend.length}…` : "Uploading certificate…");
      try {
        const fd = new FormData();
        fd.append("document", c.file);
        fd.append("title", c.title);
        fd.append("issuing_body", c.issuingBody);
        if (c.issueDate) fd.append("issue_date", c.issueDate);
        if (c.expiryDate) fd.append("expiry_date", c.expiryDate);
        if (c.number) fd.append("certificate_number", c.number);
        const res = await fetch(`${baseUrl}/consultants/certificate/`, { method: "POST", headers: auth, body: fd });
        if (res.ok) setCerts((list) => list.map((x) => (x.id === c.id ? { ...x, uploaded: true } : x)));
        else failed.push(`“${c.title}” (${await readError(res, "upload failed")})`);
      } catch {
        failed.push(`“${c.title}”`);
      }
    }

    setSubmitting(false);
    if (failed.length) {
      setError(`Your application is saved, but we couldn't upload: ${failed.join(", ")}. Press Submit to try again.`);
      return;
    }
    navigate("/providers/application/success");
  };

  /* ─────────────────────────────────────────────────
     STEP CONTENT
  ───────────────────────────────────────────────── */
  const stepContent = [
    /* 0 — Business Info */
    <motion.div key="s0" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.25 }}>
      <Field icon={FaBuilding}>
        <input className="br-input" placeholder="Company / Consultancy Name *" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
      </Field>
      <Field icon={FaLeaf} isTextarea>
        <textarea
          className="br-input br-textarea"
          placeholder="Describe your consultancy, your approach, and what makes you stand out… *"
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          rows={5}
        />
      </Field>
      <Field icon={FaPhone}>
        <input className="br-input" placeholder="Business Phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
      </Field>
      <Field icon={FaMapMarkerAlt}>
        <input className="br-input" placeholder="Business Address" value={address} onChange={(e) => setAddress(e.target.value)} />
      </Field>
    </motion.div>,

    /* 1 — Online Presence */
    <motion.div key="s1" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.25 }}>
      <Field icon={FaGlobe}>
        <input className="br-input" placeholder="Website URL *" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </Field>
      <Field icon={FaInstagram}>
        <input className="br-input" placeholder="Instagram handle" value={instagram} onChange={(e) => setInstagram(e.target.value)} />
      </Field>
      <Field icon={FaFacebook}>
        <input className="br-input" placeholder="Facebook page URL" value={facebook} onChange={(e) => setFacebook(e.target.value)} />
      </Field>
    </motion.div>,

    /* 2 — Expertise */
    <motion.div key="s2" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.25 }}>
      <Field icon={FaStar}>
        <input className="br-input" placeholder="Years of Experience" type="number" min="0" value={years} onChange={(e) => setYears(e.target.value)} />
      </Field>
      <Field icon={FaStethoscope}>
        <input
          className="br-input"
          placeholder="Specialisation (e.g. Marine aquariums, Disease diagnosis)"
          value={specialization}
          onChange={(e) => setSpecialization(e.target.value)}
        />
      </Field>
    </motion.div>,

    /* 3 — Insurance */
    <motion.div key="s3" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.25 }}>
      <p className="ca-intro">
        Upload a current certificate for your professional indemnity or public liability insurance. Our team checks it before your profile goes live.
      </p>

      {existingInsurance && !insuranceFile && (
        <div className="ca-existing">
          <div className="ca-file-icon">
            <FaShieldAlt />
          </div>
          <div className="ca-file-text">
            <div className="ca-file-name">Insurance certificate on file</div>
            <div className="ca-file-meta">{docDate(existingInsurance) ? `Uploaded ${fmtDate(docDate(existingInsurance))}` : "Uploaded earlier"}</div>
          </div>
          <StatusPill status={docStatus(existingInsurance)} />
          {docUrl(existingInsurance) && (
            <a className="ca-icon-btn" href={docUrl(existingInsurance)} target="_blank" rel="noreferrer" aria-label="View document">
              <FaExternalLinkAlt size={11} />
            </a>
          )}
        </div>
      )}
      {existingInsurance && !insuranceFile && docStatus(existingInsurance) === "rejected" && (
        <p className="ca-note ca-note-warn">This certificate was rejected. Please upload a new one.</p>
      )}

      <FileDrop
        file={insuranceFile}
        onPick={pickInsurance}
        onClear={() => setInsuranceFile(null)}
        label={existingInsurance ? "Upload a newer certificate" : "Drop your insurance certificate here, or click to choose"}
      />
      {existingInsurance && !insuranceFile && docStatus(existingInsurance) !== "rejected" && (
        <p className="ca-note">You only need to upload again if your cover has changed.</p>
      )}
    </motion.div>,

    /* 4 — Qualifications */
    <motion.div key="s4" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.25 }}>
      <p className="ca-intro">
        Add the qualifications that show your expertise, such as a fish husbandry or aquatic health certificate. You can add more than one.
      </p>

      {(existingCerts.length > 0 || certs.length > 0) && (
        <div className="ca-cert-list">
          {existingCerts.map((c, i) => (
            <div key={`e${c.id ?? i}`} className="ca-cert">
              <div className="ca-file-icon">
                <FaAward />
              </div>
              <div className="ca-file-text">
                <div className="ca-file-name">{c.title || "Certificate"}</div>
                <div className="ca-file-meta">
                  {[c.issuing_body, c.issue_date && `Issued ${fmtDate(c.issue_date)}`, c.expiry_date && `Expires ${fmtDate(c.expiry_date)}`]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
              </div>
              <StatusPill status={docStatus(c)} />
              {docUrl(c) && (
                <a className="ca-icon-btn" href={docUrl(c)} target="_blank" rel="noreferrer" aria-label="View document">
                  <FaExternalLinkAlt size={11} />
                </a>
              )}
            </div>
          ))}
          {certs.map((c) => (
            <div key={c.id} className="ca-cert">
              <div className="ca-file-icon">
                <FaAward />
              </div>
              <div className="ca-file-text">
                <div className="ca-file-name">{c.title}</div>
                <div className="ca-file-meta">
                  {[c.issuingBody, c.issueDate && `Issued ${fmtDate(c.issueDate)}`, c.expiryDate && `Expires ${fmtDate(c.expiryDate)}`, c.file?.name]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
              </div>
              {c.uploaded ? (
                <span className="ca-status ca-status-approved">Uploaded</span>
              ) : (
                <button type="button" className="ca-icon-btn" onClick={() => removeCert(c.id)} aria-label="Remove certificate">
                  <FaTrashAlt size={12} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {certFormOpen ? (
        <div className="ca-cert-form">
          <div className="br-section-label">{certs.length || existingCerts.length ? "Another certificate" : "Certificate details"}</div>
          <Field icon={FaAward}>
            <input
              className="br-input"
              placeholder="Title * (e.g. Level 3 Certificate in Fish Husbandry)"
              value={certDraft.title}
              onChange={setDraft("title")}
            />
          </Field>
          <Field icon={FaUniversity}>
            <input className="br-input" placeholder="Issuing body * (e.g. City & Guilds)" value={certDraft.issuingBody} onChange={setDraft("issuingBody")} />
          </Field>
          <div className="ca-row">
            <label className="ca-date">
              <span>Issue date</span>
              <Field icon={FaCalendarAlt}>
                <input
                  className="br-input"
                  type="date"
                  max={new Date().toISOString().slice(0, 10)}
                  value={certDraft.issueDate}
                  onChange={setDraft("issueDate")}
                />
              </Field>
            </label>
            <label className="ca-date">
              <span>Expiry date (if any)</span>
              <Field icon={FaCalendarAlt}>
                <input className="br-input" type="date" min={certDraft.issueDate || undefined} value={certDraft.expiryDate} onChange={setDraft("expiryDate")} />
              </Field>
            </label>
          </div>
          <Field icon={FaHashtag}>
            <input className="br-input" placeholder="Certificate number (optional)" value={certDraft.number} onChange={setDraft("number")} />
          </Field>
          <FileDrop
            file={certDraft.file}
            onPick={(f) => {
              const msg = checkFile(f);
              if (msg) return setCertError(msg);
              setCertError("");
              setCertDraft((d) => ({ ...d, file: f }));
            }}
            onClear={() => setCertDraft((d) => ({ ...d, file: null }))}
            label="Drop a copy of the certificate here, or click to choose"
          />
          {certError && <p className="ca-note ca-note-warn">{certError}</p>}
          <div className="ca-cert-actions">
            {(certs.length > 0 || existingCerts.length > 0) && (
              <button
                type="button"
                className="br-btn-back"
                onClick={() => {
                  setCertDraft(EMPTY_CERT);
                  setCertError("");
                  setCertFormOpen(false);
                }}
              >
                Cancel
              </button>
            )}
            <button type="button" className="ca-add-btn" onClick={addCert}>
              <FaPlus size={11} /> Add certificate
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="ca-add-another" onClick={() => setCertFormOpen(true)}>
          <FaPlus size={11} /> Add another certificate
        </button>
      )}
    </motion.div>,

    /* 5 — Review & Submit */
    <motion.div key="s5" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.25 }}>
      <div className="br-review-card">
        {[
          ["Company", companyName || "—"],
          ["Phone", phone || "—"],
          ["Address", address || "—"],
          ["Experience", years ? `${years} years` : "—"],
          ["Specialisation", specialization || "—"],
          website && ["Website", website],
        ]
          .filter(Boolean)
          .map(([label, value]) => (
            <div key={label} className="br-review-row">
              <span className="br-review-label">{label}</span>
              <span className="br-review-value">{value}</span>
            </div>
          ))}
        <div className="br-review-row">
          <span className="br-review-label">Insurance</span>
          <span className="br-review-value">{insuranceFile ? insuranceFile.name : existingInsurance ? "On file" : "—"}</span>
        </div>
        <div className="br-review-row">
          <span className="br-review-label">Certificates</span>
          <span className="br-review-value ca-review-wrap">{[...existingCerts.map((c) => c.title), ...certs.map((c) => c.title)].filter(Boolean).join(", ") || "—"}</span>
        </div>
      </div>

      <div className="br-agree" onClick={() => setAgreeTerms((v) => !v)}>
        <div className={`br-agree-box ${agreeTerms ? "checked" : ""}`}>{agreeTerms && <FaCheckCircle size={13} />}</div>
        <p>
          I agree to the{" "}
          <a href="/policies/aquaai_terms_and_conditions.html" target="_blank" rel="noreferrer">
            Terms of Service
          </a>
        </p>
      </div>
      <div className="br-agree" onClick={() => setAgreeGuidelines((v) => !v)}>
        <div className={`br-agree-box ${agreeGuidelines ? "checked" : ""}`}>{agreeGuidelines && <FaCheckCircle size={13} />}</div>
        <p>
          I agree to the{" "}
          <a href="/policies/aquaai_marketplace_policy.html" target="_blank" rel="noreferrer">
            Consultant Community Guidelines
          </a>
        </p>
      </div>
    </motion.div>,
  ];

  const curMeta = STEPS_META[step];
  const StepIcon = curMeta.icon;
  const isLast = step === TOTAL_STEPS - 1;

  return (
    <div className="br-page">
      <div className="br-bg">
        <div className="br-blob br-blob-a" />
        <div className="br-blob br-blob-b" />
        <div className="br-grid" />
      </div>
      <div className="br-theme-btn">
        <ThemeToggle />
      </div>

      <div className="br-layout">
        {/* Sidebar */}
        <motion.aside className="br-sidebar" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4 }}>
          <div className="br-logo">
            <img src="/favicon32.png" alt="AquaAI Logo" className="auth-logo-img" />
            <div>
              <div className="br-logo-name">AquaAI</div>
              <div className="br-logo-sub">Consultant Programme</div>
            </div>
          </div>

          <nav className="br-steps-nav">
            {STEPS_META.map((s, i) => {
              const Icon = s.icon;
              const state = i < step ? "done" : i === step ? "active" : "idle";
              return (
                <div key={i} className={`br-step-item ${state}`}>
                  <div className="br-step-bullet">{state === "done" ? <FaCheckCircle size={13} /> : <Icon size={13} />}</div>
                  <div className="br-step-text">
                    <div className="br-step-name">{s.title}</div>
                    {state === "active" && <div className="br-step-hint">{s.subtitle}</div>}
                  </div>
                  {i < STEPS_META.length - 1 && <div className="br-step-line" />}
                </div>
              );
            })}
          </nav>

          <div className="br-sidebar-footer">
            <FaShieldAlt />
            <span>256-bit encrypted · GDPR compliant</span>
          </div>
        </motion.aside>

        {/* Panel */}
        <motion.div className="br-panel" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.1 }}>
          <MobileStepHeader step={step} total={TOTAL_STEPS} onBack={handleBack} />

          <div className="br-panel-head">
            <div className="br-panel-icon">
              <StepIcon size={18} />
            </div>
            <div>
              <h2 className="br-panel-title">{curMeta.title}</h2>
              <p className="br-panel-sub">{curMeta.subtitle}</p>
            </div>
          </div>

          <div className="br-panel-body">
            <AnimatePresence mode="wait">{stepContent[step]}</AnimatePresence>
          </div>

          <AnimatePresence>
            {error && (
              <motion.div className="br-error" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                ⚠️ {error}
              </motion.div>
            )}
          </AnimatePresence>

          <div className="br-actions">
            {step > 0 && (
              <button className="br-btn-back" onClick={handleBack}>
                <RiArrowLeftLine size={15} /> Back
              </button>
            )}
            <div style={{ flex: 1 }} />
            {!isLast ? (
              <button className="br-btn-next" onClick={handleNext}>
                Continue <FaChevronRight size={12} />
              </button>
            ) : (
              <button className="br-btn-submit" onClick={handleSubmit} disabled={submitting}>
                {submitting ? (
                  <>
                    <Spinner size="sm" animation="border" /> {submitLabel}
                  </>
                ) : (
                  <>
                    <FaClipboardList size={13} /> Submit Application
                  </>
                )}
              </button>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
