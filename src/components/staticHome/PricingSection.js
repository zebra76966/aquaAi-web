import "./PricingSection.css";
import { useState, useEffect, useRef } from "react";
import { Canvas } from "@react-three/fiber";
import { Suspense } from "react";
import { useFrame } from "@react-three/fiber";
import { FiCheck, FiLock, FiX, FiAlertCircle } from "react-icons/fi";
import FishModel from "./FishModel";
import { useNavigate } from "react-router-dom";

/* ── API ─────────────────────────────────────────────── */
const API_BASE = "https://api.aquaai.uk/api/v1";
const PLANS_URL = `${API_BASE}/subscription/subscription/public-plans/`;

/* ── Fish for promo banner (same pattern as CTABanner) ── */
function SwimmingFish({ speed = 1, radius = 1.2, phaseOffset = 0 }) {
  const groupRef = useRef();
  const t = useRef(phaseOffset);

  useFrame((_, delta) => {
    t.current += delta * speed * 0.4;
    if (!groupRef.current) return;
    const denom = 1 + Math.sin(t.current) ** 2;
    const x = (radius * Math.cos(t.current)) / denom;
    const z = (radius * Math.sin(t.current) * Math.cos(t.current)) / denom;
    const dx = -(radius * Math.sin(t.current) * (2 + Math.sin(t.current) ** 2)) / denom ** 2;
    const dz = (radius * Math.cos(2 * t.current)) / denom;
    groupRef.current.position.set(x, 0, z);
    groupRef.current.rotation.set(0, Math.atan2(dx, dz), 0);
  });

  return (
    <group ref={groupRef} rotation={[Math.PI / 2, 0, 0]}>
      <FishModel animationSpeed={speed} />
    </group>
  );
}

function BannerFish({ className, speed, phaseOffset }) {
  return (
    <div className={`pb-fish ${className}`}>
      <Canvas camera={{ position: [0, 6, 0], fov: 45, up: [0, 0, -1] }}>
        <ambientLight intensity={2.5} />
        <directionalLight position={[5, 8, 5]} intensity={2.2} />
        <directionalLight position={[-5, 4, -5]} intensity={1} />
        <Suspense fallback={null}>
          <SwimmingFish speed={speed} radius={1.4} phaseOffset={phaseOffset} />
        </Suspense>
      </Canvas>
    </div>
  );
}

/* ── Promo Banner ─────────────────────────────────────── */
function PromoBanner({ usersPromo, breederPromo, onDismiss }) {
  const hasUserPromo = usersPromo?.available;
  // Breeders no longer have a subscription promo (Policy Pack v3.3)
  if (!hasUserPromo) return null;

  return (
    <div className="pb-banner">
      {/* Ripple rings */}
      <div className="pb-ripple pb-ripple--1" />
      <div className="pb-ripple pb-ripple--2" />
      <div className="pb-ripple pb-ripple--3" />

      {/* Fish */}
      <BannerFish className="pb-fish--a" speed={0.85} phaseOffset={0} />
      <BannerFish className="pb-fish--b" speed={1.1} phaseOffset={Math.PI} />

      {/* Content */}
      <div className="pb-content">
        <div className="pb-text">
          <div className="d-flex align-items-center gap-2 mb-2">
            <div className="pb-icon">
              <FiAlertCircle />
            </div>{" "}
            <p className="pb-headline mb-0 pb-0">Launch Pricing is Live!</p>
          </div>
          <p className="pb-body">
            {hasUserPromo && (
              <span>
                <strong>{usersPromo.slots_remaining}</strong> Subscribers spots left.{" "}
              </span>
            )}

            <hr />

            {/* Client wording, 5 Dec 2026 */}
            <span className="d-block mt-2">
              The first 1,000 qualifying <strong>Premium and Pro</strong> subscribers pay <strong>£11.99/month</strong> (Premium) or <strong>£19.99/month</strong> (Pro) when they subscribe at
              aquaai.uk.
            </span>
            <span className="d-block">vs normal monthly price of £14.99 and £24.99</span>

            <span className="d-block mt-3">
              <strong>Breeders and Consultants pay NO SUBSCRIPTION.</strong>
            </span>
            <span className="d-block">
              The first 100 Breeders and first 100 Consultants qualify for <strong>50% off rate of 5% for 12 months</strong>
            </span>

            <span className="d-block mt-3 fw-bold fs-6">Keep your price for as long as your subscription continues.</span>
          </p>
          <div className="pb-lock mt-3">
            <FiLock /> Yours while you stay subscribed ·{" "}
            <a href="/policies/aquaai_pricing_and_promotions.html" target="_blank" rel="noopener noreferrer" style={{ color: "inherit", textDecoration: "underline" }}>
              Terms
            </a>
          </div>
        </div>
      </div>

      {/* Dismiss */}
      <button className="pb-dismiss" onClick={onDismiss} aria-label="Dismiss">
        <FiX />
      </button>
    </div>
  );
}

