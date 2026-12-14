export type ActionResult = {
  ok: boolean;
  message?: string;
  error?: string;
  /** Optional id of a created record */
  id?: string;
  data?: unknown;
};

export const ok = (message?: string, extra: Partial<ActionResult> = {}): ActionResult => ({ ok: true, message, ...extra });
export const fail = (error: string): ActionResult => ({ ok: false, error });
