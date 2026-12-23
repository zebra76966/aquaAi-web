import React, { useContext, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from "react-router-dom";

import Login from "./components/auth/login";
import Register from "./components/auth/register";
import PasswordReset from "./components/auth/passwordReset";
import PasswordResetVerify from "./components/auth/PasswordResetVerify";

import "bootstrap/dist/css/bootstrap.min.css";
import "./components/master.css";

import { AuthProvider, AuthContext } from "./components/auth/authcontext";
import { ThemeProvider } from "./components/auth/ThemeContext";

import Plans from "./components/auth/Plans";
import Dashboard from "./components/dashboard";
import Tanks from "./components/tanks";
import TankDetail from "./components/TankDetail";
import Profile from "./components/Profile";
import PaymentSuccess from "./components/auth/PaymentSuccess";
import PaymentFail from "./components/auth/PaymentFail";

import BreederApply from "./components/breeder/BreederApply";
import ConsultantApply from "./components/consultant/ConsultantApply";

import AdminDashboard from "./components/admin/AdminDashboard";

import FloatingNav from "./components/FloatingNav";
import AppDownloadBanner from "./components/AppDownloadBanner";

import BreederDashboard from "./components/breeder-dashboard/BreederDashboard";
import ConsultantDashboard from "./components/consultant-dashboard/ConsultantDashboard";

import Home from "./components/staticHome/main";
import AppDownloadSection from "./components/staticHome/AppDownloadSection";
import Navbar from "./components/staticHome/Navbar";
import Footer from "./components/staticHome/Footer";
import UserGuides from "./components/staticHome/UserGuides";
import ContactSection from "./components/staticHome/ContactSection";
import ContactPage from "./components/staticHome/ContactPage";
import FaqsPage from "./components/staticHome/FaqsPage";
import GuidesPage from "./components/staticHome/GuidesPage";
import FeaturesPage from "./components/staticHome/FeaturesPage";
import HowItWorksPage from "./components/staticHome/HowItWorksPage";
import ProviderApplicationStatus from "./components/auth/ProviderApplicationStatus";
import ProviderApplicationSuccess from "./components/auth/ProviderApplicationSuccess";
import UserSignupSuccess from "./components/auth/UserSignupSuccess";
import VerifyEmail from "./components/auth/VerifyEmail";
import PricingPage from "./components/staticHome/PricingPage";
import BreederOutreachPage from "./components/staticHome/BreederOutreachPage";
import ConsultantOutreachPage from "./components/staticHome/ConsultantOutreachPage";

// Legal documents are static pages in public/policies/. These SPA routes just
// hand over to them, so old or short links (/privacy-policy, /terms, /legal…)
// still work when the app is already loaded.
function StaticRedirect({ to }) {
  useEffect(() => {
    window.location.replace(to);
  }, [to]);
  return null;
}

function RoleRedirect() {
  const { token, roles, loading } = useContext(AuthContext);

  if (loading) return null;

  if (!token) return <Navigate to="/" replace />;

  if (roles.includes("admin")) {
    return <Navigate to="/admin" replace />;
  }

  if (roles.includes("breeder")) {
    return <Navigate to="/breeder-dashboard" replace />;
  }

  if (roles.includes("consultant")) {
    return <Navigate to="/consultant-dashboard" replace />;
  }

  return <Navigate to="/plans" replace />;
}

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: "smooth", // change to "auto" if you want instant
    });
  }, [pathname]);

  return null;
}

function AppContent() {
  const location = useLocation();

  const navbarPatterns = [/^\/$/, /^\/faqs$/, /^\/user-guides$/, /^\/features$/, /^\/pricing$/, /^\/how-it-works$/, /^\/about$/, /^\/contact$/, /^\/download$/, /^\/blog(\/.*)?$/];

  const showNavbar = navbarPatterns.some((regex) => regex.test(location.pathname));

  return (
    <>
      {showNavbar && <Navbar />}

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/download" element={<AppDownloadSection />} />
        <Route path="/faqs" element={<FaqsPage />} />
        <Route path="/user-guides" element={<GuidesPage />} />
        <Route path="/guides" element={<Navigate to="/user-guides" replace />} />
        <Route path="/guide" element={<Navigate to="/user-guides" replace />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/features" element={<FeaturesPage />} />
        <Route path="/how-it-works" element={<HowItWorksPage />} />
        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/why-sell-with-us" element={<BreederOutreachPage />} />
        <Route path="/why-partner-with-us" element={<ConsultantOutreachPage />} />
        <Route path="/privacy-policy" element={<StaticRedirect to="/policies/aquaai_privacy_policy.html" />} />
        <Route path="/terms" element={<StaticRedirect to="/policies/aquaai_terms_and_conditions.html" />} />
        <Route path="/legal" element={<StaticRedirect to="/policies/index.html" />} />
        <Route path="/policies" element={<StaticRedirect to="/policies/index.html" />} />
        <Route path="/provider-outreach-privacy" element={<StaticRedirect to="/policies/aquaai_provider_outreach_privacy_notice.html" />} />
        <Route path="/acceptable-use" element={<StaticRedirect to="/policies/aquaai_acceptable_use_policy.html" />} />
        <Route path="/role-redirect" element={<RoleRedirect />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<PasswordReset />} />
        <Route path="/resetpw/verify/:token" element={<PasswordResetVerify />} />
        <Route path="/provider-status" element={<ProviderApplicationStatus />} />
        <Route path="/providers/application/success" element={<ProviderApplicationSuccess />} />
        <Route path="/user-signup/success" element={<UserSignupSuccess />} />
        <Route path="/verify-email/:token" element={<VerifyEmail />} />
        <Route path="/plans" element={<Plans />} />

        <Route path="/payment/success" element={<PaymentSuccess />} />
        <Route path="/payment/fail" element={<PaymentFail />} />

        {/* Regular user routes */}
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/tanks" element={<Tanks />} />
        <Route path="/tanks/:tankId" element={<TankDetail />} />
        <Route path="/profile" element={<Profile />} />

        {/* Role dashboards */}
        <Route path="/breeder-dashboard" element={<BreederDashboard />} />
        <Route path="/consultant-dashboard" element={<ConsultantDashboard />} />

        {/* Admin */}
        <Route path="/breeder" element={<BreederApply />} />
        {/* No breeder subscription any more (Policy Pack v3.3) — old payment links go to the status page */}
        <Route path="/breeder/:breederId/payments/" element={<Navigate to="/provider-status" replace />} />
        <Route path="/consultant" element={<ConsultantApply />} />
        <Route path="/admin" element={<AdminDashboard />} />
        {/* Unknown addresses go home instead of showing a blank page */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <FloatingNav />
      {/* <AppDownloadBanner /> */}

      {showNavbar && <Footer />}
    </>
  );
}

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Router>
          <ScrollToTop />
          <AppContent />
        </Router>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
