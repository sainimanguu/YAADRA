import React, { useState, useEffect } from 'react';
import { formatTranslation } from '../data/translations';

export default function CaregiverCallModal({ isOpen, onClose, caregiverName, t, playAudioPrompt, language }) {
  const [callState, setCallState] = useState('calling');
  const [callDuration, setCallDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);

  const displayName = caregiverName || t.caregiver;

  useEffect(() => {
    if (isOpen) {
      setCallState('calling');
      setCallDuration(0);
      setIsMuted(false);

      const connectTimer = setTimeout(() => {
        setCallState('connected');
      }, 3000);

      return () => clearTimeout(connectTimer);
    }
  }, [isOpen]);

  useEffect(() => {
    let interval;
    if (isOpen && callState === 'connected') {
      interval = setInterval(() => {
        setCallDuration((prev) => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isOpen, callState]);

  if (!isOpen) return null;

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    const locale = language === 'Hindi' ? 'hi-IN' : language === 'Assamese' ? 'as-IN' : 'en-IN';
    const two = (number) => new Intl.NumberFormat(locale, { minimumIntegerDigits: 2, useGrouping: false }).format(number);
    return `${two(m)}:${two(s)}`;
  };

  const handleEndCall = () => {
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-on-surface/70 backdrop-blur-md animate-entrance">
      <div className="bg-surface-container-lowest max-w-md w-full rounded-3xl p-space-2xl border border-error/30 shadow-2xl flex flex-col items-center text-center relative overflow-hidden">
        <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-error/10 text-error font-label-md text-[14px] mb-space-lg">
          <span className="w-2.5 h-2.5 rounded-full bg-error animate-ping"></span>
          <span>{callState === 'calling' ? formatTranslation(t.callingName, { name: displayName }) : formatTranslation(t.connectedName, { name: displayName })}</span>
        </div>

        <div className="relative mb-space-lg">
          <div className="w-32 h-32 rounded-full overflow-hidden shadow-xl ring-4 ring-error/30 bg-surface-container-high relative">
            <img
              alt={`${t.caregiverLabel} ${displayName}`}
              className="w-full h-full object-cover"
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuD75wvISImN2stcwb04_gSt2U3wfhx2jo79vOYNkHt_MAF7LcAtNcvQ-Gy_98h9hDaiY85A_ct8J9aa5MCAshrE3NXkxw_p-S9dL_1nuSVFZZtfGRjVOBWwgFD50SsCVZ-Of34mdkoOOcR9CShsSW3_vKRjCg1hNKgd19Xg7yBbS27KVpjW7vjt8Pjv4RnDnuK5cv2iemLrJ_kk-lvFt0T1Gfn8oaJ4QvUV8kUUs3n1mp1JrFOwkMIdsw"
              onError={(e) => {
                e.target.src = "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=300&q=80";
              }}
            />
          </div>
          <div className="absolute -bottom-2 right-2 w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-lg border-2 border-surface-container-lowest">
            <span className="material-symbols-outlined text-[20px]">volume_up</span>
          </div>
        </div>

        <h3 className="font-headline-lg text-[26px] text-on-surface mb-1">
          {t.talkTo.replace('{name}', displayName)}
        </h3>
        <p className="font-body-xl text-primary font-semibold mb-space-xl">
          {callState === 'calling' ? formatTranslation(t.callingName, { name: displayName }) : `${t.caregiverLabel} ${formatTime(callDuration)}`}
        </p>
        <button aria-label={t.noVoiceLabel} className="mb-5 min-h-11 rounded-xl border border-outline-variant px-4 font-semibold" onClick={() => playAudioPrompt(formatTranslation(t.callingName, { name: displayName }))} type="button">
          <span className="material-symbols-outlined mr-2 align-middle">volume_up</span>{t.listenBtn}
        </button>

        <div className="flex items-center gap-space-lg">
          <button
            className={`w-14 h-14 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-md ${
              isMuted ? 'bg-error text-on-error' : 'bg-surface-container-high text-on-surface hover:bg-surface-container-highest'
            }`}
            onClick={() => setIsMuted(!isMuted)}
            title={isMuted ? t.unmute : t.muted}
            aria-label={isMuted ? t.unmute : t.muted}
            type="button"
          >
            <span className="material-symbols-outlined text-[28px]">
              {isMuted ? 'mic_off' : 'mic'}
            </span>
          </button>

          <button
            className="w-20 h-20 rounded-full bg-error text-on-error flex items-center justify-center shadow-xl hover:bg-error/90 active:scale-95 transition-all cursor-pointer ring-4 ring-error/20"
            onClick={handleEndCall}
            title={t.endCall}
            aria-label={t.endCall}
            type="button"
          >
            <span className="material-symbols-outlined text-[36px]" style={{ fontVariationSettings: "'FILL' 1" }}>
              call_end
            </span>
          </button>

          <button
            className="w-14 h-14 rounded-full bg-secondary-fixed text-on-secondary-fixed flex items-center justify-center shadow-md cursor-default"
            title={t.speakerActive}
            aria-label={t.speakerActive}
            type="button"
          >
            <span className="material-symbols-outlined text-[28px]">volume_up</span>
          </button>
        </div>
      </div>
    </div>
  );
}
