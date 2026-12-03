import { useCallback, useEffect, useRef, useState } from 'react';

export const SPEECH_LOCALES = {
  English: 'en-IN',
  Hindi: 'hi-IN',
  Assamese: 'as-IN'
};

export function findLanguageVoice(voices, locale) {
  const normalized = locale.toLowerCase();
  return voices.find((voice) => voice.lang?.toLowerCase() === normalized)
    || voices.find((voice) => voice.lang?.toLowerCase().startsWith(`${normalized.split('-')[0]}-`));
}

export default function useSpeechAssistant(language, messages = {}) {
  const [status, setStatus] = useState('idle');
  const [statusMessage, setStatusMessage] = useState('');
  const voicesRef = useRef([]);
  const utteranceRef = useRef(null);
  const locale = SPEECH_LOCALES[language] || SPEECH_LOCALES.English;

  useEffect(() => {
    if (!('speechSynthesis' in window)) return undefined;
    const synth = window.speechSynthesis;
    const refreshVoices = () => { voicesRef.current = synth.getVoices(); };
    refreshVoices();
    synth.addEventListener?.('voiceschanged', refreshVoices);
    return () => synth.removeEventListener?.('voiceschanged', refreshVoices);
  }, []);

  const stopSpeaking = useCallback(() => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    utteranceRef.current = null;
    setStatus('idle');
    setStatusMessage('');
  }, []);

  const speak = useCallback((text) => {
    const content = String(text || '').trim();
    if (!content) return false;
    if (utteranceRef.current?.text === content) {
      stopSpeaking();
      return true;
    }
    if (!('speechSynthesis' in window) || typeof window.SpeechSynthesisUtterance !== 'function') {
      setStatus('unsupported');
      setStatusMessage(messages.unsupported || 'Speech is not available in this browser.');
      return false;
    }

    const synth = window.speechSynthesis;
    const currentVoices = synth.getVoices?.() || [];
    const availableVoices = currentVoices.length ? currentVoices : voicesRef.current;
    const voice = findLanguageVoice(availableVoices, locale);
    if (!voice) {
      synth.cancel();
      utteranceRef.current = null;
      setStatus('unavailable');
      setStatusMessage(messages.noVoice || `A ${language} speech voice is not available on this device.`);
      return false;
    }

    synth.cancel();
    const utterance = new window.SpeechSynthesisUtterance(content);
    utterance.lang = locale;
    utterance.voice = voice;
    utterance.rate = 0.9;
    utterance.pitch = 1.05;
    utterance.onstart = () => {
      if (utteranceRef.current === utterance) {
        setStatus('speaking');
        setStatusMessage(messages.speaking || 'Speaking');
      }
    };
    utterance.onend = () => {
      if (utteranceRef.current === utterance) {
        utteranceRef.current = null;
        setStatus('idle');
        setStatusMessage('');
      }
    };
    utterance.onerror = (event) => {
      if (utteranceRef.current === utterance) {
        utteranceRef.current = null;
        setStatus(event.error === 'not-allowed' ? 'unsupported' : 'error');
        setStatusMessage(event.error === 'not-allowed'
          ? (messages.permission || 'Allow speech in your browser settings, then try again.')
          : (messages.failed || 'Speech could not be played. Try again.'));
      }
    };
    utteranceRef.current = utterance;
    setStatus('starting');
    setStatusMessage(messages.starting || 'Starting speech');
    try {
      synth.speak(utterance);
      return true;
    } catch {
      utteranceRef.current = null;
      setStatus('error');
      setStatusMessage(messages.failed || 'Speech could not be played. Try again.');
      return false;
    }
  }, [language, locale, messages, stopSpeaking]);

  const pauseSpeaking = useCallback(() => {
    if (!('speechSynthesis' in window) || !window.speechSynthesis.speaking) return;
    window.speechSynthesis.pause();
    setStatus('paused');
    setStatusMessage(messages.paused || 'Speech paused');
  }, [messages]);

  const resumeSpeaking = useCallback(() => {
    if (!('speechSynthesis' in window) || !window.speechSynthesis.paused) return;
    window.speechSynthesis.resume();
    setStatus('speaking');
    setStatusMessage(messages.speaking || 'Speaking');
  }, [messages]);

  useEffect(() => () => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    utteranceRef.current = null;
  }, []);

  return { status, statusMessage, speak, stopSpeaking, pauseSpeaking, resumeSpeaking, locale };
}
