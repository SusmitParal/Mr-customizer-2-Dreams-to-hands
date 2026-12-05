import React, { useState, useEffect } from 'react';
import { Minus, Plus } from 'lucide-react';

interface QuantityControlProps {
  quantity: number;
  onChange: (nextQuantity: number) => void;
  min?: number;
  max?: number;
  compact?: boolean;
  className?: string;
}

export const QuantityControl: React.FC<QuantityControlProps> = ({
  quantity,
  onChange,
  min = 0,
  max = 999,
  compact = false,
  className = '',
}) => {
  const [draft, setDraft] = useState(String(quantity));
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused) {
      setDraft(String(quantity));
    }
  }, [quantity, isFocused]);

  const clampValue = (val: number) => Math.max(min, Math.min(max, val));

  const commitDraft = (raw: string) => {
    const trimmed = raw.trim();
    if (trimmed === '') {
      setDraft(String(quantity));
      return;
    }
    const parsed = parseInt(trimmed, 10);
    if (Number.isNaN(parsed)) {
      setDraft(String(quantity));
      return;
    }
    const clamped = clampValue(parsed);
    setDraft(String(clamped));
    if (clamped !== quantity) {
      onChange(clamped);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    if (!/^\d*$/.test(raw)) return;
    if (raw.length > String(max).length) return;

    setDraft(raw);
    if (raw !== '') {
      const parsed = parseInt(raw, 10);
      if (!Number.isNaN(parsed) && parsed >= 1) {
        const clamped = clampValue(parsed);
        if (clamped !== quantity) {
          onChange(clamped);
        }
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      commitDraft(draft);
      e.currentTarget.blur();
    } else if (e.key === 'Escape') {
      setDraft(String(quantity));
      e.currentTarget.blur();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      onChange(clampValue(quantity + 1));
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      onChange(clampValue(quantity - 1));
    }
  };

  return (
    <div
      className={`rounded-xl bg-bg-primary border border-accent-primary/45 flex items-center justify-between ${
        compact ? 'h-9 px-1' : 'h-10 px-1.5'
      } ${className}`}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={() => onChange(clampValue(quantity - 1))}
        disabled={quantity <= min}
        aria-label="Decrease quantity"
        className={`${
          compact ? 'p-1' : 'p-1.5'
        } text-accent-primary hover:bg-accent-primary/10 rounded-lg transition-colors disabled:opacity-35`}
      >
        <Minus className="w-3.5 h-3.5" />
      </button>

      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        aria-label="Order quantity"
        value={draft}
        onFocus={(e) => {
          setIsFocused(true);
          e.currentTarget.select();
        }}
        onBlur={() => {
          setIsFocused(false);
          commitDraft(draft);
        }}
        onChange={handleInputChange}
        onKeyDown={handleKeyDown}
        className={`${
          compact ? 'w-9' : 'w-11'
        } bg-transparent text-center text-xs font-black text-text-main tracking-wide outline-none focus:bg-bg-secondary focus:ring-1 focus:ring-accent-primary/50 rounded-md py-1 transition-colors`}
      />

      <button
        type="button"
        onClick={() => onChange(clampValue(quantity + 1))}
        disabled={quantity >= max}
        aria-label="Increase quantity"
        className={`${
          compact ? 'p-1' : 'p-1.5'
        } text-accent-primary hover:bg-accent-primary/10 rounded-lg transition-colors disabled:opacity-35`}
      >
        <Plus className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
