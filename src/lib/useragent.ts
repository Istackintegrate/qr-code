export function classifyAgent(ua: string) {
  const device = /bot|crawler|spider|preview|facebookexternalhit|slurp/i.test(ua)
    ? "Bot"
    : /ipad|tablet|android(?!.*mobile)/i.test(ua)
      ? "Tablet"
      : /mobile|iphone|ipod|android/i.test(ua)
        ? "Mobile"
        : ua
          ? "Desktop"
          : "Unknown";
  const browser = /edg\//i.test(ua)
    ? "Edge"
    : /opr\/|opera/i.test(ua)
      ? "Opera"
      : /samsungbrowser/i.test(ua)
        ? "Samsung Internet"
        : /firefox|fxios/i.test(ua)
          ? "Firefox"
          : /chrome|crios/i.test(ua)
            ? "Chrome"
            : /safari/i.test(ua)
              ? "Safari"
              : "Other";
  return { device, browser };
}
