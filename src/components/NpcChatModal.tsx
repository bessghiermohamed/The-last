import { useEffect, useRef, useState } from 'react';
import {
  Gift,
  Hand,
  Loader2,
  MapPin,
  MessageCircle,
  Send,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import type {
  CharacterProfile,
  NpcChatMessage,
  WorldRegion,
} from '../game/types';

interface NpcChatModalProps {
  character: CharacterProfile;
  region?: WorldRegion;
  messages: NpcChatMessage[];
  suggestions: string[];
  loading: boolean;
  error: string | null;
  loyaltyReady?: boolean;
  onClaimLoyalty?: () => void;
  onQuickGreet: () => void;
  onSendMessage: (message: string) => void;
  onClose: () => void;
}

export function NpcChatModal({
  character,
  region,
  messages,
  suggestions,
  loading,
  error,
  loyaltyReady,
  onClaimLoyalty,
  onQuickGreet,
  onSendMessage,
  onClose,
}: NpcChatModalProps) {
  const [draft, setDraft] = useState('');
  const [imgFailed, setImgFailed] = useState(false);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setImgFailed(false);
  }, [character.id]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, loading]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned || loading) return;
    setDraft('');
    onSendMessage(cleaned);
  };

  const activeSuggestions =
    suggestions.length > 0 ? suggestions : character.suggestedQuestions;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="npc-chat-title"
      className="fixed inset-0 z-[92] flex items-center justify-center p-3 sm:p-5 bg-[#030710]/82 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-2xl max-h-[90vh] flex flex-col system-window system-brackets system-brackets-gold rounded-sm overflow-hidden animate-sys-in">
        {/* Header with Portrait & Live Context */}
        <div className="p-4 sm:p-5 bg-[#081326]/95 border-b border-[#5CA8F8]/22 flex items-start gap-3.5 shrink-0">
          <div className="w-16 h-20 rounded-sm border border-[#E5B85C]/50 bg-[#071122] overflow-hidden shrink-0">
            {!imgFailed ? (
              <img
                src={character.portrait}
                alt={character.name}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[#78B4F2]">
                <User className="w-7 h-7" />
              </div>
            )}
          </div>

          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2
                  id="npc-chat-title"
                  className="font-display text-base sm:text-lg font-bold text-[#F5F9FF] truncate"
                >
                  {character.name}
                </h2>
                <p className="text-[11px] text-[#94AED0] truncate">
                  {character.role} · {character.faction}
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق الحوار"
                className="w-8 h-8 rounded-sm bg-[#0D1E38] hover:bg-[#193563] border border-[#5CA8F8]/28 text-[#B9CCE3] hover:text-white flex items-center justify-center shrink-0 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#BFD3EC]">
              {region ? (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-[#79BFFF]" />
                  <span>{region.name}</span>
                </span>
              ) : null}
              <span className="text-[#E5C982]">الحالة: {character.mood}</span>
            </div>

            {/* Affinity Gauge */}
            <div className="max-w-xs">
              <div className="flex items-center justify-between text-[10px] mb-0.5">
                <span className="text-[#9AB2D1]">المودة والثقة</span>
                <span dir="ltr" className="font-mono-num text-[#F0CB75]">
                  {character.affinity}%
                </span>
              </div>
              <div className="h-1.5 bg-[#162238] rounded-[2px] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-l from-[#E5B85C] to-[#4EA8FF] transition-all duration-300"
                  style={{ width: `${Math.max(0, Math.min(100, character.affinity))}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Live Activity Ribbon */}
        <div className="px-4 sm:px-5 py-2 bg-[#0B1933]/90 border-b border-white/8 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#B9CCE3] shrink-0">
          <span className="truncate">النشاط الحالي: {character.activity}</span>
          <div className="flex items-center gap-2 shrink-0">
            {loyaltyReady && onClaimLoyalty ? (
              <button
                type="button"
                onClick={onClaimLoyalty}
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#E5B85C] hover:bg-[#F0C873] text-[#07101F] font-semibold rounded-[2px] transition-colors"
              >
                <Gift className="w-3.5 h-3.5" />
                <span>مكافأة ولاء</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={onQuickGreet}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#112A4E] hover:bg-[#1B3F73] border border-[#5CA8F8]/40 text-[#DCEBFF] rounded-[2px] transition-colors disabled:opacity-50"
            >
              <Hand className="w-3.5 h-3.5 text-[#E5B85C]" />
              <span>تحية سريعة</span>
            </button>
          </div>
        </div>

        {/* Conversation Feed */}
        <div className="flex-1 overflow-y-auto sys-scroll p-4 sm:p-5 space-y-3 bg-[#050C1A]/85 min-h-[180px]">
          {messages.length === 0 ? (
            <div className="py-6 text-center space-y-2.5">
              <MessageCircle className="w-7 h-7 text-[#5DA8F0]/60 mx-auto" />
              <p className="text-xs text-[#C7D7EA] max-w-md mx-auto leading-relaxed">
                «{character.lastQuote}»
              </p>
              <p className="text-[11px] text-[#8DA5C4]">
                اختر سؤالاً أدناه أو اكتب ما تريد مباشرة للتحدث مع {character.name}.
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isPlayer = msg.sender === 'player';
              return (
                <div
                  key={msg.id}
                  className={`flex ${isPlayer ? 'justify-start' : 'justify-end'}`}
                >
                  <div
                    className={`max-w-[85%] px-3.5 py-2.5 rounded-sm border text-xs sm:text-sm leading-relaxed space-y-1 ${
                      isPlayer
                        ? 'bg-[#122B52] border-[#66B4FF]/40 text-[#F1F7FE]'
                        : 'bg-[#0A162C] border-[#E5B85C]/30 text-[#E6EFFA]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 text-[10px] text-[#92ABC9]">
                      <span className={isPlayer ? 'text-[#97CCFF]' : 'text-[#F0CB75]'}>
                        {isPlayer ? 'أنت' : character.name}
                        {!isPlayer && msg.mood ? ` · ${msg.mood}` : ''}
                      </span>
                      <span dir="ltr" className="font-mono-num">
                        {msg.timeLabel}
                      </span>
                    </div>
                    <p>{msg.text}</p>
                  </div>
                </div>
              );
            })
          )}

          {loading ? (
            <div className="flex justify-end">
              <div className="px-3.5 py-2 rounded-sm border border-[#E5B85C]/30 bg-[#0A162C] text-xs text-[#E5C982] inline-flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{character.name} يردّ عليك...</span>
              </div>
            </div>
          ) : null}

          <div ref={scrollEndRef} />
        </div>

        {/* Footer: Error + Suggested Prompts + Free Input */}
        <div className="p-3.5 sm:p-4 bg-[#071122]/96 border-t border-[#5CA8F8]/22 space-y-2.5 shrink-0">
          {error ? (
            <div className="px-3 py-2 bg-[#26111A] border border-[#EF5E61]/45 text-[11px] text-[#FFC3C4] rounded-sm">
              {error}
            </div>
          ) : null}

          <div className="flex flex-wrap gap-1.5">
            {activeSuggestions.map((q, idx) => (
              <button
                key={idx}
                type="button"
                disabled={loading}
                onClick={() => onSendMessage(q)}
                className="px-2.5 py-1 text-[11px] bg-[#0D1E3B] hover:bg-[#173361] border border-[#5CA8F8]/28 text-[#CFE3FC] rounded-[2px] transition-colors disabled:opacity-50"
              >
                <Sparkles className="w-3 h-3 inline ml-1 text-[#E5B85C]" />
                {q}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={240}
              disabled={loading}
              placeholder={`اكتب رسالتك إلى ${character.name}...`}
              className="flex-1 min-w-0 px-3 py-2 text-xs sm:text-sm bg-[#050B18] border border-[#5CA8F8]/32 focus:border-[#E5B85C]/70 focus:outline-none text-[#F2F7FE] placeholder:text-[#6B82A0] rounded-sm"
            />
            <button
              type="submit"
              disabled={loading || draft.trim().length < 1}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#E5B85C] hover:bg-[#F0C873] disabled:opacity-50 text-[#07101F] text-xs font-semibold rounded-sm transition-colors shrink-0"
            >
              {loading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>إرسال</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
