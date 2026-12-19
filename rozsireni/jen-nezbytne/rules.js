// Pravidla pro nejčastější nástroje na správu souhlasu (CMP).
//
// Každé pravidlo říká, jak lištu poznat (`root`, případně `host` pro lištu v samostatném rámu)
// a kde jsou tlačítka:
//   reject   – „Odmítnout vše“ / „Jen nezbytné“, které volbu rovnou uloží
//   settings – vstup do podrobného nastavení, když první vrstva odmítnutí nenabízí
//   save     – uložení volby v podrobném nastavení (po vypnutí přepínačů)
// Selektor, který na webu nenajde nic, nevadí: uvnitř `root` pak tlačítka dohledá obecné
// hledání podle textu (content.js). Pravidlo tak hlavně dává lištu jméno a jistotu,
// že jde opravdu o cookie lištu. Nikdy sem nepatří tlačítko, které souhlasí.
globalThis.JN_RULES = [
  {
    name: "OneTrust",
    root: "#onetrust-banner-sdk, #onetrust-pc-sdk",
    reject: "#onetrust-reject-all-handler, #onetrust-pc-sdk .ot-pc-refuse-all-handler",
    settings: "#onetrust-pc-btn-handler",
    save: "#onetrust-pc-sdk .save-preference-btn-handler",
  },
  {
    name: "Cookiebot",
    root: "#CybotCookiebotDialog",
    reject: "#CybotCookiebotDialogBodyButtonDecline, #CybotCookiebotDialogBodyLevelButtonLevelOptinDeclineAll",
    settings: "#CybotCookiebotDialogBodyLevelButtonCustomize, #CybotCookiebotDialogBodyButtonDetails",
    save: "#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowallSelection, #CybotCookiebotDialogBodyButtonAcceptSelected",
  },
  {
    name: "Didomi",
    root: "#didomi-notice, #didomi-consent-popup .didomi-popup-container, #didomi-popup .didomi-popup-container",
    reject: "#didomi-notice-disagree-button, .didomi-continue-without-agreeing",
    settings: "#didomi-notice-learn-more-button",
  },
  {
    name: "Usercentrics",
    root: "[data-testid=uc-default-banner], [data-testid=uc-center-container], #uc-center-container, #uc-main-dialog",
    reject: "[data-testid=uc-deny-all-button], button[data-action-type=deny]",
    settings: "[data-testid=uc-more-button], button[data-action-type=more]",
    save: "[data-testid=uc-save-button], button[data-action-type=save]",
  },
  {
    name: "Google",
    root: ".fc-consent-root .fc-dialog-container, .fc-consent-root .fc-dialog",
    reject: ".fc-cta-do-not-consent",
    settings: ".fc-cta-manage-options",
    save: ".fc-confirm-choices",
  },
  {
    name: "Quantcast Choice",
    root: "#qc-cmp2-ui, .qc-cmp2-container",
  },
  {
    name: "Sourcepoint",
    host: /(^|\.)privacy-mgmt\.com$/,
    reject: ".sp_choice_type_13, .sp_choice_type_REJECT_ALL",
    settings: ".sp_choice_type_12",
    save: ".sp_choice_type_SAVE_AND_EXIT",
  },
  {
    name: "TrustArc",
    root: "#truste-consent-track, #truste-consent-content",
    reject: "#truste-consent-required, #truste-consent-required2",
  },
  {
    name: "TrustArc",
    host: /(^|\.)trustarc\.com$/,
    reject: ".rejectAll, #reject-all",
  },
  {
    name: "CookieYes",
    root: ".cky-consent-container, .cky-modal.cky-modal-open, #cookie-law-info-bar, .cli-modal.cli-show",
    reject: ".cky-btn-reject, #cookie_action_close_header_reject, .cli_action_button[data-cli_action=reject]",
    settings: ".cky-btn-customize, .cli_settings_button",
    save: ".cky-btn-preferences, #wt-cli-privacy-save-btn",
  },
  {
    name: "Complianz",
    root: ".cmplz-cookiebanner.cmplz-show",
    reject: ".cmplz-btn.cmplz-deny",
    settings: ".cmplz-btn.cmplz-view-preferences",
    save: ".cmplz-btn.cmplz-save-preferences",
  },
  {
    name: "Borlabs Cookie",
    root: "#BorlabsCookieBox, .brlbs-cmpnt-dialog",
    reject: "[data-cookie-refuse], .brlbs-btn-accept-only-essential, ._brlbs-refuse-btn a",
  },
  {
    // vanilla-cookieconsent (Orest Bida), v Česku velmi rozšířená
    name: "CookieConsent",
    root: "#cc-main .cm, #cc-main .pm, #cc--main #cm, #cc--main #s-inr",
    reject: "#cc-main [data-role=necessary], #s-rall-bn",
    save: "#cc-main .pm [data-role=save], #s-sv-bn",
  },
  {
    name: "Klaro",
    root: ".klaro .cookie-notice, .klaro .cookie-modal",
    reject: ".klaro .cn-decline, .klaro .cm-btn-decline",
    settings: ".klaro .cn-learn-more",
  },
  {
    name: "Osano",
    root: ".osano-cm-dialog:not(.osano-cm-dialog--hidden), .osano-cm-info",
    reject: ".osano-cm-denyAll, .osano-cm-deny",
    save: ".osano-cm-save",
  },
  {
    name: "iubenda",
    root: "#iubenda-cs-banner",
    reject: ".iubenda-cs-reject-btn",
  },
  {
    name: "Cookie Information",
    root: "#coiOverlay, #cookie-information-template-wrapper",
    reject: "#declineButton, .coi-banner__decline",
  },
  {
    name: "CookieFirst",
    root: ".cookiefirst-root",
    reject: "[data-cookiefirst-action=reject]",
  },
  {
    name: "Cookie-Script",
    root: "#cookiescript_injected",
    reject: "#cookiescript_reject",
  },
  {
    name: "Axeptio",
    root: "#axeptio_overlay",
    reject: "#axeptio_btn_dismiss",
  },
  {
    name: "consentmanager",
    root: "#cmpbox",
    reject: "#cmpbox .cmpboxbtnno, #cmpwelcomebtnno",
  },
  {
    name: "HubSpot",
    root: "#hs-eu-cookie-confirmation",
    reject: "#hs-eu-decline-button",
  },
  {
    name: "Shopify",
    root: "#shopify-pc__banner",
    reject: "#shopify-pc__banner__btn-decline",
  },
  {
    name: "Wix",
    root: "[data-hook=ccsu-banner-wrapper], [data-hook=consent-banner-root]",
    reject: "[data-hook=ccsu-banner-decline-all], [data-hook=consent-banner-decline-all-button]",
  },
  {
    name: "Moove GDPR",
    root: "#moove_gdpr_cookie_info_bar",
    reject: ".moove-gdpr-infobar-reject-btn",
  },
  {
    name: "Cookie Notice",
    root: "#cookie-notice.cookie-notice-visible, #cookie-notice.cn-animated",
    reject: "#cn-refuse-cookie",
  },
  {
    name: "Shoptet",
    root: ".siteCookies",
  },
  {
    name: "Microsoft",
    root: "#wcpConsentBannerCtrl",
  },
  {
    name: "Reddit",
    root: "#data-protection-consent-dialog rpl-modal-card",
  },
  {
    // Seznam.cz (Novinky, Sport, Sreality…): volba mezi reklamou a předplatným nebo přihlášením
    name: "Seznam",
    root: "#cwl-main",
  },
];
