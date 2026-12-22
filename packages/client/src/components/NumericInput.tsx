import React, { useEffect, useRef, useState } from 'react';
import { Decimal, roundCurrency } from '@althus/shared';

export interface NumericInputProps {
  id?: string;
  value: number | undefined;
  onChange?: (value: number) => void;
  onChangeOptional?: (value: number | undefined) => void;
  allowEmpty?: boolean;
  min?: number;
  max?: number;
  integer?: boolean;
  decimals?: number;
  fallbackOnBlur?: number;
  placeholder?: string;
  className?: string;
  'aria-label'?: string;
}

function formatNumberForInput(val: number | undefined): string {
  if (val === undefined || !Number.isFinite(val)) return '';
  return String(val).replace('.', ',');
}

function parseBrNumber(raw: string, integer: boolean, decimals = 2): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (integer) {
    const digits = trimmed.replace(/\D/g, '');
    if (!digits) return null;
    const parsed = parseInt(digits, 10);
    return Number.isFinite(parsed) ? parsed : null;
  }

  let normalized = trimmed.replace(/\s+/g, '');
  if (normalized.includes(',') && normalized.includes('.')) {
    // Ex.: "1.500,50" -> "1500.50"
    normalized = normalized.replace(/\./g, '').replace(',', '.');
  } else {
    normalized = normalized.replace(',', '.');
  }

  // Permite estados intermediários como "." ou "," sem retornar NaN
  if (normalized === '.' || normalized === '-') return null;

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return null;
  if (decimals === 2) return roundCurrency(parsed);
  return new Decimal(parsed).toDecimalPlaces(decimals, Decimal.ROUND_HALF_UP).toNumber();
}

function clampValue(val: number, min?: number, max?: number): number {
  let result = val;
  if (min !== undefined && result < min) result = min;
  if (max !== undefined && result > max) result = max;
  return result;
}

/**
 * Campo numérico amigável ao padrão brasileiro (vírgula ou ponto).
 * Permite apagar o "0" completamente enquanto digita, sem travar ou restaurar
 * valores padrão antes de o usuário terminar a edição.
 */
export const NumericInput: React.FC<NumericInputProps> = ({
  id,
  value,
  onChange,
  onChangeOptional,
  allowEmpty = false,
  min,
  max,
  integer = false,
  decimals = 2,
  fallbackOnBlur,
  placeholder,
  className,
  'aria-label': ariaLabel,
}) => {
  const isFocusedRef = useRef(false);
  const [text, setText] = useState<string>(() => formatNumberForInput(value));

  useEffect(() => {
    if (!isFocusedRef.current) {
      setText(formatNumberForInput(value));
    }
  }, [value]);

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    isFocusedRef.current = true;
    // Facilita sobrescrever "0" imediatamente ao clicar/entrar no campo
    if (text === '0' || text === '0,00') {
      e.target.select();
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const sanitized = integer
      ? raw.replace(/[^\d]/g, '')
      : raw.replace(/[^\d.,]/g, '');

    setText(sanitized);

    if (sanitized.trim() === '') {
      if (allowEmpty) {
        onChangeOptional?.(undefined);
      } else {
        const emptyVal = fallbackOnBlur ?? (min !== undefined ? Math.max(0, min) : 0);
        onChange?.(emptyVal);
      }
      return;
    }

    const parsed = parseBrNumber(sanitized, integer, decimals);
    if (parsed !== null) {
      const clamped = clampValue(parsed, min, max);
      if (allowEmpty) {
        onChangeOptional?.(clamped);
      } else {
        onChange?.(clamped);
      }
    }
  };

  const handleBlur = () => {
    isFocusedRef.current = false;
    const trimmed = text.trim();

    if (!trimmed) {
      if (allowEmpty) {
        onChangeOptional?.(undefined);
        setText('');
      } else {
        const finalVal = clampValue(
          fallbackOnBlur ?? (min !== undefined ? Math.max(0, min) : 0),
          min,
          max
        );
        onChange?.(finalVal);
        setText(formatNumberForInput(finalVal));
      }
      return;
    }

    const parsed = parseBrNumber(trimmed, integer, decimals);
    if (parsed === null) {
      if (allowEmpty) {
        onChangeOptional?.(undefined);
        setText('');
      } else {
        const finalVal = clampValue(
          fallbackOnBlur ?? (min !== undefined ? Math.max(0, min) : 0),
          min,
          max
        );
        onChange?.(finalVal);
        setText(formatNumberForInput(finalVal));
      }
      return;
    }

    const clamped = clampValue(parsed, min, max);
    if (allowEmpty) {
      onChangeOptional?.(clamped);
    } else {
      onChange?.(clamped);
    }
    setText(formatNumberForInput(clamped));
  };

  return (
    <input
      id={id}
      type="text"
      inputMode={integer ? 'numeric' : 'decimal'}
      autoComplete="off"
      value={text}
      placeholder={placeholder}
      aria-label={ariaLabel}
      onFocus={handleFocus}
      onChange={handleChange}
      onBlur={handleBlur}
      className={className}
    />
  );
};