/* ── Helpers ──────────────────────────────────────────── */
const fmt = (n) => (n === 0 ? "£0" : `£${Number(n).toFixed(2)}`);

function featureLabel(key, value) {
  const MAP = {
    max_habitats: (v) => `${v} Habitat${v === 1 ? "" : v === "Unlimited" ? "s (inc. Pond)" : "s"}`,
    allow_pond: () => "Pond Support",
    disease_detection: () => "Disease Detection",
    water_parameter_interpretation: () => "Water Parameter Interpretation",
    ai_chat: (_, p) => (p?.ai_chat_monthly_limit ? `AI Chat (${p.ai_chat_monthly_limit}/mo)` : "AI Chat"),
    ai_maintenance_suggestions: () => "AI Maintenance Suggestions",
    historical_tracking: () => "Historical Tracking",
    advanced_analytics: () => "Advanced Analytics",
    preventative_alerts: () => "Preventative Alerts",
    priority_inference: () => "Priority AI Inference",
    data_export: () => "Data Export",
    marketplace_sell: () => "Marketplace — Buy & Sell",
    consultant_booking: () => "Consultant Booking",
    consultant_contact: () => "Direct Consultant Contact",
    breeder_contact: () => "Direct Breeder Contact",
    priority_inquiries: () => "Priority Inquiries",
    become_breeder: () => "Apply as Breeder",
    become_consultant: () => "Apply as Consultant",
    // breeder-specific
    can_list_breeders: () => "List Breeder Stock",
    can_manage_inventory: () => "Manage Inventory",
    priority_breeder_listing: () => "Priority Listing",
    breeder_analytics: () => "Breeder Analytics",
  };
  // Skip false-y values and the raw limit field (shown inside ai_chat label)
  if (key === "ai_chat_monthly_limit") return null;
  if (value === false || value === 0 || value === null) return null;
  const fn = MAP[key];
  return fn ? fn(value) : null;
}

function planFeatureList(features) {
  const items = [];
  Object.entries(features).forEach(([k, v]) => {
    if (k === "breeder_specific" && typeof v === "object") {
      Object.entries(v).forEach(([bk, bv]) => {
        const l = featureLabel(bk, bv, features);
        if (l) items.push(l);
      });
    } else {
      const l = featureLabel(k, v, features);
      if (l) items.push(l);
    }
  });
  return items;
}

