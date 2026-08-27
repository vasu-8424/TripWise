'use client';

import type { ChatMessage, ChatResponse, TripItineraryResponse } from '@tripwise/types';
import { useState, useEffect, useRef } from 'react';

import { authClient } from '@/lib/auth/client';

interface ChatDrawerProps {
  tripId: string;
  destinationName: string;
  currency: string;
  onBudgetUpdated?: (newAllocations: Array<{ category: 'transport' | 'stay' | 'food' | 'activities' | 'buffer'; percentage: number; amount: number }>) => void;
  onItineraryUpdated?: (newItinerary: TripItineraryResponse) => void;
}

const QUICK_PROMPTS = [
  '⚡ Make it cheaper',
  '🍜 Add more food spots',
  '🚶 Less walking & more relaxed',
  '⛩️ Add cultural tea ceremony',
  '💰 Boost activities budget',
];

export function ChatDrawer({
  tripId,
  destinationName,
  currency: _currency,
  onBudgetUpdated,
  onItineraryUpdated,
}: ChatDrawerProps) {
  const { data: session } = authClient.useSession();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Fetch initial chat history
  useEffect(() => {
    const fetchHistory = async () => {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const token = session?.session?.token;

      try {
        const res = await fetch(`${apiUrl}/trips/${tripId}/chat`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (res.ok) {
          const data = (await res.json()) as ChatMessage[];
          if (Array.isArray(data) && data.length > 0) {
            setMessages(data);
          } else {
            // Initial welcoming message if none exist
            setMessages([
              {
                id: 'welcome-1',
                tripId,
                role: 'assistant',
                content: `Hello! I'm your AI travel companion for ${destinationName}. You can ask me questions about local recommendations, request custom itinerary changes, or ask me to adjust your budget!`,
                createdAt: new Date().toISOString(),
              },
            ]);
          }
        }
      } catch {
        // ignore
      }
    };

    if (tripId) {
      fetchHistory();
    }
  }, [tripId, destinationName, session]);

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
      setHasUnread(false);
    }
  }, [messages, isOpen]);

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputValue).trim();
    if (!text || isLoading) return;

    const userMsg: ChatMessage = {
      id: `temp-${Date.now()}`,
      tripId,
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputValue('');
    setIsLoading(true);

    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    const token = session?.session?.token;

    try {
      const res = await fetch(`${apiUrl}/trips/${tripId}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ message: text }),
      });

      if (res.ok) {
        const data = (await res.json()) as ChatResponse;
        if (data.message) {
          setMessages((prev) => [...prev, data.message]);

          if (!isOpen) {
            setHasUnread(true);
          }

          // Live UI state synchronization
          if (data.patchApplied) {
            if (data.updatedBudget && onBudgetUpdated) {
              onBudgetUpdated(data.updatedBudget);
            }
            if (data.updatedItinerary && onItineraryUpdated) {
              onItineraryUpdated(data.updatedItinerary);
            }
          }
        }
      } else {
        throw new Error('Failed to send message');
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          tripId,
          role: 'assistant',
          content: 'Sorry, I ran into a brief connection issue. Please try sending your message again.',
          createdAt: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <>
      {/* Floating Bottom-Right Chat Bubble Trigger */}
      <div className="fixed bottom-6 right-6 z-50">
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className="group relative flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-tr from-coral-500 via-coral-600 to-amber-500 text-white shadow-glow-coral transition-all duration-300 hover:scale-105 active:scale-95"
          aria-label="Toggle AI Travel Chat"
        >
          {isOpen ? (
            <svg className="h-6 w-6 stroke-[2.5]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
            </svg>
          ) : (
            <>
              <span className="text-2xl transition-transform group-hover:scale-110">✨</span>
              {hasUnread && (
                <span className="absolute top-0 right-0 h-3.5 w-3.5 rounded-full bg-emerald-400 ring-2 ring-white animate-pulse" />
              )}
            </>
          )}
        </button>
      </div>

      {/* Slide-In Drawer Panel */}
      {isOpen && (
        <div className="fixed bottom-24 right-4 sm:right-6 z-50 flex h-[580px] max-h-[85vh] w-[calc(100vw-32px)] sm:w-[420px] flex-col overflow-hidden rounded-3xl border border-sand-200/90 bg-white/95 shadow-soft-xl backdrop-blur-xl animate-scale-in">
          {/* Drawer Header */}
          <div className="flex items-center justify-between border-b border-sand-200/80 bg-sand-50/80 px-5 py-3.5">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-tr from-coral-500 to-amber-500 text-base shadow-sm">
                ✨
              </div>
              <div>
                <h3 className="font-display text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                  TripWise Companion
                </h3>
                <p className="text-[11px] font-semibold text-coral-600">
                  {destinationName} • Online
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="rounded-full p-1.5 text-slate-400 hover:bg-sand-200/60 hover:text-slate-700 transition-colors"
            >
              ✕
            </button>
          </div>

          {/* Messages Feed */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-xs">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex ${isUser ? 'justify-end' : 'justify-start items-start gap-2'}`}
                >
                  {!isUser && (
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sand-200 text-xs shadow-sm mt-0.5">
                      ✨
                    </div>
                  )}

                  <div
                    className={`max-w-[82%] rounded-2xl p-3.5 text-xs leading-relaxed shadow-soft-sm ${
                      isUser
                        ? 'bg-gradient-to-r from-coral-500 to-amber-500 text-white rounded-br-xs'
                        : 'bg-sand-100/90 text-slate-800 rounded-bl-xs border border-sand-200/60'
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              );
            })}

            {/* Typing Indicator */}
            {isLoading && (
              <div className="flex items-start gap-2">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sand-200 text-xs shadow-sm mt-0.5">
                  ✨
                </div>
                <div className="flex items-center gap-1.5 rounded-2xl bg-sand-100 border border-sand-200/60 px-4 py-3 shadow-soft-sm">
                  <span className="h-2 w-2 rounded-full bg-coral-500 animate-bounce" />
                  <span className="h-2 w-2 rounded-full bg-amber-500 animate-bounce [animation-delay:0.2s]" />
                  <span className="h-2 w-2 rounded-full bg-coral-400 animate-bounce [animation-delay:0.4s]" />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick-Reply Suggestion Chips */}
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t border-sand-100 bg-sand-50/50 px-4 py-2">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={isLoading}
                onClick={() => handleSendMessage(prompt)}
                className="whitespace-nowrap rounded-xl bg-white border border-sand-200/90 px-2.5 py-1 text-[11px] font-bold text-slate-700 shadow-soft-sm hover:bg-coral-50 hover:border-coral-200 hover:text-coral-700 transition-colors disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Message Input Form */}
          <div className="border-t border-sand-200 bg-white p-3.5">
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Ask anything or request trip modifications…"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={isLoading}
                className="flex-1 rounded-2xl border border-sand-200 bg-sand-50/80 px-4 py-2.5 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:border-coral-500 focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                disabled={!inputValue.trim() || isLoading}
                onClick={() => handleSendMessage()}
                className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-r from-coral-500 to-amber-500 text-white shadow-soft transition-all hover:brightness-110 disabled:opacity-40"
              >
                <svg className="h-4 w-4 stroke-[2.5]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 12 3.269 3.125A59.769 59.769 0 0 1 21.485 12 59.768 59.768 0 0 1 3.27 20.875L5.999 12Zm0 0h7.5" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
