import React from 'react';
import {
  ArrowRight, Camera, CheckCircle2, Clock, IndianRupee, Mic,
  PackageCheck, Play, ShieldCheck, TrendingUp, WifiOff,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { useI18n } from '../i18n';

interface LandingScreenProps {
  onGetStarted: () => void;
  onStartDemo: () => void;
}

const L = {
  en: {
    login: 'Login', demo: 'Try Demo', start: 'Get Started',
    badge: 'Made for Indian farmers',
    h1a: 'From your farm', h1b: 'to the right price.',
    sub: 'Check your crop grade from a photo, see mandi prices and the 7-day outlook, skip the queue with a token, and track your payment. All in one place.',
    sample: 'Sample result',
    grade: 'Grade B', score: 'Quality score', defects: 'Defects', conf: 'Confidence',
    why: '5 of 62 onions show light skin peel. Dry, no rot.',
    officer: 'The officer makes the final decision',
    howTitle: 'How it works', howSub: 'Four simple steps',
    steps: [
      ['Take a photo', 'Spread your produce in daylight and click a picture.'],
      ['Get your grade', 'A, B or C with a clear reason you can understand.'],
      ['Pick when and where', 'See prices, a 7-day estimate and your net payout.'],
      ['Book a slot, track it', 'Get a gate token and follow every stage with a QR.'],
    ],
    featTitle: 'Everything a farmer needs',
    feats: [
      ['Photo grading', 'AI-assisted grade with reason. Officer can confirm or change it.'],
      ['Price and forecast', 'Mandi rates, 7-day history, hold-or-sell guidance.'],
      ['Net payout', 'Compare buyers after transport, before you travel.'],
      ['Queue token', 'Book a slot, see the wait, no more standing for hours.'],
      ['Batch tracking', 'Six stages with timestamps and a shareable QR report.'],
      ['Voice and offline', 'Ask by voice. Saved data works with weak network.'],
    ],
    trustTitle: 'Built on trust',
    trust: [
      'AI only assists. The procurement officer decides the final grade.',
      'Only officers can change official prices, and every change is logged.',
      'We store only the last 4 digits of your Aadhaar.',
    ],
    ctaTitle: 'Ready to sell with confidence?', ctaSub: 'Start free. No payment needed.',
    foot: 'Prototype with demo data. Estimates are not price guarantees.',
  },
  hi: {
    login: 'लॉगिन', demo: 'डेमो देखें', start: 'शुरू करें',
    badge: 'भारतीय किसानों के लिए',
    h1a: 'आपके खेत से', h1b: 'सही दाम तक।',
    sub: 'फ़ोटो से फसल का ग्रेड जानें, मंडी भाव और 7 दिन का अनुमान देखें, टोकन से कतार बचाएं और भुगतान ट्रैक करें। सब एक जगह।',
    sample: 'नमूना परिणाम',
    grade: 'ग्रेड B', score: 'गुणवत्ता अंक', defects: 'दोष', conf: 'विश्वास',
    why: '62 में से 5 प्याज़ पर हल्का छिलका उतरा है। सूखे, सड़न नहीं।',
    officer: 'अंतिम फ़ैसला अधिकारी का',
    howTitle: 'यह कैसे काम करता है', howSub: 'चार आसान कदम',
    steps: [
      ['फ़ोटो खींचें', 'दिन की रोशनी में उपज फैलाकर फ़ोटो लें।'],
      ['ग्रेड पाएं', 'A, B या C, साफ़ कारण के साथ।'],
      ['कब और कहाँ बेचें', 'भाव, 7 दिन का अनुमान और शुद्ध कमाई देखें।'],
      ['स्लॉट बुक करें, ट्रैक करें', 'गेट टोकन लें और QR से हर चरण देखें।'],
    ],
    featTitle: 'किसान को जो चाहिए, सब कुछ',
    feats: [
      ['फ़ोटो से ग्रेडिंग', 'कारण सहित AI-सहायक ग्रेड। अधिकारी पुष्टि या बदलाव कर सकते हैं।'],
      ['भाव और अनुमान', 'मंडी भाव, 7 दिन का इतिहास, रुकें या बेचें सुझाव।'],
      ['शुद्ध कमाई', 'जाने से पहले भाड़ा घटाकर खरीदारों की तुलना करें।'],
      ['कतार टोकन', 'स्लॉट बुक करें, इंतज़ार देखें, घंटों खड़े न रहें।'],
      ['बैच ट्रैकिंग', 'छह चरण, समय के साथ, और साझा करने योग्य QR रिपोर्ट।'],
      ['आवाज़ और ऑफ़लाइन', 'बोलकर पूछें। कमज़ोर नेटवर्क में सहेजा डेटा चलता है।'],
    ],
    trustTitle: 'भरोसे पर बना',
    trust: [
      'AI सिर्फ़ मदद करता है। अंतिम ग्रेड खरीद अधिकारी तय करते हैं।',
      'आधिकारिक भाव केवल अधिकारी बदल सकते हैं, हर बदलाव दर्ज होता है।',
      'हम आपके आधार के केवल अंतिम 4 अंक सहेजते हैं।',
    ],
    ctaTitle: 'भरोसे के साथ बेचने के लिए तैयार?', ctaSub: 'मुफ़्त शुरू करें। कोई भुगतान नहीं।',
    foot: 'डेमो डेटा वाला प्रोटोटाइप। अनुमान भाव की गारंटी नहीं हैं।',
  },
};

const STEP_ICONS = [Camera, ShieldCheck, TrendingUp, Clock];
const FEAT_ICONS = [Camera, TrendingUp, IndianRupee, Clock, PackageCheck, Mic];

export const LandingScreen: React.FC<LandingScreenProps> = ({ onGetStarted, onStartDemo }) => {
  const { lang, setLang, t } = useI18n();
  const x = lang === 'hi' ? L.hi : L.en;

  const langBtn = (code: 'en' | 'hi', label: string) => {
    const active = (lang === 'hi' ? 'hi' : 'en') === code;
    return (
      <button
        type="button"
        onClick={() => setLang(code)}
        aria-pressed={active}
        className="min-h-[36px] px-3 text-[12px] font-semibold rounded-lg cursor-pointer"
        style={{
          backgroundColor: active ? 'var(--fs-primary)' : 'transparent',
          color: active ? '#fff' : 'var(--fs-text)',
        }}
      >
        {label}
      </button>
    );
  };

  return (
    <div className="min-h-screen" style={{ backgroundColor: 'var(--fs-bg)', color: 'var(--fs-text)' }}>
      {/* Header */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur"
        style={{ backgroundColor: 'color-mix(in srgb, var(--fs-bg) 88%, transparent)', borderColor: 'var(--fs-border)' }}
      >
        <div className="max-w-[1100px] mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Logo size={36} />
            <span className="text-[18px] font-semibold">{t.appName}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex rounded-xl border p-0.5" style={{ borderColor: 'var(--fs-border)', backgroundColor: 'var(--fs-card)' }}>
              {langBtn('en', 'EN')}
              {langBtn('hi', 'हिन्दी')}
            </div>
            <button
              type="button"
              onClick={onGetStarted}
              className="fs-tap hidden sm:block min-h-[44px] px-4 rounded-xl border text-[14px] font-semibold cursor-pointer"
              style={{ borderColor: 'var(--fs-border)', backgroundColor: 'var(--fs-card)' }}
            >
              {x.login}
            </button>
            <button
              type="button"
              onClick={onStartDemo}
              className="fs-tap min-h-[44px] px-4 rounded-xl text-white text-[14px] font-semibold flex items-center gap-1.5 cursor-pointer"
              style={{ backgroundColor: 'var(--fs-primary)' }}
            >
              <Play className="w-4 h-4" />
              <span>{x.demo}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-0"
          style={{
            background:
              'radial-gradient(900px 400px at 85% -10%, var(--fs-primary-soft), transparent 60%), radial-gradient(700px 360px at 0% 100%, var(--fs-success-soft), transparent 60%)',
          }}
        />
        <div className="relative max-w-[1100px] mx-auto px-4 py-10 md:py-20 grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
          <div className="space-y-5">
            <span
              className="inline-block text-[12px] font-semibold px-3 py-1 rounded-full"
              style={{ backgroundColor: 'var(--fs-success-soft)', color: 'var(--fs-success)' }}
            >
              🌾 {x.badge}
            </span>
            <h1 className="text-[34px] md:text-[52px] leading-[1.1] font-semibold">
              {x.h1a}
              <br />
              <span style={{ color: 'var(--fs-primary)' }}>{x.h1b}</span>
            </h1>
            <p className="text-[16px] md:text-[18px] max-w-[520px]" style={{ color: 'var(--fs-text-muted)' }}>
              {x.sub}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={onGetStarted}
                className="fs-tap min-h-[52px] px-6 rounded-xl text-white text-[16px] font-semibold flex items-center gap-2 cursor-pointer shadow-lg"
                style={{ backgroundColor: 'var(--fs-primary)' }}
              >
                <span>{x.start}</span>
                <ArrowRight className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={onStartDemo}
                className="fs-tap min-h-[52px] px-6 rounded-xl border text-[16px] font-semibold flex items-center gap-2 cursor-pointer"
                style={{ borderColor: 'var(--fs-border)', backgroundColor: 'var(--fs-card)' }}
              >
                <Play className="w-4 h-4" />
                <span>{x.demo}</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
              {['English · हिन्दी', 'Voice', 'Offline'].map((s) => (
                <span key={s} className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--fs-success)' }} />
                  {s}
                </span>
              ))}
            </div>
          </div>

          {/* Sample result card */}
          <div className="relative mx-auto w-full max-w-[380px]">
            <div className="fs-card p-5 space-y-4 shadow-2xl" style={{ borderRadius: 24 }}>
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold px-2.5 py-1 rounded-full" style={{ backgroundColor: 'var(--fs-warning-soft)', color: 'var(--fs-warning)' }}>
                  {x.sample}
                </span>
                <span className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>🧅 {t.crops.onion}</span>
              </div>
              <div className="flex items-center gap-4">
                <div
                  className="w-20 h-20 rounded-2xl flex items-center justify-center text-white text-[22px] font-semibold"
                  style={{ backgroundColor: 'var(--fs-primary)' }}
                >
                  {x.grade}
                </div>
                <div className="grid grid-cols-3 gap-3 flex-1 text-center">
                  {[['82', x.score], ['8%', x.defects], ['89%', x.conf]].map(([v, l]) => (
                    <div key={l}>
                      <p className="font-mono-num text-[18px] font-semibold">{v}</p>
                      <p className="text-[11px] leading-tight" style={{ color: 'var(--fs-text-muted)' }}>{l}</p>
                    </div>
                  ))}
                </div>
              </div>
              <p className="text-[14px] rounded-xl p-3" style={{ backgroundColor: 'var(--fs-card-muted)' }}>{x.why}</p>
              <p className="text-[12px] flex items-center gap-1.5 font-semibold" style={{ color: 'var(--fs-primary)' }}>
                <ShieldCheck className="w-4 h-4" /> {x.officer}
              </p>
            </div>
            <div
              className="absolute -bottom-4 -left-4 fs-card px-3 py-2 text-[12px] font-semibold flex items-center gap-2 shadow-lg"
              style={{ borderRadius: 14 }}
            >
              <TrendingUp className="w-4 h-4" style={{ color: 'var(--fs-success)' }} />
              Hold till Fri · +4.5%
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="max-w-[1100px] mx-auto px-4 py-12">
        <div className="text-center mb-8">
          <h2 className="text-[26px] md:text-[32px] font-semibold">{x.howTitle}</h2>
          <p style={{ color: 'var(--fs-text-muted)' }}>{x.howSub}</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {x.steps.map(([title, desc], i) => {
            const Icon = STEP_ICONS[i];
            return (
              <div key={title} className="fs-card p-5 space-y-3 relative">
                <span className="absolute top-4 right-4 font-mono-num text-[28px] font-semibold opacity-15">{i + 1}</span>
                <div className="w-11 h-11 rounded-xl flex items-center justify-center" style={{ backgroundColor: 'var(--fs-primary-soft)', color: 'var(--fs-primary)' }}>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-[16px] font-semibold">{title}</h3>
                <p className="text-[14px]" style={{ color: 'var(--fs-text-muted)' }}>{desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Features */}
      <section style={{ backgroundColor: 'var(--fs-card-muted)' }}>
        <div className="max-w-[1100px] mx-auto px-4 py-12">
          <h2 className="text-[26px] md:text-[32px] font-semibold text-center mb-8">{x.featTitle}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {x.feats.map(([title, desc], i) => {
              const Icon = FEAT_ICONS[i];
              return (
                <div key={title} className="fs-card p-5 flex gap-4">
                  <div className="w-11 h-11 shrink-0 rounded-xl flex items-center justify-center" style={{ backgroundColor: 'var(--fs-success-soft)', color: 'var(--fs-success)' }}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-[16px] font-semibold">{title}</h3>
                    <p className="text-[14px] mt-1" style={{ color: 'var(--fs-text-muted)' }}>{desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Trust */}
      <section className="max-w-[1100px] mx-auto px-4 py-12">
        <div className="fs-card p-6 md:p-8 grid md:grid-cols-3 gap-6 items-center">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-10 h-10 shrink-0" style={{ color: 'var(--fs-primary)' }} />
            <h2 className="text-[22px] font-semibold">{x.trustTitle}</h2>
          </div>
          <ul className="md:col-span-2 space-y-2">
            {x.trust.map((s) => (
              <li key={s} className="flex items-start gap-2.5 text-[14px]">
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--fs-success)' }} />
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Final CTA */}
      <section className="max-w-[1100px] mx-auto px-4 pb-14">
        <div
          className="rounded-3xl p-8 md:p-12 text-center text-white space-y-4"
          style={{ background: 'linear-gradient(135deg, #7b2d8e, #4a1a57)' }}
        >
          <h2 className="text-[26px] md:text-[34px] font-semibold">{x.ctaTitle}</h2>
          <p className="opacity-90">{x.ctaSub}</p>
          <button
            type="button"
            onClick={onGetStarted}
            className="fs-tap min-h-[52px] px-7 rounded-xl text-[16px] font-semibold cursor-pointer inline-flex items-center gap-2"
            style={{ backgroundColor: '#fff', color: '#4a1a57' }}
          >
            {x.start} <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </section>

      <footer className="border-t px-4 py-6 text-center text-[12px] flex items-center justify-center gap-2" style={{ borderColor: 'var(--fs-border)', color: 'var(--fs-text-muted)' }}>
        <WifiOff className="w-3.5 h-3.5" /> {x.foot}
      </footer>
    </div>
  );
};