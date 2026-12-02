import { useSearchParams } from "react-router-dom";

/**
 * A choice kept in the URL (`?status=sent`), so it survives reloads and can be shared. Returns the
 * value only when it is one of `choices`; anything else (missing, tampered) reads as `undefined`.
 */
export function useSearchParamChoice<T extends string>(param: string, choices: readonly T[]): T | undefined {
  const [params] = useSearchParams();
  const value = params.get(param);
  return choices.find((choice) => choice === value);
}