/* ── Single Plan Card ─────────────────────────────────── */
function PlanCard({ plan, annual, highlight, popularLabel }) {
  const navigate = useNavigate();

  const pricing = annual ? plan.yearly : plan.monthly;
  const hasPromo = plan.promotion?.available;
  const price = hasPromo ? pricing.promo_price : pricing.discounted_price;
  const origPrice = hasPromo ? pricing.original_price : null;
  const isFree = price === 0 && (!origPrice || origPrice === 0);
  const features = planFeatureList(plan.features);

  return (
    <div className={`pricing-card${highlight ? " pricing-card--highlight" : ""}`}>
      {popularLabel && <div className="pricing-popular">{popularLabel}</div>}

      <h3 className="pricing-plan-name">{plan.name}</h3>

      <div className="pricing-price">
        <span className="pricing-promo">{isFree ? "Free" : fmt(price)}</span>
        {!isFree && origPrice && origPrice !== price && <span className="pricing-orig fw-bold">{fmt(origPrice)}</span>}
        {!isFree && <span className="pricing-period">{annual ? "/yr" : "/mo"}</span>}
      </div>

      {hasPromo && !isFree && (
        <p className="pricing-promo-note">
          <FiLock size={13} /> Launch price — {plan.promotion.slots_remaining} spots left. Yours while you stay subscribed.
        </p>
      )}

      {annual && plan.yearly?.savings > 0 && (
        <p className="pricing-savings">
          Save {fmt(plan.yearly.savings)} ({plan.yearly.savings_percent}%) vs monthly
        </p>
      )}

      <ul className="pricing-features">
        {features.map((f) => (
          <li key={f}>
            <FiCheck className="pricing-check" />
            {f}
          </li>
        ))}
      </ul>

      <button
        onClick={() => {
          navigate(popularLabel === "Breeder Plan" ? "/register/?isprovider=true" : "/register/");
        }}
        className={`pricing-cta${highlight ? " pricing-cta--primary" : ""}`}
      >
        {plan.key === "free" ? "Get Started Free" : "Get Started"}
      </button>
    </div>
  );
}

/* ── Tab views ────────────────────────────────────────── */
function UserPlans({ plans, annual }) {
  const userKeys = ["free", "premium", "pro"];
  const userPlans = userKeys.map((k) => plans.find((p) => p.key === k)).filter(Boolean);
  return (
    <div className="pricing-grid">
      {userPlans.map((plan) => (
        <PlanCard key={plan.key} plan={plan} annual={annual} highlight={plan.key === "premium"} popularLabel={plan.key === "premium" ? "Most Popular" : null} />
      ))}
    </div>
  );
}

// Breeders pay no subscription (Policy Pack v3.3): 7% commission on in-app sales,
// 5% for the first 100 approved breeders for 12 months.
function BreederPlan() {
  const navigate = useNavigate();
  const features = [
    "Your own store in the Aqua AI app",
    "Manage species and stock",
    "Collection and delivery orders",
    "Analytics dashboard",
    "Trust intelligence",
    "7% commission on in-app sales, including card and payout fees",
  ];
  return (
    <div className="pricing-single-wrap">
      <div className="pricing-card pricing-card--highlight pricing-card--wide">
        <div className="pricing-popular">Breeder</div>
        <h3 className="pricing-plan-name">Aquatic Breeders</h3>
        <div className="pricing-price">
          <span className="pricing-promo">£0</span>
          <span className="pricing-period fw-bold "> subscription</span>
        </div>
        <p className="pricing-promo-note">
          <FiLock size={13} /> Founding rate: the first 100 approved breeders pay 5% for 12 months.
        </p>
        <ul className="pricing-features">
          {features.map((f) => (
            <li key={f}>
              <FiCheck className="pricing-check" />
              {f}
            </li>
          ))}
        </ul>
        <button onClick={() => navigate("/register/?isprovider=true")} className="pricing-cta pricing-cta--primary">
          Apply as Breeder
        </button>
      </div>
      <p style={{ textAlign: "center", marginTop: 16 }}>
        <a href="/why-sell-with-us" style={{ color: "#00e5ff", fontWeight: 600, textDecoration: "none" }}>
          Why breeders sell with Aqua AI &rarr;
        </a>
      </p>
    </div>
  );
}

