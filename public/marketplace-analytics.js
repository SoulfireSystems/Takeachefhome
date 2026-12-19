/* TakeaChefHome's single production Google Tag Manager loader. */
(function () {
  "use strict";
  var allowedHosts = ["takeachefhome.com", "www.takeachefhome.com"];
  if (allowedHosts.indexOf(window.location.hostname) === -1) return;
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
