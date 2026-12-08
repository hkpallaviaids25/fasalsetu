import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Play,
  ShieldCheck,
  Sprout,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { useI18n } from '../i18n';
import { LANGUAGE_OPTIONS } from '../i18n/types';
import {
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_SECONDS,
  SEEDED_OFFICERS,
  SIMULATED_OTP,
  findAccountByAadhaarHash,
  findSeededOfficer,
  formatAadhaarDisplay,
  hashAadhaar,
  saveNewAccount,
  stripNonDigits,
  validateAadhaarVerhoeff,
} from '../lib/auth';
import { AuthUser, LanguageCode, UserRole } from '../types';

interface LoginScreenProps {
  onLoginSuccess: (user: AuthUser) => void;
  onStartDemo: () => void;
}

type AuthStep = 'role' | 'identifier' | 'otp' | 'signup';

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLoginSuccess, onStartDemo }) => {
  const { lang, setLang, t } = useI18n();

  const [step, setStep] = useState<AuthStep>('role');
  const [role, setRole] = useState<UserRole>('farmer');

  // Aadhaar / Officer ID state
  const [aadhaarDigits, setAadhaarDigits] = useState('');
  const [maskAadhaar, setMaskAadhaar] = useState(true);
  const [officerIdInput, setOfficerIdInput] = useState('');
  const [idError, setIdError] = useState<string | null>(null);

  // OTP state
  const [otpInput, setOtpInput] = useState('');
  const [otpError, setOtpError] = useState<string | null>(null);
  const [attemptsLeft, setAttemptsLeft] = useState(OTP_MAX_ATTEMPTS);
  const [resendSeconds, setResendSeconds] = useState(OTP_RESEND_SECONDS);

  // Pending hash after Aadhaar checksum & OTP verification
  const [pendingHash, setPendingHash] = useState<{ hash: string; last4: string } | null>(null);

  // Create Account state
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [village, setVillage] = useState('');
  const [district, setDistrict] = useState('');
  const [stateName, setStateName] = useState('');
  const [preferredLang, setPreferredLang] = useState<LanguageCode>(lang);
  const [consentChecked, setConsentChecked] = useState(false);
  const [signupError, setSignupError] = useState<string | null>(null);

  useEffect(() => {
    if (step !== 'otp' || resendSeconds <= 0) return;
    const timer = window.setTimeout(() => setResendSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [step, resendSeconds]);

  const handleChooseRole = (chosen: UserRole) => {
    setRole(chosen);
    setIdError(null);
    setOtpError(null);
    setOtpInput('');
    setStep('identifier');
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setIdError(null);

    if (role === 'officer') {
      const found = findSeededOfficer(officerIdInput);
      if (!found) {
        setIdError('Officer ID not found in seeded mandi list (try OFF-MH-101, OFF-KA-204, or OFF-UP-309).');
        return;
      }
      setAttemptsLeft(OTP_MAX_ATTEMPTS);
      setResendSeconds(OTP_RESEND_SECONDS);
      setOtpInput('');
      setOtpError(null);
      setStep('otp');
      return;
    }

    const check = validateAadhaarVerhoeff(aadhaarDigits);
    if (!check.valid) {
      setIdError(check.reason || 'Invalid Aadhaar number.');
      return;
    }

    try {
      const hashed = await hashAadhaar(aadhaarDigits);
      setPendingHash(hashed);
      setAttemptsLeft(OTP_MAX_ATTEMPTS);
      setResendSeconds(OTP_RESEND_SECONDS);
      setOtpInput('');
      setOtpError(null);
      setStep('otp');
    } catch {
      setIdError('Could not verify Aadhaar hash in this browser. Please try again.');
    }
  };

  const handleResendOtp = () => {
    if (resendSeconds > 0) return;
    setAttemptsLeft(OTP_MAX_ATTEMPTS);
    setResendSeconds(OTP_RESEND_SECONDS);
    setOtpInput('');
    setOtpError(null);
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setOtpError(null);

    if (attemptsLeft <= 0) {
      setOtpError(t.auth.otpLocked);
      return;
    }

    if (otpInput.trim() !== SIMULATED_OTP) {
      const next = attemptsLeft - 1;
      setAttemptsLeft(next);
      setOtpError(
        next <= 0
          ? t.auth.otpLocked
          : `Incorrect OTP. ${t.auth.attemptsLeft}: ${next}. (Test OTP is ${SIMULATED_OTP})`
      );
      return;
    }

    if (role === 'officer') {
      const officer = findSeededOfficer(officerIdInput);
      if (!officer) return;
      onLoginSuccess({
        id: `off-${officer.officerId}`,
        role: 'officer',
        name: officer.name,
        officerId: officer.officerId,
        district: officer.district,
        state: officer.state,
        mobile: officer.mobile,
        language: lang,
        isDemo: false,
      });
      return;
    }

    if (!pendingHash) return;
    const existing = findAccountByAadhaarHash(role, pendingHash.hash);
    if (existing) {
      setLang(existing.language);
      onLoginSuccess(existing);
      return;
    }

    // New Aadhaar -> Create account step
    setPreferredLang(lang);
    setSignupError(null);
    setStep('signup');
  };

  const handleCreateAccount = (e: React.FormEvent) => {
    e.preventDefault();
    setSignupError(null);

    if (fullName.trim().length < 2) {
      setSignupError('Please enter your full name.');
      return;
    }
    const cleanMobile = mobile.replace(/\D/g, '');
    if (cleanMobile.length !== 10) {
      setSignupError('Enter a valid 10-digit mobile number.');
      return;
    }
    if (!village.trim() || !district.trim() || !stateName.trim()) {
      setSignupError('Please enter your village/town, district, and state.');
      return;
    }
    if (!consentChecked) {
      setSignupError('Please tick the consent box to continue.');
      return;
    }
    if (!pendingHash) return;

    const newUser: AuthUser = {
      id: `${role}-${pendingHash.last4}-${Date.now()}`,
      role,
      name: fullName.trim(),
      mobile: cleanMobile,
      village: village.trim(),
      district: district.trim(),
      state: stateName.trim(),
      aadhaarLast4: pendingHash.last4,
      aadhaarHash: pendingHash.hash,
      language: preferredLang,
      isDemo: false,
    };

    saveNewAccount(newUser);
    setLang(preferredLang);
    onLoginSuccess(newUser);
  };

  const roleCards: {
    id: UserRole;
    title: string;
    desc: string;
    icon: React.FC<{ className?: string }>;
  }[] = [
    { id: 'farmer', title: t.roleFarmer, desc: t.auth.farmerRoleDesc, icon: Sprout },
    { id: 'officer', title: t.roleOfficer, desc: t.auth.officerRoleDesc, icon: ShieldCheck },
  ];

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--fs-bg)' }}>
      {/* Top Bar with Try Demo in top-right */}
      <header
        className="border-b px-4 py-3"
        style={{
          backgroundColor: 'var(--fs-card)',
          borderColor: 'var(--fs-border)',
        }}
      >
        <div className="max-w-[1040px] mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Logo size={36} className="shrink-0" />
            <div className="min-w-0">
              <h1 className="text-[16px] font-semibold leading-tight truncate">{t.appName}</h1>
              <p className="text-[12px] leading-tight truncate" style={{ color: 'var(--fs-text-muted)' }}>
                {t.tagline}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label className="sr-only" htmlFor="login-lang-select">
              Language
            </label>
            <select
              id="login-lang-select"
              value={lang}
              onChange={(e) => setLang(e.target.value as LanguageCode)}
              className="min-h-[44px] rounded-xl border px-2.5 text-[12px] font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--fs-card)',
                borderColor: 'var(--fs-border)',
                color: 'var(--fs-text)',
              }}
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.nativeLabel}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onStartDemo}
              className="fs-tap min-h-[44px] px-4 rounded-xl text-white text-[14px] font-semibold flex items-center gap-1.5 cursor-pointer"
              style={{ backgroundColor: 'var(--fs-primary)' }}
            >
              <Play className="w-4 h-4" />
              <span>{t.tryDemo}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Centered Content */}
      <main className="flex-1 flex items-center justify-center p-4 md:p-6">
        <div className="w-full max-w-[880px] grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Left Context Column on Desktop */}
          <div className="md:col-span-5 space-y-4">
            <div className="fs-card p-6 space-y-4">
              <h2 className="text-[20px] font-semibold leading-snug">{t.tagline}</h2>
              <p className="text-[14px]" style={{ color: 'var(--fs-text-muted)' }}>
                Check crop grades from a photo, read mandi prices and 7-day estimates, compare buyer payouts after transport, and book a gate slot.
              </p>
              <div className="pt-2 border-t space-y-2 text-[12px]" style={{ borderColor: 'var(--fs-border)', color: 'var(--fs-text-muted)' }}>
                <p>Prototype sign-in only. No live UIDAI call is made.</p>
                <p>{t.auth.aadhaarNote}</p>
              </div>
            </div>
          </div>

          {/* Right Auth Flow Card */}
          <div className="md:col-span-7 fs-card p-6 space-y-4">
            {step === 'role' && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-[20px] font-semibold">{t.auth.chooseRole}</h2>
                  <p className="text-[14px] mt-1" style={{ color: 'var(--fs-text-muted)' }}>
                    Pick your role to sign in or create an account.
                  </p>
                </div>

                <div className="space-y-2">
                  {roleCards.map(({ id, title, desc, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleChooseRole(id)}
                      className="fs-tap w-full min-h-[64px] p-4 rounded-xl border text-left flex items-center justify-between gap-4 cursor-pointer hover:border-[var(--fs-primary)]"
                      style={{
                        backgroundColor: 'var(--fs-card-muted)',
                        borderColor: 'var(--fs-border)',
                      }}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: 'var(--fs-primary-soft)',
                            color: 'var(--fs-primary)',
                          }}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[16px] font-semibold">{title}</p>
                          <p className="text-[12px] mt-0.5" style={{ color: 'var(--fs-text-muted)' }}>
                            {desc}
                          </p>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 shrink-0" style={{ color: 'var(--fs-primary)' }} />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {step === 'identifier' && (
              <form onSubmit={handleSendOtp} className="space-y-4">
                <button
                  type="button"
                  onClick={() => setStep('role')}
                  className="inline-flex items-center gap-1.5 text-[14px] font-semibold min-h-[44px] cursor-pointer"
                  style={{ color: 'var(--fs-primary)' }}
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{t.auth.backToRole}</span>
                </button>

                <div>
                  <h2 className="text-[20px] font-semibold">
                    {role === 'farmer' ? t.roleFarmer : t.roleOfficer}
                  </h2>
                  <p className="text-[12px] mt-1" style={{ color: 'var(--fs-text-muted)' }}>
                    {role === 'officer' ? t.auth.officerNote : t.auth.aadhaarNote}
                  </p>
                </div>

                {role === 'officer' ? (
                  <div className="space-y-2">
                    <label htmlFor="officer-id-input" className="block text-[14px] font-semibold">
                      {t.auth.officerIdLabel}
                    </label>
                    <input
                      id="officer-id-input"
                      type="text"
                      value={officerIdInput}
                      onChange={(e) => setOfficerIdInput(e.target.value)}
                      placeholder="OFF-MH-101"
                      className="w-full min-h-[48px] rounded-xl border px-3 text-[16px] font-mono-num uppercase"
                      style={{
                        backgroundColor: 'var(--fs-card)',
                        borderColor: 'var(--fs-border)',
                        color: 'var(--fs-text)',
                      }}
                    />
                    <div className="flex flex-wrap gap-2 pt-1">
                      {SEEDED_OFFICERS.map((off) => (
                        <button
                          key={off.officerId}
                          type="button"
                          onClick={() => setOfficerIdInput(off.officerId)}
                          className="fs-tap min-h-[44px] px-3 rounded-xl border text-[12px] font-mono-num cursor-pointer"
                          style={{
                            backgroundColor: 'var(--fs-card-muted)',
                            borderColor: 'var(--fs-border)',
                          }}
                        >
                          {off.officerId}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <label htmlFor="aadhaar-input" className="block text-[14px] font-semibold">
                      {t.auth.aadhaarLabel}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id="aadhaar-input"
                        type="text"
                        inputMode="numeric"
                        value={
                          maskAadhaar
                            ? formatAadhaarDisplay(aadhaarDigits, true)
                            : formatAadhaarDisplay(aadhaarDigits, false)
                        }
                        onChange={(e) => {
                          const typed = e.target.value;
                          if (maskAadhaar && typed.includes('X')) {
                            const prevDisplay = formatAadhaarDisplay(aadhaarDigits, true);
                            const rawOnly = typed.replace(/[^0-9]/g, '');
                            if (rawOnly.length >= 12) {
                              setAadhaarDigits(stripNonDigits(rawOnly));
                            } else if (typed.length < prevDisplay.length) {
                              setAadhaarDigits((prev) => prev.slice(0, -1));
                            } else {
                              const prevVisibleDigits = prevDisplay.replace(/[^0-9]/g, '');
                              const extra = rawOnly.slice(prevVisibleDigits.length);
                              if (extra) {
                                setAadhaarDigits((prev) => stripNonDigits(prev + extra));
                              } else if (rawOnly.length > 0) {
                                setAadhaarDigits((prev) => stripNonDigits(prev + rawOnly.slice(-1)));
                              }
                            }
                          } else {
                            setAadhaarDigits(stripNonDigits(typed));
                          }
                        }}
                        placeholder="4991 1866 5246"
                        className="flex-1 min-h-[48px] rounded-xl border px-3 text-[16px] font-mono-num"
                        style={{
                          backgroundColor: 'var(--fs-card)',
                          borderColor: 'var(--fs-border)',
                          color: 'var(--fs-text)',
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setMaskAadhaar((m) => !m)}
                        aria-label={maskAadhaar ? 'Show Aadhaar digits' : 'Mask Aadhaar digits'}
                        className="fs-tap min-h-[48px] min-w-[48px] rounded-xl border flex items-center justify-center cursor-pointer"
                        style={{
                          backgroundColor: 'var(--fs-card-muted)',
                          borderColor: 'var(--fs-border)',
                        }}
                      >
                        {maskAadhaar ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-1 text-[12px]">
                      <span style={{ color: 'var(--fs-text-muted)' }}>Test Aadhaar:</span>
                      <button
                        type="button"
                        onClick={() => setAadhaarDigits('499118665246')}
                        className="fs-tap min-h-[44px] px-3 rounded-xl border font-mono-num cursor-pointer"
                        style={{ backgroundColor: 'var(--fs-card-muted)', borderColor: 'var(--fs-border)' }}
                      >
                        4991 1866 5246
                      </button>
                      <button
                        type="button"
                        onClick={() => setAadhaarDigits('234123412346')}
                        className="fs-tap min-h-[44px] px-3 rounded-xl border font-mono-num cursor-pointer"
                        style={{ backgroundColor: 'var(--fs-card-muted)', borderColor: 'var(--fs-border)' }}
                      >
                        2341 2341 2346
                      </button>
                    </div>
                  </div>
                )}

                {idError && (
                  <p className="text-[12px] flex items-center gap-1.5 font-semibold" style={{ color: 'var(--fs-danger)' }}>
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{idError}</span>
                  </p>
                )}

                <button
                  type="submit"
                  className="fs-tap w-full min-h-[48px] rounded-xl text-white text-[16px] font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--fs-primary)' }}
                >
                  {t.auth.sendOtp}
                </button>
              </form>
            )}

            {step === 'otp' && (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <button
                  type="button"
                  onClick={() => setStep('identifier')}
                  className="inline-flex items-center gap-1.5 text-[14px] font-semibold min-h-[44px] cursor-pointer"
                  style={{ color: 'var(--fs-primary)' }}
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>

                <div>
                  <h2 className="text-[20px] font-semibold">{t.auth.otpLabel}</h2>
                  <p className="text-[12px] mt-1" style={{ color: 'var(--fs-text-muted)' }}>
                    {t.auth.otpSimNote}
                  </p>
                </div>

                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  aria-label={t.auth.otpLabel}
                  className="w-full min-h-[48px] rounded-xl border px-3 text-[20px] font-mono-num tracking-widest text-center"
                  style={{
                    backgroundColor: 'var(--fs-card)',
                    borderColor: 'var(--fs-border)',
                    color: 'var(--fs-text)',
                  }}
                />

                {otpError && (
                  <p className="text-[12px] flex items-center gap-1.5 font-semibold" style={{ color: 'var(--fs-danger)' }}>
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{otpError}</span>
                  </p>
                )}

                <div className="flex items-center justify-between text-[12px]">
                  <span style={{ color: 'var(--fs-text-muted)' }}>
                    {t.auth.attemptsLeft}: {attemptsLeft}
                  </span>
                  <button
                    type="button"
                    disabled={resendSeconds > 0}
                    onClick={handleResendOtp}
                    className="min-h-[36px] font-semibold cursor-pointer disabled:opacity-50"
                    style={{ color: 'var(--fs-primary)' }}
                  >
                    {resendSeconds > 0 ? `${t.auth.resendIn} ${resendSeconds}s` : t.auth.resendOtp}
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={attemptsLeft <= 0}
                  className="fs-tap w-full min-h-[48px] rounded-xl text-white text-[16px] font-semibold cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: 'var(--fs-primary)' }}
                >
                  {t.auth.verifyOtp}
                </button>
              </form>
            )}

            {step === 'signup' && (
              <form onSubmit={handleCreateAccount} className="space-y-3">
                <div>
                  <h2 className="text-[20px] font-semibold">{t.auth.createAccountTitle}</h2>
                  <p className="text-[12px] mt-1" style={{ color: 'var(--fs-text-muted)' }}>
                    Aadhaar ending in **** {pendingHash?.last4}. {t.auth.aadhaarNote}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="signup-name" className="block text-[12px] font-semibold mb-1">{t.auth.nameLabel}</label>
                    <input
                      id="signup-name"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border px-3 text-[14px]"
                      style={{ backgroundColor: 'var(--fs-card)', borderColor: 'var(--fs-border)' }}
                    />
                  </div>
                  <div>
                    <label htmlFor="signup-mobile" className="block text-[12px] font-semibold mb-1">{t.auth.mobileLabel}</label>
                    <input
                      id="signup-mobile"
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      className="w-full min-h-[44px] rounded-xl border px-3 text-[14px] font-mono-num"
                      style={{ backgroundColor: 'var(--fs-card)', borderColor: 'var(--fs-border)' }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="signup-village" className="block text-[12px] font-semibold mb-1">{t.auth.villageLabel}</label>
                    <input
                      id="signup-village"
                      type="text"
                      value={village}
                      onChange={(e) => setVillage(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border px-3 text-[14px]"
                      style={{ backgroundColor: 'var(--fs-card)', borderColor: 'var(--fs-border)' }}
                    />
                  </div>
                  <div>
                    <label htmlFor="signup-district" className="block text-[12px] font-semibold mb-1">{t.auth.districtLabel}</label>
                    <input
                      id="signup-district"
                      type="text"
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border px-3 text-[14px]"
                      style={{ backgroundColor: 'var(--fs-card)', borderColor: 'var(--fs-border)' }}
                    />
                  </div>
                  <div>
                    <label htmlFor="signup-state" className="block text-[12px] font-semibold mb-1">{t.auth.stateLabel}</label>
                    <input
                      id="signup-state"
                      type="text"
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border px-3 text-[14px]"
                      style={{ backgroundColor: 'var(--fs-card)', borderColor: 'var(--fs-border)' }}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="signup-lang" className="block text-[12px] font-semibold mb-1">{t.auth.languageLabel}</label>
                  <select
                    id="signup-lang"
                    value={preferredLang}
                    onChange={(e) => setPreferredLang(e.target.value as LanguageCode)}
                    className="w-full min-h-[44px] rounded-xl border px-3 text-[14px]"
                    style={{ backgroundColor: 'var(--fs-card)', borderColor: 'var(--fs-border)' }}
                  >
                    {LANGUAGE_OPTIONS.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.nativeLabel} ({opt.label})
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-start gap-2.5 text-[12px] cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={consentChecked}
                    onChange={(e) => setConsentChecked(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#7b2d8e]"
                  />
                  <span>{t.auth.consentLabel}</span>
                </label>

                {signupError && (
                  <p className="text-[12px] font-semibold" style={{ color: 'var(--fs-danger)' }}>
                    {signupError}
                  </p>
                )}

                <button
                  type="submit"
                  className="fs-tap w-full min-h-[48px] rounded-xl text-white text-[16px] font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--fs-primary)' }}
                >
                  {t.auth.createAccountBtn}
                </button>
              </form>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