function ConsultantPlan() {
  const navigate = useNavigate();
  const features = [
    "Service listing",
    "Calendar management",
    "Booking management",
    "Client data access",
    "Analytics dashboard",
    "Trust intelligence",
    "No subscription: clients pay a 10% booking fee in the app",
  ];
  return (
    <div className="pricing-single-wrap">
      <div className="pricing-card pricing-card--highlight pricing-card--wide">
        <div className="pricing-popular">Consultant Plan</div>
        <h3 className="pricing-plan-name">Aquatic Professionals</h3>
        <div className="pricing-price">
          <span className="pricing-promo">£0</span>
          <span className="pricing-period fw-bold "> subscription</span>
        </div>
        <p className="pricing-promo-note">
          <FiLock size={13} /> Founding rate: a 5% booking fee for the first 100 approved consultants, for 12 months.
        </p>
        <ul className="pricing-features">
          {features.map((f) => (
            <li key={f}>
              <FiCheck className="pricing-check" />
              {f}
            </li>
          ))}
        </ul>
        <button
          onClick={() => {
            navigate("/register/?isprovider=true");
          }}
          className="pricing-cta pricing-cta--primary"
        >
          Apply as Consultant
        </button>
      </div>
      <p style={{ textAlign: "center", marginTop: 16 }}>
        <a href="/why-partner-with-us" style={{ color: "#00e5ff", fontWeight: 600, textDecoration: "none" }}>
          Why consultants partner with Aqua AI &rarr;
        </a>
      </p>
    </div>
  );
}

/* ── Main Section ─────────────────────────────────────── */
export default function PricingSection() {
  const [tab, setTab] = useState("users");
  const [annual, setAnnual] = useState(false);
  const [plans, setPlans] = useState([]);
  const [promo, setPromo] = useState({ users: null, breeder: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showBanner, setShowBanner] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(PLANS_URL);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        setPlans(json.data.plans);
        setPromo({
          users: json.data.users_promo,
          breeder: json.data.breeder_promo,
        });
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const anyPromo = promo.users?.available;

  return (
    <section className="pricing-section" id="pricing">
      <div className="pricing-inner">
        {/* Promo banner */}
        {!loading && !error && anyPromo && showBanner && <PromoBanner usersPromo={promo.users} breederPromo={promo.breeder} onDismiss={() => setShowBanner(false)} />}

        {/* <PromoBanner usersPromo={promo.users} breederPromo={promo.breeder} onDismiss={() => setShowBanner(false)} /> */}

        <div className="pricing-heading">
          <p className="pricing-eyebrow">Pricing</p>
          <h2 className="pricing-title">
            Choose the <span className="pricing-accent">perfect plan</span>
          </h2>
        </div>

        <div className="pricing-tabs">
          {["users", "breeders", "consultants"].map((t) => (
            <button key={t} className={`pricing-tab${tab === t ? " active" : ""}`} onClick={() => setTab(t)}>
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>

        {tab === "users" && (
          <div className="pricing-toggle">
            <span className={!annual ? "toggle-active" : ""}>Monthly</span>
            <button className={`toggle-switch${annual ? " on" : ""}`} onClick={() => setAnnual(!annual)} aria-label="Toggle annual billing">
              <span className="toggle-thumb" />
            </button>
            <span className={annual ? "toggle-active" : ""}>
              Annual <em>save up to 20%</em>
            </span>
          </div>
        )}

        {/* Loading skeleton */}
        {loading && (
          <div className="pricing-skeleton">
            {[1, 2, 3].map((i) => (
              <div key={i} className="pricing-skeleton-card" />
            ))}
          </div>
        )}

        {/* Error state */}
        {!loading && error && (
          <div className="pricing-error">
            <FiAlertCircle />
            <p>Could not load pricing. Please try refreshing.</p>
            <small>{error}</small>
          </div>
        )}

        {/* Plans */}
        {!loading && !error && (
          <>
            {tab === "users" && <UserPlans plans={plans} annual={annual} />}
            {tab === "breeders" && <BreederPlan />}
            {tab === "consultants" && <ConsultantPlan />}
          </>
        )}
      </div>
    </section>
  );
}
