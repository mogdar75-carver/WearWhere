import React, { useEffect, useRef, useState } from 'react';
import {
  COMMON_FABRICS,
  CUSTOM_FABRIC_OPTION,
  resolveFabricPreset,
} from '../utils/wardrobeLogic';

interface FabricSelectInputProps {
  id: string;
  label: string;
  value: string;
  emptyOptionLabel?: string;
  customOptionLabel: string;
  customPlaceholder: string;
  onChange: (nextFabric: string) => void;
  itemKey?: string;
  required?: boolean;
  inputHeightClass?: string;
}

export function FabricSelectInput({
  id,
  label,
  value,
  emptyOptionLabel = '—',
  customOptionLabel,
  customPlaceholder,
  onChange,
  itemKey,
  required = false,
  inputHeightClass = 'h-10',
}: FabricSelectInputProps) {
  const resolved = resolveFabricPreset(value);
  const [manualMode, setManualMode] = useState<boolean>(resolved.isCustom);
  const customInputRef = useRef<HTMLInputElement | null>(null);

  const prevItemKeyRef = useRef(itemKey);

  useEffect(() => {
    if (prevItemKeyRef.current !== itemKey) {
      prevItemKeyRef.current = itemKey;
      setManualMode(resolveFabricPreset(value).isCustom);
    } else if (value.trim() && !resolveFabricPreset(value).isCustom) {
      setManualMode(false);
    }
  }, [itemKey, value]);

  const showCustomInput = manualMode || resolved.isCustom;
  const selectValue = showCustomInput ? CUSTOM_FABRIC_OPTION : resolved.selectValue;

  const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const picked = e.target.value;
    if (picked === CUSTOM_FABRIC_OPTION) {
      setManualMode(true);
      if (!resolved.isCustom) {
        onChange('');
      }
      window.requestAnimationFrame(() => {
        customInputRef.current?.focus();
      });
    } else {
      setManualMode(false);
      onChange(picked);
    }
  };

  return (
    <div className="flex flex-col gap-1.5 min-w-0">
      <label
        htmlFor={id}
        className="font-label-sm text-label-sm text-on-surface-variant"
      >
        {label}
      </label>

      <div className="relative w-full">
        <select
          id={id}
          value={selectValue}
          onChange={handleSelectChange}
          className={`w-full ${inputHeightClass} pl-3 pr-8 rounded-xl bg-surface-container-low text-on-surface font-body-sm text-body-sm appearance-none outline-none focus:ring-2 focus:ring-secondary/40 cursor-pointer`}
        >
          <option value="">{emptyOptionLabel}</option>
          {COMMON_FABRICS.map((fabric) => (
            <option key={fabric} value={fabric}>
              {fabric}
            </option>
          ))}
          <option value={CUSTOM_FABRIC_OPTION}>{customOptionLabel}</option>
        </select>
        <span
          aria-hidden="true"
          className="material-symbols-outlined text-[18px] text-on-surface-variant absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
        >
          expand_more
        </span>
      </div>

      {showCustomInput && (
        <input
          ref={customInputRef}
          id={`${id}-custom`}
          type="text"
          aria-label={customOptionLabel}
          required={required}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={customPlaceholder}
          className={`w-full ${inputHeightClass} px-3 rounded-xl bg-surface-container-low text-on-surface font-body-sm text-body-sm placeholder:text-on-surface-variant/65 outline-none ring-1 ring-secondary/35 focus:ring-2 focus:ring-secondary`}
        />
      )}
    </div>
  );
}
