'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * State kept in the page address, for calculators that do not use the shared loan form. Reads the
 * URL once after hydration, then mirrors every change into it without adding history entries.
 */
export function useUrlState<S>(
  defaults: () => S,
  encode: (s: S) => URLSearchParams,
  decode: (p: URLSearchParams) => S | null,
): [S, (next: S | ((s: S) => S)) => void, () => void] {
  const [state, setState] = useState<S>(defaults);
  const ready = useRef(false);
  useEffect(() => {
    const fromUrl = decode(new URLSearchParams(window.location.search));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of browser-only state after hydration
    setState(fromUrl ?? defaults());
    ready.current = true;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- runs once on load
  useEffect(() => {
    if (!ready.current) return;
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}?${encode(state).toString()}`,
    );
  }, [state, encode]);
  return [state, setState, () => setState(defaults())];
}

/** Packs a flat record of strings into one URL value: fields joined by "*", stripped of "*" and "_". */
export function packRecord<T extends object>(r: T, fields: readonly (keyof T)[]): string {
  return fields.map((k) => String(r[k] ?? '').replace(/[_*]/g, '')).join('*');
}

export function unpackRecord<T extends object>(
  text: string,
  fields: readonly (keyof T)[],
  defaults: T,
): T {
  const parts = text.split('*');
  const out = { ...defaults };
  fields.forEach((k, i) => {
    if (parts[i] !== undefined)
      (out as Record<string, string>)[k as string] = parts[i]!.slice(0, 80);
  });
  return out;
}
