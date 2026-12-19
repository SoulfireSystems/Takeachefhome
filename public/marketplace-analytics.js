/* TakeaChefHome's single production Google Tag Manager loader. */
(function () {
  "use strict";
  var allowedHosts = ["takeachefhome.com", "www.takeachefhome.com"];
  if (allowedHosts.indexOf(window.location.hostname) === -1) return;
  // Never send a Passport ownership challenge or account recovery URL to analytics.
  var path = window.location.pathname;
  var params = new URLSearchParams(window.location.search);
  if (/^\/(?:talent\/(?:connect|passport)|auth|reset-password)(?:\/|$)/.test(path) ||
      ["challenge", "marketplace_challenge", "ticket", "code", "token", "access_token", "refresh_token"].some(function (key) { return params.has(key); })) return;
  // Guest receipt fragments and private account pages must not be sent to analytics.
  if (/^\/(?:my-request|account|admin|lead-desk|customer-dashboard|provider-dashboard|sign-in|join|forgot-password|reset-password|auth|talent\/connect)(?:\/|$)/i.test(path)) return;
  if (/(?:[?#&])(?:key|token|code|access_token|refresh_token)=/i.test(window.location.search + window.location.hash)) return;
  if (window.__tachGtmLoaded) return;
  window.__tachGtmLoaded = true;
  var dataLayer = window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { dataLayer.push(arguments); };
  // This integration is for analytics, not advertising or personalized remarketing.
  window.gtag("consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied"
  });
  window.gtag("set", "allow_google_signals", false);
  window.gtag("set", "allow_ad_personalization_signals", false);
  dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
  var script = document.createElement("script");
  script.async = true;
  script.src = "https://www.googletagmanager.com/gtm.js?id=GTM-MJF7QBPR";
  document.head.appendChild(script);
})();
