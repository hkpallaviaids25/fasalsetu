import React, { useEffect, useState } from 'react';
import { Mic, MicOff, Volume2, X } from 'lucide-react';
import { useI18n } from '../i18n';
import { MandiMarket } from '../data/demoMarketData';

interface ForecastSummary {
  recommendation: {
    action: string;
    holdUntilDate: string;
    expectedPeakPrice: number;
    pctAboveToday: number;
  };
}

interface VoiceAssistantModalProps {
  open: boolean;
  onClose: () => void;
  cropId: string;
  cropName: string;
  bestMarket: MandiMarket;
  forecast: ForecastSummary;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const SPEECH_LANG_MAP: Record<string, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  kn: 'kn-IN',
  mr: 'mr-IN',
};

export const VoiceAssistantModal: React.FC<VoiceAssistantModalProps> = ({
  open,
  onClose,
  cropId,
  cropName,
  bestMarket,
  forecast,
}) => {
  const { lang, t, getCropName } = useI18n();
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [answer, setAnswer] = useState('');
  const [supported, setSupported] = useState(true);

  const localizedCrop = getCropName(cropId, cropName);

  useEffect(() => {
    if (!open) {
      setListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    setSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
    setTranscript('');
    setAnswer('');
  }, [open]);

  if (!open) return null;

  const speakText = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = SPEECH_LANG_MAP[lang] || 'en-IN';
      utter.rate = 0.96;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore synthesis error in headless browsers
    }
  };

  const buildAnswer = (query: string) => {
    const q = query.toLowerCase();
    const isForecastQuestion =
      q.includes('up') ||
      q.includes('increase') ||
      q.includes('when') ||
      q.includes('hold') ||
      q.includes('कब') ||
      q.includes('बढ़') ||
      q.includes('ಯಾವಾಗ') ||
      q.includes('ಕಾಯ') ||
      q.includes('कधी') ||
      q.includes('वाढ');

    if (isForecastQuestion) {
      const rec = forecast.recommendation;
      if (rec.action === 'HOLD') {
        if (lang === 'hi') {
          return `${localizedCrop} का भाव ${rec.holdUntilDate} के आसपास ₹${rec.expectedPeakPrice}/किग्रा (+${rec.pctAboveToday}%) तक जाने का अनुमान है। तब तक रोकना बेहतर हो सकता है (डेमो पूर्वानुमान)।`;
        }
        if (lang === 'kn') {
          return `${localizedCrop} ಬೆಲೆ ${rec.holdUntilDate} ಸುಮಾರಿಗೆ ₹${rec.expectedPeakPrice}/ಕೆಜಿ (+${rec.pctAboveToday}%) ತಲುಪುವ ಅಂದಾಜಿದೆ. ಅಲ್ಲಿಯವರೆಗೆ ಕಾಯುವುದು ಉತ್ತಮ (ಡೆಮೋ ಮುನ್ಸೂಚನೆ).`;
        }
        if (lang === 'mr') {
          return `${localizedCrop} चा भाव ${rec.holdUntilDate} दरम्यान ₹${rec.expectedPeakPrice}/किलो (+${rec.pctAboveToday}%) पर्यंत जाण्याचा अंदाज आहे. तोपर्यंत थांबणे फायदेशीर ठरू शकते (डेमो अंदाज).`;
        }
        return `Demo forecast suggests ${localizedCrop} could peak around ${rec.holdUntilDate} at ₹${rec.expectedPeakPrice}/kg (+${rec.pctAboveToday}% above today). Consider holding dry lots till then.`;
      }

      if (lang === 'hi') {
        return `अगले 7 दिनों में ${localizedCrop} में बड़ा उछाल (+3% से अधिक) नहीं दिख रहा है। जल्दी बेचना बेहतर हो सकता है (सर्वोत्तम अनुमानित शिखर ₹${rec.expectedPeakPrice}/किग्रा)।`;
      }
      if (lang === 'kn') {
        return `ಮುಂದಿನ 7 ದಿನಗಳಲ್ಲಿ ${localizedCrop} ಬೆಲೆಯಲ್ಲಿ ದೊಡ್ಡ ಏರಿಕೆ (+3% ಕ್ಕಿಂತ ಹೆಚ್ಚು) ಕಾಣುತ್ತಿಲ್ಲ. ಶೀಘ್ರ ಮಾರಾಟ ಮಾಡುವುದು ಉತ್ತಮ.`;
      }
      if (lang === 'mr') {
        return `पुढील 7 दिवसांत ${localizedCrop} दरात मोठी वाढ (+3% पेक्षा जास्त) दिसत नाही. लवकर विक्री करणे योग्य ठरेल.`;
      }
      return `No major surge (+3% or more) is projected for ${localizedCrop} in the next 7 days (peak ~₹${rec.expectedPeakPrice}/kg). Selling soon is recommended on demo data.`;
    }

    // Default: today's best price
    if (lang === 'hi') {
      return `आज ${localizedCrop} का सबसे अच्छा नज़दीकी डेमो भाव ${bestMarket.name} में ₹${bestMarket.todayPrice}/किग्रा है (${bestMarket.distanceKm} किमी दूर)।`;
    }
    if (lang === 'kn') {
      return `ಇಂದು ${localizedCrop} ಉತ್ತಮ ಸಮೀಪದ ಡೆಮೋ ಬೆಲೆ ${bestMarket.name} ನಲ್ಲಿ ₹${bestMarket.todayPrice}/ಕೆಜಿ ಇದೆ (${bestMarket.distanceKm} ಕಿಮೀ ದೂರ).`;
    }
    if (lang === 'mr') {
      return `आज ${localizedCrop} चा सर्वोत्तम जवळचा डेमो भाव ${bestMarket.name} येथे ₹${bestMarket.todayPrice}/किलो आहे (${bestMarket.distanceKm} किमी दूर).`;
    }
    return `Today's best nearby demo price for ${localizedCrop} is ₹${bestMarket.todayPrice}/kg at ${bestMarket.name} (${bestMarket.distanceKm} km away).`;
  };

  const handleQuery = (spokenText: string) => {
    setTranscript(spokenText);
    const reply = buildAnswer(spokenText);
    setAnswer(reply);
    speakText(reply);
  };

  const startListening = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setSupported(false);
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = SPEECH_LANG_MAP[lang] || 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setListening(true);

      rec.onresult = (event) => {
        const text = event.results?.[0]?.[0]?.transcript || '';
        setListening(false);
        if (text) {
          handleQuery(text);
        }
      };
      rec.onerror = () => {
        setListening(false);
      };
      rec.onend = () => {
        setListening(false);
      };
      rec.start();
    } catch {
      setListening(false);
      setSupported(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-3"
      role="dialog"
      aria-modal="true"
      aria-label={t.voice.title}
    >
      <div className="fs-card w-full max-w-[490px] p-5 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[16px] font-semibold">{t.voice.title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.track.closeBtn}
            className="fs-tap min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border cursor-pointer"
            style={{ borderColor: 'var(--fs-border)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 flex flex-col items-center text-center">
          <button
            type="button"
            onClick={startListening}
            className="fs-tap w-16 h-16 rounded-full flex items-center justify-center text-white shadow-sm cursor-pointer"
            style={{
              backgroundColor: listening ? 'var(--fs-danger)' : 'var(--fs-primary)',
            }}
            aria-label={listening ? t.voice.listening : t.voice.tapToSpeak}
          >
            {listening ? <MicOff className="w-7 h-7" /> : <Mic className="w-7 h-7" />}
          </button>
          <p className="mt-2.5 text-[14px] font-semibold">
            {listening ? t.voice.listening : supported ? t.voice.tapToSpeak : t.voice.unsupported}
          </p>
        </div>

        <div className="mt-4">
          <p className="text-[12px] font-semibold mb-2" style={{ color: 'var(--fs-text-muted)' }}>
            {t.voice.tryAsking}
          </p>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => handleQuery(t.voice.qTodayPrice)}
              className="fs-tap min-h-[44px] w-full text-left px-3.5 py-2.5 rounded-xl border text-[14px] cursor-pointer"
              style={{
                backgroundColor: 'var(--fs-card-muted)',
                borderColor: 'var(--fs-border)',
              }}
            >
              “{t.voice.qTodayPrice}”
            </button>
            <button
              type="button"
              onClick={() => handleQuery(t.voice.qPriceGoUp)}
              className="fs-tap min-h-[44px] w-full text-left px-3.5 py-2.5 rounded-xl border text-[14px] cursor-pointer"
              style={{
                backgroundColor: 'var(--fs-card-muted)',
                borderColor: 'var(--fs-border)',
              }}
            >
              “{t.voice.qPriceGoUp}”
            </button>
          </div>
        </div>

        {transcript && (
          <div
            className="mt-4 rounded-xl border p-3.5"
            style={{
              backgroundColor: 'var(--fs-primary-soft)',
              borderColor: 'var(--fs-border)',
            }}
          >
            <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
              “{transcript}”
            </p>
            <p className="mt-1.5 text-[14px] font-semibold leading-relaxed">{answer}</p>
            <button
              type="button"
              onClick={() => speakText(answer)}
              className="fs-tap mt-2.5 inline-flex items-center gap-1.5 text-[12px] font-semibold min-h-[44px] px-3 rounded-xl border cursor-pointer"
              style={{
                backgroundColor: 'var(--fs-card)',
                borderColor: 'var(--fs-border)',
                color: 'var(--fs-primary)',
              }}
            >
              <Volume2 className="w-4 h-4" />
              <span>{t.voice.speakBack}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
