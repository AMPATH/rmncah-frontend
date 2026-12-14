// Turns a browser's user-agent text into something a person recognises, e.g. "Chrome on Windows".
export function deviceName(userAgent: string | null): string {
  if (!userAgent) return 'Unknown device';
  const browser = /Edg\//.test(userAgent)
    ? 'Edge'
    : /OPR\//.test(userAgent)
      ? 'Opera'
      : /Firefox\//.test(userAgent)
        ? 'Firefox'
        : /Chrome\//.test(userAgent)
          ? 'Chrome'
          : /Safari\//.test(userAgent)
            ? 'Safari'
            : 'A browser';
  const system = /Android/.test(userAgent)
    ? 'Android'
    : /iPhone|iPad|iPod/.test(userAgent)
      ? 'iPhone or iPad'
      : /Windows/.test(userAgent)
        ? 'Windows'
        : /Mac OS X|Macintosh/.test(userAgent)
          ? 'Mac'
          : /Linux/.test(userAgent)
            ? 'Linux'
            : 'an unknown system';
  return `${browser} on ${system}`;
}

// Which picture fits the device: a phone, a Mac laptop, a desktop computer, or unknown.
export function deviceKind(userAgent: string | null): 'phone' | 'laptop' | 'desktop' | 'unknown' {
  if (!userAgent) return 'unknown';
  if (/Android|iPhone|iPad|iPod/.test(userAgent)) return 'phone';
  if (/Mac OS X|Macintosh/.test(userAgent)) return 'laptop';
  if (/Windows|Linux/.test(userAgent)) return 'desktop';
  return 'unknown';
}
