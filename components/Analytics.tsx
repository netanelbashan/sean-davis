// Google Analytics. Counts only on the real domain, so previews and local work stay out of the numbers.
// Nothing typed into the form is sent. Ads features are off, and a browser that asks not to be tracked (GPC) is not measured.
import Script from "next/script";
import { site } from "@/lib/site";

// Europe, the UK and Switzerland need consent first, and there is no banner: no analytics cookies there
const noCookies = "AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB CH".split(" ");

export default function Analytics() {
  if (!site.url || !site.gaId) return null;
  return (
    <Script id="analytics" strategy="afterInteractive">{`
if (location.hostname === ${JSON.stringify(new URL(site.url).hostname)} && !navigator.globalPrivacyControl) {
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { dataLayer.push(arguments); };
  var off = { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" };
  gtag("consent", "default", Object.assign({ analytics_storage: "granted" }, off));
  gtag("consent", "default", Object.assign({ analytics_storage: "denied", region: ${JSON.stringify(noCookies)} }, off));
  gtag("js", new Date());
  gtag("config", ${JSON.stringify(site.gaId)}, { allow_google_signals: false, allow_ad_personalization_signals: false });
  var s = document.createElement("script"); s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=${site.gaId}"; document.head.appendChild(s);
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="tel:"], a[href^="mailto:"]');
    if (a) gtag("event", a.protocol === "tel:" ? "phone_click" : "email_click");
  });
}`}</Script>
  );
}
