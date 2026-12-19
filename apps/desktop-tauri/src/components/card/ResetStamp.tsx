import { resetStamp } from "../../lib/resetSchedule";

export function ResetStamp({ at, fallback }: { at: string | null; fallback?: string }) {
  const text = resetStamp(at);
  return text && at ? (
    <time className="reset-stamp" dateTime={at} title={new Date(at).toLocaleString()}>{text}</time>
  ) : fallback ? <span>{fallback}</span> : null;
}
