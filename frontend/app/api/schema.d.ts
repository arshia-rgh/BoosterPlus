export interface paths {
  "/health/live": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** getLiveness */
    get: operations["getLiveness"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/health/ready": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** getReadiness */
    get: operations["getReadiness"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/status": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** getServiceStatus */
    get: operations["getServiceStatus"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/auth/session": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** getAuthSession */
    get: operations["getAuthSession"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/auth/email/request": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** requestEmailCode */
    post: operations["requestEmailCode"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/auth/email/verify": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** verifyEmailCode */
    post: operations["verifyEmailCode"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/auth/google/start": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** startGoogle */
    post: operations["startGoogle"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/auth/google/callback": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** finishGoogle */
    get: operations["finishGoogle"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/auth/logout": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** logout */
    post: operations["logout"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/auth/mfa/disable": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** disableMFA */
    post: operations["disableMFA"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/me/google/unlink": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** unlinkGoogle */
    post: operations["unlinkGoogle"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/auth/sessions/revoke": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** revokeSessions */
    post: operations["revokeSessions"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/auth/mfa/enroll": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** enrollMFA */
    post: operations["enrollMFA"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/auth/mfa/verify": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** verifyMFA */
    post: operations["verifyMFA"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/auth/mfa/recovery-codes": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** regenerateRecoveryCodes */
    post: operations["regenerateRecoveryCodes"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/me": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** getProfile */
    get: operations["getProfile"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/me/profile": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** updateProfile */
    post: operations["updateProfile"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/me/sessions": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** getSessions */
    get: operations["getSessions"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/portal/admin": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** getAdminPortal */
    get: operations["getAdminPortal"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/portal/booster": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** getBoosterPortal */
    get: operations["getBoosterPortal"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/users": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** getUsers */
    get: operations["getUsers"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/customers/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /**
     * getCustomerProfile
     * @description Staff-only read of a customer account, recorded in the staff audit as users.profile_read. Customers and boosters are refused.
     */
    get: operations["getCustomerProfile"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/users/search": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** searchUsers */
    post: operations["searchUsers"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/users/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** getUser */
    get: operations["getUser"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/users/{id}/role": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** changeRole */
    post: operations["changeRole"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/users/{id}/suspension": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** changeSuspension */
    post: operations["changeSuspension"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/audit": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** getAudit */
    get: operations["getAudit"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/recoveries": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** getRecoveries */
    get: operations["getRecoveries"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/recoveries/{id}/resolve": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** resolveRecovery */
    post: operations["resolveRecovery"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/catalog/games": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** listCatalogGames */
    get: operations["listCatalogGames"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/catalog/games/{slug}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** getCatalogGame */
    get: operations["getCatalogGame"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/catalog/games/{slug}/validate": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** validateCatalogAnswers */
    post: operations["validateCatalogAnswers"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/catalog/games": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** listCatalogDrafts */
    get: operations["listCatalogDrafts"];
    put?: never;
    /** createCatalogDraft */
    post: operations["createCatalogDraft"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/catalog/games/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** getCatalogDraft */
    get: operations["getCatalogDraft"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/catalog/games/{id}/preview": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** previewCatalogDraft */
    get: operations["previewCatalogDraft"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/catalog/games/{id}/history": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** getCatalogHistory */
    get: operations["getCatalogHistory"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/catalog/games/{id}/save": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** saveCatalogDraft */
    post: operations["saveCatalogDraft"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/catalog/games/{id}/publish": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** publishCatalogDraft */
    post: operations["publishCatalogDraft"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/catalog/games/{id}/pause": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** pauseCatalogDraft */
    post: operations["pauseCatalogDraft"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/catalog/games/{id}/art": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /**
     * approveCatalogGameArt
     * @description Sets art_approved (card #374) at once, without a publish, and records the old and new value in the staff audit. Requires one recent verification factor, like publish. The game shows its kit art only while it is true.
     */
    post: operations["approveCatalogGameArt"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/catalog/games/{id}/position": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /**
     * positionCatalogGame
     * @description Sets the owner-set display_order (1-999, lower first) at once, without a publish, and records it in the staff audit.
     */
    post: operations["positionCatalogGame"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/catalog/games/{id}/resume": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** resumeCatalogDraft */
    post: operations["resumeCatalogDraft"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/catalog/games/{id}/archive": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** archiveCatalogDraft */
    post: operations["archiveCatalogDraft"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/catalog/games/{id}/restore": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** restoreCatalogDraft */
    post: operations["restoreCatalogDraft"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/catalog/games/{id}/delete": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** deleteCatalogDraft */
    post: operations["deleteCatalogDraft"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/catalog/games/{id}/validate-preview": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Validate ordinary answers against a saved administrator draft */
    post: operations["validateCatalogPreview"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/catalog/games/{slug}/estimate": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Calculate a versioned, provisional estimate. Never authorizes checkout. */
    post: operations["estimateCatalogPrice"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/catalog/games/{id}/estimate-preview": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Calculate a versioned, provisional estimate. Never authorizes checkout. */
    post: operations["previewCatalogPrice"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/catalog/coupons": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** listCoupons */
    get: operations["listCoupons"];
    put?: never;
    /** createCoupon */
    post: operations["createCoupon"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/catalog/coupons/{id}/save": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** saveCoupon */
    post: operations["saveCoupon"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/catalog/coupons/{id}/history": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** couponHistory */
    get: operations["couponHistory"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/catalog/games/{slug}/discount": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Indicative current-price coupon check, limited to 30 attempts per minute per verified client address and signed-in account. Does not reserve a use or authorize payment. */
    post: operations["checkCoupon"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/orders": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** customerOrders */
    get: operations["customerOrders"];
    put?: never;
    /** Idempotent request creation, limited to 20 per hour per address and signed-in customer. Packages reserve current capacity and coupon usage atomically; custom requests require a quote. Never marks payment verified. */
    post: operations["createOrder"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/orders/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** customerOrder */
    get: operations["customerOrder"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/orders/{id}/events": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** customerOrderEvents */
    get: operations["customerOrderEvents"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/orders/{id}/quotes": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** customerOrderQuotes */
    get: operations["customerOrderQuotes"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/orders/{id}/accept": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** customerAcceptOrder */
    post: operations["customerAcceptOrder"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/orders/{id}/decline": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** customerDeclineOrder */
    post: operations["customerDeclineOrder"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/orders/{id}/cancel": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** customerCancelOrder */
    post: operations["customerCancelOrder"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/orders": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** adminOrders */
    get: operations["adminOrders"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/orders/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** adminOrder */
    get: operations["adminOrder"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/orders/{id}/events": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** adminOrderEvents */
    get: operations["adminOrderEvents"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/orders/{id}/quotes": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** adminOrderQuotes */
    get: operations["adminOrderQuotes"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/orders/{id}/clarify": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** adminClarifyOrder */
    post: operations["adminClarifyOrder"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/orders/{id}/reject": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** adminRejectOrder */
    post: operations["adminRejectOrder"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/orders/{id}/cancel": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** adminCancelOrder */
    post: operations["adminCancelOrder"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/orders/{id}/quote": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Requires one recent authenticator or email verification after completed sign-in. Creates immutable revision, supersedes prior quote, and requires new customer acceptance. */
    post: operations["issueOrderQuote"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/orders/{id}/revise": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** reviseOrder */
    post: operations["reviseOrder"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/orders/{id}/validate": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** validateOrderRevision */
    post: operations["validateOrderRevision"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/orders/{id}/reorder": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** prepareReorder */
    get: operations["prepareReorder"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/me/favorites": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** listFavorites */
    get: operations["listFavorites"];
    put?: never;
    /** saveFavorite */
    post: operations["saveFavorite"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/me/favorites/{id}/remove": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** removeFavorite */
    post: operations["removeFavorite"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/conversations": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** customerConversations */
    get: operations["customerConversations"];
    put?: never;
    /** Create authenticated pre-sales support or an order’s single private thread. Idempotent, limited to 20 attempts/hour per address and account. */
    post: operations["customerCreateConversation"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/conversations/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** customerConversation */
    get: operations["customerConversation"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/conversations/{id}/messages": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Forward backfill with after, or latest/earlier window with before (0 means latest). Mutually exclusive cursors; up to 50 visible messages. Customer sequences exclude internal notes. */
    get: operations["customerConversationMessages"];
    put?: never;
    /** Immutable, idempotent send with transactional notices and audit. Internal visibility requires the staff endpoint. Limited to 60 attempts/minute per address and account. */
    post: operations["customerSendConversationMessage"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/conversations/{id}/read": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** customerReadConversation */
    post: operations["customerReadConversation"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/conversations/{id}/stream": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Eight-second SSE stream, reconnectable using Last-Event-ID. Sends change cursor hints and heartbeats only, rechecks live session authority, and excludes internal activity from customer cursors. Polling/backfill remains authoritative. */
    get: operations["customerConversationStream"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/conversations": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** staffConversations */
    get: operations["staffConversations"];
    put?: never;
    /** Create authenticated pre-sales support or an order’s single private thread. Idempotent, limited to 20 attempts/hour per address and account. */
    post: operations["staffCreateConversation"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/conversations/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** staffConversation */
    get: operations["staffConversation"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/conversations/{id}/messages": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Forward backfill with after, or latest/earlier window with before (0 means latest). Mutually exclusive cursors; up to 50 visible messages. Customer sequences exclude internal notes. */
    get: operations["staffConversationMessages"];
    put?: never;
    /** Immutable, idempotent send with transactional notices and audit. Internal visibility requires the staff endpoint. Limited to 60 attempts/minute per address and account. */
    post: operations["staffSendConversationMessage"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/conversations/{id}/read": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** staffReadConversation */
    post: operations["staffReadConversation"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/conversations/{id}/stream": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Eight-second SSE stream, reconnectable using Last-Event-ID. Sends change cursor hints and heartbeats only, rechecks live session authority, and excludes internal activity from customer cursors. Polling/backfill remains authoritative. */
    get: operations["staffConversationStream"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/conversations/{id}/state": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** staffStateConversation */
    post: operations["staffStateConversation"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/conversations/{id}/assign": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** staffAssignConversation */
    post: operations["staffAssignConversation"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/conversations/{id}/link": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** staffLinkConversation */
    post: operations["staffLinkConversation"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/me/notifications": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** listActivityNotices */
    get: operations["listActivityNotices"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/me/notifications/read-all": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /**
     * readAllActivityNotices
     * @description Marks the selected portal's unread notices up to up_to read (card #557). A notice created after up_to stays unread and keeps its email. Notices of the account's other portals stay unread. Idempotent.
     */
    post: operations["readAllActivityNotices"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/me/notifications/{id}/read": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** readActivityNotice */
    post: operations["readActivityNotice"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/notifications/deliveries": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** activityEmailDeliveries */
    get: operations["activityEmailDeliveries"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/notifications/deliveries/{id}/retry": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Requires a recent staff verification factor after completed sign-in; restarts only failed activity jobs with audit. Running/completed jobs cannot be restarted. */
    post: operations["retryActivityEmail"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/media": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Reserve private quota and immutable checksum, scope and audience. JPEG/PNG/WebP only, 4 MiB and 4 million pixels maximum. Intent expires in 24 hours. */
    post: operations["customerCreateMediaIntent"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/media/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read scoped upload state, including exhausted scan jobs. */
    get: operations["customerGetMedia"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/media/{id}/bytes": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    /** Authenticated CSRF-protected binary upload matching the intent checksum. No customer-supplied object key. */
    put: operations["customerUploadMedia"];
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/media/{id}/finalize": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Queue idempotent malware scan and image sanitization. Quarantined bytes cannot be downloaded. */
    post: operations["customerFinalizeMedia"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/media/{id}/grant": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Issue a one-minute, session-bound private download URL after checking current access. */
    post: operations["customerGrantMedia"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/media/{id}/content": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Validate signature and current session/membership; return sanitized bytes only, as an attachment. */
    get: operations["customerDownloadMedia"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/media/{id}/retry": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Retry only an exhausted scan for an owned, unbound, unexpired upload. Staff require recent authentication. */
    post: operations["customerRetryMedia"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/media/{id}/remove": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Discard an owned unbound upload; cleanup retries deletion in private storage. */
    post: operations["customerRemoveMedia"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/media": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** getStaffMediaDirectory */
    get: operations["getStaffMediaDirectory"];
    put?: never;
    /** Reserve private quota and immutable checksum, scope and audience. JPEG/PNG/WebP only, 4 MiB and 4 million pixels maximum. Intent expires in 24 hours. */
    post: operations["staffCreateMediaIntent"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/media/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read scoped upload state, including exhausted scan jobs. */
    get: operations["staffGetMedia"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/media/{id}/bytes": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    /** Authenticated CSRF-protected binary upload matching the intent checksum. No customer-supplied object key. */
    put: operations["staffUploadMedia"];
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/media/{id}/finalize": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Queue idempotent malware scan and image sanitization. Quarantined bytes cannot be downloaded. */
    post: operations["staffFinalizeMedia"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/media/{id}/grant": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Issue a one-minute, session-bound private download URL after checking current access. */
    post: operations["staffGrantMedia"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/media/{id}/content": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Validate signature and current session/membership; return sanitized bytes only, as an attachment. */
    get: operations["staffDownloadMedia"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/media/{id}/retry": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Audited staff maintenance for authorized unbound uploads; one recent verification factor required. Bound evidence cannot be removed. */
    post: operations["staffRetryMedia"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/media/{id}/remove": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Audited staff maintenance for authorized unbound uploads; one recent verification factor required. Bound evidence cannot be removed. */
    post: operations["staffRemoveMedia"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/media/videos": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Reserve quota and fix size and every SHA-256 chunk checksum for an idempotent MP4/MOV upload. 256 MiB and 64 chunks of 4 MiB maximum. Customers (customer portal) create seller videos for an owned draft or needs_information submission only. */
    post: operations["customerCreateVideoIntent"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/media/videos/{id}/chunks/{n}/bytes": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    /** Upload one declared chunk (exactly 4 MiB except the last) into quarantine. Re-uploading identical bytes is accepted; 409 after finalize. Uses the separate media-video-chunks throttle. */
    put: operations["customerUploadVideoChunk"];
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/media/videos/{id}/status": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read resumable upload/processing state. missing lists unreceived chunks while pending; scan_failed means the current processing step is exhausted and may be retried. */
    get: operations["customerGetVideo"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/media/videos/{id}/finalize": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Queue bounded validation, metadata neutralization, windowed malware scanning and clean-chunk processing once every chunk is received. Repeating returns the current view. */
    post: operations["customerFinalizeVideo"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/media/videos/{id}/preview": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Issue a 15-minute, session-bound inline playback URL for a ready video after checking current access. */
    post: operations["customerPreviewVideo"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/media/videos/{id}/download": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Issue a 15-minute, session-bound attachment download URL for a ready video after checking current access. */
    post: operations["customerDownloadVideo"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/media/videos/{id}/retry": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Restart only an exhausted processing step; it resumes from the persisted stage and progress. */
    post: operations["customerRetryVideo"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/media/videos/{id}/remove": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Discard an unbound video; bound slot or published staff videos return 409. Cleanup purges private storage. */
    post: operations["customerRemoveVideo"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/media/videos/{id}/content": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Validate the session- and disposition-bound signature and live access, then stream checksum-verified clean chunks with single-range support (200/206/304/416, HEAD, If-Range). Sellers: their own seller videos. */
    get: operations["customerStreamVideo"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/media/videos/{id}/stream": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** MEDIA211 media host: cookieless form of a customer seller-video grant. Validates the stream-specific signature, expiry and disposition, the named live session (not revoked, expired or idle) and current ownership, then streams like customerStreamVideo with no-store and no-referrer. Cookies are ignored. */
    get: operations["customerCookielessStreamVideo"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/media/videos": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Reserve quota and fix size and every SHA-256 chunk checksum for an idempotent MP4/MOV upload. 256 MiB and 64 chunks of 4 MiB maximum. Administrators create listing/news videos only. */
    post: operations["staffCreateVideoIntent"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/media/videos/{id}/chunks/{n}/bytes": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    /** Upload one declared chunk (exactly 4 MiB except the last) into quarantine. Re-uploading identical bytes is accepted; 409 after finalize. Uses the separate media-video-chunks throttle. */
    put: operations["staffUploadVideoChunk"];
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/media/videos/{id}/status": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read resumable upload/processing state. missing lists unreceived chunks while pending; scan_failed means the current processing step is exhausted and may be retried. */
    get: operations["staffGetVideo"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/media/videos/{id}/finalize": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Queue bounded validation, metadata neutralization, windowed malware scanning and clean-chunk processing once every chunk is received. Repeating returns the current view. */
    post: operations["staffFinalizeVideo"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/media/videos/{id}/preview": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Issue a 15-minute, session-bound inline playback URL for a ready video after checking current access. */
    post: operations["staffPreviewVideo"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/media/videos/{id}/download": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Issue a 15-minute, session-bound attachment download URL for a ready video after checking current access. */
    post: operations["staffDownloadVideo"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/media/videos/{id}/retry": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Restart only an exhausted processing step; it resumes from the persisted stage and progress. */
    post: operations["staffRetryVideo"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/media/videos/{id}/remove": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Discard an unbound video; bound slot or published staff videos return 409. Cleanup purges private storage. */
    post: operations["staffRemoveVideo"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/media/videos/{id}/content": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Validate the session- and disposition-bound signature and live access, then stream checksum-verified clean chunks with single-range support (200/206/304/416, HEAD, If-Range). Administrators: staff videos and slot-bound seller videos of submitted submissions. */
    get: operations["staffStreamVideo"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/fulfillment/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Paid-order fulfillment with live resource authorization */
    get: operations["accountFulfillmentget_id"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/fulfillment/{id}/handoff": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Paid-order fulfillment with live resource authorization */
    post: operations["accountFulfillmentpost_id_handoff"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/fulfillment/{id}/secret": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Paid-order fulfillment with live resource authorization */
    get: operations["accountFulfillmentget_id_secret"];
    put?: never;
    /** Paid-order fulfillment with live resource authorization */
    post: operations["accountFulfillmentpost_id_secret"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/fulfillment/{id}/secret/revoke": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Paid-order fulfillment with live resource authorization */
    post: operations["accountFulfillmentpost_id_secret_revoke"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/fulfillment/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Paid-order fulfillment with live resource authorization */
    get: operations["adminFulfillmentget_id"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/fulfillment": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Paid-order fulfillment with live resource authorization */
    get: operations["adminFulfillmentget"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/fulfillment/{id}/secret/reveal": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Paid-order fulfillment with live resource authorization */
    post: operations["adminFulfillmentpost_id_secret_reveal"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/fulfillment/{id}/start": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Paid-order fulfillment with live resource authorization */
    post: operations["adminFulfillmentpost_id_start"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/fulfillment/{id}/resume": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Paid-order fulfillment with live resource authorization */
    post: operations["adminFulfillmentpost_id_resume"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/fulfillment/{id}/hold": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Paid-order fulfillment with live resource authorization */
    post: operations["adminFulfillmentpost_id_hold"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/fulfillment/{id}/progress": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Paid-order fulfillment with live resource authorization */
    post: operations["adminFulfillmentpost_id_progress"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/fulfillment/{id}/submit_completion": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Paid-order fulfillment with live resource authorization */
    post: operations["adminFulfillmentpost_id_submit_completion"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/fulfillment/{id}/approve_completion": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Paid-order fulfillment with live resource authorization */
    post: operations["adminFulfillmentpost_id_approve_completion"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/fulfillment/{id}/return_completion": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Paid-order fulfillment with live resource authorization */
    post: operations["adminFulfillmentpost_id_return_completion"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/fulfillment/{id}/estimate": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Paid-order fulfillment with live resource authorization */
    post: operations["adminFulfillmentpost_id_estimate"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/fulfillment/staff": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Paid-order fulfillment with live resource authorization */
    get: operations["adminFulfillmentget_staff"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/fulfillment/{id}/assign": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Paid-order fulfillment with live resource authorization */
    post: operations["adminFulfillmentpost_id_assign"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/booster/fulfillment/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Paid-order fulfillment with live resource authorization */
    get: operations["boosterFulfillmentget_id"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/booster/fulfillment": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Paid-order fulfillment with live resource authorization */
    get: operations["boosterFulfillmentget"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/booster/fulfillment/{id}/secret/reveal": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Paid-order fulfillment with live resource authorization */
    post: operations["boosterFulfillmentpost_id_secret_reveal"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/booster/fulfillment/{id}/start": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Paid-order fulfillment with live resource authorization */
    post: operations["boosterFulfillmentpost_id_start"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/booster/fulfillment/{id}/resume": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Paid-order fulfillment with live resource authorization */
    post: operations["boosterFulfillmentpost_id_resume"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/booster/fulfillment/{id}/hold": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Paid-order fulfillment with live resource authorization */
    post: operations["boosterFulfillmentpost_id_hold"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/booster/fulfillment/{id}/progress": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Paid-order fulfillment with live resource authorization */
    post: operations["boosterFulfillmentpost_id_progress"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/booster/fulfillment/{id}/submit_completion": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Paid-order fulfillment with live resource authorization */
    post: operations["boosterFulfillmentpost_id_submit_completion"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/booster/calendar": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Private scheduling with live assignment and overlap checks */
    get: operations["getSchedulingbooster_calendar"];
    put?: never;
    /** Private scheduling with live assignment and overlap checks */
    post: operations["postSchedulingbooster_calendar"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/booster/calendar/windows": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Private scheduling with live assignment and overlap checks */
    post: operations["postSchedulingbooster_calendar_windows"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/booster/calendar/windows/{window}/remove": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Private scheduling with live assignment and overlap checks */
    post: operations["postSchedulingbooster_calendar_windows_window_remove"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/staff/{staff}/calendar": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Private scheduling with live assignment and overlap checks */
    get: operations["getSchedulingadmin_staff_staff_calendar"];
    put?: never;
    /** Private scheduling with live assignment and overlap checks */
    post: operations["postSchedulingadmin_staff_staff_calendar"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/staff/{staff}/calendar/windows": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Private scheduling with live assignment and overlap checks */
    post: operations["postSchedulingadmin_staff_staff_calendar_windows"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/staff/{staff}/calendar/windows/{window}/remove": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Private scheduling with live assignment and overlap checks */
    post: operations["postSchedulingadmin_staff_staff_calendar_windows_window_remove"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/fulfillment/{id}/bookings": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Private scheduling with live assignment and overlap checks */
    get: operations["getSchedulingfulfillment_id_bookings"];
    put?: never;
    /** Private scheduling with live assignment and overlap checks */
    post: operations["postSchedulingfulfillment_id_bookings"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/fulfillment/{id}/slots": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Private scheduling with live assignment and overlap checks */
    get: operations["getSchedulingfulfillment_id_slots"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/fulfillment/{id}/bookings/{booking}/cancel": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Private scheduling with live assignment and overlap checks */
    post: operations["postSchedulingfulfillment_id_bookings_booking_cancel"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/fulfillment/{id}/bookings": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Private scheduling with live assignment and overlap checks */
    get: operations["getSchedulingadmin_fulfillment_id_bookings"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/fulfillment/{id}/slots": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Private scheduling with live assignment and overlap checks */
    get: operations["getSchedulingadmin_fulfillment_id_slots"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/fulfillment/{id}/bookings/{booking}/cancel": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Private scheduling with live assignment and overlap checks */
    post: operations["postSchedulingadmin_fulfillment_id_bookings_booking_cancel"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/fulfillment/{id}/bookings/{booking}/confirm": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Private scheduling with live assignment and overlap checks */
    post: operations["postSchedulingadmin_fulfillment_id_bookings_booking_confirm"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/fulfillment/{id}/bookings/{booking}/attended": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Private scheduling with live assignment and overlap checks */
    post: operations["postSchedulingadmin_fulfillment_id_bookings_booking_attended"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/fulfillment/{id}/bookings/{booking}/no_show": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Private scheduling with live assignment and overlap checks */
    post: operations["postSchedulingadmin_fulfillment_id_bookings_booking_no_show"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/booster/fulfillment/{id}/bookings": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Private scheduling with live assignment and overlap checks */
    get: operations["getSchedulingbooster_fulfillment_id_bookings"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/booster/fulfillment/{id}/slots": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Private scheduling with live assignment and overlap checks */
    get: operations["getSchedulingbooster_fulfillment_id_slots"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/booster/fulfillment/{id}/bookings/{booking}/cancel": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Private scheduling with live assignment and overlap checks */
    post: operations["postSchedulingbooster_fulfillment_id_bookings_booking_cancel"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/booster/fulfillment/{id}/bookings/{booking}/confirm": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Private scheduling with live assignment and overlap checks */
    post: operations["postSchedulingbooster_fulfillment_id_bookings_booking_confirm"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/booster/fulfillment/{id}/bookings/{booking}/attended": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Private scheduling with live assignment and overlap checks */
    post: operations["postSchedulingbooster_fulfillment_id_bookings_booking_attended"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/booster/fulfillment/{id}/bookings/{booking}/no_show": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Private scheduling with live assignment and overlap checks */
    post: operations["postSchedulingbooster_fulfillment_id_bookings_booking_no_show"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/fulfillment/{id}/conversation": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Explicitly share a separate paid-order coordination thread after a recent staff verification factor */
    post: operations["openFulfillmentCoordination"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/conversations/{id}/sharing": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Pause or resume assigned booster sharing with a recent staff verification factor and expected thread version */
    post: operations["changeBoosterConversationSharing"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/fulfillment/{id}/forecast/preview": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Review operational delivery range */
    post: operations["adminDeliveryForecastPreview"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/fulfillment/{id}/forecast/apply": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Apply unchanged reviewed range with one recent authenticator or email verification after completed sign-in */
    post: operations["adminDeliveryForecastApply"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/submissions": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Private account intake with live ownership or administrator authorization; no commercial acceptance or payout */
    get: operations["sellerSubmissionget"];
    put?: never;
    /** Private account intake with live ownership or administrator authorization; no commercial acceptance or payout */
    post: operations["sellerSubmissionpost"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/submissions/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Private account intake with live ownership or administrator authorization; no commercial acceptance or payout */
    get: operations["sellerSubmissionget_id"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/submissions/{id}/history": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Private account intake with live ownership or administrator authorization; no commercial acceptance or payout */
    get: operations["sellerSubmissionget_id_history"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/submissions/{id}/submit": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Private account intake with live ownership or administrator authorization; no commercial acceptance or payout */
    post: operations["sellerSubmissionpost_id_submit"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/submissions/{id}/withdraw": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Private account intake with live ownership or administrator authorization; no commercial acceptance or payout */
    post: operations["sellerSubmissionpost_id_withdraw"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/submissions/{id}/edit": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Private account intake with live ownership or administrator authorization; no commercial acceptance or payout */
    post: operations["sellerSubmissionpost_id_edit"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/submissions/{id}/media": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /**
     * Bind, replace or clear one fixed seller media slot (profile, seasons, other, video) on an owned draft or needs_information submission; no version change
     * @description media_id is a ready picture uploaded into this submission's review thread (profile, seasons, other) or a ready seller video for this submission (video). An empty media_id clears the slot; clearing profile while information is requested is refused. Replacing a slot deletes the earlier draft file or keeps it as superseded evidence for staff once submitted. Per-submission media caps return 429 rate_limited.
     */
    post: operations["sellerSubmissionpost_id_media"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/submissions": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Private account intake with live ownership or administrator authorization; no commercial acceptance or payout */
    get: operations["adminSubmissionget"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/submissions/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Private account intake with live ownership or administrator authorization; no commercial acceptance or payout */
    get: operations["adminSubmissionget_id"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/submissions/{id}/history": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Private account intake with live ownership or administrator authorization; no commercial acceptance or payout */
    get: operations["adminSubmissionget_id_history"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/submissions/{id}/clarify": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Private account intake with live ownership or administrator authorization; no commercial acceptance or payout */
    post: operations["adminSubmissionpost_id_clarify"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/submissions/{id}/reject": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Private account intake with live ownership or administrator authorization; no commercial acceptance or payout */
    post: operations["adminSubmissionpost_id_reject"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/submissions/{id}/approve_review": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Private account intake with live ownership or administrator authorization; no commercial acceptance or payout */
    post: operations["adminSubmissionpost_id_approve_review"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/orders/{id}/review": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Verified purchase feedback with explicit publication policy and private moderation history */
    get: operations["reviewgetApiV1OrdersIdReview"];
    put?: never;
    /** Verified purchase feedback with explicit publication policy and private moderation history */
    post: operations["reviewpostApiV1OrdersIdReview"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/orders/{id}/review/withdraw": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Verified purchase feedback with explicit publication policy and private moderation history */
    post: operations["reviewpostApiV1OrdersIdReviewWithdraw"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/reviews": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Verified purchase feedback with explicit publication policy and private moderation history */
    get: operations["reviewgetApiV1Reviews"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/reviews/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Verified purchase feedback with explicit publication policy and private moderation history */
    get: operations["reviewgetApiV1ReviewsId"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/reviews/{id}/history": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Verified purchase feedback with explicit publication policy and private moderation history */
    get: operations["reviewgetApiV1ReviewsIdHistory"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/reviews": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Verified purchase feedback with explicit publication policy and private moderation history */
    get: operations["reviewgetApiV1AdminReviews"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/reviews/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Verified purchase feedback with explicit publication policy and private moderation history */
    get: operations["reviewgetApiV1AdminReviewsId"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/reviews/{id}/history": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Verified purchase feedback with explicit publication policy and private moderation history */
    get: operations["reviewgetApiV1AdminReviewsIdHistory"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/reviews/{id}/publish": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Verified purchase feedback with explicit publication policy and private moderation history */
    post: operations["reviewpostApiV1AdminReviewsIdPublish"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/reviews/{id}/hide": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Verified purchase feedback with explicit publication policy and private moderation history */
    post: operations["reviewpostApiV1AdminReviewsIdHide"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/reviews/{id}/reject": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Verified purchase feedback with explicit publication policy and private moderation history */
    post: operations["reviewpostApiV1AdminReviewsIdReject"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/reviews/{id}/respond": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Verified purchase feedback with explicit publication policy and private moderation history */
    post: operations["reviewpostApiV1AdminReviewsIdRespond"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/public/reviews/{slug}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Verified purchase feedback with explicit publication policy and private moderation history */
    get: operations["reviewgetApiV1ReviewsGamesSlug"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/operations": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Inspect operational metadata or request an audited retry under current staff authority */
    get: operations["getAdminOperations"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/jobs": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Inspect operational metadata or request an audited retry under current staff authority */
    get: operations["listAdminJobs"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/jobs/{id}/retry": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Inspect operational metadata or request an audited retry under current staff authority */
    post: operations["retryAdminJob"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/availability": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Manage explicit package availability consent; link POSTs require Origin/CSRF but no sign-in */
    get: operations["listAvailabilitySubscriptions"];
    put?: never;
    /** Manage explicit package availability consent; link POSTs require Origin/CSRF but no sign-in */
    post: operations["subscribeAvailability"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/availability/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Manage explicit package availability consent; link POSTs require Origin/CSRF but no sign-in */
    post: operations["changeAvailabilitySubscription"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/availability-link/inspect": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Manage explicit package availability consent; link POSTs require Origin/CSRF but no sign-in */
    post: operations["inspectAvailabilityLink"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/availability-link/confirm": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Manage explicit package availability consent; link POSTs require Origin/CSRF but no sign-in */
    post: operations["confirmAvailabilityUnsubscribe"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/reports/preview": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Preview bounded operational metadata or download the exact reviewed page with a recent staff verification factor and a committed audit */
    post: operations["previewOperationalReport"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/reports/export": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Preview bounded operational metadata or download the exact reviewed page with a recent staff verification factor and a committed audit */
    post: operations["exportOperationalReport"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/orders/{id}/payments": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Order payment agreements, receipts and reconciliation */
    get: operations["customerPaymentHistory"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/orders/{id}/payments": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Order payment agreements, receipts and reconciliation */
    get: operations["adminPaymentHistory"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/orders/{id}/checkout": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Settle an accepted USD order from the customer wallet */
    post: operations["startCheckout"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Order payment agreements, receipts and reconciliation */
    get: operations["financeQueue"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance/policy": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Order payment agreements, receipts and reconciliation */
    get: operations["paymentSettings"];
    put?: never;
    /** Order payment agreements, receipts and reconciliation */
    post: operations["updatePaymentPolicy"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance/reconcile": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Order payment agreements, receipts and reconciliation */
    post: operations["requestPaymentReconciliation"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/webhooks/payments/nowpayments": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** HMAC-authenticated durable callback inbox; provider GET decides settlement */
    post: operations["receivePaymentSignal"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/orders/{id}/cases": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read private order cases */
    get: operations["getApiV1OrdersIdCases"];
    put?: never;
    /** Open a private service case */
    post: operations["postApiV1OrdersIdCases"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/cases/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read a private case and event page */
    get: operations["getApiV1CasesId"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/cases/{id}/{action}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Reply, decide, appeal or close a case with authority and version checks */
    post: operations["postApiV1CasesIdAction"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/orders/{id}/refunds": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read private refund history */
    get: operations["getApiV1OrdersIdRefunds"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/orders/{id}/cases": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read private order cases */
    get: operations["getApiV1AdminOrdersIdCases"];
    put?: never;
    /** Open a private service case */
    post: operations["postApiV1AdminOrdersIdCases"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/cases/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read a private case and event page */
    get: operations["getApiV1AdminCasesId"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/cases/{id}/{action}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Reply, decide, appeal or close a case with authority and version checks */
    post: operations["postApiV1AdminCasesIdAction"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/orders/{id}/refunds": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read private refund history */
    get: operations["getApiV1AdminOrdersIdRefunds"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/cases": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read open service case queue */
    get: operations["getApiV1AdminCases"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/cases/{id}/refunds": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Propose a refund reserved against received funds */
    post: operations["postApiV1AdminCasesIdRefunds"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/refunds/{id}/approve": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Owner authorization with a recent verification factor after completed sign-in */
    post: operations["postApiV1AdminRefundsIdApprove"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/refunds/{id}/cancel": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Owner authorization with a recent verification factor after completed sign-in */
    post: operations["postApiV1AdminRefundsIdCancel"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance/outgoing/reconcile": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Request authoritative outgoing evidence */
    post: operations["postApiV1AdminFinanceOutgoingReconcile"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance/outgoing": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read outgoing exceptions without private provider payloads */
    get: operations["getOutgoingExceptions"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/accounts": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Reviewed account resale; exact accepted terms and live authorization boundaries */
    get: operations["getResaleApiV1Accounts"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/accounts/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Reviewed account resale; exact accepted terms and live authorization boundaries */
    get: operations["getResaleApiV1AccountsId"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/accounts/{id}/reserve": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Reviewed account resale; exact accepted terms and live authorization boundaries */
    post: operations["postResaleApiV1AccountsIdReserve"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/submissions/{id}/offers": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Reviewed account resale; exact accepted terms and live authorization boundaries */
    get: operations["getResaleApiV1SubmissionsIdOffers"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/submissions/{id}/payouts": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Reviewed account resale; exact accepted terms and live authorization boundaries */
    get: operations["getResaleApiV1SubmissionsIdPayouts"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/seller-offers/{id}/{action}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Reviewed account resale; exact accepted terms and live authorization boundaries */
    post: operations["postResaleApiV1SellerOffersIdAction"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/account-orders/{id}/delivery": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Reviewed account resale; exact accepted terms and live authorization boundaries */
    get: operations["getResaleApiV1AccountOrdersIdDelivery"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/account-orders/{id}/delivery/{action}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Reviewed account resale; exact accepted terms and live authorization boundaries */
    post: operations["postResaleApiV1AccountOrdersIdDeliveryAction"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/submissions/{id}/offers": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Reviewed account resale; exact accepted terms and live authorization boundaries */
    get: operations["getResaleApiV1AdminSubmissionsIdOffers"];
    put?: never;
    /** Reviewed account resale; exact accepted terms and live authorization boundaries */
    post: operations["postResaleApiV1AdminSubmissionsIdOffers"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/submissions/{id}/payouts": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Reviewed account resale; exact accepted terms and live authorization boundaries */
    get: operations["getResaleApiV1AdminSubmissionsIdPayouts"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/seller-offers/{id}/{action}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Reviewed account resale; exact accepted terms and live authorization boundaries */
    post: operations["postResaleApiV1AdminSellerOffersIdAction"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/account-orders/{id}/delivery": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Reviewed account resale; exact accepted terms and live authorization boundaries */
    get: operations["getResaleApiV1AdminAccountOrdersIdDelivery"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/account-orders/{id}/delivery/{action}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Reviewed account resale; exact accepted terms and live authorization boundaries */
    post: operations["postResaleApiV1AdminAccountOrdersIdDeliveryAction"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/seller-offers/{id}/secret": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Reviewed account resale; exact accepted terms and live authorization boundaries */
    get: operations["getResaleApiV1SellerOffersIdSecret"];
    put?: never;
    /** Reviewed account resale; exact accepted terms and live authorization boundaries */
    post: operations["postResaleApiV1SellerOffersIdSecret"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/seller-offers/{id}/secret/reveal": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Reviewed account resale; exact accepted terms and live authorization boundaries */
    post: operations["postResaleApiV1AdminSellerOffersIdSecretReveal"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/account-orders/{id}/secret": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Reviewed account resale; exact accepted terms and live authorization boundaries */
    post: operations["postResaleApiV1AdminAccountOrdersIdSecret"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/account-orders/{id}/secret/reveal": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Reviewed account resale; exact accepted terms and live authorization boundaries */
    post: operations["postResaleApiV1AccountOrdersIdSecretReveal"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/seller-offers/{id}/listing": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Reviewed account resale; exact accepted terms and live authorization boundaries */
    post: operations["postResaleApiV1AdminSellerOffersIdListing"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/account-listings": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Reviewed account resale; exact accepted terms and live authorization boundaries */
    get: operations["getResaleApiV1AdminAccountListings"];
    put?: never;
    /** Create a private draft for an account PLAYORA already owns; the request key is the listing ID and retries return the same draft. No seller agreement, commission or payout. */
    post: operations["postResaleApiV1AdminAccountListings"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/account-listings/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Reviewed account resale; exact accepted terms and live authorization boundaries */
    get: operations["getResaleApiV1AdminAccountListingsId"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/account-listings/{id}/{action}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Reviewed account resale; exact accepted terms and live authorization boundaries */
    post: operations["postResaleApiV1AdminAccountListingsIdAction"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/payouts/{id}/approve": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Reviewed account resale; exact accepted terms and live authorization boundaries */
    post: operations["postResaleApiV1AdminPayoutsIdApprove"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance/payouts": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Reviewed account resale; exact accepted terms and live authorization boundaries */
    get: operations["getResaleApiV1AdminFinancePayouts"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/videos/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Stream a ready, metadata-neutralized staff video referenced by the current release of a published/reserved/sold account listing or by the current revision of a public article. Rechecks publication before reading chunks; seller videos are never public. */
    get: operations["getPublishedVideo"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/accounts/{id}/images/{slot}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Serve a reviewed clean image from the current public release; no private object key exposure */
    get: operations["publicReviewedAccountImage"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/seller-offers/{id}/events": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Reviewed account resale; exact accepted terms and live authorization boundaries */
    get: operations["getResaleApiV1SubmissionsIdOffersHistory"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/seller-offers/{id}/events": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Reviewed account resale; exact accepted terms and live authorization boundaries */
    get: operations["getResaleApiV1AdminSubmissionsIdOffersHistory"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/site/{kind}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** getPublishedSiteContent */
    get: operations["getPublishedSiteContent"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/site/{kind}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** getSiteDraft */
    get: operations["getSiteDraft"];
    put?: never;
    /** saveOrPublishSiteContent */
    post: operations["saveOrPublishSiteContent"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/site/{kind}/history": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** getSitePublicationHistory */
    get: operations["getSitePublicationHistory"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/privacy/requests": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** getOwnPrivacyRequests */
    get: operations["getOwnPrivacyRequests"];
    put?: never;
    /** requestOwnPrivacyErasure */
    post: operations["requestOwnPrivacyErasure"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/privacy/requests/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** changeOwnPrivacyRequest */
    post: operations["changeOwnPrivacyRequest"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/privacy/requests": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** getOwnerReviewedPrivacyRequests */
    get: operations["getOwnerReviewedPrivacyRequests"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/privacy/requests/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** changeOwnerReviewedPrivacyRequest */
    post: operations["changeOwnerReviewedPrivacyRequest"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/privacy/export": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** exportOwnPersonalData */
    post: operations["exportOwnPersonalData"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/availability": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** getStaffAvailabilityConsent */
    get: operations["getStaffAvailabilityConsent"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/availability/{id}/suppress": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** suppressAvailabilityDelivery */
    post: operations["suppressAvailabilityDelivery"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/users/{id}/sessions": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** getStaffUserSessions */
    get: operations["getStaffUserSessions"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/users/{id}/sessions/revoke": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** revokeStaffUserSessions */
    post: operations["revokeStaffUserSessions"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/site/{kind}/versions/{label}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** getPublishedContentVersion */
    get: operations["getPublishedContentVersion"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/me/overview": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Bounded work and schedule for the signed-in customer */
    get: operations["customerAccountOverview"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/auth/portals/{portal}/session": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /**
     * getAuthSession
     * @description Explicit portal authentication. Challenges, cookies, CSRF, Google state/nonce/PKCE and MFA are isolated by audience. Staff sign-in requires an existing eligible account; no staff signup. Missing or inactive staff access returns staff_access_required (403), without sending a code. Resend waits 120 seconds; throttled requests return rate_limited (429), not code-sent success. Google callbacks return to the same portal on the trusted configured origin, with error=staff_access for unavailable workspace access.
     */
    get: operations["portalGetAuthSession"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/auth/portals/{portal}/email/request": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /**
     * requestEmailCode
     * @description Explicit portal authentication. Challenges, cookies, CSRF, Google state/nonce/PKCE and MFA are isolated by audience. Staff sign-in requires an existing eligible account; no staff signup. Missing or inactive staff access returns staff_access_required (403), without sending a code. Resend waits 120 seconds; throttled requests return rate_limited (429), not code-sent success. Google callbacks return to the same portal on the trusted configured origin, with error=staff_access for unavailable workspace access.
     */
    post: operations["portalRequestEmailCode"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/auth/portals/{portal}/email/verify": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /**
     * verifyEmailCode
     * @description Explicit portal authentication. Challenges, cookies, CSRF, Google state/nonce/PKCE and MFA are isolated by audience. Staff sign-in requires an existing eligible account; no staff signup. Missing or inactive staff access returns staff_access_required (403), without sending a code. Resend waits 120 seconds; throttled requests return rate_limited (429), not code-sent success. Google callbacks return to the same portal on the trusted configured origin, with error=staff_access for unavailable workspace access.
     */
    post: operations["portalVerifyEmailCode"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/auth/portals/{portal}/google/start": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /**
     * startGoogle
     * @description Explicit portal authentication. Challenges, cookies, CSRF, Google state/nonce/PKCE and MFA are isolated by audience. Staff sign-in requires an existing eligible account; no staff signup. Missing or inactive staff access returns staff_access_required (403), without sending a code. Resend waits 120 seconds; throttled requests return rate_limited (429), not code-sent success. Google callbacks return to the same portal on the trusted configured origin, with error=staff_access for unavailable workspace access.
     */
    post: operations["portalStartGoogle"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/auth/portals/{portal}/google/callback": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /**
     * finishGoogle
     * @description Explicit portal authentication. Challenges, cookies, CSRF, Google state/nonce/PKCE and MFA are isolated by audience. Staff sign-in requires an existing eligible account; no staff signup. Missing or inactive staff access returns staff_access_required (403), without sending a code. Resend waits 120 seconds; throttled requests return rate_limited (429), not code-sent success. Google callbacks return to the same portal on the trusted configured origin, with error=staff_access for unavailable workspace access.
     */
    get: operations["portalFinishGoogle"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/auth/portals/{portal}/logout": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /**
     * logout
     * @description Explicit portal authentication. Challenges, cookies, CSRF, Google state/nonce/PKCE and MFA are isolated by audience. Staff sign-in requires an existing eligible account; no staff signup. Missing or inactive staff access returns staff_access_required (403), without sending a code. Resend waits 120 seconds; throttled requests return rate_limited (429), not code-sent success. Google callbacks return to the same portal on the trusted configured origin, with error=staff_access for unavailable workspace access.
     */
    post: operations["portalLogout"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/auth/portals/{portal}/mfa/disable": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /**
     * disableMFA
     * @description Explicit portal authentication. Challenges, cookies, CSRF, Google state/nonce/PKCE and MFA are isolated by audience. Staff sign-in requires an existing eligible account; no staff signup. Missing or inactive staff access returns staff_access_required (403), without sending a code. Resend waits 120 seconds; throttled requests return rate_limited (429), not code-sent success. Google callbacks return to the same portal on the trusted configured origin, with error=staff_access for unavailable workspace access.
     */
    post: operations["portalDisableMFA"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/auth/portals/{portal}/sessions/revoke": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /**
     * revokeSessions
     * @description Explicit portal authentication. Challenges, cookies, CSRF, Google state/nonce/PKCE and MFA are isolated by audience. Staff sign-in requires an existing eligible account; no staff signup. Missing or inactive staff access returns staff_access_required (403), without sending a code. Resend waits 120 seconds; throttled requests return rate_limited (429), not code-sent success. Google callbacks return to the same portal on the trusted configured origin, with error=staff_access for unavailable workspace access.
     */
    post: operations["portalRevokeSessions"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/auth/portals/{portal}/mfa/enroll": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /**
     * enrollMFA
     * @description Explicit portal authentication. Challenges, cookies, CSRF, Google state/nonce/PKCE and MFA are isolated by audience. Staff sign-in requires an existing eligible account; no staff signup. Missing or inactive staff access returns staff_access_required (403), without sending a code. Resend waits 120 seconds; throttled requests return rate_limited (429), not code-sent success. Google callbacks return to the same portal on the trusted configured origin, with error=staff_access for unavailable workspace access.
     */
    post: operations["portalEnrollMFA"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/auth/portals/{portal}/mfa/verify": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /**
     * verifyMFA
     * @description Explicit portal authentication. Challenges, cookies, CSRF, Google state/nonce/PKCE and MFA are isolated by audience. Staff sign-in requires an existing eligible account; no staff signup. Missing or inactive staff access returns staff_access_required (403), without sending a code. Resend waits 120 seconds; throttled requests return rate_limited (429), not code-sent success. Google callbacks return to the same portal on the trusted configured origin, with error=staff_access for unavailable workspace access.
     */
    post: operations["portalVerifyMFA"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/auth/portals/{portal}/mfa/recovery-codes": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /**
     * regenerateRecoveryCodes
     * @description Explicit portal authentication. Challenges, cookies, CSRF, Google state/nonce/PKCE and MFA are isolated by audience. Staff sign-in requires an existing eligible account; no staff signup. Missing or inactive staff access returns staff_access_required (403), without sending a code. Resend waits 120 seconds; throttled requests return rate_limited (429), not code-sent success. Google callbacks return to the same portal on the trusted configured origin, with error=staff_access for unavailable workspace access.
     */
    post: operations["portalRegenerateRecoveryCodes"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/catalog/games/{slug}/discovery": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Published service availability, indicative offers and source-derived metrics; checkout revalidates all terms. */
    get: operations["getGameDiscovery"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/site/figures": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Current public catalog lower bounds and optionally qualified community activity. Game reads are release-scoped. */
    get: operations["getPlatformFigures"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/catalog/games/{slug}/figures": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Current public catalog lower bounds and optionally qualified community activity. Game reads are release-scoped. */
    get: operations["getGameFigures"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/site/metrics": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Aggregate evidence under the explicitly published homepage metric policy; unavailable evidence never becomes zero. */
    get: operations["getPublicMetrics"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/public/reviews": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** At most eight recent moderated reviews across publicly listed games, with current purchase status and no private identities */
    get: operations["publicReviewShowcase"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/me/order-requests/{key}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Recover only the signed-in customer’s order identifier by creation request reference */
    get: operations["recoverCustomerOrder"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/booster/calendar/sessions": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Upcoming sessions for current paid booster assignments */
    get: operations["getBoosterSessionAgenda"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/booster/fulfillment/{id}/readiness": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read advisory prerequisites under current assignment authority; execution rechecks them */
    get: operations["getBoosterFulfillmentReadiness"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/fulfillment/{id}/readiness": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read advisory prerequisites under current assignment authority; execution rechecks them */
    get: operations["getAdminFulfillmentReadiness"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/booster/calendar/window-series": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Atomically publish up to twelve explicit dates; retries bind the entire reviewed series */
    post: operations["publishBoosterAvailabilitySeries"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/staff/{staff}/calendar/window-series": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Atomically publish up to twelve explicit dates; retries bind the entire reviewed series */
    post: operations["publishAdminAvailabilitySeries"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/orders/{id}/quote/preview": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Preview the customer agreement without issuing a quote */
    post: operations["previewOrderQuote"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/accounts/filters": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Regions and ranks of published accounts in available games */
    get: operations["getResaleMarketFilters"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/accounts/games": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Released, available games with published account inventory */
    get: operations["getResaleMarketGames"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/refunds/{id}/history": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read authorized private transfer events and provider attempts */
    get: operations["getCustomerRefundsEvidenceHistory"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/payouts/{id}/history": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read authorized private transfer events and provider attempts */
    get: operations["getCustomerPayoutsEvidenceHistory"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/refunds/{id}/history": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read authorized private transfer events and provider attempts */
    get: operations["getAdminRefundsEvidenceHistory"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/payouts/{id}/history": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read authorized private transfer events and provider attempts */
    get: operations["getAdminPayoutsEvidenceHistory"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance/reconciliation": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Inspect an account-bound provider reference and its latest manual read */
    get: operations["inspectFinanceReconciliation"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/shop/products": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Versioned manual-shop authoring with current administrator authority */
    get: operations["getShopApiV1AdminShopProducts"];
    put?: never;
    /** Versioned manual-shop authoring with current administrator authority */
    post: operations["postShopApiV1AdminShopProducts"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/shop/products/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Versioned manual-shop authoring with current administrator authority */
    get: operations["getShopApiV1AdminShopProductsId"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/shop/products/{id}/draft": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Versioned manual-shop authoring with current administrator authority */
    post: operations["postShopApiV1AdminShopProductsIdDraft"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/shop/products/{id}/preview": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Versioned manual-shop authoring with current administrator authority */
    get: operations["getShopApiV1AdminShopProductsIdPreview"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/shop/products/{id}/releases": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Versioned manual-shop authoring with current administrator authority */
    get: operations["getShopApiV1AdminShopProductsIdReleases"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/shop/products/{id}/publish": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Versioned manual-shop authoring with current administrator authority */
    post: operations["postShopApiV1AdminShopProductsIdPublish"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/shop/products/{id}/pause": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Versioned manual-shop authoring with current administrator authority */
    post: operations["postShopApiV1AdminShopProductsIdPause"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/shop/products/{id}/resume": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Versioned manual-shop authoring with current administrator authority */
    post: operations["postShopApiV1AdminShopProductsIdResume"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/shop/products/{id}/archive": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Versioned manual-shop authoring with current administrator authority */
    post: operations["postShopApiV1AdminShopProductsIdArchive"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/shop/products/{id}/restore": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Versioned manual-shop authoring with current administrator authority */
    post: operations["postShopApiV1AdminShopProductsIdRestore"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/shop/products/{id}/stock": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Versioned manual-shop authoring with current administrator authority */
    post: operations["postShopApiV1AdminShopProductsIdStock"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/games/{slug}/shop": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Published shop purchase and authorized manual delivery */
    get: operations["getShopApiV1GamesSlugShop"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/games/{slug}/shop/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Published shop purchase and authorized manual delivery */
    get: operations["getShopApiV1GamesSlugShopId"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/games/{slug}/shop/{id}/reserve": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Published shop purchase and authorized manual delivery */
    post: operations["postShopApiV1GamesSlugShopIdReserve"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/orders/{id}/shop": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Published shop purchase and authorized manual delivery */
    get: operations["getShopApiV1OrdersIdShop"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/orders/{id}/shop/recipient": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Published shop purchase and authorized manual delivery */
    post: operations["postShopApiV1OrdersIdShopRecipient"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/orders/{id}/shop": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Published shop purchase and authorized manual delivery */
    get: operations["getShopApiV1AdminOrdersIdShop"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/orders/{id}/shop/recipient": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Published shop purchase and authorized manual delivery */
    post: operations["postShopApiV1AdminOrdersIdShopRecipient"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/orders/{id}/shop/{action}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Published shop purchase and authorized manual delivery */
    post: operations["postShopApiV1AdminOrdersIdShopAction"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/news": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Versioned staff-managed editorial content */
    get: operations["getArticleApiV1AdminNews"];
    put?: never;
    /** Versioned staff-managed editorial content */
    post: operations["postArticleApiV1AdminNews"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/news/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Versioned staff-managed editorial content */
    get: operations["getArticleApiV1AdminNewsId"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/news/{id}/draft": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Versioned staff-managed editorial content */
    post: operations["postArticleApiV1AdminNewsIdDraft"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/news/{id}/preview": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Versioned staff-managed editorial content */
    get: operations["getArticleApiV1AdminNewsIdPreview"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/news/{id}/history": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Versioned staff-managed editorial content */
    get: operations["getArticleApiV1AdminNewsIdHistory"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/news/{id}/publish": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Versioned staff-managed editorial content */
    post: operations["postArticleApiV1AdminNewsIdPublish"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/news/{id}/schedule": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Versioned staff-managed editorial content */
    post: operations["postArticleApiV1AdminNewsIdSchedule"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/news/{id}/unschedule": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Versioned staff-managed editorial content */
    post: operations["postArticleApiV1AdminNewsIdUnschedule"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/news/{id}/unpublish": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Versioned staff-managed editorial content */
    post: operations["postArticleApiV1AdminNewsIdUnpublish"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/news/{id}/archive": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Versioned staff-managed editorial content */
    post: operations["postArticleApiV1AdminNewsIdArchive"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/news/{id}/restore": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Versioned staff-managed editorial content */
    post: operations["postArticleApiV1AdminNewsIdRestore"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/games/{slug}/news": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Versioned staff-managed editorial content */
    get: operations["getArticleApiV1GamesSlugNews"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/games/{slug}/news/{article}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Versioned staff-managed editorial content */
    get: operations["getArticleApiV1GamesSlugNewsArticle"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/wanted-accounts": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** List every wanted account for one game in public order */
    get: operations["getWantedAccountApiV1AdminWantedAccounts"];
    put?: never;
    /** Create a wanted account; repeated request keys return the original entry. Requires one recent verification factor. */
    post: operations["postWantedAccountApiV1AdminWantedAccounts"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/wanted-accounts/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Replace one confirmed wanted-account version. Requires one recent verification factor. */
    post: operations["postWantedAccountApiV1AdminWantedAccountsId"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/wanted-accounts/{id}/move": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Swap a wanted account with its neighbour. Requires one recent verification factor. */
    post: operations["postWantedAccountApiV1AdminWantedAccountsIdMove"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/wanted-accounts/{id}/delete": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Permanently delete one confirmed wanted-account version. Requires one recent verification factor. */
    post: operations["postWantedAccountApiV1AdminWantedAccountsIdDelete"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/games/{slug}/wanted-accounts": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Shown wanted accounts while the game accepts account sales */
    get: operations["getWantedAccountApiV1GamesSlugWantedAccounts"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/games/{slug}/news-sitemap": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Versioned staff-managed editorial content */
    get: operations["getArticleSitemap"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/jobs/{id}/attempts": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read recorded task attempt timing and safe outcomes */
    get: operations["listAdminJobAttempts"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/artwork/{id}/bytes": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    /** Admin-only bounded scanned artwork upload; exact request IDs are replay-safe. Same request ID must retain bytes, MIME, purpose and focal point. Drafts stay private. */
    put: operations["uploadEditorialArtwork"];
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/artwork/{id}/{variant}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Serves only sanitized derivatives referenced by a currently public game, product or article. Rechecks publication after object retrieval. */
    get: operations["getPublishedArtwork"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/artwork/{id}/{variant}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Current admin authority required for draft previews. */
    get: operations["previewEditorialArtwork"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/staff/invitations": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /**
     * Provision an independent staff identity
     * @description Owner with completed staff sign-in and one recent verification factor only. Role must match the target portal. Does not convert a customer identity or send an email. Duplicate email within one portal conflicts.
     */
    post: operations["inviteStaff"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/account-agreement-defaults": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Owner-approved reusable agreement wording; requires staff access */
    get: operations["accountAgreementDefaults"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/submissions/{id}/selling-progress": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Private account sale next steps and publication blockers; no credential or payout destination data */
    get: operations["getSellerSellingProgress"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/submissions/{id}/selling-progress": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Private account sale next steps and publication blockers; no credential or payout destination data */
    get: operations["getAdminSellingProgress"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/conversations/{id}/forms/{form}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Recipient-bound conversation form read. Protected actions require fresh verification; sensitive values never appear in messages or notifications. */
    get: operations["memberChatFormRead"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/conversations/{id}/forms/legacy": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Recipient-bound conversation form legacy. Protected actions require fresh verification; sensitive values never appear in messages or notifications. */
    get: operations["memberChatFormLegacy"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/conversations/{id}/forms/{form}/reveal": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Recipient-bound conversation form reveal. Protected actions require fresh verification; sensitive values never appear in messages or notifications. */
    post: operations["memberChatFormReveal"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/conversations/{id}/forms/{form}/reply": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Recipient-bound conversation form reply. Protected actions require fresh verification; sensitive values never appear in messages or notifications. */
    post: operations["memberChatFormReply"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/conversations/{id}/forms/{form}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Recipient-bound conversation form read. Protected actions require fresh verification; sensitive values never appear in messages or notifications. */
    get: operations["staffChatFormRead"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/conversations/{id}/forms/legacy": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Recipient-bound conversation form legacy. Protected actions require fresh verification; sensitive values never appear in messages or notifications. */
    get: operations["staffChatFormLegacy"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/conversations/{id}/forms/{form}/reveal": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Recipient-bound conversation form reveal. Protected actions require fresh verification; sensitive values never appear in messages or notifications. */
    post: operations["staffChatFormReveal"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/conversations/{id}/forms/options": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Recipient-bound conversation form options. Protected actions require fresh verification; sensitive values never appear in messages or notifications. */
    get: operations["staffChatFormOptions"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/conversations/{id}/forms": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Recipient-bound conversation form create. Protected actions require fresh verification; sensitive values never appear in messages or notifications. */
    post: operations["staffChatFormCreate"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/conversations/{id}/forms/{form}/cancel": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Recipient-bound conversation form cancel. Protected actions require fresh verification; sensitive values never appear in messages or notifications. */
    post: operations["staffChatFormCancel"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/shop/suppliers": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Private supplier catalog management; does not publish products or purchase from suppliers */
    get: operations["getSupplierConnections"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/shop/suppliers/{connection}/library": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Private supplier catalog management; does not publish products or purchase from suppliers */
    get: operations["getSupplierLibrary"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/shop/suppliers/{connection}/imports": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Private supplier catalog management; does not publish products or purchase from suppliers */
    post: operations["createSupplierImport"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/shop/suppliers/{connection}/markup": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Private supplier catalog management; does not publish products or purchase from suppliers */
    post: operations["setSupplierMarkup"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/shop/suppliers/{connection}/prices": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Private supplier catalog management; does not publish products or purchase from suppliers */
    post: operations["setSupplierOfferPrice"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/shop/supplier-imports/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Private supplier catalog management; does not publish products or purchase from suppliers */
    get: operations["getSupplierImport"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/shop/supplier-imports/{id}/cancel": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Private supplier catalog management; does not publish products or purchase from suppliers */
    post: operations["cancelSupplierImport"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/webhooks/suppliers/nexus-sandbox": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /**
     * Configured merchant callback; verified status signals schedule read-only reconciliation
     * @description Registered only for this explicitly configured environment. HMAC-SHA256 covers the exact request bytes using the full Shop token. No callback settles customer payment or creates a supplier purchase. Interactive delivery requests are not acknowledged until their separate workflow is available.
     */
    post: operations["receiveNexusSandboxSignal"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/webhooks/suppliers/vendoria-test": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /**
     * Configured merchant callback; verified status signals schedule read-only reconciliation
     * @description Registered only for this explicitly configured environment. HMAC-SHA256 covers the exact request bytes using the full Shop token. No callback settles customer payment or creates a supplier purchase. Interactive delivery requests are not acknowledged until their separate workflow is available.
     */
    post: operations["receiveVendoriaTestSignal"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/webhooks/suppliers/nexus-production": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /**
     * Configured merchant callback; verified status signals schedule read-only reconciliation
     * @description Registered only for this explicitly configured environment. HMAC-SHA256 covers the exact request bytes using the full Shop token. No callback settles customer payment or creates a supplier purchase. Interactive delivery requests are not acknowledged until their separate workflow is available.
     */
    post: operations["receiveNexusProductionSignal"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/webhooks/suppliers/vendoria-production": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /**
     * Configured merchant callback; verified status signals schedule read-only reconciliation
     * @description Registered only for this explicitly configured environment. HMAC-SHA256 covers the exact request bytes using the full Shop token. No callback settles customer payment or creates a supplier purchase. Interactive delivery requests are not acknowledged until their separate workflow is available.
     */
    post: operations["receiveVendoriaProductionSignal"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/shop/supplier-listings": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Prepare or refresh a private listing, preserving authored terms; never publishes */
    post: operations["prepareSupplierListing"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/shop/suppliers/{connection}/purchasing": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Owner recent verification; set purchasing only when this deployment permits the supplier and product method */
    post: operations["setSupplierPurchasing"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/games/{slug}/shop/{id}/quote": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Read current exact price and create a short-lived customer-bound quote; no provider order */
    post: operations["quoteSupplierShopProduct"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/games/{slug}/shop/{id}/supplier-reserve": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Consume quote once; persist unpaid order and encrypted inputs; never buys */
    post: operations["reserveSupplierShopProduct"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/orders/{id}/shop/codes": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Reveal protected codes only to current paid owning customer */
    post: operations["revealSupplierCodes"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/orders/{id}/shop/action": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Read a protected pending delivery action after current payment and ownership checks */
    post: operations["readSupplierDeliveryAction"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/games/{slug}/shop/filters": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Published region and product-type choices for this game and runtime environment */
    get: operations["getShopPublicFilters"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/shop/price-sync": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Automatic supplier price checks, alerts and recent updates */
    get: operations["getShopApiV1AdminShopPriceSync"];
    put?: never;
    /** Apply authorized supplier automation now */
    post: operations["startShopSupplierSync"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/shop/price-sync/{id}/acknowledge": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Keep the current selling price after reviewing a supplier price alert */
    post: operations["postShopApiV1AdminShopPriceSyncIdAcknowledge"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/games/{slug}/shop/{id}/price": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Exact server price of one manual shop variant and quantity, with any automatic discount; rate-limited */
    get: operations["getShopQuantityPrice"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/discounts": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Staff discount rules by tab (active, scheduled, paused, ended, draft, archived) */
    get: operations["listDiscounts"];
    put?: never;
    /** Create a draft or, with a fresh preview hash and recent verification, an active discount */
    post: operations["createDiscount"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/discounts/preview": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Server preview of affected prices, outcomes and overlaps; returns the hash a live save requires */
    post: operations["previewDiscount"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/discounts/effective": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** The live winning discount and customer price of one item */
    get: operations["effectiveDiscount"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/discounts/targets": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Selectable items of one kind; seller-owned listings are disabled */
    get: operations["discountTargets"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/discounts/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** One discount rule */
    get: operations["getDiscount"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/discounts/{id}/history": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Bounded revision history, newest first */
    get: operations["discountHistory"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/discounts/{id}/save": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Versioned edit; an active rule requires the preview hash of exactly this definition and recent verification */
    post: operations["saveDiscount"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/discounts/{id}/{action}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Activate (or start now), pause, resume, end or archive with recent verification; making a rule live requires a preview hash */
    post: operations["changeDiscount"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/submissions/{id}/discount": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** The seller's discount state for their own consignment listing */
    get: operations["sellerDiscountState"];
    put?: never;
    /** Seller consents to exact previewed figures with recent verification; applies only after staff approval */
    post: operations["requestSellerDiscount"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/submissions/{id}/discount/preview": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Exact buyer price and seller payout at the original agreement's conversion basis */
    post: operations["previewSellerDiscount"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/seller-discounts/{id}/{action}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Withdraw a pending request, or remove a live discount with recent verification (restores the accepted price) */
    post: operations["changeSellerDiscount"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/seller-discounts": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Seller discount requests for staff review */
    get: operations["sellerDiscountQueue"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/seller-discounts/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** One seller discount request with now/if-approved figures */
    get: operations["sellerDiscountDetail"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/seller-discounts/{id}/{action}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Approve (refused while reserved) or reject with a reason, with recent verification */
    post: operations["decideSellerDiscount"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/orders/{id}/shop/supplier": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Private supplier attempt history and safe retry availability */
    get: operations["getSupplierOrderStaff"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/orders/{id}/shop/supplier/diagnostics": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Recent staff verification; audited protected error response reveal */
    post: operations["revealSupplierDiagnostic"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/orders/{id}/shop/supplier/check": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Schedule read-only reconciliation; never create a supplier order */
    post: operations["checkSupplierOrder"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/shop/products/{id}/routing": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Private reviewed supplier routing; never publishes or enables purchasing */
    get: operations["getPrivateRoutingCatalog"];
    put?: never;
    /** Private reviewed supplier routing; never publishes or enables purchasing */
    post: operations["savePrivateRoutingCatalog"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/shop/products/{id}/routing/source": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Private reviewed supplier routing; never publishes or enables purchasing */
    get: operations["getPrivateRoutingSource"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/shop/products/{id}/routing/adopt": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Private reviewed supplier routing; never publishes or enables purchasing */
    post: operations["adoptPrivateRoutingRequirements"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/webhooks/suppliers/fazercards-production": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Verify a FazerCards notification and schedule read-only reconciliation */
    post: operations["fazerCardsStatusSignal"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/shop/automation": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** List game automation rules and latest catalog outcomes */
    get: operations["listShopAutomationRules"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/shop/automation/{game}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /**
     * Recent staff verification; save prospective per-game catalog automation authority
     * @description Version 0 creates a rule. Templates are existing published products of the same game and matching family. Enabling permits supported new products to publish; it does not enable supplier purchasing. Fixed prices and staff pauses remain authoritative.
     */
    post: operations["saveShopAutomationRule"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/shop/automation/{game}/run": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /**
     * Recent staff verification; queue an enabled catalog automation rule
     * @description Queues read-only supplier catalog refresh and authorized product updates/publication. Does not buy products or retry delivery attempts.
     */
    post: operations["runShopAutomation"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/orders/{id}/shop/supplier/resolve": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /**
     * Recent staff verification; record an explicit staff delivery decision
     * @description Permanent automated-spend fence with exact purchase/plan and order versions plus a replay key. Manual takeover requires affirmative no-delivery evidence; completion requires prior takeover and exact-order staff proof. Explicit failure neither cancels an in-flight supplier delivery nor refunds the customer. Unknown outcomes retain reconciliation; no fallback or replacement purchase is created.
     */
    post: operations["resolveSupplierOrder"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/orders/{id}/shop/supplier/recipient": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /**
     * Recent staff verification; reveal private details for safely claimed manual delivery
     * @description Assigned administrator or owner only after safe manual takeover. Audited, no-store and short-lived UI presentation. Expired or erased values remain unavailable. Never place a purchase or persist returned values in notes.
     */
    post: operations["revealSupplierManualRecipient"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/wallet": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Customer USD wallet activity and terms */
    get: operations["getCustomerWallet"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/wallet/balance": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Customer available and held balance */
    get: operations["getWalletBalance"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/wallet/topups": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Create a hosted wallet top-up under accepted settings */
    post: operations["createWalletTopup"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/wallet/withdrawals": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Hold available USD for a manual withdrawal */
    post: operations["requestWalletWithdrawal"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance/wallet-settings": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Owner wallet settings */
    get: operations["getWalletSettings"];
    put?: never;
    /** Owner updates prospective wallet settings */
    post: operations["saveWalletSettings"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance/withdrawals": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Staff withdrawal queue */
    get: operations["getWithdrawals"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance/wallet-topups": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Staff top-up exceptions */
    get: operations["getTopupExceptions"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance/withdrawals/{id}/claim": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Claim a manual withdrawal before sending funds */
    post: operations["claimWithdrawal"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance/withdrawals/{id}/decision": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Record proof or a failure reason */
    post: operations["decideWithdrawal"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/transfers/{id}/wallet-conversion": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Propose USD wallet conversion for a historical agreement */
    post: operations["proposeWalletConversion"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/transfers/{id}/wallet-conversion": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Beneficiary accepts the quoted USD amount and terms */
    post: operations["acceptWalletConversion"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance/withdrawals/{id}/takeover": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Owner assumes a former staff member’s withdrawal after reviewing the external transfer */
    post: operations["takeOverWithdrawal"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/orders/{id}/wallet-funding": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Review exact eligible spending credit and cash for this immutable contract */
    get: operations["getApiV1OrdersIdWalletFunding"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/wallet/activity": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read the complete own wallet ledger */
    get: operations["getApiV1WalletActivity"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/wallet/activity/{entry}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read one own wallet transaction */
    get: operations["getApiV1WalletActivityEntry"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/booster/wallet/activity": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read the complete own wallet ledger */
    get: operations["getApiV1BoosterWalletActivity"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/booster/wallet/activity/{entry}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read one own wallet transaction */
    get: operations["getApiV1BoosterWalletActivityEntry"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/booster/wallet": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Booster earnings wallet and withdrawal terms */
    get: operations["getApiV1BoosterWallet"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/booster/wallet/balance": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Booster available cash, held cash and pending earnings */
    get: operations["getApiV1BoosterWalletBalance"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/booster/wallet/withdrawals": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Hold own booster cash for a manual withdrawal */
    post: operations["postApiV1BoosterWalletWithdrawals"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance/wallets/{user}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Inspect a selected customer or booster wallet */
    get: operations["getApiV1AdminFinanceWalletsUser"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance/wallets/{user}/grants": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Owner grants nonwithdrawable category-restricted spending credit */
    post: operations["postApiV1AdminFinanceWalletsUserGrants"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance/wallets/{user}/activity": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Inspect this person’s complete financial activity */
    get: operations["getApiV1AdminFinanceWalletsUserActivity"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance/wallets/{user}/activity/{entry}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Inspect this person’s selected financial transaction */
    get: operations["getApiV1AdminFinanceWalletsUserActivityEntry"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance/wallet-activity": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Filter all customer and booster financial activity */
    get: operations["getApiV1AdminFinanceWalletActivity"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance/deposits/{topup}/payments/{record}/credit": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Credit what one reviewed payment brought in, once, as wallet cash */
    post: operations["postApiV1AdminFinanceDepositsTopupPaymentsRecordCredit"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance/wallets/{user}/refunds/{record}/take-back": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Take one refunded top-up payment back from available cash, once, and resume the wallet when none is left */
    post: operations["postApiV1AdminFinanceWalletsUserRefundsRecordTakeBack"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance/deposits": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read wallet top-ups across all payment states */
    get: operations["getApiV1AdminFinanceDeposits"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/orders/{id}/wallet-refund": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Review or credit the remaining amount of a failed shop order */
    get: operations["getApiV1AdminOrdersIdWalletRefund"];
    put?: never;
    /** Review or credit the remaining amount of a failed shop order */
    post: operations["postApiV1AdminOrdersIdWalletRefund"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance/seller-settlements/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Review unpaid seller settlement separately from buyer refunds */
    get: operations["getApiV1AdminFinanceSellerSettlementsId"];
    put?: never;
    /** Review unpaid seller settlement separately from buyer refunds */
    post: operations["postApiV1AdminFinanceSellerSettlementsId"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/booster/earnings": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read prospective pay agreements and separately released earnings */
    get: operations["getApiV1BoosterEarnings"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/booster/earnings/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read an authorized assignment pay agreement and evidence */
    get: operations["getApiV1BoosterEarningsId"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/booster/earnings/{id}/accept": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Accept the named prospective pay agreement */
    post: operations["postApiV1BoosterEarningsIdAccept"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/booster/earnings/{id}/decline": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Decline the named prospective pay agreement */
    post: operations["postApiV1BoosterEarningsIdDecline"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance/booster-earnings": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read prospective pay agreements and separately released earnings */
    get: operations["getApiV1AdminFinanceBoosterEarnings"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance/booster-earnings/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read an authorized assignment pay agreement and evidence */
    get: operations["getApiV1AdminFinanceBoosterEarningsId"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance/booster-earnings/{id}/proposals": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Propose immutable revised net pay for booster acceptance */
    post: operations["postApiV1AdminFinanceBoosterEarningsIdProposals"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance/booster-earnings/{id}/settlement": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Record an evidenced decision to preserve accepted net pay */
    post: operations["postApiV1AdminFinanceBoosterEarningsIdSettlement"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance/booster-earnings/{id}/verify-work": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Verify the completed agreed share without releasing cash */
    post: operations["postApiV1AdminFinanceBoosterEarningsIdVerifyWork"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance/booster-earnings/{id}/release": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Release approved accepted earnings once */
    post: operations["postApiV1AdminFinanceBoosterEarningsIdRelease"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance/booster-earnings/{id}/cancel": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Withdraw an unaccepted initial pay offer */
    post: operations["postApiV1AdminFinanceBoosterEarningsIdCancel"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance/booster-earnings/{id}/final": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Set a booster's final pay after a cancellation, refund or reassignment, and optionally release it */
    post: operations["postApiV1AdminFinanceBoosterEarningsIdFinal"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/booster/earnings/{id}/agreements": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read the exact own immutable pay revision history */
    get: operations["getApiV1BoosterEarningsIdAgreements"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance/booster-earnings/{id}/agreements": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read the exact own immutable pay revision history */
    get: operations["getApiV1AdminFinanceBoosterEarningsIdAgreements"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/booster/privacy/export": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Export own booster work, pay agreements and wallet data */
    post: operations["exportOwnBoosterData"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/wallet/grants/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read original and remaining spending credit, including a fully spent grant */
    get: operations["getOwnGrantReceipt"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/finance/wallets/{user}/grants/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Read original and remaining spending credit, including a fully spent grant */
    get: operations["getSelectedPersonGrantReceipt"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/admin/refunds/{id}/wallet-review": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Review the exact beneficiary and cash/credit refund sources before approval */
    get: operations["getRefundWalletApprovalReview"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
}
export type webhooks = Record<string, never>;
export interface components {
  schemas: {
    PaymentOption: {
      code: string;
      /** @enum {string} */
      status: "available" | "below_minimum" | "unavailable";
      minimum_crypto: string;
      minimum_fiat: string;
      /** Format: date-time */
      checked_at: string | null;
      /** Format: date-time */
      valid_until: string | null;
    };
    Health: {
      /** @enum {string} */
      status: "ok" | "not_ready";
    };
    Status: {
      /** @enum {string} */
      service: "booster-plus";
      release: string;
      /** @enum {string} */
      catalog: "prelaunch";
    };
    Problem: {
      type: string;
      title: string;
      status: number;
      code?: string;
    };
    /** @description Staff read of one customer account (card #527). No provider subjects, factor secrets or session tokens. */
    CustomerProfile: {
      id: string;
      email: string;
      display_name: string;
      /** @enum {string} */
      role: "customer" | "booster" | "administrator" | "owner";
      staff_alias: string;
      suspended: boolean;
      mfa_enabled: boolean;
      notify_updates: boolean;
      /** @description Package availability emails for every followed package (card #557). Always sent; optional in the schema so older clients and fixtures stay valid. */
      notify_availability?: boolean;
      /** @description The customer's IANA time zone for times in customer emails (card #557, owner: "Save on account"). Empty when not chosen; emails then show UTC. Always sent; optional in the schema so older clients and fixtures stay valid. */
      time_zone?: string;
      email_verified?: boolean;
      deleted?: boolean;
      /**
       * @description Independent identity namespace; the same email may have a different user in each portal.
       * @enum {string}
       */
      portal: "customer" | "admin" | "booster";
      /** Format: date-time */
      created_at: string;
      /** @description Empty for an erased account. */
      sign_in_methods: ("email" | "google")[];
    };
    User: {
      id: string;
      email: string;
      display_name: string;
      /** @enum {string} */
      role: "customer" | "booster" | "administrator" | "owner";
      staff_alias: string;
      suspended: boolean;
      mfa_enabled: boolean;
      notify_updates: boolean;
      /** @description Package availability emails for every followed package (card #557). Off skips those emails; each subscription keeps its own consent and state. Always sent; optional in the schema so older clients and fixtures stay valid. */
      notify_availability?: boolean;
      /** @description The customer's IANA time zone for times in customer emails (card #557, owner: "Save on account"). Empty when not chosen; emails then show UTC. Always sent; optional in the schema so older clients and fixtures stay valid. */
      time_zone?: string;
      /** @description Paid orders this customer has placed: the order's active contract is settled; cancelled, rejected and expired orders are not counted. Staff customer directory only. */
      order_count?: number;
      /**
       * Format: date-time
       * @description When this customer placed their latest order counted in order_count. Staff customer directory only; omitted when there is none.
       */
      last_order_at?: string;
      email_verified?: boolean;
      deleted?: boolean;
      /**
       * @description Independent identity namespace; the same email may have a different user in each portal.
       * @enum {string}
       */
      portal: "customer" | "admin" | "booster";
    };
    AuthSession: {
      user: components["schemas"]["User"] | null;
      csrf_token: string;
      google_enabled: boolean;
      google_linked: boolean;
      mfa_required: boolean;
      capabilities: string[];
      terms_version: string;
      terms_url: string;
      portal: components["schemas"]["AuthPortal"];
    };
    EmailRequest: {
      email?: string;
      account_email?: string;
      /** @enum {string} */
      purpose: "login" | "reauth" | "email_change" | "recovery";
      accept_terms?: boolean;
      /** @description Version presented to the customer; required for consent after an operator publishes legal terms. */
      terms_version?: string;
    };
    EmailChallenge: {
      challenge_id: string;
      message: string;
      retry_after_seconds: number;
      expires_in_seconds: number;
    };
    EmailVerification: {
      challenge_id: string;
      code: string;
    };
    VerificationResult: {
      purpose: string;
    };
    GoogleRequest: {
      /** @enum {string} */
      purpose: "login" | "link" | "reauth";
      accept_terms?: boolean;
      /** @description Version presented to the customer; required for consent after an operator publishes legal terms. */
      terms_version?: string;
    };
    GoogleLocation: {
      /** Format: uri */
      url: string;
    };
    RevokeSessions: {
      id: string;
      all: boolean;
    };
    Enrollment: {
      secret: string;
      url: string;
      /** @description Private backend-generated authenticator QR image; never persist, cache or log. */
      qr_code: string;
    };
    MFAVerification: {
      code: string;
    };
    RecoveryCodes: {
      recovery_codes: string[];
    };
    ProfileChange: {
      /** @description Optional (card #807). Left out, the saved value stays; an empty string clears it. */
      display_name?: string;
      /** @description Optional (card #807). Left out, the saved value stays; an empty string clears it. */
      staff_alias?: string;
      /** @description Optional (card #807). Left out, the saved value stays. */
      notify_updates?: boolean;
      /** @description Optional (card #557). Left out, the saved value stays. */
      notify_availability?: boolean;
      /** @description Optional, customer accounts only (card #557). An IANA zone name such as Asia/Tokyo; an empty string clears it. Left out, the saved value stays. Staff accounts get 403. */
      time_zone?: string;
    };
    SessionList: {
      sessions: {
        id: string;
        /** Format: date-time */
        created_at: string;
        /** Format: date-time */
        last_seen_at: string;
        /** Format: date-time */
        expires_at: string;
        current: boolean;
        portal: components["schemas"]["AuthPortal"];
        /** @description Optional (card #564). Browser family derived from the User-Agent when the session was issued: Chrome, Safari, Firefox, Edge, Opera, Samsung Internet or Other. Empty or absent means unknown. Never a version or the raw header. */
        browser_family?: string;
        /** @description Optional (card #564). OS family derived the same way: Windows, macOS, iOS, iPadOS, Android, Linux, ChromeOS or Other. Empty or absent means unknown. */
        os_family?: string;
      }[];
    };
    Users: {
      users: components["schemas"]["User"][];
      next?: string;
    };
    RoleChange: {
      /** @enum {string} */
      role: "customer" | "booster" | "administrator" | "owner";
    };
    SuspensionChange: {
      suspended: boolean;
    };
    RecoveryDecision: {
      approve: boolean;
      case_reference: string;
    };
    Audits: {
      audits: {
        id: string;
        actor_id?: string;
        actor_reference?: string;
        action: string;
        target_id?: string;
        metadata?: {
          [key: string]: string;
        };
        /** Format: date-time */
        created_at: string;
      }[];
      next?: string;
    };
    Recoveries: {
      recoveries: {
        id: string;
        user_id: string;
        new_email: string;
        state: string;
        case_reference?: string;
        /** Format: date-time */
        created_at: string;
        /** Format: date-time */
        expires_at: string;
      }[];
    };
    PortalReady: {
      /** @constant */
      status: "ready";
    };
    CatalogConfiguration: {
      /** @constant */
      schema_version: 1;
      name: string;
      description: string;
      asset: string;
      asset_alt: string;
      reviewed: boolean;
      references: components["schemas"]["CatalogReference"][] | null;
      services: components["schemas"]["CatalogServiceDefinition"][] | null;
      packages: components["schemas"]["CatalogPackage"][] | null;
      faqs: components["schemas"]["CatalogFAQ"][] | null;
      intake?: components["schemas"]["CatalogIntakeForm"];
      review_policy?: components["schemas"]["CatalogReviewPolicy"];
      hero_layout?: components["schemas"]["CatalogHeroLayout"];
      discovery?: components["schemas"]["CatalogDiscoveryPolicy"];
    };
    CatalogReference: {
      key: string;
      label: string;
      kind: string;
      options: components["schemas"]["CatalogOption"][] | null;
    };
    CatalogOption: {
      /** @description Stable opaque option value; may equal its label, including spaces, case and Unicode. No control characters or leading/trailing whitespace. Structural field keys keep their separate identifier syntax. */
      key: string;
      label: string;
      units: number;
      /** @description Optional absolute start of a rank interval. Values run from unit_start through unit_start + units - 1. Omission preserves historical zero-based inclusive bounds. */
      unit_start?: number;
    };
    CatalogServiceDefinition: {
      key: string;
      name: string;
      description: string;
      evaluator: string;
      fields: components["schemas"]["CatalogField"][] | null;
      rules: components["schemas"]["CatalogRule"][] | null;
      pricing?: components["schemas"]["CatalogPricePlan"];
      fulfillment?: components["schemas"]["FulfillmentPolicy"];
      delivery?: components["schemas"]["DeliveryPolicy"];
      delivery_request?: {
        minimum: string;
        maximum: string;
        /** @enum {string} */
        basis: "payment_and_access_v1";
      };
    };
    CatalogField: {
      key: string;
      label: string;
      help: string;
      /** @enum {string} */
      type:
        | "select"
        | "radio"
        | "rank"
        | "multiselect"
        | "boolean"
        | "integer"
        | "decimal"
        | "short_text"
        | "long_text"
        | "attachment"
        | "win_rate"
        | "cosmetics";
      /** @enum {string} */
      stage: "estimate" | "order" | "fulfillment";
      required: boolean;
      reference: string;
      options: components["schemas"]["CatalogOption"][] | null;
      min: string;
      max: string;
      step: string;
      unit: string;
      min_length: number;
      max_length: number;
      min_selections: number;
      max_selections: number;
      default?: string | boolean | string[];
      visible_when?: components["schemas"]["CatalogCondition"];
      required_when?: components["schemas"]["CatalogCondition"];
    };
    CatalogCondition: {
      op: string;
      field: string;
      values: string[] | null;
      children: components["schemas"]["CatalogCondition"][] | null;
    };
    CatalogRule: {
      key: string;
      kind: string;
      message: string;
      when?: components["schemas"]["CatalogCondition"];
      from: string;
      to: string;
      from_units: string;
      to_units: string;
      /** @enum {string} */
      link_mode?: "single_parent" | "shared_parent";
      links?: {
        parent: string;
        children: string[];
      }[];
    };
    CatalogPackage: {
      key: string;
      name: string;
      description: string;
      service: string;
      variants: components["schemas"]["CatalogVariant"][] | null;
      asset?: string;
      asset_alt?: string;
      asset_source?: string;
    };
    CatalogVariant: {
      key: string;
      name: string;
      currency: string;
      amount_minor: string;
      capacity?: number;
      delivery_min_hours: number;
      delivery_max_hours: number;
      required_fields: string[] | null;
      eligibility?: components["schemas"]["CatalogCondition"];
      preset_answers?: {
        [key: string]: string | boolean | string[];
      };
      excluded_fields?: string[] | null;
    };
    CatalogFAQ: {
      question: string;
      answer: string;
    };
    CatalogIssue: {
      path: string;
      message: string;
    };
    CatalogValidation: {
      answers: {
        [key: string]:
          | string
          | boolean
          | string[]
          | components["schemas"]["CatalogCosmetics"];
      };
      issues: components["schemas"]["CatalogIssue"][] | null;
    };
    CatalogDraft: {
      id: string;
      slug: string;
      revision: number;
      published: boolean;
      paused: boolean;
      archived: boolean;
      current_release: string;
      display_order: number;
      /** @description Staff-set game art approval (#374). It changes at once, without a publish. */
      art_approved: boolean;
      configuration: components["schemas"]["CatalogConfiguration"];
    };
    CatalogListing: {
      games: components["schemas"]["CatalogSummary"][] | null;
      next: string;
    };
    CatalogSummary: {
      id: string;
      slug: string;
      name: string;
      description: string;
      asset: string;
      asset_alt: string;
      paused: boolean;
      published: boolean;
      archived: boolean;
      revision: number;
      intake_enabled?: boolean;
      capabilities: components["schemas"]["CatalogCapabilityPolicy"][];
      /** @description Staff listing only: the services of the published release, beside the draft's capabilities. Omitted for a game never published. */
      live_capabilities?: components["schemas"]["CatalogCapabilityPolicy"][];
      /** @description Owner-set position: lower first, ties by slug. The listing itself stays in slug order, so the after= cursor never skips or repeats a game. */
      display_order: number;
      /** @description Card #374: the game's kit art (thumbnail, hub banner, homepage portal) shows only while this is true. */
      art_approved: boolean;
      hero_layout?: components["schemas"]["CatalogHeroLayout"];
    };
    CatalogRelease: {
      id: string;
      game_id: string;
      slug: string;
      version: number;
      paused: boolean;
      /** @description Card #374: live game state, like paused. Omitted when false. */
      art_approved?: boolean;
      /** Format: date-time */
      created_at: string;
      configuration: components["schemas"]["CatalogConfiguration"];
    };
    CatalogChange: {
      revision: number;
      configuration: components["schemas"]["CatalogConfiguration"];
      /** @description Read only by the position action, which takes effect at once without a publish. */
      display_order?: number;
      /** @description Read only by the "art" action, which requires it. */
      art_approved?: boolean;
    };
    CatalogCreate: {
      slug: string;
      configuration: components["schemas"]["CatalogConfiguration"];
    };
    CatalogValidationInput: {
      release_id: string;
      service: string;
      /** @enum {string} */
      stage: "estimate" | "order";
      package?: string;
      variant?: string;
      answers: {
        [key: string]:
          | string
          | boolean
          | string[]
          | components["schemas"]["CatalogCosmetics"];
      };
    };
    CatalogProblem: {
      code: string;
      issues?: components["schemas"]["CatalogIssue"][] | null;
    };
    CatalogPreview: {
      draft: components["schemas"]["CatalogDraft"];
      issues: components["schemas"]["CatalogIssue"][] | null;
    };
    CatalogHistory: {
      releases: components["schemas"]["CatalogRelease"][] | null;
    };
    CatalogPreviewInput: {
      /** @description Saved draft revision as a decimal integer string. */
      release_id: string;
      service: string;
      /** @enum {string} */
      stage: "estimate" | "order" | "fulfillment";
      package?: string;
      variant?: string;
      answers: {
        [key: string]:
          | string
          | boolean
          | string[]
          | components["schemas"]["CatalogCosmetics"];
      };
    };
    CatalogRankPrice: {
      rank: string;
      amount_minor: string;
    };
    CatalogNumberBand: {
      from: number;
      to: number;
      point_minor: string;
    };
    CatalogPriceRule: {
      key: string;
      label: string;
      kind: string;
      value: string;
      field: string;
      from: string;
      to: string;
      from_units: string;
      to_units: string;
      intervals: components["schemas"]["CatalogRankPrice"][] | null;
      bands?: components["schemas"]["CatalogNumberBand"][];
      when?: components["schemas"]["CatalogCondition"];
    };
    CatalogPriceCase: {
      key: string;
      answers: {
        [key: string]:
          | string
          | boolean
          | string[]
          | components["schemas"]["CatalogCosmetics"];
      };
      outcome: string;
      amount_minor: string;
    };
    CatalogPricePlan: {
      currency: string;
      base_minor: string;
      minimum_minor: string;
      maximum_minor: string;
      rules: components["schemas"]["CatalogPriceRule"][] | null;
      cases: components["schemas"]["CatalogPriceCase"][] | null;
      surcharges?: components["schemas"]["CatalogPriceSurcharge"][];
    };
    CatalogPriceLine: {
      key: string;
      label: string;
      amount_minor: string;
    };
    CatalogEstimate: {
      release_id: string;
      evaluator: string;
      expires_at: string;
      outcome: string;
      currency: string;
      amount_minor: string;
      version: number;
      answers: {
        [key: string]:
          | string
          | boolean
          | string[]
          | components["schemas"]["CatalogCosmetics"];
      };
      lines: components["schemas"]["CatalogPriceLine"][] | null;
      issues: components["schemas"]["CatalogIssue"][] | null;
      discount?: components["schemas"]["CouponDiscount"];
      sale?: components["schemas"]["PublicDiscount"];
      original_minor?: string;
      /** @enum {string} */
      coupon_outcome?: "applied" | "discount_better";
      discount_lock?: components["schemas"]["DiscountLock"];
    };
    CatalogEstimateInput: {
      release_id: string;
      service: string;
      answers: {
        [key: string]:
          | string
          | boolean
          | string[]
          | components["schemas"]["CatalogCosmetics"];
      };
    };
    CouponDefinition: {
      code: string;
      name: string;
      kind: string;
      value: string;
      currency: string;
      starts_at: string;
      ends_at: string;
      minimum_subtotal: string;
      maximum_discount: string;
      enabled: boolean;
      global_limit: number;
      customer_limit: number;
      games: string[] | null;
      services: string[] | null;
      packages: string[] | null;
      categories: string[] | null;
    };
    CouponView: {
      id: string;
      version: number;
      definition: components["schemas"]["CouponDefinition"];
    };
    CouponListing: {
      coupons: components["schemas"]["CouponView"][] | null;
      next: string;
    };
    CouponHistory: {
      coupons: components["schemas"]["CouponView"][] | null;
    };
    CouponSave: {
      version: number;
      definition: components["schemas"]["CouponDefinition"];
    };
    CouponCheck: {
      release_id: string;
      service: string;
      package: string;
      variant: string;
      code: string;
      answers: {
        [key: string]:
          | string
          | boolean
          | string[]
          | components["schemas"]["CatalogCosmetics"];
      };
      /**
       * @description Defaults to estimate; package validation always requires order fields.
       * @enum {string}
       */
      stage?: "estimate" | "order";
    };
    CouponDiscount: {
      coupon_id: string;
      version: number;
      code: string;
      amount_minor: string;
      indicative: boolean;
    };
    OrderProblem: {
      /** @enum {string} */
      code: "order_invalid" | "order_conflict";
      issues?: components["schemas"]["CatalogIssue"][];
    };
    OrderCreate: {
      /** Format: uuid */
      request_key: string;
      release_id: string;
      slug: string;
      service: string;
      package: string;
      variant: string;
      /** @enum {string} */
      kind: "custom" | "package";
      answers: {
        [key: string]:
          | string
          | boolean
          | string[]
          | components["schemas"]["CatalogCosmetics"];
      };
      coupon_code: string;
      accept_terms: boolean;
      terms_version: string;
      /** @description Package price comparison only. Server resolves authoritative price; empty for custom requests. */
      expected_amount: string;
      expected_coupon_version: number;
      expected_discount?: string;
    };
    OrderSummary: {
      id: string;
      /** @enum {string} */
      kind: "custom" | "package" | "account" | "shop";
      /** @enum {string} */
      state:
        | "submitted"
        | "needs_information"
        | "quoted"
        | "awaiting_payment"
        | "queued"
        | "in_progress"
        | "on_hold"
        | "completed"
        | "rejected"
        | "cancelled"
        | "expired";
      slug: string;
      service: string;
      package: string;
      variant: string;
      game_name: string;
      version: number;
      /** Format: date-time */
      created_at: string;
      /** Format: date-time */
      updated_at: string;
      accepted_price?: {
        currency: string;
        amount_minor: string;
        discount_percent_off?: number;
        /** @description Saved original total before the accepted discount; omitted when no positive saving was captured. */
        original_minor?: string;
      };
      unread?: boolean;
      /** @description Incoming messages the reader has not read across the order's threads (card #566). Present wherever unread is, and on the customer's own order record. */
      unread_count?: number;
      /** @description The part of unread_count in the order's shared chat; the rest is in private support (card #649). Present only on the customer's own order record. */
      unread_shared_count?: number;
      /** @description Internal references included only in authorized administrative lists. */
      staff?: {
        customer_id: string;
        assigned_id: string;
        payment_state: string;
        delivery_state?: string;
        supplier_delivery?: boolean;
        /** @description Customer display name for authorized staff lists. Omitted when the customer has none or was erased; the customer ID remains the reference. */
        customer_name?: string;
        /** @description Staff alias, or else display name, of the assigned booster or staff member. Omitted when nobody is assigned or the person has no name. */
        assigned_name?: string;
        /**
         * Format: date-time
         * @description When the order entered its current state.
         */
        state_changed_at?: string;
      };
      /**
       * @description Explicit staff shop delivery resolution. Supplier failures alone never set this field; financial order state remains independent.
       * @enum {string}
       */
      shop_resolution?: "processing" | "completed" | "failed";
      shop_failure_reason?: string;
      shop_refund?: components["schemas"]["ShopFinancialOutcome"];
      /** @description What the customer bought, read only from the order's immutable snapshots: the captured catalog service name (custom boosts), package and variant names (packages), the shop product title and variant label (shop), or the reviewed listing title (accounts). Omitted when those snapshots carry no usable name; never a generated label. */
      title?: string;
    };
    OrderCommercial: {
      quote_id: string;
      currency: string;
      subtotal_minor: string;
      amount_minor: string;
      scope: string;
      reason: string;
      terms_version: string;
      revision: number;
      discount?: components["schemas"]["CouponDiscount"];
      lines: components["schemas"]["CatalogPriceLine"][];
      delivery_min_hours: number;
      delivery_max_hours: number;
      /** Format: date-time */
      expires_at: string;
      delivery_basis?: string;
      account_price?: components["schemas"]["AccountBuyerCommission"];
      price_adjustment?: components["schemas"]["PriceAdjustment"];
      account_discounted?: components["schemas"]["AccountBuyerCommission"];
    };
    OrderQuote: {
      id: string;
      /** @enum {string} */
      state: "issued" | "accepted" | "superseded" | "declined";
      data: components["schemas"]["OrderCommercial"];
    };
    OrderContract: {
      id: string;
      /**
       * @description Payment lifecycle. Fulfillment requires verified provider settlement; pausing checkout cannot grant payment success.
       * @enum {string}
       */
      payment_state:
        | "unissued"
        | "invoice_pending"
        | "awaiting_payment"
        | "funds_detected"
        | "settled"
        | "retired";
      data: components["schemas"]["OrderCommercial"];
    };
    OrderDetail: {
      /** @description Staff order record only. */
      customer?: {
        id: string;
        name: string;
      };
      order: components["schemas"]["OrderSummary"];
      offer: components["schemas"]["CatalogRelease"];
      answers: {
        [key: string]:
          | string
          | boolean
          | string[]
          | components["schemas"]["CatalogCosmetics"];
      };
      estimate: components["schemas"]["CatalogEstimate"];
      coupon_code: string;
      quote?: components["schemas"]["OrderQuote"];
      contract?: components["schemas"]["OrderContract"];
    };
    OrderListing: {
      orders: components["schemas"]["OrderSummary"][];
      next: string;
    };
    OrderQuoteInput: {
      version: number;
      amount_minor: string;
      /** @enum {string} */
      currency: "USD" | "EUR" | "GBP";
      scope: string;
      reason: string;
      lines: components["schemas"]["CatalogPriceLine"][];
      delivery_min_hours: number;
      delivery_max_hours: number;
      /** Format: date-time */
      expires_at: string;
      /** @description Optional server preview binding for clients using the review-before-issue flow. Rechecked against current order, terms and discounts at issue. */
      preview_hash?: string;
    };
    OrderAction: {
      version: number;
      quote_id: string;
      accept_terms: boolean;
      terms_version: string;
      message: string;
    };
    OrderRevision: {
      version: number;
      answers: {
        [key: string]:
          | string
          | boolean
          | string[]
          | components["schemas"]["CatalogCosmetics"];
      };
      coupon_code: string;
    };
    OrderEvent: {
      id: string;
      version: number;
      action: string;
      message: string;
      actor_role: string;
      /** Format: date-time */
      created_at: string;
      /** @enum {string} */
      actor_kind: "customer" | "booster" | "support" | "system";
      /** @description Only administrators see other staff's aliases. Otherwise administrators read as PLAYORA support. */
      actor_label: string;
      /** @description Package and custom orders only, derived by replaying events. Absent when replay cannot settle it; show only the sentence. */
      from_state?: string;
      to_state?: string;
    };
    OrderEvents: {
      events: components["schemas"]["OrderEvent"][];
    };
    OrderQuotes: {
      quotes: components["schemas"]["OrderQuote"][];
    };
    OrderReorder: {
      offer: components["schemas"]["CatalogRelease"];
      service: string;
      package: string;
      variant: string;
      kind: string;
      answers: {
        [key: string]:
          | string
          | boolean
          | string[]
          | components["schemas"]["CatalogCosmetics"];
      };
      issues: components["schemas"]["CatalogIssue"][];
    };
    FavoriteInput: {
      /** @enum {string} */
      kind: "game" | "service" | "package" | "account";
      slug: string;
      service: string;
      /** @description For account favorites, the public account listing ID; otherwise the package key. */
      package: string;
    };
    Favorite: {
      id: string;
      /** @enum {string} */
      kind: "game" | "service" | "package" | "account";
      slug: string;
      service: string;
      /** @description For account favorites, the public account listing ID; otherwise the package key. */
      package: string;
      name: string;
      available: boolean;
    };
    Favorites: {
      favorites: components["schemas"]["Favorite"][];
      next: string;
    };
    ConversationProblem: {
      /** @enum {string} */
      code:
        | "conversation_invalid"
        | "conversation_conflict"
        | "conversation_service_hold"
        | "protected_transfer_unavailable";
      issues?: components["schemas"]["CatalogIssue"][];
    };
    Conversation: {
      /** @description Staff single-thread reads only, when the thread's owner is a customer account. */
      customer_id?: string;
      /** @description Staff single-thread reads only; omitted when the account has no display name or is erased. */
      customer_name?: string;
      id: string;
      order_id: string;
      linked_order_id: string;
      subject: string;
      slug: string;
      assigned_to?: string;
      /** @description Staff alias, or else display name, of the assignee. Staff lists only; omitted when nobody is assigned or the person has no name. */
      assigned_name?: string;
      /**
       * Format: date-time
       * @description When the conversation entered its current state. Staff lists only.
       */
      state_changed_at?: string;
      /** @enum {string} */
      kind: "order" | "presales" | "fulfillment" | "submission";
      /** @enum {string} */
      state: "open" | "waiting" | "resolved";
      version: number;
      sequence: number;
      unread: number;
      /** Format: date-time */
      created_at: string;
      /** Format: date-time */
      updated_at: string;
      booster_shared: boolean;
      submission_id?: string;
      /** @description First incoming unread message in this audience sequence; zero when none. Own outgoing messages are excluded without advancing the read marker. */
      first_unread_sequence?: number;
    };
    ConversationCreate: {
      /** Format: uuid */
      request_key: string;
      /** @enum {string} */
      kind: "order" | "presales";
      order_id: string;
      subject: string;
      slug: string;
    };
    ConversationSend: {
      /** Format: uuid */
      request_key: string;
      body: string;
      /** @enum {string} */
      visibility: "public" | "internal";
      attachments?: string[];
      /**
       * @description Proof requires a shared fulfillment scope, staff authority and ready same-uploader public images.
       * @enum {string}
       */
      purpose?: "" | "message" | "proof";
    };
    ConversationChange: {
      version: number;
      state: string;
      assigned_to: string;
      order_id: string;
      booster_shared?: boolean;
    };
    ConversationRead: {
      sequence: number;
    };
    ConversationMessage: {
      id: string;
      sender_label: string;
      sender_role: string;
      sender_id?: string;
      body: string;
      sequence: number;
      /** @enum {string} */
      visibility: "public" | "internal";
      /** Format: date-time */
      created_at: string;
      attachments?: string[];
      /** @enum {string} */
      purpose: "message" | "proof" | "form" | "form_reply";
      /** Format: uuid */
      form_id?: string;
      /** @description The viewer sent this message. Right side when true, left otherwise. */
      mine: boolean;
      /**
       * @description Who sent it, by kind. Administrators and owners are support.
       * @enum {string}
       */
      sender_kind: "customer" | "booster" | "support";
    };
    ConversationMessages: {
      messages: components["schemas"]["ConversationMessage"][];
      next: number;
      latest: number;
    };
    ConversationListing: {
      conversations: components["schemas"]["Conversation"][];
      next: string;
    };
    ActivityNotice: {
      id: string;
      /** @description review_customer, submission_seller, conversation_customer, order_customer, booking_customer, coordination_booster, booking_staff, order_staff, conversation_staff or order_admin. order_admin is in-app only. */
      kind: string;
      href: string;
      read: boolean;
      /** Format: date-time */
      created_at: string;
      /** @description Fixed activity text. Never contains pay amounts, reasons or other private detail. */
      label: string;
      /** @description The conversation subject, on conversation notices the reader may open (customer: own threads; staff: any). Never on booster notices. */
      subject?: string;
    };
    ActivityNotices: {
      notifications: components["schemas"]["ActivityNotice"][];
      next: string;
      /** @description Unread notices of the signed-in portal on every page, older pages included. */
      unread: number;
    };
    ActivityDelivery: {
      id: string;
      state: string;
      attempts: number;
      last_error: string;
      /** Format: date-time */
      created_at: string;
    };
    ActivityDeliveries: {
      deliveries: components["schemas"]["ActivityDelivery"][];
    };
    MediaIntent: {
      /** Format: uuid */
      request_key: string;
      conversation_id?: string;
      /** @enum {string} */
      visibility: "public" | "internal";
      checksum: string;
      size: number;
      /** @enum {string} */
      content_type: "image/png" | "image/jpeg" | "image/webp";
      /** @description Customer-only opaque order request UUID (or owned order ID when revising). Never a public object address. */
      intake_key?: string;
    } & (
      | {
          /** Format: uuid */
          conversation_id: string;
        }
      | {
          /** @constant */
          conversation_id?: "";
          /** @constant */
          visibility?: "public";
          /** @description Customer-only opaque order request UUID (or owned order ID when revising). Never a public object address. */
          intake_key: string;
        }
    );
    MediaFile: {
      id: string;
      /** @enum {string} */
      state:
        | "pending"
        | "uploaded"
        | "queued"
        | "ready"
        | "rejected"
        | "deleted"
        | "scan_failed";
      size: number;
      content_type: string;
      /** Format: date-time */
      expires_at: string;
    };
    MediaGrant: {
      /** @description Same-origin private URL; expires after one minute, bound to the active session. */
      url: string;
    };
    MediaProblem: {
      /** @enum {string} */
      code: "media_invalid" | "media_conflict";
    };
    VideoIntent: {
      /** Format: uuid */
      request_key: string;
      /**
       * @description seller (customer portal, requires submission_id) or listing/news (admin portal).
       * @enum {string}
       */
      purpose: "seller" | "listing" | "news";
      /**
       * Format: uuid
       * @description Owned submission in draft or needs_information; seller purpose only.
       */
      submission_id?: string;
      size: number;
      /**
       * @description Informational; the server derives the container.
       * @enum {string}
       */
      content_type: "video/mp4" | "video/quicktime";
      /** @description Lowercase SHA-256 of each 4 MiB chunk in order; length is ceil(size / 4 MiB). */
      chunks: string[];
    };
    MediaVideo: {
      /** Format: uuid */
      id: string;
      /** @enum {string} */
      purpose: "seller" | "listing" | "news";
      /** @enum {string} */
      state: "pending" | "processing" | "ready" | "rejected" | "scan_failed";
      progress: number;
      /** @description Unreceived chunk indexes; present only while pending (omitted when none are missing). */
      missing?: number[];
      /** @enum {string} */
      reject_code:
        | ""
        | "format"
        | "tracks"
        | "encrypted"
        | "duration"
        | "integrity"
        | "rejected"
        | "expired";
      size: number;
      content_type: string;
      /** @enum {string} */
      container: "" | "mp4" | "mov";
      /** @description 0 when not determinable. */
      duration_ms: number;
      width: number;
      height: number;
      /** @description avc1/avc3 play everywhere; hvc1/hev1/av01/vp09 may not. */
      video_codec: string;
      /** Format: date-time */
      expires_at: string;
    };
    MediaVideoGrant: {
      /** @description Same-origin private URL; expires after 15 minutes, bound to the active session and disposition. Request a new grant and resume at the current time when it expires. */
      url: string;
      /** @description Customer grants only: the cookieless /stream form for the separate media host (MEDIA211). */
      stream?: string;
    };
    MediaVideoProblem: {
      /** @enum {string} */
      code:
        | "media_invalid"
        | "media_conflict"
        | "media_limited"
        | "media_capacity"
        | "media_busy";
      /**
       * @description Present when the first chunk is not a supported MP4/MOV.
       * @enum {string}
       */
      reject_code?: "format";
    };
    FulfillmentPolicy: {
      /** @enum {string} */
      mode: "account" | "together" | "selection";
      field: string;
      account_value: string;
      together_value: string;
      secret_hours: number;
      share_fields: string[] | null;
    };
    FulfillmentView: {
      order_id: string;
      game: string;
      /** @description The order's game key (for example mobile-legends), for the game's colour mark. */
      game_slug: string;
      service: string;
      state: string;
      mode: string;
      alias: string;
      note: string;
      order_version: number;
      version: number;
      progress: number;
      secret_hours: number;
      completion_pending: boolean;
      /** Format: date-time */
      estimated_start: string | null;
      /** Format: date-time */
      estimated_finish: string | null;
      /** Format: date-time */
      updated_at: string;
      shared: {
        key: string;
        label: string;
        value: string | boolean | string[];
        /** @description What a person reads: public option names, units and Yes/No. "Not available" when unresolvable, empty when unanswered. Never a raw key. */
        display: string;
        /** @enum {string} */
        type:
          | "select"
          | "radio"
          | "rank"
          | "multiselect"
          | "boolean"
          | "integer"
          | "decimal"
          | "win_rate"
          | "short_text"
          | "long_text"
          | "cosmetics"
          | "attachment";
        /**
         * @description Order details group. Fields arrive in display order.
         * @enum {string}
         */
        group: "goal" | "player" | "options" | "notes";
      }[];
      assigned_id?: string;
      handoff?: {
        [key: string]: string | boolean | string[];
      };
      access_version: number;
      coordination_id: string;
      coordination_shared: boolean;
      forecast?: components["schemas"]["DeliveryForecast"];
      forecast_review: boolean;
      next_session?: components["schemas"]["BoosterAgendaItem"];
      earnings_id?: string;
      pay_agreement_state?: string;
      pay_net_minor?: string;
      legacy_pay?: boolean;
      last_change?: components["schemas"]["FulfillmentLastChange"];
      next?: components["schemas"]["FulfillmentNextStep"];
      /** @description Staff reads only: the current booster's pay has been released. Absent otherwise, and never sent to customers. */
      pay_released?: boolean;
      /** @description Names the work from the order's immutable catalog snapshot: for a fixed package, package name and variant name joined by " · " (a variant repeating the package name is not doubled; the service name if the package is missing); otherwise the service name. service always carries the service name. */
      service_name?: string;
      rank_route?: components["schemas"]["RankRoute"];
    };
    FulfillmentListing: {
      items: components["schemas"]["FulfillmentView"][];
      next: string;
    };
    FulfillmentAssignment: {
      version: number;
      order_version: number;
      assigned_id: string;
      reason: string;
      pay_net_minor?: string;
      pay_terms?: string;
      pay_request_key?: string;
    };
    FulfillmentUpdate: {
      version: number;
      order_version: number;
      note: string;
      progress: number;
      /** Format: date-time */
      estimated_start: string | null;
      /** Format: date-time */
      estimated_finish: string | null;
    };
    FulfillmentHandoff: {
      version: number;
      order_version: number;
      answers: {
        [key: string]:
          | string
          | boolean
          | string[]
          | components["schemas"]["CatalogCosmetics"];
      };
    };
    FulfillmentSecretInput: {
      version: number;
      work_version: number;
      /** Format: uuid */
      request_key: string;
      /** Format: date-time */
      expires_at: string;
      /** Format: byte */
      value: string;
    };
    FulfillmentSecretView: {
      version: number;
      state: string;
      /** Format: date-time */
      expires_at: string | null;
    };
    FulfillmentSecretReveal: {
      /** Format: byte */
      value: string;
    };
    FulfillmentSecretRevoke: {
      version: number;
    };
    FulfillmentStaff: {
      staff: {
        id: string;
        alias: string;
        role: string;
      }[];
    };
    FulfillmentEmpty: Record<string, never>;
    FulfillmentProblem: {
      /** @enum {string} */
      code:
        | "fulfillment_conflict"
        | "fulfillment_invalid"
        | "work_needs_pay_agreement"
        | "work_service_hold"
        | "work_needs_details"
        | "work_needs_game_access"
        | "work_needs_confirmed_session"
        | "work_details_locked"
        | "booking_slot_taken"
        | "booking_availability_off"
        | "booking_too_many_proposals"
        | "booster_not_eligible"
        | "pay_offer_changed"
        | "pay_final_not_allowed"
        | "pay_not_agreed"
        | "pay_case_open"
        | "protected_transfer_unavailable";
      issues?: components["schemas"]["CatalogIssue"][];
    };
    CalendarLocalTime: {
      local: string;
      zone: string;
      /** @enum {string} */
      occurrence: "" | "first" | "second";
    };
    StaffCalendarProfile: {
      version: number;
      timezone: string;
      enabled: boolean;
      game_tags: string[];
      region_tags: string[];
    };
    AvailabilityWindow: {
      id: string;
      version: number;
      /** Format: date-time */
      starts_at: string;
      /** Format: date-time */
      ends_at: string;
      timezone: string;
      active: boolean;
    };
    StaffCalendar: {
      profile: components["schemas"]["StaffCalendarProfile"];
      windows: components["schemas"]["AvailabilityWindow"][];
      next: string;
    };
    AvailabilityInput: {
      /** Format: uuid */
      request_key: string;
      start: components["schemas"]["CalendarLocalTime"];
      end: components["schemas"]["CalendarLocalTime"];
    };
    BookingHistory: {
      version: number;
      state: string;
      note: string;
      actor_role: string;
      /** Format: date-time */
      created_at: string;
    };
    BookingView: {
      id: string;
      order_id: string;
      version: number;
      previous_id: string;
      /** Format: date-time */
      starts_at: string;
      /** Format: date-time */
      ends_at: string;
      timezone: string;
      state: string;
      history: components["schemas"]["BookingHistory"][];
    };
    BookingListing: {
      items: components["schemas"]["BookingView"][];
      next: string;
    };
    BookingInput: {
      work_version: number;
      /** Format: uuid */
      request_key: string;
      availability_id: string;
      start: components["schemas"]["CalendarLocalTime"];
      end: components["schemas"]["CalendarLocalTime"];
      previous_id: string;
      previous_version: number;
      note: string;
    };
    BookingAction: {
      version: number;
      note: string;
    };
    BookingSlots: {
      items: {
        availability_id: string;
        /** Format: date-time */
        starts_at: string;
        /** Format: date-time */
        ends_at: string;
        timezone: string;
      }[];
      next: string;
    };
    DeliveryCalendar: {
      zone: string;
      windows:
        | {
            weekday: number;
            start: string;
            end: string;
          }[]
        | null;
      closures: string[] | null;
    };
    DeliveryRule: {
      key: string;
      /** @enum {string} */
      mode: "account" | "together";
      when?: components["schemas"]["CatalogCondition"];
      min_minutes: number;
      max_minutes: number;
      wait_min_minutes: number;
      wait_max_minutes: number;
      workload_minutes: number;
    };
    DeliveryPolicy: {
      calendar: components["schemas"]["DeliveryCalendar"];
      rules: components["schemas"]["DeliveryRule"][] | null;
    };
    DeliveryForecast: {
      /** Format: date-time */
      calculated_at: string;
      rule: string;
      zone: string;
      /** Format: date-time */
      start_earliest: string;
      /** Format: date-time */
      start_latest: string;
      /** Format: date-time */
      finish_earliest: string;
      /** Format: date-time */
      finish_latest: string;
    };
    DeliveryForecastPreview: {
      /** @enum {string} */
      status: "ready" | "needs_review";
      reason: string;
      basis: string;
      forecast: components["schemas"]["DeliveryForecast"] | null;
    };
    DeliveryForecastApply: {
      version: number;
      order_version: number;
      /** Format: date-time */
      calculated_at: string;
      basis: string;
      note: string;
    };
    CatalogIntakeForm: {
      name: string;
      description: string;
      fields: components["schemas"]["CatalogField"][] | null;
      rules: components["schemas"]["CatalogRule"][] | null;
      summary?: {
        hero_count: string;
        skin_collection: string;
        selling_point: string;
        has_skins: string;
        skin_count?: string;
      };
    };
    SubmissionSummary: {
      id: string;
      version: number;
      title: string;
      game: string;
      slug: string;
      /** @enum {string} */
      state:
        | "draft"
        | "submitted"
        | "needs_information"
        | "approved_pending_terms"
        | "rejected"
        | "withdrawn"
        | "accepted";
      /** Format: date-time */
      created_at: string;
      /** Format: date-time */
      updated_at: string;
      /**
       * @description The seller's own list only: a sale proposal waiting for an answer, or one that ran out.
       * @enum {string}
       */
      offer_state?: "offered" | "expired";
      /**
       * @description The seller's own list only: the state of the account's listing.
       * @enum {string}
       */
      listing_state?:
        | "draft"
        | "published"
        | "unavailable"
        | "reserved"
        | "sold"
        | "withdrawn";
    };
    SubmissionView: {
      submission: components["schemas"]["SubmissionSummary"];
      offer: components["schemas"]["CatalogRelease"];
      answers: {
        [key: string]:
          | string
          | boolean
          | string[]
          | components["schemas"]["CatalogCosmetics"];
      };
      ownership_notes: string;
      ownership_declared: boolean;
      /** @enum {string} */
      ownership_statement: "authority" | "transfer";
      note: string;
      conversation_id: string;
      /** @description Bound seller media. Sellers receive current slot files; administrators receive every bound file, including superseded ones, and none while the submission is a draft. */
      media: components["schemas"]["SubmissionMediaFile"][];
      /** @description Administrators only: the customer who sells the account. */
      seller?: {
        id: string;
        name: string;
      };
      /**
       * Format: date-time
       * @description Administrators only: the latest time the seller sent it for review.
       */
      submitted_at?: string;
    };
    SubmissionMediaInput: {
      /** @enum {string} */
      slot: "profile" | "seasons" | "other" | "video";
      /** @description Canonical lowercase UUID of a ready upload, or an empty string to clear the slot. */
      media_id: string;
    };
    SubmissionMediaFile: {
      /** @enum {string} */
      slot: "profile" | "seasons" | "other" | "video";
      /** @enum {string} */
      kind: "image" | "video";
      id: string;
      /** @description False for a superseded file retained as review evidence (administrators only). */
      current: boolean;
      state: string;
      size: number;
      content_type: string;
      /** Format: date-time */
      bound_at: string;
      /** @description Videos only; omitted when unknown. */
      duration_ms?: number;
      width?: number;
      height?: number;
    };
    SubmissionListing: {
      items: components["schemas"]["SubmissionSummary"][];
      next: string;
    };
    SubmissionHistory: {
      events: {
        version: number;
        action: string;
        /** @enum {string} */
        state:
          | "draft"
          | "submitted"
          | "needs_information"
          | "approved_pending_terms"
          | "rejected"
          | "withdrawn"
          | "accepted";
        message: string;
        actor_role: string;
        /** Format: date-time */
        created_at: string;
      }[];
    };
    SubmissionCreate: {
      request_key: string;
      slug: string;
      release_id: string;
      title: string;
    };
    SubmissionEdit: {
      version: number;
      title: string;
      answers: {
        [key: string]:
          | string
          | boolean
          | string[]
          | components["schemas"]["CatalogCosmetics"];
      };
      ownership_notes: string;
      ownership_declared: boolean;
      /**
       * @description The sentence shown next to the tick. A declared submission whose record names another sentence is refused with 409; it is never stored from here.
       * @enum {string}
       */
      ownership_statement?: "authority" | "transfer";
    };
    SubmissionAction: {
      version: number;
      note: string;
    };
    SubmissionProblem: {
      /** @enum {string} */
      code: "submission_invalid" | "submission_conflict";
      issues?: components["schemas"]["CatalogIssue"][];
    };
    CatalogReviewPolicy: {
      content: string;
      fields: components["schemas"]["CatalogField"][] | null;
      rules: components["schemas"]["CatalogRule"][] | null;
    };
    ReviewPolicySnapshot: {
      release_id: string;
      policy: components["schemas"]["CatalogReviewPolicy"];
      references: components["schemas"]["CatalogReference"][];
    };
    PurchaseReviewSummary: {
      id: string;
      order_id: string;
      version: number;
      game: string;
      slug: string;
      /** @enum {string} */
      state: "pending" | "published" | "hidden" | "rejected" | "withdrawn";
      rating: number;
      /** Format: date-time */
      created_at: string;
      /** Format: date-time */
      updated_at: string;
      title?: string;
      closed?: boolean;
    };
    PurchaseReview: {
      review: components["schemas"]["PurchaseReviewSummary"];
      body: string;
      answers: {
        [key: string]:
          | string
          | boolean
          | string[]
          | components["schemas"]["CatalogCosmetics"];
      };
      policy: components["schemas"]["ReviewPolicySnapshot"];
      response: string;
      reason_code?: string;
      internal_reason?: string;
      customer_name?: string;
      /** Format: date-time */
      published_at?: string;
    };
    OrderReview: {
      order_id: string;
      game: string;
      title: string;
      eligible: boolean;
      policy: components["schemas"]["ReviewPolicySnapshot"] | null;
      review: components["schemas"]["PurchaseReview"] | null;
    };
    ReviewWrite: {
      request_key: string;
      version: number;
      policy_release_id: string;
      rating: number;
      body: string;
      answers: {
        [key: string]:
          | string
          | boolean
          | string[]
          | components["schemas"]["CatalogCosmetics"];
      };
      accept_policy: boolean;
    };
    ReviewAction: {
      version: number;
      policy_checked: boolean;
      reason_code: string;
      note: string;
      response: string;
    };
    ReviewWithdraw: {
      version: number;
    };
    ReviewRevision: {
      version: number;
      action: string;
      /** @enum {string} */
      state: "pending" | "published" | "hidden" | "rejected" | "withdrawn";
      rating: number;
      body: string;
      answers: {
        [key: string]:
          | string
          | boolean
          | string[]
          | components["schemas"]["CatalogCosmetics"];
      };
      policy: components["schemas"]["ReviewPolicySnapshot"];
      response: string;
      actor_role: string;
      /** Format: date-time */
      created_at: string;
      reason_code?: string;
      internal_reason?: string;
    };
    ReviewHistory: {
      revisions: components["schemas"]["ReviewRevision"][];
    };
    ReviewListing: {
      items: components["schemas"]["PurchaseReviewSummary"][];
      next: string;
    };
    ReviewFeedbackAttribute: {
      label: string;
      value: string | boolean | string[];
    };
    PublicPurchaseReview: {
      id: string;
      rating: number;
      body: string;
      feedback: components["schemas"]["ReviewFeedbackAttribute"][];
      response: string;
      policy_content: string;
      /** @enum {string} */
      purchase_status:
        | "verified_purchase"
        | "purchase_status_updated"
        | "fulfillment_status_updated"
        | "refund_recorded"
        | "dispute_in_progress";
      /** @enum {string} */
      purchase_kind: "" | "boost" | "account" | "shop";
      purchase_name: string;
      /** Format: date-time */
      published_at: string;
      /** Format: date-time */
      updated_at: string;
    };
    ReviewRatingCount: {
      rating: number;
      count: number;
    };
    /** @description All an anonymous reader gets about the game; the rest of its release holds staff planning data. */
    ReviewFeedGame: {
      slug: string;
      name: string;
      review_policy?: components["schemas"]["CatalogReviewPolicy"];
    };
    ReviewFeed: {
      game: components["schemas"]["ReviewFeedGame"];
      items: components["schemas"]["PublicPurchaseReview"][];
      next: string;
      count: number;
      rating_sum: number;
      histogram: components["schemas"]["ReviewRatingCount"][];
    };
    ReviewProblem: {
      /** @enum {string} */
      code: "review_invalid" | "review_conflict";
      issues?: components["schemas"]["CatalogIssue"][];
    };
    OperationalJob: {
      id: string;
      kind: string;
      /** @enum {string} */
      state: "pending" | "running" | "failed" | "complete";
      attempts: number;
      max_attempts: number;
      retry_generation: number;
      error_code: string;
      /** Format: date-time */
      created_at: string;
      /** Format: date-time */
      available_at: string;
      /** Format: date-time */
      lease_until: string | null;
      retryable: boolean;
    };
    OperationalJobs: {
      items: components["schemas"]["OperationalJob"][];
      next: string;
    };
    OperationalJobRetry: {
      generation: number;
      reason: string;
    };
    OperationalCard: {
      key: string;
      label: string;
      count: number;
      detail: string;
      href: string;
    };
    OperationalItem: {
      label: string;
      state: string;
      href: string;
      /** Format: date-time */
      at: string;
      /** @description A session's assigned staff member by staff alias (or display name); omitted when none. */
      person?: string;
    };
    OperationalOverview: {
      /** Format: date-time */
      observed_at: string;
      cards: components["schemas"]["OperationalCard"][];
      requests: components["schemas"]["OperationalItem"][];
      sessions: components["schemas"]["OperationalItem"][];
      jobs: components["schemas"]["OperationalJob"][];
      /** Format: date-time */
      oldest_runnable_at: string | null;
      withdrawals: components["schemas"]["WithdrawalSummary"][];
    };
    OperationalProblem: {
      /** @enum {string} */
      code: "operations_invalid" | "operations_conflict";
      issues?: components["schemas"]["CatalogIssue"][];
    };
    AvailabilitySubscription: {
      /** Format: uuid */
      id: string;
      version: number;
      /** @enum {string} */
      state: "active" | "unsubscribed" | "suppressed";
      slug: string;
      package: string;
      variant: string;
      label: string;
      available: boolean;
      /** Format: date-time */
      updated_at: string;
      account?: components["schemas"]["AccountAlertCriteria"];
    };
    AvailabilityListing: {
      subscriptions: components["schemas"]["AvailabilitySubscription"][];
      next: string;
    };
    AvailabilitySubscribe: {
      slug: string;
      package: string;
      variant: string;
      /** @constant */
      consent_version: "availability-v1";
      /** @constant */
      accept: true;
      account?: components["schemas"]["AccountAlertCriteria"];
    };
    AvailabilityChange: {
      version: number;
      active: boolean;
      consent_version: string;
      accept: boolean;
    };
    AvailabilityLink: {
      /** Format: uuid */
      id: string;
      version: number;
      token: string;
    };
    AvailabilityLinkView: {
      current: boolean;
      /** @description True for a current link of an account alert, which has no offering name. */
      accounts?: boolean;
      /** @description Published package name, returned by inspect while the link is current */
      label?: string;
    };
    AvailabilityProblem: {
      /** @enum {string} */
      code: "availability_invalid" | "availability_conflict";
      issues?: components["schemas"]["CatalogIssue"][];
    };
    ReportQuery: {
      /** @enum {string} */
      kind:
        | "orders"
        | "catalog"
        | "staff"
        | "audits"
        | "receipts"
        | "refunds"
        | "payouts";
      /** Format: date-time */
      from: string;
      /** Format: date-time */
      to: string;
      state: string;
      search: string;
      after: string;
    };
    ReportColumn: {
      key: string;
      label: string;
    };
    OperationalReport: {
      kind: string;
      basis: string;
      /** Format: date-time */
      observed_at: string;
      query: components["schemas"]["ReportQuery"];
      columns: components["schemas"]["ReportColumn"][];
      rows: string[][];
      next: string;
      count: number;
      digest: string;
    };
    ReportExportInput: {
      query: components["schemas"]["ReportQuery"];
      digest: string;
      reason: string;
    };
    ReportExport: {
      report: components["schemas"]["OperationalReport"];
      audit_id: string;
    };
    ReportProblem: {
      /** @enum {string} */
      code: "report_invalid" | "report_conflict";
      issues?: components["schemas"]["CatalogIssue"][];
    };
    PaymentRoute: {
      code: string;
      label: string;
      network: string;
      /**
       * @description Identifies hosted historical receipts or wallet order settlement.
       * @enum {string}
       */
      selection?: "provider" | "wallet";
    };
    PaymentPolicy: {
      label: string;
      text: string;
      currencies: string[];
      routes: components["schemas"]["PaymentRoute"][];
      fee_mode: string;
      rate_mode: string;
      window_minutes: number;
      remedies: components["schemas"]["PaymentRemedies"] | null;
      /** @enum {string} */
      method?: "wallet";
    };
    PublishedPaymentPolicy: {
      id: string;
      data: components["schemas"]["PaymentPolicy"];
    };
    PaymentAttempt: {
      id: string;
      order_id: string;
      state: string;
      issue: string;
      currency: string;
      amount_minor: string;
      route: components["schemas"]["PaymentRoute"];
      policy: components["schemas"]["PublishedPaymentPolicy"];
      checkout_url: string;
      /** Format: date-time */
      created_at: string;
      /** Format: date-time */
      expires_at: string;
      native_checkout: boolean;
      /** @enum {string} */
      instruction_status:
        | "not_applicable"
        | "preparing"
        | "ready"
        | "refreshing"
        | "expired"
        | "review_required"
        | "closed";
      deposit: components["schemas"]["PaymentDeposit"] | null;
    };
    PaymentReceipt: {
      id: string;
      state: string;
      currency: string;
      network: string;
      amount: string;
      allocated_currency: string;
      allocated_minor: string;
      /** Format: date-time */
      created_at: string;
      /** @description Staff-only exact remaining receipt reserve at read time. Absence means unavailable. Creation still rechecks eligibility and reserve transactionally. */
      refundable_amount?: string;
      wallet_funding?: components["schemas"]["PaidWalletFunding"];
    };
    PaymentHistory: {
      enabled: boolean;
      policy: components["schemas"]["PublishedPaymentPolicy"] | null;
      attempts: components["schemas"]["PaymentAttempt"][];
      receipts: components["schemas"]["PaymentReceipt"][];
      /** Format: date-time */
      server_time: string;
    };
    PaymentSettings: {
      version: number;
      draft: components["schemas"]["PaymentPolicy"];
      published: components["schemas"]["PublishedPaymentPolicy"] | null;
      configured: boolean;
      enabled: boolean;
      /** @description Independent outgoing provider configuration and activation; does not follow checkout pause. */
      outgoing_enabled: boolean;
      /**
       * Format: date-time
       * @description When the policy draft was last saved or published.
       */
      updated_at: string;
    };
    PaymentRecord: {
      id: string;
      payment_id: string;
      attempt_id: string;
      state: string;
      issue: string;
      /** Format: date-time */
      checked_at: string;
      /** @description The order of the record's checkout attempt; omitted when the attempt is unknown (card #570). */
      order_id?: string;
    };
    FinanceQueue: {
      enabled: boolean;
      next: string;
      attempts: components["schemas"]["FinanceAttempt"][];
      records: components["schemas"]["PaymentRecord"][];
    };
    PaymentStartInput: {
      contract_id: string;
      policy_id: string;
      accept_policy: boolean;
      /** @constant */
      wallet: true;
      funding_token: string;
    };
    PaymentPolicyInput: {
      version: number;
      /** @enum {string} */
      action: "save" | "publish";
      data: components["schemas"]["PaymentPolicy"];
    };
    PaymentReconcileInput: {
      payment_id: string;
      reason: string;
    };
    PaymentReconcileResult: {
      queued: boolean;
    };
    PaymentProblem: {
      code: string;
    };
    PaymentRemedies: {
      cancellation: string;
      partial_work: string;
      no_show: string;
      missed_target: string;
      refund_basis: string;
      refund_fees: string;
      dispute_hours: number;
      appeal_hours: number;
      max_appeals: number;
    };
    ServiceCase: {
      id: string;
      order_id: string;
      kind: string;
      state: string;
      outcome: string;
      version: number;
      appeals: number;
      appeal_until: string | null;
      policy: components["schemas"]["PaymentRemedies"] | null;
      /** Format: date-time */
      created_at: string;
      /** Format: date-time */
      updated_at: string;
      account_terms?: components["schemas"]["AccountProduct"] | null;
    };
    ServiceCaseInput: {
      request_key: string;
      kind: string;
      note: string;
      message_id: string;
    };
    ServiceCaseChange: {
      version: number;
      note: string;
      message_id: string;
      outcome: string;
      /** @description Authorized staff only; omitted from customer case events. */
      internal_rationale?: string;
    };
    ServiceCaseEvent: {
      version: number;
      id: string;
      action: string;
      note: string;
      message_id: string;
      /** Format: date-time */
      created_at: string;
      role: string;
      /** @description Authorized staff only; omitted from customer case events. */
      internal_rationale?: string;
    };
    ServiceCaseHistory: {
      cases: components["schemas"]["ServiceCase"][];
    };
    ServiceCaseQueue: {
      cases: components["schemas"]["ServiceCase"][];
      next: string;
    };
    ServiceCaseDetail: {
      case: components["schemas"]["ServiceCase"];
      events: components["schemas"]["ServiceCaseEvent"][];
      next: number;
    };
    RefundRecipient: {
      address: string;
      memo: string;
    };
    RefundTransfer: {
      id: string;
      case_id: string;
      receipt_id: string;
      order_id: string;
      kind: string;
      currency: string;
      network: string;
      amount: string;
      terms: string;
      state: string;
      issue: string;
      version: number;
      recipient: components["schemas"]["RefundRecipient"];
      recipient_at: string | null;
      approved_at: string | null;
      /** Format: date-time */
      created_at: string;
      /** Format: date-time */
      updated_at: string;
      seller_agreement?: components["schemas"]["SellerPaymentAgreement"];
      manual_receipt?: components["schemas"]["ManualPayoutReceipt"];
      manual_recording?: components["schemas"]["ManualPayoutRecording"];
      may_convert: boolean;
      wallet_conversion?: components["schemas"]["WalletConversion"];
      wallet_credit?: components["schemas"]["TransferWalletCredit"];
      seller_settlement?: components["schemas"]["SellerSettlementSummary"];
      beneficiary_id: string;
      credit_funding?: components["schemas"]["CreditFunding"];
      /**
       * Format: date-time
       * @description One sale's payouts only: when it may be credited, once every other condition is met.
       */
      due_at?: string;
    };
    RefundHistory: {
      transfers: components["schemas"]["RefundTransfer"][];
    };
    RefundProposal: {
      request_key: string;
      receipt_id: string;
      amount: string;
      terms: string;
    };
    RefundRecipientInput: {
      version: number;
      address: string;
      memo: string;
      accept: boolean;
    };
    RefundChange: {
      version: number;
      reason: string;
      code: string;
      settlement_id?: string;
      payable_minor?: string;
      refund_review_token?: string;
      refund_beneficiary_id?: string;
      refund_amount_minor?: string;
      refund_cash_minor?: string;
      refund_promo_minor?: string;
    };
    FinanceQueued: {
      queued: boolean;
    };
    OutgoingQueue: {
      records: {
        id: string;
        payment_id: string;
        attempt_id: string;
        state: string;
        issue: string;
        checked_at: string;
      }[];
      next: string;
      enabled: boolean;
    };
    SellerTerms: {
      currency: string;
      network: string;
      amount: string;
      proceeds_basis: string;
      fees: string;
      transfer_requirements: string;
      dispute_terms: string;
      withdrawal_terms: string;
      /** @enum {string} */
      model: "consignment" | "buy_first";
      payout_delay_hours: number;
      payout_deadline_hours: number;
      commission?: components["schemas"]["AccountSellerCommission"];
    };
    SellerOffer: {
      id: string;
      submission_id: string;
      state: string;
      version: number;
      terms: components["schemas"]["SellerTerms"];
      /** Format: date-time */
      expires_at: string;
      /** Format: date-time */
      accepted_at: string | null;
      /** Format: date-time */
      control_verified_at: string | null;
      /** Format: date-time */
      created_at: string;
      /**
       * Format: date-time
       * @description When the seller declined or staff withdrew it.
       */
      ended_at?: string;
      /** @description The reason given with that decision. */
      ended_note?: string;
    };
    SellerOffers: {
      offers: components["schemas"]["SellerOffer"][];
    };
    SellerOfferInput: {
      request_key: string;
      submission_version: number;
      terms: components["schemas"]["SellerTerms"];
      /** Format: date-time */
      expires_at: string;
    };
    SellerOfferChange: {
      version: number;
      accept: boolean;
      note: string;
    };
    AccountProduct: {
      title: string;
      description: string;
      region: string;
      rank: string;
      currency: string;
      amount_minor: string;
      sale_terms: string;
      transfer_requirements: string;
      dispute_terms: string;
      acknowledgement_terms: string;
      attributes: {
        label: string;
        value: string;
      }[];
      media_ids: string[];
      dispute_hours: number;
      delivery_min_hours: number;
      delivery_max_hours: number;
      /** @description Explicit reviewed cover; must be a selected media_id for new publication. Omitted in older releases and blank in public projections. */
      cover_media_id?: string;
      commission?: components["schemas"]["AccountBuyerCommission"];
      hero_count?: number;
      skin_count?: number;
      selling_point?: string;
      skin_collection?: components["schemas"]["AccountSkinCollection"];
      /** @description Staff-built listing media: ready account artwork shown on cards. Required when pictures or a video are set; mutually exclusive with media_ids/cover_media_id. Blank in public projections. */
      thumbnail_id?: string;
      /** @description Up to four ready account artwork pictures in display order, distinct from each other and the thumbnail. Omitted in public projections. */
      picture_ids?: string[];
      /** @description A listing-purpose staff video; it must be ready to publish. Blank in public projections, which expose the video object instead. */
      video_id?: string;
    };
    AccountListing: {
      id: string;
      release_id: string;
      game: string;
      slug: string;
      state: string;
      product: components["schemas"]["AccountProduct"];
      images: string[];
      price?: components["schemas"]["PriceView"];
      price_breakdown?: components["schemas"]["AccountPriceBreakdown"];
      /** @description True when images[0] is the card-only thumbnail of staff-built media and the remaining images are the pictures (release slots thumbnail 0, pictures 1..4). */
      thumbnail?: boolean;
      video?: components["schemas"]["PublicVideo"];
    };
    /** @description A published staff video served with Range support. Lists carry the URL with zero metadata; the listing detail adds duration and dimensions (0 = unknown). */
    PublicVideo: {
      url: string;
      duration_ms: number;
      width: number;
      height: number;
    };
    AccountListings: {
      items: components["schemas"]["AccountListing"][];
      next: string;
    };
    AccountInventoryItem: {
      id: string;
      submission_id: string;
      offer_id: string;
      state: string;
      game: string;
      slug: string;
      release_id: string;
      version: number;
      draft: components["schemas"]["AccountProduct"];
      /** @enum {string} */
      origin: "playora" | "buy_first" | "consignment";
      /** @enum {string} */
      ownership: "playora" | "seller";
      /** @description The listing is live and its saved draft differs from what buyers see. Left out when they are the same. */
      unpublished_changes?: boolean;
      seller_payout_confirmed?: boolean;
      blockers?: string[];
      video?: components["schemas"]["ListingVideoSummary"];
    };
    /** @description Processing state of the draft's listing video, returned by single-listing reads and changes. state is missing when the referenced video no longer exists. */
    ListingVideoSummary: {
      id: string;
      /** @enum {string} */
      state:
        "pending" | "queued" | "ready" | "rejected" | "deleted" | "missing";
      duration_ms: number;
      width: number;
      height: number;
      video_codec: string;
      /** @description Stored bytes. With duration_ms it gives the whole-file average staff editors warn about (MEDIA211, warnings only). */
      size: number;
    };
    AccountInventory: {
      items: components["schemas"]["AccountInventoryItem"][];
      next: string;
      counts: {
        playora: number;
        seller: number;
      };
    };
    AccountListingInput: {
      version: number;
      product: components["schemas"]["AccountProduct"];
      public_reviewed: boolean;
    };
    AccountReserve: {
      request_key: string;
      release_id: string;
      expected_amount: string;
      currency: string;
      terms_version: string;
      accept_terms: boolean;
      expected_discount?: string;
    };
    AccountSecretInput: {
      version: number;
      request_key: string;
      value: string;
      /** Format: date-time */
      expires_at: string;
    };
    AccountSecret: {
      version: number;
      state: string;
      /** Format: date-time */
      expires_at: string | null;
    };
    AccountSecretReveal: {
      value: string;
    };
    AccountDelivery: {
      order_id: string;
      listing: components["schemas"]["AccountListing"];
      version: number;
      state: string;
      /** @description An active service case currently holds protected delivery access. Contains no private case details. */
      active_case?: boolean;
      instructions: string;
      secret: components["schemas"]["AccountSecret"];
      /** Format: date-time */
      delivered_at: string | null;
      /** Format: date-time */
      acknowledged_at: string | null;
      /** Format: date-time */
      dispute_until: string | null;
      form_id?: string;
      conversation_id?: string;
    };
    AccountDeliveryChange: {
      version: number;
      secret_version: number;
      instructions: string;
      accept: boolean;
    };
    SellerPayoutQueue: {
      items: {
        transfer: components["schemas"]["RefundTransfer"];
        submission_id: string;
        eligible: boolean;
        /** Format: date-time */
        due_at: string | null;
      }[];
      next: string;
      enabled: boolean;
    };
    ResaleProblem: {
      code: string;
    };
    SellerOfferHistory: {
      events: {
        action: string;
        role: string;
        note: string;
        created_at: string;
        version: number;
      }[];
    };
    AccountAlertCriteria: {
      listing_id: string;
      region: string;
      rank: string;
      currency: string;
      max_amount_minor: number;
    };
    SiteContent: {
      /** @enum {string} */
      kind: "home" | "legal" | "retention" | "notifications";
      version: number;
      release_id: string;
      label: string;
      data: {
        [key: string]: unknown;
      };
      /** Format: date-time */
      updated_at: string;
    };
    SiteContentInput: {
      version: number;
      label: string;
      data: {
        [key: string]: unknown;
      };
      publish: boolean;
    };
    /** @description A published version in the staff history; by names the publisher to staff only and is empty when the account has no name or is gone. */
    SiteRelease: {
      /** @enum {string} */
      kind: "home" | "legal" | "retention" | "notifications";
      version: number;
      release_id: string;
      label: string;
      data: {
        [key: string]: unknown;
      };
      /** Format: date-time */
      updated_at: string;
      by: string;
    };
    SiteHistory: {
      releases: components["schemas"]["SiteRelease"][];
      next: string;
    };
    PrivacyRequest: {
      manual_hold: boolean;
      id: string;
      user_id: string;
      version: number;
      /** @enum {string} */
      state:
        | "requested"
        | "held"
        | "reviewed"
        | "erased_pending_files"
        | "completed"
        | "cancelled";
      policy_id: string;
      reviewed_policy_id: string;
      hold_reason: string;
      /** Format: date-time */
      eligible_at: string | null;
      /** Format: date-time */
      created_at: string;
      /** Format: date-time */
      updated_at: string;
    };
    PrivacyRequests: {
      requests: components["schemas"]["PrivacyRequest"][];
      next: string;
    };
    PrivacyRequestInput: {
      policy_id: string;
      accept: boolean;
    };
    PrivacyChange: {
      version: number;
      /** @enum {string} */
      action:
        "review" | "hold" | "release_hold" | "erase" | "finalize" | "cancel";
      reason: string;
      policy_id: string;
    };
    PrivacyExportInput: {
      section: string;
      after: string;
    };
    PrivacyExport: {
      section: string;
      records: {
        [key: string]: unknown;
      }[];
      next: string;
      audit_id: string;
      /** Format: date-time */
      observed_at: string;
    };
    StaffAvailability: {
      subscription: components["schemas"]["AvailabilitySubscription"];
      user_id: string;
      consent_version: string;
      suppression_reason: string;
      delivery_state: string;
      /** Format: date-time */
      last_sent_at: string | null;
      supplier_delivery?: boolean;
      /** @description Customer display name for authorized staff, whitespace normalized. Omitted when the customer has none or was erased; user_id remains the reference. */
      customer_name?: string;
    };
    StaffAvailabilityPage: {
      subscriptions: components["schemas"]["StaffAvailability"][];
      next: string;
    };
    StaffMediaFile: {
      id: string;
      user_id: string;
      conversation_id: string;
      state: string;
      bound: boolean;
      size: number;
      content_type: string;
      /** Format: date-time */
      created_at: string;
      /** Format: date-time */
      expires_at: string;
      /** Format: date-time */
      purged_at: string | null;
      /** @description Source order for an intake attachment; empty for conversation uploads. */
      order_id: string;
    };
    StaffMediaPage: {
      files: components["schemas"]["StaffMediaFile"][];
      next: string;
    };
    StaffSuppressAlert: {
      version: number;
    };
    ContentProblem: {
      /** @enum {string} */
      code: "content_invalid" | "content_conflict";
    };
    PrivacyProblem: {
      /** @enum {string} */
      code: "privacy_invalid" | "privacy_conflict";
    };
    AccountSessionSummary: {
      id: string;
      order_id: string;
      /** @enum {string} */
      state: "proposed" | "confirmed";
      /** Format: date-time */
      starts_at: string;
      /** Format: date-time */
      ends_at: string;
      timezone: string;
    };
    AccountOverview: {
      attention: components["schemas"]["OrderSummary"][];
      active: components["schemas"]["OrderSummary"][];
      upcoming: components["schemas"]["AccountSessionSummary"][];
      more_attention: boolean;
      more_active: boolean;
      more_upcoming: boolean;
      more_messages: boolean;
      messages: {
        id: string;
        subject: string;
        unread: number;
        /** Format: date-time */
        updated_at: string;
      }[];
      progress: {
        order_id: string;
        reported_percent: number;
        /** Format: date-time */
        updated_at: string;
      }[];
    };
    CatalogHeroLayout: {
      desktop_x: number;
      desktop_y: number;
      mobile_x: number;
      mobile_y: number;
      /** @enum {string} */
      copy_side: "left" | "right";
    };
    /**
     * @description Authentication audience; never grants role or resource authority.
     * @enum {string}
     */
    AuthPortal: "customer" | "booster" | "admin";
    PublicMetricPolicy: {
      window_days: number;
      minimum_sample: number;
      maximum_age_seconds: number;
    };
    PublicMetric: {
      /** @enum {string} */
      key: "active_orders" | "completed_orders" | "win_rate";
      label: string;
      definition: string;
      /** @enum {string} */
      state:
        "available" | "unconfigured" | "unavailable" | "insufficient_sample";
      value?: number;
      sample_size?: number;
      /** Format: date-time */
      period_start?: string;
      /** Format: date-time */
      period_end: string;
      /** Format: date-time */
      refreshed_at: string;
      /** Format: date-time */
      stale_at?: string;
    };
    CatalogCapabilityPolicy: {
      /** @enum {string} */
      service: "boost" | "accounts" | "shop" | "news";
      /** @enum {string} */
      state: "off" | "active" | "paused";
      description: string;
      reason: string;
    };
    CatalogPromotion: {
      key: string;
      title: string;
      description: string;
      enabled: boolean;
      /** @enum {string} */
      target: "package" | "account" | "shop" | "news";
      package: string;
      variant: string;
      listing_id: string;
      release_id: string;
      coupon_code: string;
      coupon_version: number;
      /** Format: date-time */
      starts_at: string;
      /** Format: date-time */
      ends_at?: string;
      priority: number;
      show_quantity: boolean;
      count_limit?: number;
      product_id?: string;
      article_id?: string;
      article_slug?: string;
    };
    CatalogDiscoveryPolicy: {
      capabilities: components["schemas"]["CatalogCapabilityPolicy"][];
      metrics?: components["schemas"]["PublicMetricPolicy"];
      promotions?: components["schemas"]["CatalogPromotion"][];
    };
    CatalogPromotionView:
      | {
          key: string;
          title: string;
          description: string;
          /** @enum {string} */
          service: "boost" | "accounts" | "shop";
          /** @enum {string} */
          target: "package" | "account" | "shop";
          package?: string;
          variant?: string;
          listing_id?: string;
          release_id: string;
          /** @enum {string} */
          currency: "USD" | "EUR" | "GBP";
          amount_minor: string;
          original_minor?: string;
          coupon_code?: string;
          coupon_version?: number;
          /** Format: date-time */
          starts_at: string;
          /** Format: date-time */
          ends_at?: string;
          priority: number;
          remaining?: number;
          /** @enum {string} */
          remaining_basis?: "limit" | "inventory";
          /** @constant */
          indicative: true;
          product_id?: string;
          quantity?: number;
          article_id?: string;
          article_slug?: string;
          discount?: components["schemas"]["PublicDiscount"];
          /** @description Package offers only: the climb of the variant's published preset answers, with public option labels, as on the package page's ladder. Omitted when the preset has no climb with two labelled ranks. */
          rank_route?: components["schemas"]["RankRoute"];
          /** @description Account offers only: the listing's published rank label, whitespace normalized. Omitted when empty. */
          account_rank?: string;
          /** @description Account offers only: the listing's published account-wide skin total. Omitted when the listing publishes none. */
          skin_count?: number;
        }
      | {
          key: string;
          title: string;
          description: string;
          /** @constant */
          service: "news";
          /** @constant */
          target: "news";
          package?: string;
          variant?: string;
          listing_id?: string;
          release_id: string;
          /** @constant */
          currency: "";
          /** @constant */
          amount_minor: "";
          original_minor?: string;
          coupon_code?: string;
          coupon_version?: number;
          /** Format: date-time */
          starts_at: string;
          /** Format: date-time */
          ends_at: string;
          priority: number;
          remaining?: number;
          /** @enum {string} */
          remaining_basis?: "limit" | "inventory";
          /** @constant */
          indicative: false;
          product_id?: string;
          quantity?: number;
          article_id: string;
          article_slug: string;
          /** @description News only: the published article's own cover. Omitted when it has none. */
          article_image?: string;
          /** @description News only: the cover's description. */
          article_image_alt?: string;
          discount?: components["schemas"]["PublicDiscount"];
        };
    CatalogDiscoveryView: {
      game_id: string;
      release_id: string;
      capabilities: components["schemas"]["CatalogCapabilityPolicy"][];
      promotions: components["schemas"]["CatalogPromotionView"][];
      metrics: components["schemas"]["PublicMetric"][];
    };
    PublicFiguresActivity: {
      window_days: number;
      /** Format: date-time */
      stale_at: string;
      orders_floor?: number;
      customers_floor?: number;
    };
    PublicFigures: {
      /** Format: date-time */
      as_of: string;
      /** Format: date-time */
      stale_at: string;
      /** Format: uuid */
      game_id?: string;
      /** Format: uuid */
      release_id?: string;
      offer_floor?: number;
      region_floor?: number;
      region_examples: string[];
      services: ("boost" | "accounts" | "shop" | "news")[];
      service_floors: {
        boost?: number;
        shop?: number;
        accounts?: number;
      };
      support_24_7: boolean;
      activity?: components["schemas"]["PublicFiguresActivity"];
    };
    PublicMetrics: {
      metrics: components["schemas"]["PublicMetric"][];
    };
    HomeIntroduction: {
      /** @enum {string} */
      kind: "boost" | "accounts" | "shop" | "payment" | "news";
      title: string;
      description: string;
    };
    PolicySection: {
      /** @enum {string} */
      kind:
        | "terms"
        | "privacy"
        | "refunds"
        | "account_sales"
        | "contact"
        | "delivery"
        | "cookies"
        | "complaints";
      title: string;
      text: string;
    };
    ReviewShowcase: {
      items: {
        slug: string;
        game: string;
        review: components["schemas"]["PublicPurchaseReview"];
      }[];
    };
    PaymentDeposit: {
      payment_id: string;
      address: string;
      memo: string;
      amount: string;
      currency: string;
      network: string;
      qr: string;
      /** Format: date-time */
      expires_at: string;
      /** Format: date-time */
      checked_at: string;
      /** Format: date-time */
      valid_until: string;
    };
    BoosterAgendaItem: {
      /** Format: uuid */
      id: string;
      /** Format: uuid */
      order_id: string;
      game: string;
      /** Format: date-time */
      starts_at: string;
      /** Format: date-time */
      ends_at: string;
      timezone: string;
      /** @enum {string} */
      state: "proposed" | "confirmed";
    };
    BoosterAgenda: {
      items: components["schemas"]["BoosterAgendaItem"][];
      next: string;
    };
    FulfillmentReadiness: {
      ready: boolean;
      /** @enum {string} */
      requirement:
        | "ready"
        | "details"
        | "game_access"
        | "confirmed_session"
        | "service_hold"
        | "not_active"
        | "pay_agreement";
      /** Format: date-time */
      checked_at: string;
      /** @description Every unmet prerequisite, checked in order. requirement is the first of these. */
      blockers: components["schemas"]["FulfillmentBlocker"][];
    };
    AvailabilitySeriesWindow: {
      /** @enum {string} */
      request_key: "";
      start: components["schemas"]["CalendarLocalTime"];
      end: components["schemas"]["CalendarLocalTime"];
    };
    AvailabilitySeriesInput: {
      /** Format: uuid */
      request_key: string;
      windows: components["schemas"]["AvailabilitySeriesWindow"][];
    };
    AvailabilitySeriesResult: {
      windows: components["schemas"]["AvailabilityWindow"][];
    };
    OrderQuotePreview: {
      data: components["schemas"]["OrderCommercial"];
      preview_hash: string;
      order_version: number;
    };
    AccountMarketFilters: {
      regions: string[];
      ranks: string[];
    };
    AccountMarketGames: {
      games: {
        slug: string;
        name: string;
      }[];
      /** @description After cursor; a filtered empty page may still have another page. */
      next: string;
    };
    IncomingPaymentEvidence: {
      payment_id: string;
      state: string;
      issue: string;
      expected_amount: string;
      received_amount: string;
      currency: string;
      network: string;
      /** Format: date-time */
      checked_at: string | null;
      /** Format: date-time */
      observed_at: string | null;
      reading: boolean;
    };
    FinanceAttempt: {
      id: string;
      order_id: string;
      state: string;
      issue: string;
      currency: string;
      amount_minor: string;
      route: components["schemas"]["PaymentRoute"];
      policy: components["schemas"]["PublishedPaymentPolicy"];
      checkout_url: string;
      /** Format: date-time */
      created_at: string;
      /** Format: date-time */
      expires_at: string;
      native_checkout: boolean;
      /** @enum {string} */
      instruction_status:
        | "not_applicable"
        | "preparing"
        | "ready"
        | "refreshing"
        | "expired"
        | "review_required"
        | "closed";
      deposit: components["schemas"]["PaymentDeposit"] | null;
      evidence: components["schemas"]["IncomingPaymentEvidence"][];
      more_evidence: boolean;
    };
    TransferSnapshot: {
      amount: string;
      currency: string;
      network: string;
      state: string;
      recipient: components["schemas"]["RefundRecipient"];
      manual_receipt?: components["schemas"]["ManualPayoutReceipt"];
      wallet_credit?: components["schemas"]["TransferWalletCredit"];
      seller_settlement?: components["schemas"]["SellerSettlementSummary"];
    };
    TransferEntry: {
      version: number;
      action: string;
      /** Format: date-time */
      created_at: string;
      snapshot: components["schemas"]["TransferSnapshot"] | null;
    };
    TransferAttemptEvidence: {
      id: string;
      state: string;
      issue: string;
      provider_id: string;
      checked_at: string | null;
      /** Format: date-time */
      created_at: string;
    };
    TransferHistory: {
      events: components["schemas"]["TransferEntry"][];
      next: number;
      attempts: components["schemas"]["TransferAttemptEvidence"][];
      more_attempts: boolean;
    };
    ReconciliationJob: {
      id: string;
      state: string;
      attempts: number;
    };
    ReconciliationReview: {
      direction: string;
      payment_id: string;
      state: string;
      issue: string;
      order_id: string;
      case_id: string;
      transfer_id: string;
      submission_id: string;
      found: boolean;
      reading: boolean;
      checked_at: string | null;
      observed_at: string | null;
      job: components["schemas"]["ReconciliationJob"] | null;
    };
    SellerPaymentAgreement: {
      id: string;
      accepted_at: string | null;
      terms: components["schemas"]["SellerTerms"];
    };
    ShopRecipientField: {
      /** @enum {string} */
      key: "player_id" | "server_id" | "character_name" | "delivery_note";
      label: string;
      help: string;
      required: boolean;
      max_length: number;
    };
    ShopVariant: {
      key: string;
      label: string;
      region: string;
      platform: string;
      server: string;
      currency: string;
      unit_amount_minor: string;
      min_quantity: number;
      max_quantity: number;
      enabled: boolean;
    };
    ShopPolicy: {
      delivery_min_hours: number;
      delivery_max_hours: number;
      reservation_minutes: number;
      delivery_terms: string;
      cancellation_terms: string;
      refund_terms: string;
      fees: string;
      evidence_required: boolean;
      review_enabled: boolean;
      review_terms: string;
    };
    ShopDefinition: {
      title: string;
      description: string;
      category: string;
      asset: string;
      asset_alt: string;
      asset_source: string;
      reviewed: boolean;
      variants: components["schemas"]["ShopVariant"][];
      recipient: components["schemas"]["ShopRecipientField"][];
      policy: components["schemas"]["ShopPolicy"];
      supplier?: components["schemas"]["ShopSupplierProduct"];
    };
    ShopStock: {
      variant_key: string;
      version: number;
      total: number;
      reserved: number;
      committed: number;
      available: number;
    };
    ShopProductDraft: {
      /** @description Current customer-safe restrictions for this exact product; not part of immutable order or release history. */
      notices?: string[];
      /** Format: uuid */
      id: string;
      /** Format: uuid */
      game_id: string;
      slug: string;
      game: string;
      version: number;
      /** @enum {string} */
      state: "draft" | "published" | "paused" | "archived";
      draft: components["schemas"]["ShopDefinition"];
      current_release: string;
      stocks: components["schemas"]["ShopStock"][];
      /** Format: date-time */
      updated_at: string;
      price_review?: components["schemas"]["ShopPriceReview"];
    };
    ShopProductSummary: {
      /** Format: uuid */
      id: string;
      /** Format: uuid */
      game_id: string;
      game: string;
      slug: string;
      title: string;
      version: number;
      state: string;
      /** Format: date-time */
      updated_at: string;
      supplier?: boolean;
      /** @enum {string} */
      price_status?:
        | "current"
        | "repriced"
        | "override_changed"
        | "unavailable"
        | "requirements_changed"
        | "check_failed"
        | "needs_refresh"
        | "unreleased";
      /** @enum {string} */
      price_attention?: "" | "open" | "acknowledged";
      /** Format: date-time */
      repriced_at?: string;
      /** @enum {string} */
      supplier_hold?:
        | "unavailable"
        | "unreleased"
        | "availability_pending"
        | "recovering"
        | "requirements_changed"
        | "needs_refresh";
    };
    ShopProducts: {
      items: components["schemas"]["ShopProductSummary"][];
      next: string;
    };
    ShopCreate: {
      /** Format: uuid */
      game_id: string;
      definition: components["schemas"]["ShopDefinition"];
    };
    ShopSave: {
      version: number;
      definition: components["schemas"]["ShopDefinition"];
    };
    ShopChange: {
      version: number;
    };
    ShopStockChange: {
      version: number;
      stock_version: number;
      variant_key: string;
      total: number;
      reason: string;
    };
    ShopRelease: {
      /** Format: uuid */
      id: string;
      /** Format: uuid */
      product_id: string;
      version: number;
      definition: components["schemas"]["ShopDefinition"];
      /** Format: date-time */
      created_at: string;
    };
    ShopReleaseHistory: {
      items: components["schemas"]["ShopRelease"][];
      next: number;
    };
    ShopValidationIssue: {
      path: string;
      message: string;
    };
    ShopPreview: {
      draft: components["schemas"]["ShopProductDraft"];
      issues: components["schemas"]["ShopValidationIssue"][];
    };
    ShopProblem: {
      code: string;
      issues?: components["schemas"]["ShopValidationIssue"][];
    };
    ShopPublicProduct: {
      /** @description Current customer-safe restrictions for this exact product; not part of immutable order or release history. */
      notices?: string[];
      id: string;
      game_id: string;
      game_slug: string;
      release_id: string;
      version: number;
      definition: components["schemas"]["ShopDefinition"];
      available: {
        [key: string]: number;
      };
      supplier_available: boolean;
      prices?: {
        [key: string]: components["schemas"]["PriceView"];
      };
      from?: components["schemas"]["PriceView"];
      max_percent_off?: number;
    };
    ShopPublicPage: {
      items: components["schemas"]["ShopPublicProduct"][];
      next: string;
    };
    ShopPurchase: {
      product_id: string;
      release_id: string;
      product: components["schemas"]["ShopDefinition"];
      variant: components["schemas"]["ShopVariant"];
      quantity: number;
      amount_minor: string;
      supplier_quantity?: string;
      payable_minor?: string;
    };
    ShopDelivery: {
      order_state: string;
      order_id: string;
      order_version: number;
      version: number;
      state: string;
      assigned_id?: string;
      note: string;
      proof_message_id: string;
      /** Format: date-time */
      updated_at: string;
      recipient_provided: boolean;
      purchase: components["schemas"]["ShopPurchase"];
      supplier?: components["schemas"]["ShopSupplierDelivery"];
      wallet_refund?: components["schemas"]["ShopWalletRefund"];
    };
    ShopRecipient: {
      order_id: string;
      version: number;
      values: {
        [key: string]: string;
      };
    };
    ShopReserve: {
      request_key: string;
      release_id: string;
      variant: string;
      quantity: number;
      expected_amount: string;
      /** @enum {string} */
      currency: "USD" | "EUR" | "GBP";
      recipient: {
        [key: string]: string;
      };
      accept_terms: boolean;
      terms_version: string;
      expected_discount?: string;
    };
    ShopDeliveryChange: {
      version: number;
      order_version: number;
      note: string;
      proof_message_id?: string;
      refund?: boolean;
      refund_minor?: string;
      refund_token?: string;
    };
    ShopRecipientAccess: Record<string, never>;
    ArticleBlock: {
      /**
       * @description A video block has url /api/v1/videos/{id} (a ready news-purpose staff video to publish), alt as the required 1-300 character description, source as the required attribution/rights and text as an optional caption of up to 1,000 characters. At most four video blocks per article.
       * @enum {string}
       */
      kind:
        | "paragraph"
        | "heading"
        | "quote"
        | "code"
        | "link"
        | "image"
        | "list"
        | "table"
        | "gallery"
        | "video";
      text: string;
      level: number;
      url: string;
      alt: string;
      source: string;
      items: string[] | null;
      headers: string[] | null;
      rows: string[][] | null;
      images?: {
        url: string;
        alt: string;
        source: string;
        caption: string;
      }[];
    };
    ArticleDefinition: {
      title: string;
      slug: string;
      summary: string;
      author: string;
      source: string;
      source_url: string;
      game_version: string;
      asset: string;
      asset_alt: string;
      asset_source: string;
      /** @enum {string} */
      kind: "update" | "patch" | "guide";
      reviewed: boolean;
      blocks: components["schemas"]["ArticleBlock"][];
    };
    ArticleDraft: {
      id: string;
      game_id: string;
      revision_id: string;
      current_revision: string;
      scheduled_revision: string;
      /** @enum {string} */
      state: "draft" | "scheduled" | "published" | "unpublished" | "archived";
      version: number;
      /** Format: date-time */
      scheduled_at: string | null;
      /** Format: date-time */
      published_at: string | null;
      /** Format: date-time */
      updated_at: string;
      definition: components["schemas"]["ArticleDefinition"];
      game_name: string;
      schedule_state: string;
    };
    ArticleSummary: {
      id: string;
      game_id: string;
      title: string;
      kind: string;
      author: string;
      state: string;
      version: number;
      /** Format: date-time */
      updated_at: string;
      /** Format: date-time */
      scheduled_at: string | null;
      game_name: string;
    };
    Articles: {
      items: components["schemas"]["ArticleSummary"][];
      next: string;
    };
    ArticlePublic: {
      id: string;
      game_slug: string;
      revision_id: string;
      definition: components["schemas"]["ArticleDefinition"];
      /** Format: date-time */
      published_at: string;
      /** Format: date-time */
      updated_at: string;
      redirect: boolean;
      asset_focus?: {
        x: number;
        y: number;
      };
    };
    ArticlePublicPage: {
      items: components["schemas"]["ArticlePublic"][];
      next: string;
    };
    ArticleIssue: {
      path: string;
      message: string;
    };
    ArticlePreview: {
      definition: components["schemas"]["ArticleDefinition"];
      issues: components["schemas"]["ArticleIssue"][];
    };
    ArticleHistory: {
      items: {
        version: number;
        action: string;
        revision_id: string;
        /** Format: date-time */
        at: string;
        by: string;
      }[];
      next: number;
    };
    ArticleCreate: {
      game_id: string;
      definition: components["schemas"]["ArticleDefinition"];
    };
    ArticleSave: {
      version: number;
      definition: components["schemas"]["ArticleDefinition"];
    };
    ArticleChange: {
      version: number;
      revision_id?: string;
      at?: string;
    };
    WantedAccount: {
      /** Format: uuid */
      id: string;
      /** Format: uuid */
      game_id: string;
      /** @description One line of plain text; markup is shown literally. */
      title: string;
      /** @description Plain text with at most four line breaks; markup is shown literally. */
      description: string;
      position: number;
      visible: boolean;
      version: number;
      /** Format: date-time */
      updated_at: string;
    };
    WantedAccountList: {
      /** Format: uuid */
      game_id: string;
      game_name: string;
      game_slug: string;
      accepting_sales: boolean;
      limit: number;
      shown_limit: number;
      items: components["schemas"]["WantedAccount"][];
    };
    WantedAccountCreate: {
      /** Format: uuid */
      request_key: string;
      /** Format: uuid */
      game_id: string;
      /** @description One line of plain text; markup is shown literally. */
      title: string;
      /** @description Plain text with at most four line breaks; markup is shown literally. */
      description: string;
      visible: boolean;
    };
    WantedAccountUpdate: {
      version: number;
      /** @description One line of plain text; markup is shown literally. */
      title: string;
      /** @description Plain text with at most four line breaks; markup is shown literally. */
      description: string;
      visible: boolean;
    };
    WantedAccountMove: {
      version: number;
      /** @enum {string} */
      direction: "up" | "down";
    };
    WantedAccountVersion: {
      version: number;
    };
    WantedAccountDeleted: {
      /** @constant */
      deleted: true;
    };
    WantedAccountPublic: {
      /** Format: uuid */
      id: string;
      /** @description One line of plain text; markup is shown literally. */
      title: string;
      /** @description Plain text with at most four line breaks; markup is shown literally. */
      description: string;
    };
    WantedAccountPublicList: {
      items: components["schemas"]["WantedAccountPublic"][];
    };
    WantedAccountProblem: {
      code: string;
      issues?: {
        path: string;
        message: string;
      }[];
    };
    ArticleProblem: {
      code: string;
      issues?: components["schemas"]["ArticleIssue"][];
    };
    ArticleSitemap: {
      items: {
        slug: string;
        /** Format: date-time */
        updated_at: string;
      }[];
    };
    OperationalJobAttempt: {
      generation: number;
      number: number;
      /** @enum {string} */
      outcome:
        | "running"
        | "complete"
        | "handler_failed"
        | "lease_expired"
        | "unavailable";
      /** Format: date-time */
      started_at: string;
      /** Format: date-time */
      finished_at: string | null;
    };
    OperationalJobAttempts: {
      items: components["schemas"]["OperationalJobAttempt"][];
      next: string;
    };
    ArtworkVariant: {
      width: number;
      height: number;
      size: number;
      /** @enum {string} */
      content_type: "image/jpeg" | "image/png";
      checksum: string;
    };
    Artwork: {
      /** Format: uuid */
      id: string;
      /** @description Canonical upload reference. Public bytes require a current publication; admin preview uses its separate endpoint. */
      asset: string;
      /** @enum {string} */
      purpose: "game" | "cover" | "product" | "inline";
      width: number;
      height: number;
      focus_x: number;
      focus_y: number;
      variants: {
        [key: string]: components["schemas"]["ArtworkVariant"];
      };
    };
    ArtworkProblem: {
      /** @enum {string} */
      code: "artwork_invalid" | "artwork_conflict" | "artwork_rejected";
    };
    StaffInvitation: {
      email: string;
      /** @enum {string} */
      portal: "admin" | "booster";
      /** @enum {string} */
      role: "administrator" | "booster";
      display_name?: string;
    };
    CatalogEstimatePreviewInput: {
      release_id: string;
      service: string;
      answers: {
        [key: string]:
          | string
          | boolean
          | string[]
          | components["schemas"]["CatalogCosmetics"];
      };
      /** @description Optional unsaved working configuration. Admin-only, validated without storing or publishing; the saved revision must still match. */
      configuration?: components["schemas"]["CatalogConfiguration"];
    };
    CatalogCosmetics: {
      groups: {
        category: string;
        count: string;
        names: string[];
      }[];
    };
    AccountBuyerCommission: {
      /** @enum {string} */
      version: "account_commission_v1";
      base_minor: string;
      fee_minor: string;
      total_minor: string;
    };
    AccountSellerCommission: {
      /** @enum {string} */
      version: "account_commission_v1";
      base_minor: string;
      fee_minor: string;
      net_minor: string;
      rate: string;
      rate_source: string;
      /** Format: date-time */
      quoted_at: string;
      net_amount: string;
    };
    AccountAgreementDefaults: {
      seller_consignment: components["schemas"]["SellerTerms"];
      seller_buy_first: components["schemas"]["SellerTerms"];
      buyer: components["schemas"]["AccountProduct"];
      shop: {
        [key: string]: string;
      };
      review_policy: string;
      boost_terms: string;
    };
    ManualPayoutReceipt: {
      id: string;
      transaction_hash: string;
      /** Format: date-time */
      completed_at: string;
      /** Format: date-time */
      recorded_at: string;
    };
    ManualPayoutRecording: {
      available: boolean;
      reason: string;
      /**
       * Format: date-time
       * @description Earliest eligibility check time when the current hold is only the accepted inspection or payout delay. Omitted when another prerequisite remains; eligibility is rechecked before recording a payout.
       */
      eligible_after?: string;
    };
    ManualPayoutInput: {
      /** Format: uuid */
      request_key: string;
      version: number;
      amount: string;
      currency: string;
      /** @enum {string} */
      network: "bsc" | "eth" | "trx" | "sol";
      recipient: components["schemas"]["RefundRecipient"];
      transaction_hash: string;
      /** Format: date-time */
      completed_at: string;
      reason: string;
      /** @enum {boolean} */
      confirm: true;
    };
    SellingProgress: {
      submission_state: string;
      offer_state: string;
      offer_id: string;
      arrangement: string;
      listing_id: string;
      listing_state: string;
      payout_state: string;
      blockers: string[];
      handover: {
        state: string;
        locked: boolean;
        /** Format: date-time */
        received_at: string | null;
      };
    };
    ChatFormField: {
      key: string;
      label: string;
      /** @enum {string} */
      kind: "text" | "multiline" | "select";
      required: boolean;
      secure: boolean;
      options?: string[];
    };
    ChatFormCreate: {
      /** Format: uuid */
      request_key: string;
      /** @enum {string} */
      mode: "request" | "share";
      /** @enum {string} */
      purpose: "information" | "game_access" | "seller_access" | "buyer_access";
      /** @enum {string} */
      recipient: "customer" | "booster";
      share_with_booster?: boolean;
      title: string;
      description?: string;
      fields: components["schemas"]["ChatFormField"][];
      answers?: {
        [key: string]: string;
      };
      /** Format: date-time */
      expires_at: string;
    };
    ChatFormReply: {
      version: number;
      /** Format: uuid */
      request_key: string;
      answers: {
        [key: string]: string;
      };
    };
    ChatFormCancel: {
      version: number;
    };
    ChatForm: {
      id: string;
      title: string;
      description: string;
      mode: string;
      purpose: string;
      recipient: string;
      audience: string;
      state: string;
      version: number;
      fields: components["schemas"]["ChatFormField"][];
      answers: {
        [key: string]: string;
      };
      has_secure: boolean;
      can_respond: boolean;
      can_reveal: boolean;
      can_cancel: boolean;
      /** Format: date-time */
      expires_at: string;
      /** Format: date-time */
      answered_at: string | null;
    };
    ChatFormOptions: {
      open: boolean;
      booster: boolean;
      purposes: {
        key: string;
        label: string;
        modes: string[];
        max_hours: number;
        /** @description Suggested expiry: the lesser of 72 hours and max_hours. */
        default_hours: number;
        /** @description The server binds the customer as recipient and the assigned booster as viewer. Offer no share choice. */
        booster_bound: boolean;
      }[];
      /** @description Purposes staff may expect that this conversation cannot offer, with the reason. */
      unavailable: {
        key: string;
        /** @enum {string} */
        reason:
          | "no_booster"
          | "play_together"
          | "open_case"
          | "use_shared_chat"
          | "chat_paused"
          | "order_not_active"
          | "not_available";
        message: string;
      }[];
    };
    ChatFormLegacy: {
      links: {
        label: string;
        path: string;
      }[];
    };
    ChatFormSecret: {
      /** @description Encrypted answers are revealed only after current access and fresh verification checks; plaintext is never cached. */
      value: string;
    };
    EmptyCommand: Record<string, never>;
    AccountSkinCollection: {
      groups: {
        category: string;
        count: string;
        names: string[];
      }[];
    };
    CatalogPriceSurcharge: {
      key: string;
      label: string;
      /** @enum {string} */
      kind: "percentage" | "selection_count";
      value: string;
      field: string;
      rates: {
        count: number;
        percent: string;
      }[];
      when?: components["schemas"]["CatalogCondition"];
    };
    SupplierConnection: {
      /** @enum {string} */
      id:
        | "nexus-sandbox"
        | "nexus-production"
        | "vendoria-test"
        | "vendoria-production"
        | "fazercards-production";
      testing: boolean;
      configured: boolean;
      version: number;
      markup_bps: number;
      current_import: string;
      active_import: string;
      purchases_enabled: boolean;
      purchase_allowed: boolean;
    };
    SupplierConnections: {
      items: components["schemas"]["SupplierConnection"][];
    };
    SupplierImport: {
      id: string;
      /** @enum {string} */
      connection:
        | "nexus-sandbox"
        | "nexus-production"
        | "vendoria-test"
        | "vendoria-production";
      /** @enum {string} */
      state: "queued" | "loading" | "complete" | "failed" | "cancelled";
      product_count: number;
      offer_count: number;
      issue: string;
      /** Format: date-time */
      updated_at: string;
    };
    SupplierPriceInput: {
      /** Format: uuid */
      import_id: string;
      version: number;
      markup_bps: number | null;
      override_minor: string;
      game_id: string;
      region: string;
      /** @enum {string} */
      delivery_method: "" | "id" | "account" | "code";
    };
    SupplierPricing: {
      version: number;
      markup_bps: number | null;
      effective_markup_bps: number;
      override_minor: string;
      cost_usd: string;
      preview_quantity: string;
      preview_amount_minor: string;
      game_id: string;
      region: string;
      delivery_method: string;
      shop_product_id: string;
      issues: string[];
    };
    SupplierOffer: {
      id: string;
      name: string;
      available: boolean;
      suggested_delivery: string;
      fields: {
        id: string;
        label: string;
        kind: string;
        required: boolean;
        secret: boolean;
        transient: boolean;
        min: string | null;
        max: string | null;
        step: string | null;
        options: {
          id: string;
          label: string;
        }[];
      }[];
      quantity: {
        kind: string;
        min: string;
        max: string;
        step: string;
      };
      pricing: components["schemas"]["SupplierPricing"];
      instruction: string;
      code_request: boolean;
      google_prompt: boolean;
      game_exit: boolean;
    };
    SupplierProduct: {
      /** @description Current customer-safe restrictions for this exact product; not part of immutable order or release history. */
      notices?: string[];
      /**
       * @deprecated
       * @description Inert compatibility value for old admin clients. Not supplier availability evidence.
       * @enum {string}
       */
      release_status: "unknown";
      id: string;
      game_id: string;
      category_id: string;
      name: string;
      icon: string;
      description: string;
      kind: string;
      platform: string;
      instruction_available: boolean;
      region: {
        global: boolean;
        regions: string[] | null;
        countries: string[] | null;
        excluded_countries: string[] | null;
        policy_kind: string;
        policy_countries: string[] | null;
      };
      review_issues: string[];
      offers: components["schemas"]["SupplierOffer"][];
      /** @enum {string} */
      availability: "unknown" | "available" | "unavailable";
      /** Format: date-time */
      checked_at: string | null;
    };
    SupplierLibrary: {
      connection: components["schemas"]["SupplierConnection"];
      import: components["schemas"]["SupplierImport"] | null;
      games: {
        id: string;
        name: string;
        icon: string;
        closed: boolean;
      }[];
      categories: {
        id: string;
        game_id: string;
        name: string;
      }[];
      items: components["schemas"]["SupplierProduct"][];
      next: string;
    };
    SupplierProblem: {
      code: string;
    };
    SupplierImportRequest: {
      /** Format: uuid */
      request_id: string;
    };
    SupplierMarkupInput: {
      version: number;
      markup_bps: number;
    };
    SupplierOfferSettings: {
      product_id: string;
      offer_id: string;
      settings: components["schemas"]["SupplierPriceInput"];
    };
    ShopSupplierProduct: {
      /** @enum {string} */
      method: "id" | "account" | "code";
      quantity: {
        kind: string;
        min: string;
        max: string;
        step: string;
      };
      fields: {
        id: string;
        label: string;
        kind: string;
        required: boolean;
        secret: boolean;
        transient: boolean;
        min?: string | null;
        max?: string | null;
        step?: string | null;
        options?:
          | {
              id: string;
              label: string;
            }[]
          | null;
      }[];
      eligibility: {
        global: boolean;
        regions: string[] | null;
        countries: string[] | null;
        excluded_countries: string[] | null;
        policy_kind: string;
        policy_countries: string[] | null;
      };
      testing: boolean;
    };
    ShopSupplierDelivery: {
      state: string;
      requested: string;
      delivered: string;
      needs_review: boolean;
      codes_available: boolean;
      testing: boolean;
      delayed?: boolean;
      failure_message?: string;
      /** @enum {string} */
      resolution?: "" | "processing" | "completed" | "failed";
    };
    ShopSupplierQuote: {
      id: string;
      product_id: string;
      release_id: string;
      quantity: string;
      amount_minor: string;
      /** @constant */
      currency: "USD";
      /** Format: date-time */
      expires_at: string;
      testing: boolean;
      original_minor?: string;
      discount?: components["schemas"]["PublicDiscount"];
    };
    ShopSupplierQuoteInput: {
      release_id: string;
      quantity: string;
    };
    ShopSupplierAcceptance: {
      request_key: string;
      quote_id: string;
      expected_amount: string;
      terms_version: string;
      accept_terms: boolean;
      recipient: {
        [key: string]: string;
      };
    };
    ShopSupplierPreparation: {
      /** @enum {string} */
      connection: "nexus-sandbox" | "nexus-production";
      import_id: string;
      product_id: string;
      offer_id: string;
      price_version: number;
      connection_version: number;
      shop_version: number;
    };
    SupplierPurchasingInput: {
      version: number;
      enabled: boolean;
    };
    ShopSupplierCodes: {
      keys: {
        code: string;
        cardNo?: string;
        url?: string;
        expireAt?: string;
      }[];
    };
    ShopSupplierAction: {
      kind: string;
      url: string;
      employee: string;
      profile_url: string;
    };
    ShopPublicFilters: {
      regions: string[];
      categories: string[];
    };
    /** @description Latest automatic supplier price check. Supplier totals are exact USD decimals for the published quantity; selling amounts are USD cents. */
    ShopPriceReview: {
      /** Format: uuid */
      product_id: string;
      title: string;
      game: string;
      state: string;
      supplier_product_id: string;
      /** @enum {string} */
      status:
        | "current"
        | "repriced"
        | "override_changed"
        | "unavailable"
        | "requirements_changed"
        | "check_failed"
        | "needs_refresh"
        | "unreleased";
      /** @enum {string} */
      attention: "" | "open" | "acknowledged";
      version: number;
      quantity: string;
      baseline_total: string;
      supplier_total: string;
      selling_minor: string;
      failures: number;
      /** Format: date-time */
      checked_at: string;
      /** Format: date-time */
      detected_at: string | null;
      /** Format: date-time */
      repriced_at: string | null;
      repriced_from_minor: string;
      repriced_to_minor: string;
      repriced_from_total: string;
      repriced_to_total: string;
      automation?: components["schemas"]["ShopSupplierAutomation"];
    };
    ShopPriceRun: {
      /** @enum {string} */
      state: "running" | "complete" | "failed";
      /** Format: date-time */
      started_at: string;
      /** Format: date-time */
      finished_at: string | null;
      checked: number;
      repriced: number;
      flagged: number;
      deferred: number;
      failed: number;
      issue: string;
    };
    ShopPriceSync: {
      interval_minutes: number;
      configured: boolean;
      last_run: components["schemas"]["ShopPriceRun"] | null;
      /** Format: date-time */
      next_check_at: string | null;
      attention_count: number;
      attention: components["schemas"]["ShopPriceReview"][];
      repriced: components["schemas"]["ShopPriceReview"][];
      automatic: components["schemas"]["ShopPriceReview"][];
      automatic_count: number;
      /** Format: date-time */
      last_success_at: string | null;
    };
    PlayoraListingInput: {
      /** Format: uuid */
      request_key: string;
      /** Format: uuid */
      game_id: string;
      title: string;
    };
    PublicDiscount: {
      percent_off: number;
      amount_off_minor: string;
      /** Format: date-time */
      ends_at?: string;
      token: string;
    };
    PriceView: {
      /** @enum {string} */
      currency: "USD" | "EUR" | "GBP";
      amount_minor: string;
      original_minor?: string;
      discount?: components["schemas"]["PublicDiscount"];
    };
    PriceAdjustment: {
      /** @enum {string} */
      source?: "staff" | "seller";
      discount_id?: string;
      discount_version?: number;
      percent_off: number;
      original_minor: string;
      amount_off_minor: string;
      /** @enum {string} */
      floor_reason?: "supplier_cost" | "purchase_cost" | "minimum_total";
    };
    DiscountLock: {
      discount_id: string;
      version: number;
      percent: number;
      /** Format: date-time */
      recorded_at: string;
      /** Format: date-time */
      until: string;
    };
    AccountPriceBreakdown: {
      base_minor: string;
      fee_minor: string;
      total_minor: string;
      discount_minor?: string;
      discounted_base_minor?: string;
      discounted_fee_minor?: string;
      original_total_minor?: string;
    };
    CatalogPublicGame: {
      id: string;
      game_id: string;
      slug: string;
      version: number;
      paused: boolean;
      /** @description Card #374: the game's kit art shows only while this is true. Omitted when false. */
      art_approved?: boolean;
      /** Format: date-time */
      created_at: string;
      configuration: components["schemas"]["CatalogConfiguration"];
      prices: {
        [key: string]: components["schemas"]["PriceView"];
      };
      service_sales: {
        [key: string]: {
          percent_off: number;
          /** Format: date-time */
          ends_at?: string;
        };
      };
    };
    ShopQuantityPrice: {
      variant: string;
      quantity: number;
      price: components["schemas"]["PriceView"];
      lines: components["schemas"]["CatalogPriceLine"][];
    };
    DiscountTarget: {
      /** @enum {string} */
      kind: "package" | "boost_service" | "shop_product" | "account_listing";
      game_id?: string;
      key?: string;
      id?: string;
    };
    DiscountDefinition: {
      name: string;
      percent: number;
      scope: string;
      category?: string;
      games?: string[] | null;
      items?: components["schemas"]["DiscountTarget"][] | null;
      exclusions?: components["schemas"]["DiscountTarget"][] | null;
      /** Format: date-time */
      starts_at: string;
      /** Format: date-time */
      ends_at?: string;
      show_end_date?: boolean;
    };
    Discount: {
      id: string;
      version: number;
      /** @enum {string} */
      status: "draft" | "active" | "paused" | "ended" | "archived";
      /** @enum {string} */
      phase: "scheduled" | "live" | "expired";
      definition: components["schemas"]["DiscountDefinition"];
      /** Format: date-time */
      created_at: string;
      /** Format: date-time */
      updated_at: string;
      updated_by: string;
      updated_by_name: string;
    };
    DiscountList: {
      items: components["schemas"]["Discount"][];
      next: string;
      seller_requests: number;
    };
    DiscountRevision: {
      version: number;
      /** @enum {string} */
      status: "draft" | "active" | "paused" | "ended" | "archived";
      action: string;
      definition: components["schemas"]["DiscountDefinition"];
      actor_id: string;
      actor_name: string;
      /** Format: date-time */
      created_at: string;
    };
    DiscountHistory: {
      revisions: components["schemas"]["DiscountRevision"][];
    };
    DiscountCreate: {
      request_key: string;
      definition: components["schemas"]["DiscountDefinition"];
      preview_hash?: string;
      activate: boolean;
    };
    DiscountSave: {
      version: number;
      definition: components["schemas"]["DiscountDefinition"];
      preview_hash?: string;
    };
    DiscountAction: {
      version: number;
      preview_hash?: string;
    };
    DiscountPreviewInput: {
      definition: components["schemas"]["DiscountDefinition"];
      discount_id?: string;
      version?: number;
      after?: string;
    };
    DiscountTargetView: {
      target: components["schemas"]["DiscountTarget"];
      ref: string;
      title: string;
      game_id: string;
      game_name: string;
      currency?: string;
      amount_minor?: string;
      disabled: boolean;
      reason?: string;
    };
    DiscountPreviewItem: {
      target: components["schemas"]["DiscountTarget"];
      ref: string;
      title: string;
      game_id: string;
      game_name: string;
      currency?: string;
      amount_minor?: string;
      disabled: boolean;
      reason?: string;
      with_minor?: string;
      percent_off: number;
      /** @enum {string} */
      outcome: "discounted" | "better" | "limited" | "excluded";
      /** @enum {string} */
      floor_reason?: "supplier_cost" | "purchase_cost" | "minimum_total";
      floor_minor?: string;
      better_id?: string;
      better_name?: string;
      better_percent_off?: number;
    };
    DiscountOverlap: {
      discount_id: string;
      name: string;
      percent: number;
      /** @enum {string} */
      phase: "scheduled" | "live" | "expired";
      items: number;
    };
    DiscountPreview: {
      preview_hash: string;
      counts: {
        boost: number;
        shop: number;
        accounts: number;
        by_outcome: {
          [key: string]: number;
        };
      };
      overlaps: components["schemas"]["DiscountOverlap"][];
      items: components["schemas"]["DiscountPreviewItem"][];
      next: string;
      truncated: boolean;
    };
    DiscountEffective: {
      target: components["schemas"]["DiscountTargetView"];
      price:
        | components["schemas"]["PriceView"]
        | {
            /** @constant */
            currency: "";
            /** @constant */
            amount_minor: "";
          };
      discount?: components["schemas"]["Discount"];
      /** @enum {string} */
      floor_reason?: "supplier_cost" | "purchase_cost" | "minimum_total";
      configured_percent?: number;
    };
    DiscountTargets: {
      items: components["schemas"]["DiscountTargetView"][];
      next: string;
    };
    DiscountProblem: {
      code: string;
      issues?: {
        path: string;
        message: string;
      }[];
    };
    SellerDiscountFigures: {
      buyer_total_minor: string;
      base_minor: string;
      buyer_fee_minor: string;
      seller_fee_minor: string;
      net_minor: string;
      net_amount: string;
      commission_minor?: string;
    };
    SellerDiscountInput: {
      percent: number;
      /** Format: date-time */
      ends_at?: string;
    };
    SellerDiscountRequest: {
      request_key: string;
      percent: number;
      /** Format: date-time */
      ends_at?: string;
      preview_hash: string;
      consent: boolean;
    };
    SellerDiscountChange: {
      version: number;
      note?: string;
    };
    SellerDiscountPreview: {
      percent: number;
      percent_off: number;
      /** Format: date-time */
      ends_at?: string;
      now: components["schemas"]["SellerDiscountFigures"];
      if_approved: components["schemas"]["SellerDiscountFigures"];
      currency: string;
      network: string;
      consent_text: string;
      preview_hash: string;
      asset_label: string;
      current?: components["schemas"]["SellerDiscountFigures"];
    };
    SellerDiscount: {
      id: string;
      version: number;
      listing_id: string;
      submission_id?: string;
      title?: string;
      game?: string;
      /** @enum {string} */
      state:
        | "pending"
        | "approved"
        | "rejected"
        | "withdrawn"
        | "removed"
        | "closed"
        | "expired";
      /** @enum {string} */
      view:
        | "pending"
        | "on_hold"
        | "approved"
        | "live"
        | "ended"
        | "rejected"
        | "withdrawn"
        | "removed"
        | "closed"
        | "expired";
      percent: number;
      /** Format: date-time */
      ends_at?: string;
      /** Format: date-time */
      expires_at?: string;
      /** @enum {string} */
      reservation_state: "none" | "reserved" | "sold";
      decision_note?: string;
      /** Format: date-time */
      consented_at: string;
      /** Format: date-time */
      decided_at?: string;
      /** Format: date-time */
      removed_at?: string;
      /** Format: date-time */
      created_at: string;
      figures: components["schemas"]["SellerDiscountPreview"];
    };
    SellerDiscountState: {
      eligible: boolean;
      /** @enum {string} */
      reason?:
        "not_listed" | "playora_owned" | "not_published" | "legacy_terms";
      listing_id?: string;
      listing_state?: string;
      buyer_total_minor?: string;
      base_minor?: string;
      net_minor?: string;
      net_amount?: string;
      currency?: string;
      network?: string;
      live?: components["schemas"]["SellerDiscount"];
      pending?: components["schemas"]["SellerDiscount"];
      history: components["schemas"]["SellerDiscount"][];
      asset_label?: string;
      original_buyer_total_minor?: string;
      original_net_minor?: string;
      original_net_amount?: string;
    };
    SellerDiscountQueue: {
      items: components["schemas"]["SellerDiscount"][];
      pending_count: number;
      next: string;
    };
    SupplierAttemptView: {
      id: string;
      number: number;
      state: string;
      provider_id?: string;
      error_code: string;
      http_status: number;
      disposition: string;
      has_details: boolean;
      /** Format: date-time */
      created_at: string;
      /** Format: date-time */
      updated_at: string;
    };
    SupplierStaffPurchase: {
      version: number;
      state: string;
      connection: string;
      attention: components["schemas"]["SupplierAttentionView"];
      disposition: string;
      error_code: string;
      issue: string;
      attempts: components["schemas"]["SupplierAttemptView"][];
      next_before: number;
      procurement?: components["schemas"]["SupplierProcurementView"];
      resolution: components["schemas"]["SupplierResolutionView"];
    };
    SupplierDiagnosticInput: {
      /** Format: uuid */
      attempt_id: string;
    };
    SupplierDiagnosticView: {
      attempt_id: string;
      responses: unknown[];
      unavailable: boolean;
    };
    SupplierActionAccepted: {
      /** @enum {boolean} */
      accepted: true;
    };
    ShopSupplierAutomation: {
      /**
       * @deprecated
       * @enum {string}
       */
      release: "unknown";
      /**
       * @deprecated
       * @constant
       */
      publish_when_released: false;
      /** @enum {string} */
      hold:
        | ""
        | "unavailable"
        | "unreleased"
        | "availability_pending"
        | "requirements_changed"
        | "needs_refresh";
      /** @enum {string} */
      availability: "unknown" | "available" | "unavailable";
      issue: string;
      /** Format: date-time */
      last_success_at: string | null;
      /** Format: date-time */
      next_check_at: string | null;
      recoveries: number;
      publish_when_ready: boolean;
      last_action: string;
      /** Format: date-time */
      last_action_at: string | null;
    };
    RoutingPrivateField: {
      id: string;
      label: string;
      kind: string;
      required: boolean;
      secret: boolean;
      transient: boolean;
      min?: string | null;
      max?: string | null;
      step?: string | null;
      options?:
        | {
            id: string;
            label: string;
          }[]
        | null;
      pattern?: string;
    };
    RoutingIdentity: {
      game_id: string;
      edition: string;
      benefit: string;
      units: string;
      region: string;
      /** @enum {string} */
      delivery: "id" | "code" | "account";
      conditions: string[] | null;
    };
    RoutingInputMapping: {
      field_id: string;
      provider_field_id: string;
    };
    RoutingSourceReference: {
      /** @enum {string} */
      connection:
        "nexus-production" | "nexus-sandbox" | "fazercards-production";
      connection_version: number;
      import_id: string;
      product_id: string;
      offer_id: string;
      link_id: string;
      link_version: number;
      preference: number;
      reviewed_fields: components["schemas"]["RoutingPrivateField"][] | null;
      inputs: components["schemas"]["RoutingInputMapping"][] | null;
    };
    RoutingPrivateOffer: {
      id: string;
      name: string;
      cost: string;
      available: boolean;
      suggested_delivery: string;
      fields: components["schemas"]["RoutingPrivateField"][] | null;
      quantity: {
        kind: string;
        min: string;
        max: string;
        step: string;
      };
      instruction: string;
      code_request: boolean;
      google_prompt: boolean;
      game_exit: boolean;
      review_issues: string[] | null;
    };
    RoutingSourceView: {
      reference: components["schemas"]["RoutingSourceReference"];
      name: string;
      game: string;
      platform: string;
      description: string;
      region: {
        global: boolean;
        regions: string[] | null;
        countries: string[] | null;
        excluded_countries: string[] | null;
        policy_kind: string;
        policy_countries: string[] | null;
      };
      offer: components["schemas"]["RoutingPrivateOffer"];
      issues: string[] | null;
      changed: boolean;
      blocked: boolean;
    };
    RoutingPricing: {
      markup_bps: number;
      override_minor: string;
    };
    RoutingCatalogView: {
      product_id: string;
      version: number;
      game_id: string;
      title: string;
      /** @enum {string} */
      mode: "manual" | "legacy" | "shared";
      saved: boolean;
      identity: components["schemas"]["RoutingIdentity"] | null;
      fields: components["schemas"]["RoutingPrivateField"][] | null;
      sources: components["schemas"]["RoutingSourceView"][];
      pricing: components["schemas"]["RoutingPricing"];
      catalog_quantity: string;
      catalog_amount_minor: string;
      catalog_highest_cost: string;
      issues: string[] | null;
    };
    RoutingDraftInput: {
      version: number;
      identity: components["schemas"]["RoutingIdentity"];
      fields: components["schemas"]["RoutingPrivateField"][];
      sources: components["schemas"]["RoutingSourceReference"][];
      pricing?: components["schemas"]["RoutingPricing"];
    };
    RoutingAdoption: {
      version: number;
      binding_id: string;
    };
    SupplierProcurementView: {
      stage: string;
      offer_id?: string;
      /** Format: date-time */
      selected_at?: string;
      ceiling_usd?: string;
      actual_usd?: string;
      variance_usd?: string;
    };
    ShopAutomationTemplates: {
      /** Format: uuid */
      diamonds?: string;
      /** Format: uuid */
      weekly_pass?: string;
      /** Format: uuid */
      twilight_pass?: string;
      /** Format: uuid */
      code?: string;
    };
    ShopAutomationTemplateTitles: {
      diamonds?: string;
      weekly_pass?: string;
      twilight_pass?: string;
      code?: string;
    };
    ShopAutomationRule: {
      /** Format: uuid */
      game_id: string;
      game: string;
      supported: boolean;
      version: number;
      enabled: boolean;
      markup_bps: number;
      templates: components["schemas"]["ShopAutomationTemplates"];
      template_titles: components["schemas"]["ShopAutomationTemplateTitles"];
      /** Format: date-time */
      updated_at: string;
      /** Format: date-time */
      last_run_at?: string;
      summary?: {
        published: number;
        updated: number;
        exceptions: number;
        nexus_updated?: number;
      };
      issue: string;
    };
    ShopAutomationRules: {
      rules: components["schemas"]["ShopAutomationRule"][];
    };
    ShopAutomationRuleInput: {
      version: number;
      enabled: boolean;
      markup_bps: number;
      templates: components["schemas"]["ShopAutomationTemplates"];
    };
    ShopAutomationRunInput: {
      version: number;
    };
    ShopAutomationQueued: {
      /** @enum {boolean} */
      queued: true;
    };
    /** @description Staff-only needs-attention summary. Each obligation sends at most one supplier order-creation request; there is no purchase retry. */
    SupplierAttentionView: {
      needed: boolean;
      /** @enum {string} */
      classification:
        | "awaiting_payment"
        | "selecting"
        | "submitting"
        | "in_progress"
        | "delivered"
        | "resolved"
        | "supplier_rejected"
        | "insufficient_balance"
        | "supplier_failed"
        | "outcome_uncertain"
        | "partial_delivery"
        | "delivery_evidence_review"
        | "evidence_conflict"
        | "after_staff_resolution"
        | "price_review"
        | "supplier_cost_review"
        | "product_review"
        | "eligibility_review"
        | "no_eligible_source"
        | "payment_or_case_review"
        | "not_submitted"
        | "internal_error"
        | "submission_already_claimed";
      explanation: string;
      /** @enum {string} */
      customer_status:
        | "awaiting_payment"
        | "processing"
        | "on_hold"
        | "completed"
        | "failed"
        | "closed";
      create_claimed: boolean;
      /** Format: date-time */
      create_claimed_at?: string;
      outcome_known: boolean;
      duplicate_risk: boolean;
      provider_order_id?: string;
      provider_status?: string;
      error_code?: string;
      http_status?: number;
      /** Format: date-time */
      updated_at: string;
    };
    SupplierResolutionView: {
      /** @enum {string} */
      state: "" | "processing" | "completed" | "failed";
      /** @description Delivery receipt version only. Mutations use outer SupplierStaffPurchase.version. */
      version: number;
      order_version: number;
      can_claim_manual: boolean;
      can_complete: boolean;
      can_fail: boolean;
      blocked: string;
      proof_message_id: string;
      /** @description Staff-only internal note. */
      note: string;
      /** @description The only resolution text the customer sees. */
      customer_message: string;
      /** @description A purchase request was sent and the supplier may still deliver. */
      uncertain_outcome: boolean;
      wallet_refund?: components["schemas"]["ShopWalletRefund"];
    };
    SupplierResolutionInput: {
      /** @description Current top-level SupplierStaffPurchase.version for the purchase or routing plan, not resolution.version. */
      version: number;
      order_version: number;
      /** Format: uuid */
      request_id: string;
      /** @enum {string} */
      action: "claim_manual" | "complete" | "fail";
      /** @description Staff-only internal note; never shown to the customer. */
      note: string;
      /** @description Required for fail (10 to 600 characters): the reason shown to the customer. Must be empty for other actions. */
      customer_message?: string;
      /** @description Required true for complete: staff confirm the customer actually received the item. */
      confirm_delivered?: boolean;
      /** @description Required true to fail an order whose single purchase request may still be delivered. */
      accept_uncertain?: boolean;
      /** @description Exact-order published staff proof message UUID for complete; empty for claim_manual or fail. */
      proof_message_id: string;
      refund?: boolean;
      refund_minor?: string;
      refund_token?: string;
    };
    SupplierResolutionRecipient: {
      /** Format: uuid */
      order_id: string;
      fields: {
        id: string;
        label: string;
        secret: boolean;
        value: string;
      }[];
    };
    WalletBalance: {
      available_minor: string;
      held_minor: string;
      promo_available_minor: string;
      pending_earnings_minor: string;
      eligible_promo_by_category: {
        [key: string]: string;
      };
      version: number;
      frozen: boolean;
    };
    WalletSettings: {
      rate_mode: string;
      fee_mode: string;
      min_topup_minor: string;
      min_withdraw_minor: string;
      version: number;
      /** @description When the owner last saved these settings; null before the first save after migration 66. Ignored on save. */
      updated_at?: string | null;
    };
    WalletEntry: {
      id: string;
      kind: string;
      reference_id: string;
      amount_minor: string;
      available_delta: string;
      cash_delta: string;
      promo_delta: string;
      held_delta: string;
      /** Format: date-time */
      created_at: string;
      balance_after: components["schemas"]["WalletAfter"] | null;
      source: components["schemas"]["WalletSource"];
      description: string;
      person?: components["schemas"]["WalletPerson"];
      actor_id?: string;
      reason?: string;
      sources?: components["schemas"]["WalletEntrySource"][];
      /** @description The staff alias, else display name, when a staff account recorded the entry. */
      actor_name?: string;
      /** @description True when a staff account recorded the entry; the wallet holder's own purchases and requests are false. */
      actor_staff?: boolean;
    };
    WalletTopup: {
      notice?: components["schemas"]["TopupNotice"];
      id: string;
      request_key: string;
      amount_minor: string;
      state: string;
      checkout_url: string;
      rate_mode: string;
      fee_mode: string;
      settings_version: number;
      /** Format: date-time */
      created_at: string;
      /** Format: uuid */
      policy_id: string;
    };
    WalletTopupInput: {
      request_key: string;
      amount_minor: string;
      settings_version: number;
      /** Format: uuid */
      policy_id: string;
    };
    WalletWithdrawalInput: {
      request_key: string;
      amount_minor: string;
      currency: string;
      network: string;
      address: string;
      memo: string;
      settings_version: number;
    };
    WalletWithdrawal: {
      id: string;
      user_id: string;
      request_key: string;
      amount_minor: string;
      currency: string;
      network: string;
      /** @description Receiving address. Staff responses leave it empty unless the caller claimed this request and it is processing (card #570). */
      address: string;
      /** @description Receiving memo. Staff responses leave it empty unless the caller claimed this request and it is processing (card #570). */
      memo: string;
      state: string;
      claimed_by: string;
      transaction_hash: string;
      reason: string;
      settings_version: number;
      /** Format: date-time */
      created_at: string;
      sent_at: string | null;
      person?: components["schemas"]["WalletPerson"];
      /** @description The claiming staff member's alias, else display name. */
      claimed_by_name?: string;
      /** @description Set only for staff, while the wallet is paused. */
      paused?: components["schemas"]["WalletPause"];
      /** @description Set only for staff: the owner's record of a transfer sent before the pause. */
      paused_record?: components["schemas"]["PausedRecord"];
    };
    WalletDecision: {
      state: string;
      transaction_hash: string;
      /** @description Shown to the wallet holder on a failed withdrawal. On a completed one only the owner may give it, to record a transfer that was already sent when the wallet was paused; only staff see it. */
      reason: string;
      confirm: boolean;
      /** Format: date-time */
      sent_at?: string;
    };
    WalletView: {
      funding_available: boolean;
      funding_policy: components["schemas"]["WalletFundingPolicy"] | null;
      available_minor: string;
      held_minor: string;
      promo_available_minor: string;
      pending_earnings_minor: string;
      eligible_promo_by_category: {
        [key: string]: string;
      };
      version: number;
      frozen: boolean;
      settings: components["schemas"]["WalletSettings"];
      routes: components["schemas"]["PaymentRoute"][];
      entries: components["schemas"]["WalletEntry"][];
      topups: components["schemas"]["WalletTopup"][];
      withdrawals: components["schemas"]["WalletWithdrawal"][];
      grants: components["schemas"]["WalletGrant"][];
      activity_next: string;
      refunds: components["schemas"]["CustomerRefunds"] | null;
    };
    WithdrawalQueue: {
      withdrawals: components["schemas"]["WalletWithdrawal"][];
      next: string;
    };
    TopupException: {
      id: string;
      user_id: string;
      request_key: string;
      amount_minor: string;
      state: string;
      /** Format: date-time */
      created_at: string;
    };
    TopupQueue: {
      topups: components["schemas"]["TopupException"][];
    };
    ConversionProposal: {
      amount_minor: string;
      terms: string;
      version: number;
    };
    ConversionAcceptance: {
      amount_minor: string;
      version: number;
      quote_version: number;
      accept: boolean;
    };
    WalletConversion: {
      amount_minor: string;
      terms: string;
      version: number;
      accepted_at: string | null;
    };
    WalletTakeover: {
      reason: string;
      reviewed: boolean;
    };
    ShopWalletRefund: {
      last_refund_entry_id?: string;
      user_id: string;
      remaining_minor: string;
      credited_minor: string;
      total_refunded_minor: string;
      refunded_cash_minor: string;
      refunded_promo_minor: string;
      remaining_cash_minor: string;
      remaining_promo_minor: string;
      financial_status: string;
      review_token?: string;
      last_refund_at: string | null;
    };
    WalletFundingPolicy: {
      id: string;
      label: string;
      text: string;
    };
    WalletAfter: {
      cash_minor: string;
      promo_minor: string;
      held_minor: string;
    };
    WalletSource: {
      kind: string;
      id: string;
      title: string;
      href: string;
    };
    WalletPerson: {
      id: string;
      portal: string;
      display_name: string;
      email: string;
    };
    WalletActivity: {
      entries: components["schemas"]["WalletEntry"][];
      next: string;
    };
    WalletGrant: {
      id: string;
      amount_minor: string;
      remaining_minor: string;
      categories: string[];
      customer_message: string;
      /** Format: date-time */
      created_at: string;
      expires_at: string | null;
      user_id: string;
    };
    WalletGrantInput: {
      request_key: string;
      amount_minor: string;
      categories: string[];
      reason: string;
      customer_message?: string;
    };
    WalletGrantResult: {
      grant: components["schemas"]["WalletGrant"];
      balance: components["schemas"]["WalletBalance"];
    };
    AdminWallet: {
      person: components["schemas"]["WalletPerson"];
      balance: components["schemas"]["WalletBalance"];
      grants: components["schemas"]["WalletGrant"][];
      activity: components["schemas"]["WalletActivity"];
      withdrawals: components["schemas"]["WalletWithdrawal"][];
      refunds: components["schemas"]["WalletRefund"][];
    };
    AdminTopup: {
      credited_minor: string;
      payments: components["schemas"]["TopupPayment"][];
      policy_id: string;
      id: string;
      settings_version: number;
      rate_mode: string;
      fee_mode: string;
      request_key: string;
      amount_minor: string;
      state: string;
      checkout_url: string;
      /** Format: date-time */
      created_at: string;
      user_id: string;
      person: components["schemas"]["WalletPerson"];
    };
    TopupNotice: {
      /** @enum {string} */
      kind:
        | "partial"
        | "late"
        | "overpaid"
        | "extra_partial"
        | "extra_full"
        | "full"
        | "unknown"
        | "refunded"
        | "refunded_unpaid"
        | "taken_back";
      amount_minor: string;
      credited: boolean;
      short: boolean;
    };
    TopupPaymentCredit: {
      amount_minor: string;
      staff: string;
      reason: string;
      /** Format: date-time */
      created_at: string;
    };
    TopupPayment: {
      record_id: string;
      payment_id: string;
      /** @enum {string} */
      kind:
        | "partial"
        | "late"
        | "overpaid"
        | "extra_partial"
        | "extra_full"
        | "full"
        | "unknown"
        | "refunded"
        | "refunded_unpaid"
        | "too_small"
        | "taken_back";
      status: string;
      received: string;
      expected: string;
      currency: string;
      network: string;
      value_minor: string;
      creditable: boolean;
      /** Format: date-time */
      arrived_at: string | null;
      /** Format: date-time */
      checked_at: string;
      unanswered: boolean;
      credit: components["schemas"]["TopupPaymentCredit"] | null;
      /** @description What available cash lacks to take a refunded payment back; empty otherwise. */
      missing_minor: string;
      taken_back: components["schemas"]["TopupPaymentCredit"] | null;
    };
    TopupCreditInput: {
      request_key: string;
      amount_minor: string;
      reason: string;
      checked: boolean;
    };
    WalletDeposits: {
      topups: components["schemas"]["AdminTopup"][];
      next: string;
    };
    PaidWalletFunding: {
      entry_id: string;
      cash_minor: string;
      promo_minor: string;
    };
    WalletFunding: {
      contract_id: string;
      policy_id: string;
      category: string;
      total_minor: string;
      cash_minor: string;
      promo_minor: string;
      eligible_promo_minor: string;
      wallet_version: number;
      funding_token: string;
      /** Format: date-time */
      expires_at: string;
      sufficient: boolean;
      shortfall_minor: string;
      frozen: boolean;
    };
    SellerSettlementSummary: {
      required: boolean;
      decision_id: string;
      decision: string;
      original_minor: string;
      payable_minor: string;
      decided_at: string | null;
    };
    SellerSettlementDecision: {
      id: string;
      decision: string;
      original_minor: string;
      payable_minor: string;
      refunded_minor: string;
      reason: string;
      basis: string;
      evidence: string;
      seller_response: string;
      /** Format: date-time */
      created_at: string;
    };
    SellerSettlementReview: {
      beneficiary?: components["schemas"]["SettlementBeneficiary"];
      refunded_minor: string;
      transfer_id: string;
      seller_offer_id: string;
      transfer_version: number;
      required: boolean;
      decision_id: string;
      decision: string;
      original_minor: string;
      payable_minor: string;
      decided_at: string | null;
      review_token: string;
      may_decide: boolean;
      history: components["schemas"]["SellerSettlementDecision"][];
    };
    SettlementBeneficiary: {
      id: string;
      display_name: string;
    };
    SellerSettlementInput: {
      request_key: string;
      review_token: string;
      decision: string;
      payable_minor: string;
      reason: string;
      basis: string;
      evidence: string;
      seller_response: string;
    };
    ShopRefundReview: {
      order_id: string;
      order_version: number;
      delivery_version: number;
      active_case_id: string;
      eligible: boolean;
      blocked_reason: string;
      quote: components["schemas"]["ShopWalletRefund"] | null;
    };
    ShopRefundInput: {
      request_key: string;
      order_version: number;
      delivery_version: number;
      remaining_minor: string;
      review_token: string;
      reason: string;
    };
    TransferWalletCredit: {
      entry_id: string;
      amount_minor: string;
      cash_minor: string;
      promo_minor: string;
    };
    PayAgreement: {
      id: string;
      revision: number;
      state: string;
      net_minor: string;
      terms: string;
      reason: string;
      replaces_id: string;
      /** Format: date-time */
      created_at: string;
      accepted_at: string | null;
    };
    PayRelease: {
      net_minor: string;
      /** Format: date-time */
      released_at: string;
      reason: string;
    };
    PayEvent: {
      id: string;
      agreement_id: string;
      action: string;
      detail: string;
      /** Format: date-time */
      created_at: string;
      final?: components["schemas"]["PayFinalChange"];
    };
    /** @description Staff only: who set a final pay, why, and the earlier final pay it replaced. refund_at is the customer refund that came between the two. */
    PayFinalChange: {
      net_minor: string;
      from_minor?: string;
      reason: string;
      name: string;
      /** Format: date-time */
      refund_at?: string;
    };
    /** @description Staff only: how the buyer paid for an order that used granted spending credit. Only the owner may turn its booster or seller pay into cash. */
    CreditFunding: {
      credit_minor: string;
      cash_minor: string;
      total_minor: string;
      /** @description The owner's recorded approval, once this pay was credited. */
      approval?: {
        name: string;
        reason: string;
        /** Format: date-time */
        at: string;
      };
    };
    EarningsView: {
      id: string;
      order_id: string;
      booster_id?: string;
      booster_name?: string;
      game: string;
      service: string;
      order_state: string;
      version: number;
      current: boolean;
      work_approved: boolean;
      agreement: components["schemas"]["PayAgreement"];
      accepted_agreement: components["schemas"]["PayAgreement"] | null;
      agreements: components["schemas"]["PayAgreement"][];
      agreements_next: number;
      released: components["schemas"]["PayRelease"] | null;
      settlement_required: boolean;
      refunds_digest?: string;
      release_eligible: boolean;
      final?: boolean;
      final_from_minor?: string;
      /**
       * Format: date-time
       * @description Staff only: the customer refund that came after the final pay was set, so it must be set again.
       */
      final_refund_at?: string;
      release_blocks: string[];
      credit_funding?: components["schemas"]["CreditFunding"];
      history: components["schemas"]["PayEvent"][];
      /** Format: date-time */
      created_at: string;
      /** @description Names the work from the order's immutable catalog snapshot: for a fixed package, package name and variant name joined by " · " (a variant repeating the package name is not doubled; the service name if the package is missing); otherwise the service name. service always carries the service name. */
      service_name?: string;
      rank_route?: components["schemas"]["RankRoute"];
    };
    RankRouteEnd: {
      /** @description The rank option key from the order's catalog snapshot. */
      rank: string;
      /** @description Public rank name, never a raw key. */
      label: string;
      /** @description Stars or points the order recorded for this rank; omitted when the service has no unit field, the release does not share it, or it was not answered. */
      units?: string;
      /** @description What a person reads for the units, for example "3 stars". */
      units_display?: string;
    };
    /** @description The order's own climb from its answers, using only rank and unit fields the release shares with fulfillment. Omitted when either rank is unshared, unanswered or no longer has a public label. */
    RankRoute: {
      from: components["schemas"]["RankRouteEnd"];
      to: components["schemas"]["RankRouteEnd"];
    };
    EarningsPage: {
      earnings: components["schemas"]["EarningsView"][];
      next: string;
      totals?: components["schemas"]["OrderPayTotals"];
    };
    PayProposal: {
      version: number;
      request_key: string;
      net_minor: string;
      terms: string;
      reason: string;
      evidence?: string;
    };
    PayDecision: {
      version: number;
      agreement_id: string;
      refunds_digest?: string;
      reason?: string;
      evidence?: string;
    };
    PayFinal: {
      version: number;
      agreement_id: string;
      refunds_digest?: string;
      request_key: string;
      net_minor: string;
      reason: string;
      evidence?: string;
      release?: boolean;
    };
    WithdrawalSummary: {
      portal: string;
      state: string;
      count: number;
      amount_minor: string;
      oldest_at: string | null;
      href: string;
    };
    ShopFinancialOutcome: {
      status: string;
      refunded_minor: string;
      cash_minor: string;
      promo_minor: string;
    };
    PayAgreementsPage: {
      agreements: components["schemas"]["PayAgreement"][];
      next: number;
    };
    RefundApprovalReview: {
      transfer_id: string;
      amount_minor: string;
      cash_minor: string;
      promo_minor: string;
      review_token: string;
      blocked_reason: string;
      version: number;
      beneficiary: components["schemas"]["SettlementBeneficiary"];
      eligible: boolean;
    };
    WalletEntrySource: {
      grant_id: string;
      amount_minor: string;
      categories: string[];
      customer_message: string;
      href: string;
    };
    OrderPayTotals: {
      order_id: string;
      assignments: number;
      agreed_minor: string;
      released_minor: string;
      pending_minor: string;
    };
    /** @description The latest update. Returned on single-order reads and mutations, not list rows. */
    FulfillmentLastChange: {
      /** @description The event's action. Boosters read review_hold for case_opened and payment_reversed, and review_finished for case_resolved, so they never learn about a customer's case or payment. */
      action: string;
      /** @description Raw order state. Absent when not derivable; show only the sentence. */
      from_state?: string;
      to_state?: string;
      note: string;
      /** @enum {string} */
      by_kind: "customer" | "booster" | "support" | "system";
      /** @description Customers and boosters always see administrators as PLAYORA support. */
      by_label: string;
      /** Format: date-time */
      at: string;
    };
    /** @description Customer reads only. Never reveals pay state: unaccepted pay reads as team_working. */
    FulfillmentNextStep: {
      /** @enum {string} */
      code:
        | "add_details"
        | "complete_access_form"
        | "await_access_form"
        | "propose_session"
        | "session_proposed"
        | "team_working"
        | "none";
      /** @description With complete_access_form, in the coordination_id conversation. */
      form_id?: string;
      /** @description With add_details, the labels of the missing fields. */
      fields?: string[];
      /** @description With team_working, work is paused by an open service case. */
      case_open?: boolean;
    };
    FulfillmentBlocker: {
      /** @enum {string} */
      requirement:
        | "pay_agreement"
        | "service_hold"
        | "details"
        | "game_access"
        | "confirmed_session";
      /**
       * @description pay_agreement: missing, proposed or declined. game_access: no_form, form_sent, expired or unbound_form (an older form that does not count; staff must resend). confirmed_session: none_proposed or proposed.
       * @enum {string}
       */
      state?:
        | "missing"
        | "proposed"
        | "declined"
        | "no_form"
        | "form_sent"
        | "expired"
        | "unbound_form"
        | "none_proposed";
      /** @description details: the labels of the missing fields, never their values. */
      fields?: string[];
      /** @description pay_agreement declined: the booster's reason, when given. */
      reason?: string;
      /** @description game_access form_sent: the open form. */
      form_id?: string;
    };
    WalletRefund: {
      record_id: string;
      topup_id: string;
      amount_minor: string;
      /** @description What available cash lacks to cover the amount. */
      missing_minor: string;
      /** Format: date-time */
      paused_at: string | null;
      /** @description The wallet stays paused even when every refund is taken back: Finance still reviews another top-up. */
      other_pause: boolean;
    };
    CustomerRefunds: {
      amounts_minor: string[];
      missing_minor: string;
    };
    WalletPause: {
      refunds: number;
      amount_minor: string;
    };
    PausedRecord: {
      reason: string;
      staff: string;
      /** Format: date-time */
      created_at: string;
    };
    TakeBackInput: {
      request_key: string;
      amount_minor: string;
      reason: string;
      checked: boolean;
    };
  };
  responses: never;
  parameters: never;
  requestBodies: never;
  headers: never;
  pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
  getLiveness: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Health"];
        };
      };
    };
  };
  getReadiness: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Health"];
        };
      };
      /** @description Dependencies are unavailable */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Health"];
        };
      };
    };
  };
  getServiceStatus: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Status"];
        };
      };
    };
  };
  getAuthSession: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AuthSession"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  requestEmailCode: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["EmailRequest"];
      };
    };
    responses: {
      /** @description Successful response */
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["EmailChallenge"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  verifyEmailCode: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["EmailVerification"];
      };
    };
    responses: {
      /** @description Successful response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["VerificationResult"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  startGoogle: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["GoogleRequest"];
      };
    };
    responses: {
      /** @description Successful response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["GoogleLocation"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  finishGoogle: {
    parameters: {
      query: {
        state: string;
        code: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful response */
      303: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  logout: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful response */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  disableMFA: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful response */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  unlinkGoogle: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful response */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  revokeSessions: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["RevokeSessions"];
      };
    };
    responses: {
      /** @description Successful response */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  enrollMFA: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Enrollment"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  verifyMFA: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["MFAVerification"];
      };
    };
    responses: {
      /** @description Successful response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["RecoveryCodes"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  regenerateRecoveryCodes: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["RecoveryCodes"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getProfile: {
    parameters: {
      query?: never;
      header?: {
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["User"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  updateProfile: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ProfileChange"];
      };
    };
    responses: {
      /** @description Successful response */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getSessions: {
    parameters: {
      query?: never;
      header?: {
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SessionList"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getAdminPortal: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PortalReady"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getBoosterPortal: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PortalReady"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getUsers: {
    parameters: {
      query?: {
        after?: string;
        search?: string;
        state?: string;
        role?: "" | "customer" | "booster" | "administrator" | "owner";
        portal_filter?: "" | "customer" | "admin" | "booster";
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Users"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getCustomerProfile: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CustomerProfile"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  searchUsers: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": {
          after?: string;
          search?: string;
          state?: string;
          /** @enum {string} */
          role?: "" | "customer" | "booster" | "administrator" | "owner";
          /** @enum {string} */
          portal_filter?: "" | "customer" | "admin" | "booster";
        };
      };
    };
    responses: {
      /** @description Successful response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Users"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getUser: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["User"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  changeRole: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["RoleChange"];
      };
    };
    responses: {
      /** @description Successful response */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  changeSuspension: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["SuspensionChange"];
      };
    };
    responses: {
      /** @description Successful response */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getAudit: {
    parameters: {
      query?: {
        actor?: string;
        action?: string;
        target?: string;
        from?: string;
        to?: string;
        after?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Audits"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getRecoveries: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Recoveries"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  resolveRecovery: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["RecoveryDecision"];
      };
    };
    responses: {
      /** @description Successful response */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  listCatalogGames: {
    parameters: {
      query?: {
        after?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful catalog response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogListing"];
        };
      };
      /** @description Revision changed or availability conflicts; reload the current catalog. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Configuration/request validation failed. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getCatalogGame: {
    parameters: {
      query?: {
        /** @description Set only by the storefront's home loader for a valid `?game=` stage. Counts one homepage stage view for the game's slug on the UTC day, under a per-slug ceiling per minute; no visitor data is read or stored. */
        from?: "home";
      };
      header?: never;
      path: {
        slug: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful catalog response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogPublicGame"];
        };
      };
      /** @description Revision changed or availability conflicts; reload the current catalog. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Configuration/request validation failed. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  validateCatalogAnswers: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        slug: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["CatalogValidationInput"];
      };
    };
    responses: {
      /** @description Successful catalog response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogValidation"];
        };
      };
      /** @description Revision changed or availability conflicts; reload the current catalog. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Configuration/request validation failed. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  listCatalogDrafts: {
    parameters: {
      query?: {
        after?: string;
        search?: string;
        state?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful catalog response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogListing"];
        };
      };
      /** @description Revision changed or availability conflicts; reload the current catalog. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Configuration/request validation failed. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  createCatalogDraft: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["CatalogCreate"];
      };
    };
    responses: {
      /** @description Successful catalog response */
      201: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogDraft"];
        };
      };
      /** @description Revision changed or availability conflicts; reload the current catalog. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Configuration/request validation failed. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getCatalogDraft: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful catalog response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogDraft"];
        };
      };
      /** @description Revision changed or availability conflicts; reload the current catalog. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Configuration/request validation failed. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  previewCatalogDraft: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful catalog response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogPreview"];
        };
      };
      /** @description Revision changed or availability conflicts; reload the current catalog. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Configuration/request validation failed. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getCatalogHistory: {
    parameters: {
      query?: {
        before?: number;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful catalog response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogHistory"];
        };
      };
      /** @description Revision changed or availability conflicts; reload the current catalog. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Configuration/request validation failed. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  saveCatalogDraft: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["CatalogChange"];
      };
    };
    responses: {
      /** @description Successful catalog response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogDraft"];
        };
      };
      /** @description Revision changed or availability conflicts; reload the current catalog. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Configuration/request validation failed. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  publishCatalogDraft: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["CatalogChange"];
      };
    };
    responses: {
      /** @description Successful catalog response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogDraft"];
        };
      };
      /** @description Revision changed or availability conflicts; reload the current catalog. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Configuration/request validation failed. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  pauseCatalogDraft: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["CatalogChange"];
      };
    };
    responses: {
      /** @description Successful catalog response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogDraft"];
        };
      };
      /** @description Revision changed or availability conflicts; reload the current catalog. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Configuration/request validation failed. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  approveCatalogGameArt: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["CatalogChange"];
      };
    };
    responses: {
      /** @description Successful catalog response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogDraft"];
        };
      };
      /** @description Revision changed or availability conflicts; reload the current catalog. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Configuration/request validation failed. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  positionCatalogGame: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["CatalogChange"];
      };
    };
    responses: {
      /** @description Successful catalog response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogDraft"];
        };
      };
      /** @description Revision changed or availability conflicts; reload the current catalog. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Configuration/request validation failed. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  resumeCatalogDraft: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["CatalogChange"];
      };
    };
    responses: {
      /** @description Successful catalog response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogDraft"];
        };
      };
      /** @description Revision changed or availability conflicts; reload the current catalog. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Configuration/request validation failed. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  archiveCatalogDraft: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["CatalogChange"];
      };
    };
    responses: {
      /** @description Successful catalog response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogDraft"];
        };
      };
      /** @description Revision changed or availability conflicts; reload the current catalog. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Configuration/request validation failed. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  restoreCatalogDraft: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["CatalogChange"];
      };
    };
    responses: {
      /** @description Successful catalog response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogDraft"];
        };
      };
      /** @description Revision changed or availability conflicts; reload the current catalog. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Configuration/request validation failed. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  deleteCatalogDraft: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["CatalogChange"];
      };
    };
    responses: {
      /** @description Unpublished game deleted. */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Revision changed or availability conflicts; reload the current catalog. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Configuration/request validation failed. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  validateCatalogPreview: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["CatalogPreviewInput"];
      };
    };
    responses: {
      /** @description Successful catalog response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogValidation"];
        };
      };
      /** @description Revision changed or availability conflicts; reload the current catalog. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Configuration/request validation failed. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  estimateCatalogPrice: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        slug: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["CatalogEstimateInput"];
      };
    };
    responses: {
      /** @description Successful catalog response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogEstimate"];
        };
      };
      /** @description Revision changed or availability conflicts; reload the current catalog. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Configuration/request validation failed. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  previewCatalogPrice: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["CatalogEstimatePreviewInput"];
      };
    };
    responses: {
      /** @description Successful catalog response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogEstimate"];
        };
      };
      /** @description Revision changed or availability conflicts; reload the current catalog. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Configuration/request validation failed. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  listCoupons: {
    parameters: {
      query?: {
        after?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful catalog response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CouponListing"];
        };
      };
      /** @description Revision changed or availability conflicts; reload the current catalog. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Configuration/request validation failed. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  createCoupon: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["CouponSave"];
      };
    };
    responses: {
      /** @description Successful catalog response */
      201: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CouponView"];
        };
      };
      /** @description Revision changed or availability conflicts; reload the current catalog. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Configuration/request validation failed. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  saveCoupon: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["CouponSave"];
      };
    };
    responses: {
      /** @description Successful catalog response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CouponView"];
        };
      };
      /** @description Revision changed or availability conflicts; reload the current catalog. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Configuration/request validation failed. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  couponHistory: {
    parameters: {
      query?: {
        before?: number;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful catalog response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CouponHistory"];
        };
      };
      /** @description Revision changed or availability conflicts; reload the current catalog. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Configuration/request validation failed. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  checkCoupon: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        slug: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["CouponCheck"];
      };
    };
    responses: {
      /** @description Successful catalog response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogEstimate"];
        };
      };
      /** @description Revision changed or availability conflicts; reload the current catalog. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Configuration/request validation failed. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerOrders: {
    parameters: {
      query?: {
        after?: string;
        state?: string;
        search?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderListing"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  createOrder: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["OrderCreate"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderDetail"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerOrder: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderDetail"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerOrderEvents: {
    parameters: {
      query?: {
        after?: string;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderEvents"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerOrderQuotes: {
    parameters: {
      query?: {
        before?: string;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderQuotes"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerAcceptOrder: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["OrderAction"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderDetail"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerDeclineOrder: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["OrderAction"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderDetail"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerCancelOrder: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["OrderAction"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderDetail"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  adminOrders: {
    parameters: {
      query?: {
        after?: string;
        state?: string;
        search?: string;
        game?: string;
        kind?: string;
        customer?: string;
        assigned?: string;
        from?: string;
        to?: string;
        delivery?:
          | "processing"
          | "held"
          | "submitted"
          | "completed"
          | "cancelled"
          | "supplier"
          | "attention";
        /** @description Staff sort: created (default), updated, or waiting (time in the current state). The ID breaks ties, so pages stay stable. */
        sort?: "" | "created" | "updated" | "waiting";
        /** @description Sort direction: desc (default) or asc, of the value shown: on waiting, desc is the longest wait first. On waiting, closed records follow every open one in both directions. The after cursor belongs to the sort and direction it came from. */
        dir?: "" | "asc" | "desc";
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderListing"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  adminOrder: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderDetail"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  adminOrderEvents: {
    parameters: {
      query?: {
        after?: string;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderEvents"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  adminOrderQuotes: {
    parameters: {
      query?: {
        before?: string;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderQuotes"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  adminClarifyOrder: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["OrderAction"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderDetail"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  adminRejectOrder: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["OrderAction"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderDetail"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  adminCancelOrder: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["OrderAction"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderDetail"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  issueOrderQuote: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["OrderQuoteInput"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderDetail"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  reviseOrder: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["OrderRevision"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderDetail"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  validateOrderRevision: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["CatalogValidationInput"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogValidation"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  prepareReorder: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderReorder"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  listFavorites: {
    parameters: {
      query?: {
        after?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Favorites"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  saveFavorite: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["FavoriteInput"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Favorite"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  removeFavorite: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerConversations: {
    parameters: {
      query?: {
        /** @description Opaque audience-specific updated-time/reference boundary from next. Legacy owned UUID cursors remain accepted. */
        after?: string;
        state?: string;
        assigned?: string;
        order_id?: string;
        /** @description Search subject or exact full conversation/order/submission reference; never message bodies. */
        search?: string;
        /** @description Filter by conversation audience type before pagination. */
        kind?: "" | "order" | "presales" | "submission" | "fulfillment";
        /** @description Unread for the authenticated user and current portal audience only. */
        unread?: "" | "true" | "false";
      };
      header?: {
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationListing"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerCreateConversation: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ConversationCreate"];
      };
    };
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Conversation"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerConversation: {
    parameters: {
      query?: never;
      header?: {
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Conversation"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerConversationMessages: {
    parameters: {
      query?: {
        after?: string;
        before?: string;
      };
      header?: {
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationMessages"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerSendConversationMessage: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ConversationSend"];
      };
    };
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationMessage"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerReadConversation: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ConversationRead"];
      };
    };
    responses: {
      /** @description Successful private response */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerConversationStream: {
    parameters: {
      query?: {
        after?: string;
        /** @description Native EventSource/download audience selection. Must agree with any header; never an authentication credential. */
        portal?: components["schemas"]["AuthPortal"];
      };
      header?: {
        "Last-Event-ID"?: string;
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private server-sent change cursor hints. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "text/event-stream": string;
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffConversations: {
    parameters: {
      query?: {
        /** @description Opaque audience-specific updated-time/reference boundary from next. Legacy owned UUID cursors remain accepted. */
        after?: string;
        state?: string;
        assigned?: string;
        order_id?: string;
        customer?: string;
        /** @description Search subject or exact full conversation/order/submission reference; never message bodies. */
        search?: string;
        /** @description Filter by conversation audience type before pagination. */
        kind?: "" | "order" | "presales" | "submission" | "fulfillment";
        /** @description Unread for the authenticated user and current portal audience only. */
        unread?: "" | "true" | "false";
        /** @description Staff sort: updated (default) or waiting (time in the current state). On waiting, threads staff owe come first, then threads the customer owes, then resolved threads. The ID breaks ties, so pages stay stable. */
        sort?: "" | "updated" | "waiting";
        /** @description Sort direction: desc (default) or asc, of the value shown: on waiting, desc is the longest wait first. On waiting, closed records follow every open one in both directions. The after cursor belongs to the sort and direction it came from. */
        dir?: "" | "asc" | "desc";
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationListing"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffCreateConversation: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ConversationCreate"];
      };
    };
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Conversation"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffConversation: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Conversation"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffConversationMessages: {
    parameters: {
      query?: {
        after?: string;
        before?: string;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationMessages"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffSendConversationMessage: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ConversationSend"];
      };
    };
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationMessage"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffReadConversation: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ConversationRead"];
      };
    };
    responses: {
      /** @description Successful private response */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffConversationStream: {
    parameters: {
      query?: {
        after?: string;
      };
      header?: {
        "Last-Event-ID"?: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private server-sent change cursor hints. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "text/event-stream": string;
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffStateConversation: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ConversationChange"];
      };
    };
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Conversation"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffAssignConversation: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ConversationChange"];
      };
    };
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Conversation"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffLinkConversation: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ConversationChange"];
      };
    };
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Conversation"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  listActivityNotices: {
    parameters: {
      query?: {
        after?: string;
      };
      header?: {
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ActivityNotices"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  readAllActivityNotices: {
    parameters: {
      query: {
        /** @description ID of the newest notice the client has listed; notice IDs sort in creation order. */
        up_to: string;
      };
      header: {
        "X-CSRF-Token": string;
        Origin: string;
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private response */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  readActivityNotice: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private response */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  activityEmailDeliveries: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ActivityDeliveries"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  retryActivityEmail: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private response */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerCreateMediaIntent: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["MediaIntent"];
      };
    };
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaFile"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerGetMedia: {
    parameters: {
      query?: never;
      header?: {
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaFile"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerUploadMedia: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/octet-stream": string;
      };
    };
    responses: {
      /** @description Operation completed. */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerFinalizeMedia: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaFile"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerGrantMedia: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaGrant"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerDownloadMedia: {
    parameters: {
      query: {
        expires: string;
        signature: string;
        /** @description Native EventSource/download audience selection. Must agree with any header; never an authentication credential. */
        portal?: components["schemas"]["AuthPortal"];
      };
      header?: {
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private sanitized image; no-store and attachment disposition. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "image/png": string;
          "image/jpeg": string;
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerRetryMedia: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Operation completed. */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerRemoveMedia: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Operation completed. */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getStaffMediaDirectory: {
    parameters: {
      query?: {
        after?: string;
        customer?: string;
        state?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful bounded operation */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["StaffMediaPage"];
        };
      };
      /** @description Reload current revision, resolve holds or correct validation. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Reload current revision, resolve holds or correct validation. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffCreateMediaIntent: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["MediaIntent"];
      };
    };
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaFile"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffGetMedia: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaFile"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffUploadMedia: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/octet-stream": string;
      };
    };
    responses: {
      /** @description Operation completed. */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffFinalizeMedia: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaFile"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffGrantMedia: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaGrant"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffDownloadMedia: {
    parameters: {
      query: {
        expires: string;
        signature: string;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private sanitized image; no-store and attachment disposition. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "image/png": string;
          "image/jpeg": string;
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffRetryMedia: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Operation completed. */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffRemoveMedia: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Operation completed. */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerCreateVideoIntent: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["VideoIntent"];
      };
    };
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideo"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      429: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerUploadVideoChunk: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path: {
        id: string;
        n: number;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/octet-stream": string;
      };
    };
    responses: {
      /** @description Operation completed. */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      429: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerGetVideo: {
    parameters: {
      query?: never;
      header?: {
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideo"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      429: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerFinalizeVideo: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideo"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      429: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerPreviewVideo: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoGrant"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      429: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerDownloadVideo: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoGrant"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      429: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerRetryVideo: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Operation completed. */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      429: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerRemoveVideo: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Operation completed. */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      429: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerStreamVideo: {
    parameters: {
      query: {
        expires: string;
        signature: string;
        disposition: "inline" | "attachment";
        /** @description Native media-element audience selection. Must agree with any header; never an authentication credential. */
        portal?: components["schemas"]["AuthPortal"];
      };
      header?: {
        Range?: string;
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private clean video; no-store, nosniff, sandbox CSP and strong ETag. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "video/mp4": string;
          "video/quicktime": string;
        };
      };
      /** @description Requested single byte range. */
      206: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "video/mp4": string;
          "video/quicktime": string;
        };
      };
      /** @description Unchanged bytes; current access was verified. */
      304: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Range not satisfiable. */
      416: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerCookielessStreamVideo: {
    parameters: {
      query: {
        expires: string;
        signature: string;
        disposition: "inline" | "attachment";
        /** @description Session identifier bound by the signature; not a credential on its own. */
        sid: string;
      };
      header?: {
        Range?: string;
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private clean video; no-store, nosniff, sandbox CSP and strong ETag. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "video/mp4": string;
          "video/quicktime": string;
        };
      };
      /** @description Requested single byte range. */
      206: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "video/mp4": string;
          "video/quicktime": string;
        };
      };
      /** @description Unchanged bytes; current access was verified. */
      304: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Range not satisfiable. */
      416: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffCreateVideoIntent: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["VideoIntent"];
      };
    };
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideo"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      429: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffUploadVideoChunk: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
        n: number;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/octet-stream": string;
      };
    };
    responses: {
      /** @description Operation completed. */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      429: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffGetVideo: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideo"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      429: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffFinalizeVideo: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideo"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      429: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffPreviewVideo: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoGrant"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      429: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffDownloadVideo: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoGrant"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      429: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffRetryVideo: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Operation completed. */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      429: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffRemoveVideo: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Operation completed. */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      429: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffStreamVideo: {
    parameters: {
      query: {
        expires: string;
        signature: string;
        disposition: "inline" | "attachment";
      };
      header?: {
        Range?: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private clean video; no-store, nosniff, sandbox CSP and strong ETag. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "video/mp4": string;
          "video/quicktime": string;
        };
      };
      /** @description Requested single byte range. */
      206: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "video/mp4": string;
          "video/quicktime": string;
        };
      };
      /** @description Unchanged bytes; current access was verified. */
      304: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Range not satisfiable. */
      416: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Correct validation, reload current state, or retry later (media_limited/media_capacity 429, media_busy 503 with Retry-After). */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  accountFulfillmentget_id: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  accountFulfillmentpost_id_handoff: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["FulfillmentHandoff"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  accountFulfillmentget_id_secret: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentSecretView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  accountFulfillmentpost_id_secret: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["FulfillmentSecretInput"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentSecretView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Protected storage is unavailable. Nothing changed; try again. */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  accountFulfillmentpost_id_secret_revoke: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["FulfillmentSecretRevoke"];
      };
    };
    responses: {
      /** @description Live credentials revoked */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Protected storage is unavailable. Nothing changed; try again. */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  adminFulfillmentget_id: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  adminFulfillmentget: {
    parameters: {
      query?: {
        after?: string;
        /** @description Literal game name or full assigned order reference, filtered before pagination. */
        search?: string;
        state?:
          | ""
          | "active"
          | "queued"
          | "in_progress"
          | "on_hold"
          | "review"
          | "completed";
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentListing"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  adminFulfillmentpost_id_secret_reveal: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["FulfillmentEmpty"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentSecretReveal"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Protected storage is unavailable. Nothing changed; try again. */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  adminFulfillmentpost_id_start: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["FulfillmentUpdate"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  adminFulfillmentpost_id_resume: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["FulfillmentUpdate"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  adminFulfillmentpost_id_hold: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["FulfillmentUpdate"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  adminFulfillmentpost_id_progress: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["FulfillmentUpdate"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  adminFulfillmentpost_id_submit_completion: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["FulfillmentUpdate"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  adminFulfillmentpost_id_approve_completion: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["FulfillmentUpdate"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  adminFulfillmentpost_id_return_completion: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["FulfillmentUpdate"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  adminFulfillmentpost_id_estimate: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["FulfillmentUpdate"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  adminFulfillmentget_staff: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentStaff"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  adminFulfillmentpost_id_assign: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["FulfillmentAssignment"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  boosterFulfillmentget_id: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  boosterFulfillmentget: {
    parameters: {
      query?: {
        after?: string;
        /** @description Literal game name or full assigned order reference, filtered before pagination. */
        search?: string;
        state?:
          | ""
          | "active"
          | "queued"
          | "in_progress"
          | "on_hold"
          | "review"
          | "completed";
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentListing"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  boosterFulfillmentpost_id_secret_reveal: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["FulfillmentEmpty"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentSecretReveal"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Protected storage is unavailable. Nothing changed; try again. */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  boosterFulfillmentpost_id_start: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["FulfillmentUpdate"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  boosterFulfillmentpost_id_resume: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["FulfillmentUpdate"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  boosterFulfillmentpost_id_hold: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["FulfillmentUpdate"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  boosterFulfillmentpost_id_progress: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["FulfillmentUpdate"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  boosterFulfillmentpost_id_submit_completion: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["FulfillmentUpdate"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getSchedulingbooster_calendar: {
    parameters: {
      query?: {
        after?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["StaffCalendar"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  postSchedulingbooster_calendar: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["StaffCalendarProfile"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["StaffCalendarProfile"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  postSchedulingbooster_calendar_windows: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["AvailabilityInput"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AvailabilityWindow"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  postSchedulingbooster_calendar_windows_window_remove: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        window: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["FulfillmentSecretRevoke"];
      };
    };
    responses: {
      /** @description Availability removed */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getSchedulingadmin_staff_staff_calendar: {
    parameters: {
      query?: {
        after?: string;
      };
      header?: never;
      path: {
        staff: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["StaffCalendar"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  postSchedulingadmin_staff_staff_calendar: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        staff: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["StaffCalendarProfile"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["StaffCalendarProfile"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  postSchedulingadmin_staff_staff_calendar_windows: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        staff: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["AvailabilityInput"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AvailabilityWindow"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  postSchedulingadmin_staff_staff_calendar_windows_window_remove: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        staff: string;
        window: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["FulfillmentSecretRevoke"];
      };
    };
    responses: {
      /** @description Availability removed */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getSchedulingfulfillment_id_bookings: {
    parameters: {
      query?: {
        after?: string;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["BookingListing"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  postSchedulingfulfillment_id_bookings: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["BookingInput"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["BookingView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getSchedulingfulfillment_id_slots: {
    parameters: {
      query?: {
        after?: string;
        week?: number;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["BookingSlots"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  postSchedulingfulfillment_id_bookings_booking_cancel: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
        booking: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["BookingAction"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["BookingView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getSchedulingadmin_fulfillment_id_bookings: {
    parameters: {
      query?: {
        after?: string;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["BookingListing"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getSchedulingadmin_fulfillment_id_slots: {
    parameters: {
      query?: {
        after?: string;
        week?: number;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["BookingSlots"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  postSchedulingadmin_fulfillment_id_bookings_booking_cancel: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
        booking: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["BookingAction"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["BookingView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  postSchedulingadmin_fulfillment_id_bookings_booking_confirm: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
        booking: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["BookingAction"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["BookingView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  postSchedulingadmin_fulfillment_id_bookings_booking_attended: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
        booking: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["BookingAction"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["BookingView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  postSchedulingadmin_fulfillment_id_bookings_booking_no_show: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
        booking: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["BookingAction"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["BookingView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getSchedulingbooster_fulfillment_id_bookings: {
    parameters: {
      query?: {
        after?: string;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["BookingListing"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getSchedulingbooster_fulfillment_id_slots: {
    parameters: {
      query?: {
        after?: string;
        week?: number;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["BookingSlots"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  postSchedulingbooster_fulfillment_id_bookings_booking_cancel: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
        booking: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["BookingAction"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["BookingView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  postSchedulingbooster_fulfillment_id_bookings_booking_confirm: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
        booking: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["BookingAction"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["BookingView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  postSchedulingbooster_fulfillment_id_bookings_booking_attended: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
        booking: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["BookingAction"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["BookingView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  postSchedulingbooster_fulfillment_id_bookings_booking_no_show: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
        booking: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["BookingAction"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["BookingView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  openFulfillmentCoordination: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["FulfillmentSecretRevoke"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Conversation"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  changeBoosterConversationSharing: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ConversationChange"];
      };
    };
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Conversation"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  adminDeliveryForecastPreview: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": Record<string, never>;
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DeliveryForecastPreview"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  adminDeliveryForecastApply: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["DeliveryForecastApply"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  sellerSubmissionget: {
    parameters: {
      query?: {
        after?: string;
        state?:
          | "draft"
          | "submitted"
          | "needs_information"
          | "approved_pending_terms"
          | "rejected"
          | "withdrawn";
        /** @description Where the sale stands. Every sale that has not ended is in exactly one stage. */
        stage?: "draft" | "review" | "proposal" | "listed" | "sold";
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionListing"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  sellerSubmissionpost: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["SubmissionCreate"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  sellerSubmissionget_id: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  sellerSubmissionget_id_history: {
    parameters: {
      query?: {
        after?: number;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionHistory"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  sellerSubmissionpost_id_submit: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["SubmissionAction"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  sellerSubmissionpost_id_withdraw: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["SubmissionAction"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  sellerSubmissionpost_id_edit: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["SubmissionEdit"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  sellerSubmissionpost_id_media: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["SubmissionMediaInput"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  adminSubmissionget: {
    parameters: {
      query?: {
        /** @description One seller's submissions (staff customer profile). */
        customer?: string;
        after?: string;
        state?:
          | "draft"
          | "submitted"
          | "needs_information"
          | "approved_pending_terms"
          | "rejected"
          | "withdrawn";
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionListing"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  adminSubmissionget_id: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  adminSubmissionget_id_history: {
    parameters: {
      query?: {
        after?: number;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionHistory"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  adminSubmissionpost_id_clarify: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["SubmissionAction"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  adminSubmissionpost_id_reject: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["SubmissionAction"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  adminSubmissionpost_id_approve_review: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["SubmissionAction"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionView"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SubmissionProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  reviewgetApiV1OrdersIdReview: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Validated review response; public representations omit private identities and moderation notes. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderReview"];
        };
      };
      /** @description Refresh changed review or correct input. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewProblem"];
        };
      };
      /** @description Refresh changed review or correct input. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  reviewpostApiV1OrdersIdReview: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ReviewWrite"];
      };
    };
    responses: {
      /** @description Validated review response; public representations omit private identities and moderation notes. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PurchaseReview"];
        };
      };
      /** @description Refresh changed review or correct input. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewProblem"];
        };
      };
      /** @description Refresh changed review or correct input. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  reviewpostApiV1OrdersIdReviewWithdraw: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ReviewWithdraw"];
      };
    };
    responses: {
      /** @description Validated review response; public representations omit private identities and moderation notes. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PurchaseReview"];
        };
      };
      /** @description Refresh changed review or correct input. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewProblem"];
        };
      };
      /** @description Refresh changed review or correct input. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  reviewgetApiV1Reviews: {
    parameters: {
      query?: {
        after?: string;
        state?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Validated review response; public representations omit private identities and moderation notes. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewListing"];
        };
      };
      /** @description Refresh changed review or correct input. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewProblem"];
        };
      };
      /** @description Refresh changed review or correct input. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  reviewgetApiV1ReviewsId: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Validated review response; public representations omit private identities and moderation notes. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PurchaseReview"];
        };
      };
      /** @description Refresh changed review or correct input. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewProblem"];
        };
      };
      /** @description Refresh changed review or correct input. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  reviewgetApiV1ReviewsIdHistory: {
    parameters: {
      query?: {
        after?: number;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Validated review response; public representations omit private identities and moderation notes. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewHistory"];
        };
      };
      /** @description Refresh changed review or correct input. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewProblem"];
        };
      };
      /** @description Refresh changed review or correct input. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  reviewgetApiV1AdminReviews: {
    parameters: {
      query?: {
        after?: string;
        state?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Validated review response; public representations omit private identities and moderation notes. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewListing"];
        };
      };
      /** @description Refresh changed review or correct input. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewProblem"];
        };
      };
      /** @description Refresh changed review or correct input. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  reviewgetApiV1AdminReviewsId: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Validated review response; public representations omit private identities and moderation notes. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PurchaseReview"];
        };
      };
      /** @description Refresh changed review or correct input. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewProblem"];
        };
      };
      /** @description Refresh changed review or correct input. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  reviewgetApiV1AdminReviewsIdHistory: {
    parameters: {
      query?: {
        after?: number;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Validated review response; public representations omit private identities and moderation notes. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewHistory"];
        };
      };
      /** @description Refresh changed review or correct input. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewProblem"];
        };
      };
      /** @description Refresh changed review or correct input. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  reviewpostApiV1AdminReviewsIdPublish: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ReviewAction"];
      };
    };
    responses: {
      /** @description Validated review response; public representations omit private identities and moderation notes. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PurchaseReview"];
        };
      };
      /** @description Refresh changed review or correct input. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewProblem"];
        };
      };
      /** @description Refresh changed review or correct input. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  reviewpostApiV1AdminReviewsIdHide: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ReviewAction"];
      };
    };
    responses: {
      /** @description Validated review response; public representations omit private identities and moderation notes. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PurchaseReview"];
        };
      };
      /** @description Refresh changed review or correct input. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewProblem"];
        };
      };
      /** @description Refresh changed review or correct input. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  reviewpostApiV1AdminReviewsIdReject: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ReviewAction"];
      };
    };
    responses: {
      /** @description Validated review response; public representations omit private identities and moderation notes. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PurchaseReview"];
        };
      };
      /** @description Refresh changed review or correct input. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewProblem"];
        };
      };
      /** @description Refresh changed review or correct input. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  reviewpostApiV1AdminReviewsIdRespond: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ReviewAction"];
      };
    };
    responses: {
      /** @description Validated review response; public representations omit private identities and moderation notes. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PurchaseReview"];
        };
      };
      /** @description Refresh changed review or correct input. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewProblem"];
        };
      };
      /** @description Refresh changed review or correct input. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  reviewgetApiV1ReviewsGamesSlug: {
    parameters: {
      query?: {
        service?: string;
        package?: string;
        rating?: "5" | "4" | "3" | "1-2";
        after?: string;
      };
      header?: never;
      path: {
        slug: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Validated review response; public representations omit private identities and moderation notes. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewFeed"];
        };
      };
      /** @description Refresh changed review or correct input. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewProblem"];
        };
      };
      /** @description Refresh changed review or correct input. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getAdminOperations: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Narrow authenticated operational result; job payloads and secrets are excluded */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OperationalOverview"];
        };
      };
      /** @description Refresh observed state or correct the request */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OperationalProblem"];
        };
      };
      /** @description Refresh observed state or correct the request */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OperationalProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  listAdminJobs: {
    parameters: {
      query?: {
        state?: string;
        kind?: string;
        after?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Narrow authenticated operational result; job payloads and secrets are excluded */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OperationalJobs"];
        };
      };
      /** @description Refresh observed state or correct the request */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OperationalProblem"];
        };
      };
      /** @description Refresh observed state or correct the request */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OperationalProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  retryAdminJob: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["OperationalJobRetry"];
      };
    };
    responses: {
      /** @description Narrow authenticated operational result; job payloads and secrets are excluded */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OperationalJob"];
        };
      };
      /** @description Refresh observed state or correct the request */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OperationalProblem"];
        };
      };
      /** @description Refresh observed state or correct the request */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OperationalProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  listAvailabilitySubscriptions: {
    parameters: {
      query?: {
        after?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Current consent result without recipient address or token disclosure */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AvailabilityListing"];
        };
      };
      /** @description Invalid input or stale consent/offering; reload before retrying */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AvailabilityProblem"];
        };
      };
      /** @description Invalid input or stale consent/offering; reload before retrying */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AvailabilityProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  subscribeAvailability: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["AvailabilitySubscribe"];
      };
    };
    responses: {
      /** @description Current consent result without recipient address or token disclosure */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AvailabilitySubscription"];
        };
      };
      /** @description Invalid input or stale consent/offering; reload before retrying */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AvailabilityProblem"];
        };
      };
      /** @description Invalid input or stale consent/offering; reload before retrying */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AvailabilityProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  changeAvailabilitySubscription: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["AvailabilityChange"];
      };
    };
    responses: {
      /** @description Current consent result without recipient address or token disclosure */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AvailabilitySubscription"];
        };
      };
      /** @description Invalid input or stale consent/offering; reload before retrying */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AvailabilityProblem"];
        };
      };
      /** @description Invalid input or stale consent/offering; reload before retrying */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AvailabilityProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  inspectAvailabilityLink: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["AvailabilityLink"];
      };
    };
    responses: {
      /** @description Current consent result without recipient address or token disclosure */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AvailabilityLinkView"];
        };
      };
      /** @description Invalid input or stale consent/offering; reload before retrying */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AvailabilityProblem"];
        };
      };
      /** @description Invalid input or stale consent/offering; reload before retrying */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AvailabilityProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  confirmAvailabilityUnsubscribe: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["AvailabilityLink"];
      };
    };
    responses: {
      /** @description Current consent result without recipient address or token disclosure */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AvailabilityLinkView"];
        };
      };
      /** @description Invalid input or stale consent/offering; reload before retrying */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AvailabilityProblem"];
        };
      };
      /** @description Invalid input or stale consent/offering; reload before retrying */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AvailabilityProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  previewOperationalReport: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ReportQuery"];
      };
    };
    responses: {
      /** @description Bounded operational or financial report with explicit date/recognition basis; no private provider secrets, cross-currency totals or inferred exchange rates. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OperationalReport"];
        };
      };
      /** @description Refresh changed preview or correct bounded query/reason */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReportProblem"];
        };
      };
      /** @description Refresh changed preview or correct bounded query/reason */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReportProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  exportOperationalReport: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ReportExportInput"];
      };
    };
    responses: {
      /** @description Bounded operational or financial report with explicit date/recognition basis; no private provider secrets, cross-currency totals or inferred exchange rates. */
      200: {
        headers: {
          /** @description Fixed report attachment filename */
          "Content-Disposition"?: string;
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReportExport"];
        };
      };
      /** @description Refresh changed preview or correct bounded query/reason */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReportProblem"];
        };
      };
      /** @description Refresh changed preview or correct bounded query/reason */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReportProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerPaymentHistory: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentHistory"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  adminPaymentHistory: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentHistory"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  startCheckout: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["PaymentStartInput"];
      };
    };
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentAttempt"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  financeQueue: {
    parameters: {
      query?: {
        after?: string;
        filter?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FinanceQueue"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  paymentSettings: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentSettings"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  updatePaymentPolicy: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["PaymentPolicyInput"];
      };
    };
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentSettings"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  requestPaymentReconciliation: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["PaymentReconcileInput"];
      };
    };
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentReconcileResult"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  receivePaymentSignal: {
    parameters: {
      query?: never;
      header: {
        "X-Nowpayments-Sig": string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": {
          [key: string]: unknown;
        };
      };
    };
    responses: {
      /** @description Verified callback and reconciliation job persisted atomically */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Invalid signature or payload */
      400: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Inbox unavailable; callback must be retried */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  getApiV1OrdersIdCases: {
    parameters: {
      query?: {
        after?: string;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ServiceCaseHistory"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  postApiV1OrdersIdCases: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ServiceCaseInput"];
      };
    };
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ServiceCase"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getApiV1CasesId: {
    parameters: {
      query?: {
        after?: string;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ServiceCaseDetail"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  postApiV1CasesIdAction: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
        action: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ServiceCaseChange"];
      };
    };
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ServiceCase"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getApiV1OrdersIdRefunds: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["RefundHistory"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getApiV1AdminOrdersIdCases: {
    parameters: {
      query?: {
        after?: string;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ServiceCaseHistory"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  postApiV1AdminOrdersIdCases: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ServiceCaseInput"];
      };
    };
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ServiceCase"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getApiV1AdminCasesId: {
    parameters: {
      query?: {
        after?: string;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ServiceCaseDetail"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  postApiV1AdminCasesIdAction: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
        action: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ServiceCaseChange"];
      };
    };
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ServiceCase"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getApiV1AdminOrdersIdRefunds: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["RefundHistory"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getApiV1AdminCases: {
    parameters: {
      query?: {
        after?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ServiceCaseQueue"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  postApiV1AdminCasesIdRefunds: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["RefundProposal"];
      };
    };
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["RefundTransfer"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  postApiV1AdminRefundsIdApprove: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["RefundChange"];
      };
    };
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["RefundTransfer"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  postApiV1AdminRefundsIdCancel: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["RefundChange"];
      };
    };
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["RefundTransfer"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  postApiV1AdminFinanceOutgoingReconcile: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["PaymentReconcileInput"];
      };
    };
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FinanceQueued"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getOutgoingExceptions: {
    parameters: {
      query?: {
        after?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OutgoingQueue"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getResaleApiV1Accounts: {
    parameters: {
      query?: {
        after?: string;
        slug?: string;
        region?: string;
        rank?: string;
        search?: string;
        /** @description Exact catalog currency. Required for a maximum price or price sorting; no currency conversion is applied. */
        currency?: string;
        /** @description Inclusive maximum listing price in exact minor units of currency. Requires currency. */
        max_minor?: string;
        /** @description Stable public ordering with an opaque filter-bound cursor. Omission preserves legacy ID ordering. */
        sort?: "newest" | "price_asc" | "price_desc";
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AccountListings"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  getResaleApiV1AccountsId: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AccountListing"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  postResaleApiV1AccountsIdReserve: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["AccountReserve"];
      };
    };
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderDetail"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  getResaleApiV1SubmissionsIdOffers: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SellerOffers"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  getResaleApiV1SubmissionsIdPayouts: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["RefundHistory"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  postResaleApiV1SellerOffersIdAction: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
        action: "accept" | "decline";
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["SellerOfferChange"];
      };
    };
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SellerOffer"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  getResaleApiV1AccountOrdersIdDelivery: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AccountDelivery"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  postResaleApiV1AccountOrdersIdDeliveryAction: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
        action: "acknowledge";
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["AccountDeliveryChange"];
      };
    };
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AccountDelivery"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  getResaleApiV1AdminSubmissionsIdOffers: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SellerOffers"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  postResaleApiV1AdminSubmissionsIdOffers: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["SellerOfferInput"];
      };
    };
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SellerOffer"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  getResaleApiV1AdminSubmissionsIdPayouts: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["RefundHistory"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  postResaleApiV1AdminSellerOffersIdAction: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
        action: "withdraw";
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["SellerOfferChange"];
      };
    };
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SellerOffer"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  getResaleApiV1AdminAccountOrdersIdDelivery: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AccountDelivery"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  postResaleApiV1AdminAccountOrdersIdDeliveryAction: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
        action: "deliver" | "takeover";
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["AccountDeliveryChange"];
      };
    };
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AccountDelivery"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  getResaleApiV1SellerOffersIdSecret: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AccountSecret"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  postResaleApiV1SellerOffersIdSecret: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["AccountSecretInput"];
      };
    };
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AccountSecret"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  postResaleApiV1AdminSellerOffersIdSecretReveal: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["FulfillmentEmpty"];
      };
    };
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AccountSecretReveal"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  postResaleApiV1AdminAccountOrdersIdSecret: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["AccountSecretInput"];
      };
    };
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AccountSecret"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  postResaleApiV1AccountOrdersIdSecretReveal: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["FulfillmentEmpty"];
      };
    };
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AccountSecretReveal"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  postResaleApiV1AdminSellerOffersIdListing: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["FulfillmentEmpty"];
      };
    };
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AccountInventoryItem"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  getResaleApiV1AdminAccountListings: {
    parameters: {
      query?: {
        after?: string;
        state?: string;
        ownership?: "playora" | "seller";
        origin?: "playora" | "buy_first" | "consignment";
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AccountInventory"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  postResaleApiV1AdminAccountListings: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["PlayoraListingInput"];
      };
    };
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AccountInventoryItem"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  getResaleApiV1AdminAccountListingsId: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AccountInventoryItem"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  postResaleApiV1AdminAccountListingsIdAction: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
        action: "save" | "publish" | "withdraw";
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["AccountListingInput"];
      };
    };
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AccountInventoryItem"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  postResaleApiV1AdminPayoutsIdApprove: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["RefundChange"];
      };
    };
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["RefundTransfer"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  getResaleApiV1AdminFinancePayouts: {
    parameters: {
      query?: {
        after?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SellerPayoutQueue"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  getPublishedVideo: {
    parameters: {
      query?: never;
      header?: {
        Range?: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Verified clean video; public, no-cache with a strong ETag, nosniff and sandbox CSP. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "video/mp4": string;
        };
      };
      /** @description Requested single byte range. */
      206: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "video/mp4": string;
        };
      };
      /** @description Unchanged bytes; current publication was verified. */
      304: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Video is missing, not ready or not currently published. */
      404: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Range not satisfiable. */
      416: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Streaming capacity busy; retry after Retry-After. */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["MediaVideoProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  publicReviewedAccountImage: {
    parameters: {
      query: {
        release: string;
      };
      header?: never;
      path: {
        id: string;
        slot: number;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Verified sanitized image */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "image/png": string;
        };
      };
      /** @description Unavailable or not approved for public use */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  getResaleApiV1SubmissionsIdOffersHistory: {
    parameters: {
      query?: {
        after?: number;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SellerOfferHistory"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  getResaleApiV1AdminSubmissionsIdOffersHistory: {
    parameters: {
      query?: {
        after?: number;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SellerOfferHistory"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  getPublishedSiteContent: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        kind: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful bounded operation */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SiteContent"];
        };
      };
      /** @description Reload current revision, resolve holds or correct validation. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ContentProblem"];
        };
      };
      /** @description Reload current revision, resolve holds or correct validation. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ContentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getSiteDraft: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        kind: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful bounded operation */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SiteContent"];
        };
      };
      /** @description Reload current revision, resolve holds or correct validation. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ContentProblem"];
        };
      };
      /** @description Reload current revision, resolve holds or correct validation. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ContentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  saveOrPublishSiteContent: {
    parameters: {
      query?: never;
      header: {
        Origin: string;
        "X-CSRF-Token": string;
      };
      path: {
        kind: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["SiteContentInput"];
      };
    };
    responses: {
      /** @description Successful bounded operation */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SiteContent"];
        };
      };
      /** @description Reload current revision, resolve holds or correct validation. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ContentProblem"];
        };
      };
      /** @description Reload current revision, resolve holds or correct validation. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ContentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getSitePublicationHistory: {
    parameters: {
      query?: {
        after?: string;
      };
      header?: never;
      path: {
        kind: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful bounded operation */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SiteHistory"];
        };
      };
      /** @description Reload current revision, resolve holds or correct validation. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ContentProblem"];
        };
      };
      /** @description Reload current revision, resolve holds or correct validation. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ContentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getOwnPrivacyRequests: {
    parameters: {
      query?: {
        after?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful bounded operation */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PrivacyRequests"];
        };
      };
      /** @description Reload current revision, resolve holds or correct validation. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PrivacyProblem"];
        };
      };
      /** @description Reload current revision, resolve holds or correct validation. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PrivacyProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  requestOwnPrivacyErasure: {
    parameters: {
      query?: never;
      header: {
        Origin: string;
        "X-CSRF-Token": string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["PrivacyRequestInput"];
      };
    };
    responses: {
      /** @description Successful bounded operation */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PrivacyRequest"];
        };
      };
      /** @description Reload current revision, resolve holds or correct validation. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PrivacyProblem"];
        };
      };
      /** @description Reload current revision, resolve holds or correct validation. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PrivacyProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  changeOwnPrivacyRequest: {
    parameters: {
      query?: never;
      header: {
        Origin: string;
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["PrivacyChange"];
      };
    };
    responses: {
      /** @description Successful bounded operation */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PrivacyRequest"];
        };
      };
      /** @description Reload current revision, resolve holds or correct validation. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PrivacyProblem"];
        };
      };
      /** @description Reload current revision, resolve holds or correct validation. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PrivacyProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getOwnerReviewedPrivacyRequests: {
    parameters: {
      query?: {
        after?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful bounded operation */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PrivacyRequests"];
        };
      };
      /** @description Reload current revision, resolve holds or correct validation. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PrivacyProblem"];
        };
      };
      /** @description Reload current revision, resolve holds or correct validation. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PrivacyProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  changeOwnerReviewedPrivacyRequest: {
    parameters: {
      query?: never;
      header: {
        Origin: string;
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["PrivacyChange"];
      };
    };
    responses: {
      /** @description Successful bounded operation */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PrivacyRequest"];
        };
      };
      /** @description Reload current revision, resolve holds or correct validation. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PrivacyProblem"];
        };
      };
      /** @description Reload current revision, resolve holds or correct validation. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PrivacyProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  exportOwnPersonalData: {
    parameters: {
      query?: never;
      header: {
        Origin: string;
        "X-CSRF-Token": string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["PrivacyExportInput"];
      };
    };
    responses: {
      /** @description Successful bounded operation */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PrivacyExport"];
        };
      };
      /** @description Reload current revision, resolve holds or correct validation. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PrivacyProblem"];
        };
      };
      /** @description Reload current revision, resolve holds or correct validation. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PrivacyProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getStaffAvailabilityConsent: {
    parameters: {
      query?: {
        after?: string;
        customer?: string;
        state?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful bounded operation */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["StaffAvailabilityPage"];
        };
      };
      /** @description Reload current revision, resolve holds or correct validation. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AvailabilityProblem"];
        };
      };
      /** @description Reload current revision, resolve holds or correct validation. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AvailabilityProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  suppressAvailabilityDelivery: {
    parameters: {
      query?: never;
      header: {
        Origin: string;
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["StaffSuppressAlert"];
      };
    };
    responses: {
      /** @description Successful bounded operation */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Reload current revision, resolve holds or correct validation. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AvailabilityProblem"];
        };
      };
      /** @description Reload current revision, resolve holds or correct validation. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AvailabilityProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getStaffUserSessions: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful bounded operation */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SessionList"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  revokeStaffUserSessions: {
    parameters: {
      query?: never;
      header: {
        Origin: string;
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful bounded operation */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getPublishedContentVersion: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        kind: string;
        label: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful bounded operation */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SiteContent"];
        };
      };
      /** @description Reload current revision, resolve holds or correct validation. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ContentProblem"];
        };
      };
      /** @description Reload current revision, resolve holds or correct validation. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ContentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  customerAccountOverview: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AccountOverview"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  portalGetAuthSession: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        portal: components["schemas"]["AuthPortal"];
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AuthSession"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  portalRequestEmailCode: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        portal: components["schemas"]["AuthPortal"];
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["EmailRequest"];
      };
    };
    responses: {
      /** @description Successful response */
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["EmailChallenge"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  portalVerifyEmailCode: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        portal: components["schemas"]["AuthPortal"];
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["EmailVerification"];
      };
    };
    responses: {
      /** @description Successful response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["VerificationResult"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  portalStartGoogle: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        portal: components["schemas"]["AuthPortal"];
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["GoogleRequest"];
      };
    };
    responses: {
      /** @description Successful response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["GoogleLocation"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  portalFinishGoogle: {
    parameters: {
      query: {
        state: string;
        code: string;
      };
      header?: never;
      path: {
        portal: components["schemas"]["AuthPortal"];
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful response */
      303: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  portalLogout: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        portal: components["schemas"]["AuthPortal"];
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful response */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  portalDisableMFA: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        portal: components["schemas"]["AuthPortal"];
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful response */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  portalRevokeSessions: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        portal: components["schemas"]["AuthPortal"];
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["RevokeSessions"];
      };
    };
    responses: {
      /** @description Successful response */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  portalEnrollMFA: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        portal: components["schemas"]["AuthPortal"];
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Enrollment"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  portalVerifyMFA: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        portal: components["schemas"]["AuthPortal"];
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["MFAVerification"];
      };
    };
    responses: {
      /** @description Successful response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["RecoveryCodes"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  portalRegenerateRecoveryCodes: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        portal: components["schemas"]["AuthPortal"];
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["RecoveryCodes"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getGameDiscovery: {
    parameters: {
      query?: {
        /** @description Omit legacy activity aggregates when reading only current highlights. */
        metrics?: "off";
      };
      header?: never;
      path: {
        slug: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Bounded public evidence; no private identities. Responses are not cached. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogDiscoveryView"];
        };
      };
      /** @description Revision changed or availability conflicts; reload the current catalog. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Configuration/request validation failed. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Public query rate limit; respect Retry-After. */
      429: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getPlatformFigures: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Dated snapshot of public catalog availability. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PublicFigures"];
        };
      };
      /** @description Game unavailable. */
      404: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Public query rate limit; respect Retry-After. */
      429: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getGameFigures: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        slug: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Dated snapshot of public catalog availability. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PublicFigures"];
        };
      };
      /** @description Game unavailable. */
      404: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Public query rate limit; respect Retry-After. */
      429: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getPublicMetrics: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Bounded public evidence; no private identities. Responses are not cached. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PublicMetrics"];
        };
      };
      /** @description Revision changed or availability conflicts; reload the current catalog. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Configuration/request validation failed. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CatalogProblem"];
        };
      };
      /** @description Public query rate limit; respect Retry-After. */
      429: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  publicReviewShowcase: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Validated review response; public representations omit private identities and moderation notes. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewShowcase"];
        };
      };
      /** @description Refresh changed review or correct input. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewProblem"];
        };
      };
      /** @description Refresh changed review or correct input. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReviewProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  recoverCustomerOrder: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        key: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": {
            /** @description Owned order ID, or empty when no request has been saved. */
            order_id: string;
          };
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getBoosterSessionAgenda: {
    parameters: {
      query?: {
        after?: string;
        state?: "" | "proposed" | "confirmed";
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["BoosterAgenda"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getBoosterFulfillmentReadiness: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentReadiness"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getAdminFulfillmentReadiness: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentReadiness"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  publishBoosterAvailabilitySeries: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["AvailabilitySeriesInput"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AvailabilitySeriesResult"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  publishAdminAvailabilitySeries: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        staff: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["AvailabilitySeriesInput"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AvailabilitySeriesResult"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  previewOrderQuote: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["OrderQuoteInput"];
      };
    };
    responses: {
      /** @description Successful private order response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderQuotePreview"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Reload changed state or correct validation issues. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OrderProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getResaleMarketFilters: {
    parameters: {
      query?: {
        slug?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AccountMarketFilters"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  getResaleMarketGames: {
    parameters: {
      query?: {
        after?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AccountMarketGames"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  getCustomerRefundsEvidenceHistory: {
    parameters: {
      query?: {
        after?: number;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["TransferHistory"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getCustomerPayoutsEvidenceHistory: {
    parameters: {
      query?: {
        after?: number;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["TransferHistory"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getAdminRefundsEvidenceHistory: {
    parameters: {
      query?: {
        after?: number;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["TransferHistory"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getAdminPayoutsEvidenceHistory: {
    parameters: {
      query?: {
        after?: number;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["TransferHistory"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  inspectFinanceReconciliation: {
    parameters: {
      query: {
        direction: "incoming" | "outgoing";
        payment_id: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ReconciliationReview"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getShopApiV1AdminShopProducts: {
    parameters: {
      query?: {
        after?: string;
        q?: string;
        game?: string;
        state?: string;
        availability?: "available" | "unavailable";
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Bounded product projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProducts"];
        };
      };
      /** @description Authorization, validation, concurrency or unavailable rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  postShopApiV1AdminShopProducts: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ShopCreate"];
      };
    };
    responses: {
      /** @description Bounded product projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProductDraft"];
        };
      };
      /** @description Authorization, validation, concurrency or unavailable rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  getShopApiV1AdminShopProductsId: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Bounded product projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProductDraft"];
        };
      };
      /** @description Authorization, validation, concurrency or unavailable rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  postShopApiV1AdminShopProductsIdDraft: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ShopSave"];
      };
    };
    responses: {
      /** @description Bounded product projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProductDraft"];
        };
      };
      /** @description Authorization, validation, concurrency or unavailable rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  getShopApiV1AdminShopProductsIdPreview: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Bounded product projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopPreview"];
        };
      };
      /** @description Authorization, validation, concurrency or unavailable rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  getShopApiV1AdminShopProductsIdReleases: {
    parameters: {
      query?: {
        after?: string;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Bounded product projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopReleaseHistory"];
        };
      };
      /** @description Authorization, validation, concurrency or unavailable rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  postShopApiV1AdminShopProductsIdPublish: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ShopChange"];
      };
    };
    responses: {
      /** @description Bounded product projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProductDraft"];
        };
      };
      /** @description Authorization, validation, concurrency or unavailable rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  postShopApiV1AdminShopProductsIdPause: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ShopChange"];
      };
    };
    responses: {
      /** @description Bounded product projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProductDraft"];
        };
      };
      /** @description Authorization, validation, concurrency or unavailable rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  postShopApiV1AdminShopProductsIdResume: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ShopChange"];
      };
    };
    responses: {
      /** @description Bounded product projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProductDraft"];
        };
      };
      /** @description Authorization, validation, concurrency or unavailable rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  postShopApiV1AdminShopProductsIdArchive: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ShopChange"];
      };
    };
    responses: {
      /** @description Bounded product projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProductDraft"];
        };
      };
      /** @description Authorization, validation, concurrency or unavailable rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  postShopApiV1AdminShopProductsIdRestore: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ShopChange"];
      };
    };
    responses: {
      /** @description Bounded product projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProductDraft"];
        };
      };
      /** @description Authorization, validation, concurrency or unavailable rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  postShopApiV1AdminShopProductsIdStock: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ShopStockChange"];
      };
    };
    responses: {
      /** @description Bounded product projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProductDraft"];
        };
      };
      /** @description Authorization, validation, concurrency or unavailable rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  getShopApiV1GamesSlugShop: {
    parameters: {
      query?: {
        after?: string;
        q?: string;
        region?: string;
        category?: string;
        method?: "" | "manual" | "id" | "account" | "code";
        /** @description Diamonds first, Global before other regions, quantities ascending by default. Explicit price modes order by the displayed minimum purchase, grouping currencies (USD first) without conversion. */
        sort?:
          "" | "diamonds_asc" | "diamonds_desc" | "price_asc" | "price_desc";
      };
      header?: never;
      path: {
        slug: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Current scoped shop state */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopPublicPage"];
        };
      };
      /** @description Validation, authorization, revision or availability failure */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  getShopApiV1GamesSlugShopId: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        slug: string;
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Current scoped shop state */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopPublicProduct"];
        };
      };
      /** @description Validation, authorization, revision or availability failure */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  postShopApiV1GamesSlugShopIdReserve: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        slug: string;
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ShopReserve"];
      };
    };
    responses: {
      /** @description Current scoped shop state */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopDelivery"];
        };
      };
      /** @description Validation, authorization, revision or availability failure */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  getShopApiV1OrdersIdShop: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Current scoped shop state */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopDelivery"];
        };
      };
      /** @description Validation, authorization, revision or availability failure */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  postShopApiV1OrdersIdShopRecipient: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ShopRecipientAccess"];
      };
    };
    responses: {
      /** @description Current scoped shop state */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopRecipient"];
        };
      };
      /** @description Validation, authorization, revision or availability failure */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  getShopApiV1AdminOrdersIdShop: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Current scoped shop state */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopDelivery"];
        };
      };
      /** @description Validation, authorization, revision or availability failure */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  postShopApiV1AdminOrdersIdShopRecipient: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ShopRecipientAccess"];
      };
    };
    responses: {
      /** @description Current scoped shop state */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopRecipient"];
        };
      };
      /** @description Validation, authorization, revision or availability failure */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  postShopApiV1AdminOrdersIdShopAction: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
        action: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ShopDeliveryChange"];
      };
    };
    responses: {
      /** @description Current scoped shop state */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopDelivery"];
        };
      };
      /** @description Validation, authorization, revision or availability failure */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  getArticleApiV1AdminNews: {
    parameters: {
      query?: {
        after?: string;
        q?: string;
        game?: string;
        state?: string;
        kind?: string;
        author?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Bounded editorial projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Articles"];
        };
      };
      /** @description Authorization, validation, unavailable or revision conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ArticleProblem"];
        };
      };
    };
  };
  postArticleApiV1AdminNews: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ArticleCreate"];
      };
    };
    responses: {
      /** @description Bounded editorial projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ArticleDraft"];
        };
      };
      /** @description Authorization, validation, unavailable or revision conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ArticleProblem"];
        };
      };
    };
  };
  getArticleApiV1AdminNewsId: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Bounded editorial projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ArticleDraft"];
        };
      };
      /** @description Authorization, validation, unavailable or revision conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ArticleProblem"];
        };
      };
    };
  };
  postArticleApiV1AdminNewsIdDraft: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ArticleSave"];
      };
    };
    responses: {
      /** @description Bounded editorial projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ArticleDraft"];
        };
      };
      /** @description Authorization, validation, unavailable or revision conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ArticleProblem"];
        };
      };
    };
  };
  getArticleApiV1AdminNewsIdPreview: {
    parameters: {
      query?: {
        revision?: string;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Bounded editorial projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ArticlePreview"];
        };
      };
      /** @description Authorization, validation, unavailable or revision conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ArticleProblem"];
        };
      };
    };
  };
  getArticleApiV1AdminNewsIdHistory: {
    parameters: {
      query?: {
        before?: string;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Bounded editorial projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ArticleHistory"];
        };
      };
      /** @description Authorization, validation, unavailable or revision conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ArticleProblem"];
        };
      };
    };
  };
  postArticleApiV1AdminNewsIdPublish: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ArticleChange"];
      };
    };
    responses: {
      /** @description Bounded editorial projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ArticleDraft"];
        };
      };
      /** @description Authorization, validation, unavailable or revision conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ArticleProblem"];
        };
      };
    };
  };
  postArticleApiV1AdminNewsIdSchedule: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ArticleChange"];
      };
    };
    responses: {
      /** @description Bounded editorial projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ArticleDraft"];
        };
      };
      /** @description Authorization, validation, unavailable or revision conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ArticleProblem"];
        };
      };
    };
  };
  postArticleApiV1AdminNewsIdUnschedule: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ArticleChange"];
      };
    };
    responses: {
      /** @description Bounded editorial projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ArticleDraft"];
        };
      };
      /** @description Authorization, validation, unavailable or revision conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ArticleProblem"];
        };
      };
    };
  };
  postArticleApiV1AdminNewsIdUnpublish: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ArticleChange"];
      };
    };
    responses: {
      /** @description Bounded editorial projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ArticleDraft"];
        };
      };
      /** @description Authorization, validation, unavailable or revision conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ArticleProblem"];
        };
      };
    };
  };
  postArticleApiV1AdminNewsIdArchive: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ArticleChange"];
      };
    };
    responses: {
      /** @description Bounded editorial projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ArticleDraft"];
        };
      };
      /** @description Authorization, validation, unavailable or revision conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ArticleProblem"];
        };
      };
    };
  };
  postArticleApiV1AdminNewsIdRestore: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ArticleChange"];
      };
    };
    responses: {
      /** @description Bounded editorial projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ArticleDraft"];
        };
      };
      /** @description Authorization, validation, unavailable or revision conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ArticleProblem"];
        };
      };
    };
  };
  getArticleApiV1GamesSlugNews: {
    parameters: {
      query?: {
        after?: string;
        q?: string;
        kind?: string;
      };
      header?: never;
      path: {
        slug: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Bounded editorial projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ArticlePublicPage"];
        };
      };
      /** @description Authorization, validation, unavailable or revision conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ArticleProblem"];
        };
      };
    };
  };
  getArticleApiV1GamesSlugNewsArticle: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        slug: string;
        article: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Bounded editorial projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ArticlePublic"];
        };
      };
      /** @description Authorization, validation, unavailable or revision conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ArticleProblem"];
        };
      };
    };
  };
  getWantedAccountApiV1AdminWantedAccounts: {
    parameters: {
      query: {
        game: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Wanted-account projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WantedAccountList"];
        };
      };
      /** @description Authorization, recent verification, validation, unavailable or version conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WantedAccountProblem"];
        };
      };
    };
  };
  postWantedAccountApiV1AdminWantedAccounts: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["WantedAccountCreate"];
      };
    };
    responses: {
      /** @description Wanted-account projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WantedAccount"];
        };
      };
      /** @description Authorization, recent verification, validation, unavailable or version conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WantedAccountProblem"];
        };
      };
    };
  };
  postWantedAccountApiV1AdminWantedAccountsId: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["WantedAccountUpdate"];
      };
    };
    responses: {
      /** @description Wanted-account projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WantedAccount"];
        };
      };
      /** @description Authorization, recent verification, validation, unavailable or version conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WantedAccountProblem"];
        };
      };
    };
  };
  postWantedAccountApiV1AdminWantedAccountsIdMove: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["WantedAccountMove"];
      };
    };
    responses: {
      /** @description Wanted-account projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WantedAccountList"];
        };
      };
      /** @description Authorization, recent verification, validation, unavailable or version conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WantedAccountProblem"];
        };
      };
    };
  };
  postWantedAccountApiV1AdminWantedAccountsIdDelete: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["WantedAccountVersion"];
      };
    };
    responses: {
      /** @description Wanted-account projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WantedAccountDeleted"];
        };
      };
      /** @description Authorization, recent verification, validation, unavailable or version conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WantedAccountProblem"];
        };
      };
    };
  };
  getWantedAccountApiV1GamesSlugWantedAccounts: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        slug: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Plain-text public projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WantedAccountPublicList"];
        };
      };
      /** @description Authorization, recent verification, validation, unavailable or version conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WantedAccountProblem"];
        };
      };
    };
  };
  getArticleSitemap: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        slug: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Bounded editorial projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ArticleSitemap"];
        };
      };
      /** @description Authorization, validation, unavailable or revision conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ArticleProblem"];
        };
      };
    };
  };
  listAdminJobAttempts: {
    parameters: {
      query?: {
        after?: string;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Narrow authenticated operational result; job payloads and secrets are excluded */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OperationalJobAttempts"];
        };
      };
      /** @description Refresh observed state or correct the request */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OperationalProblem"];
        };
      };
      /** @description Refresh observed state or correct the request */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["OperationalProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  uploadEditorialArtwork: {
    parameters: {
      query: {
        purpose: "game" | "cover" | "product" | "inline" | "account";
        focus_x: number;
        focus_y: number;
      };
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "image/jpeg": string;
        "image/png": string;
        "image/webp": string;
      };
    };
    responses: {
      /** @description Checked responsive derivatives. Does not save or publish any catalog/article/product. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Artwork"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ArtworkProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ArtworkProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getPublishedArtwork: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
        variant:
          "wide" | "wide-small" | "mobile" | "mobile-small" | "card" | "thumb";
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Checked image pixels; private cache revalidation required. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "image/jpeg": string;
          "image/png": string;
        };
      };
      /** @description Unchanged pixels; current access was verified. */
      304: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Image is missing, not ready or not currently published. */
      404: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  previewEditorialArtwork: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
        variant:
          "wide" | "wide-small" | "mobile" | "mobile-small" | "card" | "thumb";
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Checked image pixels; private cache revalidation required. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "image/jpeg": string;
          "image/png": string;
        };
      };
      /** @description Unchanged pixels; current access was verified. */
      304: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Image is missing, not ready or not currently published. */
      404: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  inviteStaff: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["StaffInvitation"];
      };
    };
    responses: {
      /** @description Independent staff identity provisioned */
      201: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["User"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  accountAgreementDefaults: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Approved wording; transaction facts must be supplied separately */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AccountAgreementDefaults"];
        };
      };
      /** @description Sign in required */
      401: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Staff permission required */
      403: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  getSellerSellingProgress: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SellingProgress"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  getAdminSellingProgress: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Validated account commerce projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SellingProgress"];
        };
      };
      /** @description Authorization, stale revision, inventory or financial evidence rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  memberChatFormRead: {
    parameters: {
      query?: never;
      header?: {
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path: {
        id: string;
        form: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ChatForm"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  memberChatFormLegacy: {
    parameters: {
      query?: never;
      header?: {
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ChatFormLegacy"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  memberChatFormReveal: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path: {
        id: string;
        form: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["EmptyCommand"];
      };
    };
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ChatFormSecret"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Protected storage is unavailable. Nothing changed; try again. */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  memberChatFormReply: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
        /** @description Select this endpoint’s portal; defaults to customer. Exactly one matching portal cookie is used. Conversation/media membership, staff route projection and MFA still apply; booster conversation listing/creation is not allowed. */
        "X-Playora-Portal"?: components["schemas"]["AuthPortal"];
      };
      path: {
        id: string;
        form: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ChatFormReply"];
      };
    };
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ChatForm"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Protected storage is unavailable. Nothing changed; try again. */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffChatFormRead: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
        form: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ChatForm"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffChatFormLegacy: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ChatFormLegacy"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffChatFormReveal: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
        form: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["EmptyCommand"];
      };
    };
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ChatFormSecret"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Protected storage is unavailable. Nothing changed; try again. */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffChatFormOptions: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ChatFormOptions"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffChatFormCreate: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ChatFormCreate"];
      };
    };
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ChatForm"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Protected storage is unavailable. Nothing changed; try again. */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  staffChatFormCancel: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
        Origin: string;
      };
      path: {
        id: string;
        form: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ChatFormCancel"];
      };
    };
    responses: {
      /** @description Successful private response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ChatForm"];
        };
      };
      /** @description Correct validation or reload current state. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Correct validation or reload current state. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ConversationProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getSupplierConnections: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private supplier projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SupplierConnections"];
        };
      };
      /** @description Authorization, validation, concurrency or supplier availability rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SupplierProblem"];
        };
      };
    };
  };
  getSupplierLibrary: {
    parameters: {
      query?: {
        import?: string;
        after?: string;
        q?: string;
        game?: string;
        category?: string;
        /** @description Filter current offers by whether a PLAYORA listing draft has been prepared. Added includes published or archived listings. */
        listing?: "not_added" | "added";
      };
      header?: never;
      path: {
        connection:
          "nexus-sandbox" | "nexus-production" | "fazercards-production";
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private supplier projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SupplierLibrary"];
        };
      };
      /** @description Authorization, validation, concurrency or supplier availability rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SupplierProblem"];
        };
      };
    };
  };
  createSupplierImport: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        connection:
          "nexus-sandbox" | "nexus-production" | "fazercards-production";
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["SupplierImportRequest"];
      };
    };
    responses: {
      /** @description Private supplier projection */
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SupplierImport"];
        };
      };
      /** @description Authorization, validation, concurrency or supplier availability rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SupplierProblem"];
        };
      };
    };
  };
  setSupplierMarkup: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        connection:
          "nexus-sandbox" | "nexus-production" | "fazercards-production";
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["SupplierMarkupInput"];
      };
    };
    responses: {
      /** @description Private supplier projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SupplierConnection"];
        };
      };
      /** @description Authorization, validation, concurrency or supplier availability rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SupplierProblem"];
        };
      };
    };
  };
  setSupplierOfferPrice: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        connection:
          "nexus-sandbox" | "nexus-production" | "fazercards-production";
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["SupplierOfferSettings"];
      };
    };
    responses: {
      /** @description Private supplier projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SupplierPricing"];
        };
      };
      /** @description Authorization, validation, concurrency or supplier availability rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SupplierProblem"];
        };
      };
    };
  };
  getSupplierImport: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private supplier projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SupplierImport"];
        };
      };
      /** @description Authorization, validation, concurrency or supplier availability rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SupplierProblem"];
        };
      };
    };
  };
  cancelSupplierImport: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": Record<string, never>;
      };
    };
    responses: {
      /** @description Private supplier projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SupplierImport"];
        };
      };
      /** @description Authorization, validation, concurrency or supplier availability rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SupplierProblem"];
        };
      };
    };
  };
  receiveNexusSandboxSignal: {
    parameters: {
      query?: never;
      header: {
        Sign: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": {
          [key: string]: unknown;
        };
      };
    };
    responses: {
      /** @description Recognized status signal recorded, duplicate received, or authenticated unknown event ignored */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Missing, ambiguous or incorrect signature */
      403: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Connection is not configured in this application */
      404: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Body exceeds the 256 KiB limit */
      413: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Unsupported content type or encoding */
      415: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Authenticated payload is invalid */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Signal cannot be recorded or requires an unfinished interactive workflow; retry later */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  receiveVendoriaTestSignal: {
    parameters: {
      query?: never;
      header: {
        Sign: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": {
          [key: string]: unknown;
        };
      };
    };
    responses: {
      /** @description Recognized status signal recorded, duplicate received, or authenticated unknown event ignored */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Missing, ambiguous or incorrect signature */
      403: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Connection is not configured in this application */
      404: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Body exceeds the 256 KiB limit */
      413: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Unsupported content type or encoding */
      415: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Authenticated payload is invalid */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Signal cannot be recorded or requires an unfinished interactive workflow; retry later */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  receiveNexusProductionSignal: {
    parameters: {
      query?: never;
      header: {
        Sign: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": {
          [key: string]: unknown;
        };
      };
    };
    responses: {
      /** @description Recognized status signal recorded, duplicate received, or authenticated unknown event ignored */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Missing, ambiguous or incorrect signature */
      403: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Connection is not configured in this application */
      404: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Body exceeds the 256 KiB limit */
      413: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Unsupported content type or encoding */
      415: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Authenticated payload is invalid */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Signal cannot be recorded or requires an unfinished interactive workflow; retry later */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  receiveVendoriaProductionSignal: {
    parameters: {
      query?: never;
      header: {
        Sign: string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": {
          [key: string]: unknown;
        };
      };
    };
    responses: {
      /** @description Recognized status signal recorded, duplicate received, or authenticated unknown event ignored */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Missing, ambiguous or incorrect signature */
      403: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Connection is not configured in this application */
      404: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Body exceeds the 256 KiB limit */
      413: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Unsupported content type or encoding */
      415: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Authenticated payload is invalid */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Signal cannot be recorded or requires an unfinished interactive workflow; retry later */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  prepareSupplierListing: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ShopSupplierPreparation"];
      };
    };
    responses: {
      /** @description Authenticated result; protected values are never cached */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProductDraft"];
        };
      };
      /** @description Authorization, validation, stale state or supplier rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SupplierProblem"];
        };
      };
    };
  };
  setSupplierPurchasing: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        connection:
          "nexus-sandbox" | "nexus-production" | "fazercards-production";
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["SupplierPurchasingInput"];
      };
    };
    responses: {
      /** @description Authenticated result; protected values are never cached */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SupplierConnection"];
        };
      };
      /** @description Authorization, validation, stale state or supplier rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SupplierProblem"];
        };
      };
    };
  };
  quoteSupplierShopProduct: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        slug: string;
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ShopSupplierQuoteInput"];
      };
    };
    responses: {
      /** @description Authenticated result; protected values are never cached */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopSupplierQuote"];
        };
      };
      /** @description Authorization, validation, stale state or supplier rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SupplierProblem"];
        };
      };
    };
  };
  reserveSupplierShopProduct: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        slug: string;
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ShopSupplierAcceptance"];
      };
    };
    responses: {
      /** @description Authenticated result; protected values are never cached */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopDelivery"];
        };
      };
      /** @description Authorization, validation, stale state or supplier rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SupplierProblem"];
        };
      };
    };
  };
  revealSupplierCodes: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": Record<string, never>;
      };
    };
    responses: {
      /** @description Authenticated result; protected values are never cached */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopSupplierCodes"];
        };
      };
      /** @description Authorization, validation, stale state or supplier rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SupplierProblem"];
        };
      };
    };
  };
  readSupplierDeliveryAction: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": Record<string, never>;
      };
    };
    responses: {
      /** @description Authenticated result; protected values are never cached */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopSupplierAction"];
        };
      };
      /** @description Authorization, validation, stale state or supplier rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SupplierProblem"];
        };
      };
    };
  };
  getShopPublicFilters: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        slug: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Public released filter choices */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopPublicFilters"];
        };
      };
      /** @description Unavailable game or catalog */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  getShopApiV1AdminShopPriceSync: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Bounded automatic pricing overview */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopPriceSync"];
        };
      };
      /** @description Authorization, validation, concurrency or unavailable rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  startShopSupplierSync: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": Record<string, never>;
      };
    };
    responses: {
      /** @description Coalesced supplier check queued */
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": {
            queued: boolean;
          };
        };
      };
      /** @description Authorization, validation, concurrency or unavailable rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  postShopApiV1AdminShopPriceSyncIdAcknowledge: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ShopChange"];
      };
    };
    responses: {
      /** @description Acknowledged price review */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopPriceReview"];
        };
      };
      /** @description Authorization, validation, concurrency or unavailable rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  getShopQuantityPrice: {
    parameters: {
      query: {
        variant: string;
        quantity: number;
      };
      header?: never;
      path: {
        slug: string;
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Server-computed price */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopQuantityPrice"];
        };
      };
      /** @description Validation or availability failure */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  listDiscounts: {
    parameters: {
      query?: {
        tab?:
          "active" | "scheduled" | "paused" | "ended" | "draft" | "archived";
        category?: "boost" | "shop" | "accounts";
        after?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Discount projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DiscountList"];
        };
      };
      /** @description Authorization, recent verification, validation or version conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DiscountProblem"];
        };
      };
    };
  };
  createDiscount: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["DiscountCreate"];
      };
    };
    responses: {
      /** @description Discount projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Discount"];
        };
      };
      /** @description Authorization, recent verification, validation or version conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DiscountProblem"];
        };
      };
    };
  };
  previewDiscount: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["DiscountPreviewInput"];
      };
    };
    responses: {
      /** @description Discount projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DiscountPreview"];
        };
      };
      /** @description Authorization, recent verification, validation or version conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DiscountProblem"];
        };
      };
    };
  };
  effectiveDiscount: {
    parameters: {
      query: {
        kind: "package" | "boost_service" | "shop_product" | "account_listing";
        ref: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Discount projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DiscountEffective"];
        };
      };
      /** @description Authorization, recent verification, validation or version conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DiscountProblem"];
        };
      };
    };
  };
  discountTargets: {
    parameters: {
      query: {
        kind: "package" | "boost_service" | "shop_product" | "account_listing";
        game?: string;
        search?: string;
        after?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Discount projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DiscountTargets"];
        };
      };
      /** @description Authorization, recent verification, validation or version conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DiscountProblem"];
        };
      };
    };
  };
  getDiscount: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Discount projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Discount"];
        };
      };
      /** @description Authorization, recent verification, validation or version conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DiscountProblem"];
        };
      };
    };
  };
  discountHistory: {
    parameters: {
      query?: {
        before?: number;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Discount projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DiscountHistory"];
        };
      };
      /** @description Authorization, recent verification, validation or version conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DiscountProblem"];
        };
      };
    };
  };
  saveDiscount: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["DiscountSave"];
      };
    };
    responses: {
      /** @description Discount projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Discount"];
        };
      };
      /** @description Authorization, recent verification, validation or version conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DiscountProblem"];
        };
      };
    };
  };
  changeDiscount: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
        action: "activate" | "pause" | "resume" | "end" | "archive";
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["DiscountAction"];
      };
    };
    responses: {
      /** @description Discount projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Discount"];
        };
      };
      /** @description Authorization, recent verification, validation or version conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DiscountProblem"];
        };
      };
    };
  };
  sellerDiscountState: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Discount projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SellerDiscountState"];
        };
      };
      /** @description Authorization, recent verification, validation or version conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  requestSellerDiscount: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["SellerDiscountRequest"];
      };
    };
    responses: {
      /** @description Discount projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SellerDiscount"];
        };
      };
      /** @description Authorization, recent verification, validation or version conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  previewSellerDiscount: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["SellerDiscountInput"];
      };
    };
    responses: {
      /** @description Discount projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SellerDiscountPreview"];
        };
      };
      /** @description Authorization, recent verification, validation or version conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  changeSellerDiscount: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
        action: "withdraw" | "remove";
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["SellerDiscountChange"];
      };
    };
    responses: {
      /** @description Discount projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SellerDiscount"];
        };
      };
      /** @description Authorization, recent verification, validation or version conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  sellerDiscountQueue: {
    parameters: {
      query?: {
        state?:
          | "pending"
          | "approved"
          | "rejected"
          | "withdrawn"
          | "removed"
          | "closed"
          | "expired";
        after?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Discount projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SellerDiscountQueue"];
        };
      };
      /** @description Authorization, recent verification, validation or version conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  sellerDiscountDetail: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Discount projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SellerDiscount"];
        };
      };
      /** @description Authorization, recent verification, validation or version conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  decideSellerDiscount: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
        action: "approve" | "reject";
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["SellerDiscountChange"];
      };
    };
    responses: {
      /** @description Discount projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SellerDiscount"];
        };
      };
      /** @description Authorization, recent verification, validation or version conflict */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ResaleProblem"];
        };
      };
    };
  };
  getSupplierOrderStaff: {
    parameters: {
      query?: {
        before?: number;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Authenticated staff result; never cached */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SupplierStaffPurchase"];
        };
      };
      /** @description Authorization, validation, stale state or supplier rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SupplierProblem"];
        };
      };
    };
  };
  revealSupplierDiagnostic: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["SupplierDiagnosticInput"];
      };
    };
    responses: {
      /** @description Authenticated staff result; never cached */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SupplierDiagnosticView"];
        };
      };
      /** @description Authorization, validation, stale state or supplier rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SupplierProblem"];
        };
      };
    };
  };
  checkSupplierOrder: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": Record<string, never>;
      };
    };
    responses: {
      /** @description Authenticated staff result; never cached */
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SupplierActionAccepted"];
        };
      };
      /** @description Authorization, validation, stale state or supplier rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SupplierProblem"];
        };
      };
    };
  };
  getPrivateRoutingCatalog: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Bounded product projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["RoutingCatalogView"];
        };
      };
      /** @description Authorization, validation, concurrency or unavailable rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  savePrivateRoutingCatalog: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["RoutingDraftInput"];
      };
    };
    responses: {
      /** @description Bounded product projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["RoutingCatalogView"];
        };
      };
      /** @description Authorization, validation, concurrency or unavailable rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  getPrivateRoutingSource: {
    parameters: {
      query: {
        connection: string;
        product: string;
        offer: string;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Bounded product projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["RoutingSourceView"];
        };
      };
      /** @description Authorization, validation, concurrency or unavailable rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  adoptPrivateRoutingRequirements: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["RoutingAdoption"];
      };
    };
    responses: {
      /** @description Bounded product projection */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProductDraft"];
        };
      };
      /** @description Authorization, validation, concurrency or unavailable rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  fazerCardsStatusSignal: {
    parameters: {
      query?: never;
      header: {
        "X-Webhook-Signature": string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": {
          [key: string]: unknown;
        };
      };
    };
    responses: {
      /** @description Accepted, duplicate or unrelated authenticated event */
      204: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Invalid signature */
      403: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Connection or webhook secret not configured */
      404: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Body exceeds 256 KiB */
      413: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Unsupported content type or encoding */
      415: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Malformed authenticated event */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Temporary processing failure */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  listShopAutomationRules: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Authenticated staff result; Cache-Control: no-store */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopAutomationRules"];
        };
      };
      /** @description Authorization, validation, stale version or availability rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  saveShopAutomationRule: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        game: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ShopAutomationRuleInput"];
      };
    };
    responses: {
      /** @description Authenticated staff result; Cache-Control: no-store */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopAutomationRule"];
        };
      };
      /** @description Authorization, validation, stale version or availability rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  runShopAutomation: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        game: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ShopAutomationRunInput"];
      };
    };
    responses: {
      /** @description Authenticated staff result; Cache-Control: no-store */
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopAutomationQueued"];
        };
      };
      /** @description Authorization, validation, stale version or availability rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopProblem"];
        };
      };
    };
  };
  resolveSupplierOrder: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["SupplierResolutionInput"];
      };
    };
    responses: {
      /** @description Authenticated staff result; Cache-Control: no-store */
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SupplierActionAccepted"];
        };
      };
      /** @description Authorization, validation, stale version or availability rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SupplierProblem"];
        };
      };
    };
  };
  revealSupplierManualRecipient: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": Record<string, never>;
      };
    };
    responses: {
      /** @description Authenticated staff result; Cache-Control: no-store */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SupplierResolutionRecipient"];
        };
      };
      /** @description Authorization, validation, stale version or availability rejection */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SupplierProblem"];
        };
      };
    };
  };
  getCustomerWallet: {
    parameters: {
      query?: {
        topup?: string;
        withdrawal?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WalletView"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getWalletBalance: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WalletBalance"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  createWalletTopup: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["WalletTopupInput"];
      };
    };
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WalletTopup"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  requestWalletWithdrawal: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["WalletWithdrawalInput"];
      };
    };
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WalletWithdrawal"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getWalletSettings: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WalletSettings"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  saveWalletSettings: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["WalletSettings"];
      };
    };
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WalletSettings"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getWithdrawals: {
    parameters: {
      query?: {
        after?: string;
        /** @description Customer or booster wallet identity filter; authentication remains bound to the admin host. */
        person_portal?: string;
        user_id?: string;
        state?: string;
        withdrawal?: string;
        /** @description Only requests claimed by the signed-in staff member. */
        assigned?: "me";
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WithdrawalQueue"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getTopupExceptions: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["TopupQueue"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  claimWithdrawal: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": Record<string, never>;
      };
    };
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WalletWithdrawal"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  decideWithdrawal: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["WalletDecision"];
      };
    };
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WalletWithdrawal"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  proposeWalletConversion: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ConversionProposal"];
      };
    };
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["RefundTransfer"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  acceptWalletConversion: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ConversionAcceptance"];
      };
    };
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["RefundTransfer"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  takeOverWithdrawal: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["WalletTakeover"];
      };
    };
    responses: {
      /** @description Private payment result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WalletWithdrawal"];
        };
      };
      /** @description Authentication, authorization or payment validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getApiV1OrdersIdWalletFunding: {
    parameters: {
      query?: {
        contract_id?: string;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WalletFunding"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getApiV1WalletActivity: {
    parameters: {
      query?: {
        after?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WalletActivity"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getApiV1WalletActivityEntry: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        entry: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WalletEntry"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getApiV1BoosterWalletActivity: {
    parameters: {
      query?: {
        after?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WalletActivity"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getApiV1BoosterWalletActivityEntry: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        entry: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WalletEntry"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getApiV1BoosterWallet: {
    parameters: {
      query?: {
        withdrawal?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WalletView"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getApiV1BoosterWalletBalance: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WalletBalance"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  postApiV1BoosterWalletWithdrawals: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["WalletWithdrawalInput"];
      };
    };
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WalletWithdrawal"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getApiV1AdminFinanceWalletsUser: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        user: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AdminWallet"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  postApiV1AdminFinanceWalletsUserGrants: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        user: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["WalletGrantInput"];
      };
    };
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WalletGrantResult"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getApiV1AdminFinanceWalletsUserActivity: {
    parameters: {
      query?: {
        after?: string;
      };
      header?: never;
      path: {
        user: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WalletActivity"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getApiV1AdminFinanceWalletsUserActivityEntry: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        user: string;
        entry: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WalletEntry"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getApiV1AdminFinanceWalletActivity: {
    parameters: {
      query?: {
        /** @description Customer or booster wallet identity filter; authentication remains bound to the admin host. */
        person_portal?: string;
        user_id?: string;
        kind?: string;
        after?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WalletActivity"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  postApiV1AdminFinanceDepositsTopupPaymentsRecordCredit: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        topup: string;
        record: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["TopupCreditInput"];
      };
    };
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WalletDeposits"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  postApiV1AdminFinanceWalletsUserRefundsRecordTakeBack: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        user: string;
        record: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["TakeBackInput"];
      };
    };
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AdminWallet"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getApiV1AdminFinanceDeposits: {
    parameters: {
      query?: {
        state?: string;
        user_id?: string;
        after?: string;
        topup?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WalletDeposits"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getApiV1AdminOrdersIdWalletRefund: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ShopRefundReview"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  postApiV1AdminOrdersIdWalletRefund: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ShopRefundInput"];
      };
    };
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["RefundTransfer"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getApiV1AdminFinanceSellerSettlementsId: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SellerSettlementReview"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  postApiV1AdminFinanceSellerSettlementsId: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["SellerSettlementInput"];
      };
    };
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SellerSettlementReview"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getApiV1BoosterEarnings: {
    parameters: {
      query?: {
        after?: string;
        state?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["EarningsPage"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
    };
  };
  getApiV1BoosterEarningsId: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["EarningsView"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
    };
  };
  postApiV1BoosterEarningsIdAccept: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["PayDecision"];
      };
    };
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["EarningsView"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
    };
  };
  postApiV1BoosterEarningsIdDecline: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["PayDecision"];
      };
    };
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["EarningsView"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
    };
  };
  getApiV1AdminFinanceBoosterEarnings: {
    parameters: {
      query?: {
        state?: string;
        user_id?: string;
        after?: string;
        order_id?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["EarningsPage"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
    };
  };
  getApiV1AdminFinanceBoosterEarningsId: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["EarningsView"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
    };
  };
  postApiV1AdminFinanceBoosterEarningsIdProposals: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["PayProposal"];
      };
    };
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["EarningsView"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
    };
  };
  postApiV1AdminFinanceBoosterEarningsIdSettlement: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["PayDecision"];
      };
    };
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["EarningsView"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
    };
  };
  postApiV1AdminFinanceBoosterEarningsIdVerifyWork: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["PayDecision"];
      };
    };
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["EarningsView"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
    };
  };
  postApiV1AdminFinanceBoosterEarningsIdRelease: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["PayDecision"];
      };
    };
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["EarningsView"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
    };
  };
  postApiV1AdminFinanceBoosterEarningsIdCancel: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["PayDecision"];
      };
    };
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["EarningsView"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
    };
  };
  postApiV1AdminFinanceBoosterEarningsIdFinal: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["PayFinal"];
      };
    };
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["EarningsView"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
    };
  };
  getApiV1BoosterEarningsIdAgreements: {
    parameters: {
      query?: {
        before?: string;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PayAgreementsPage"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
    };
  };
  getApiV1AdminFinanceBoosterEarningsIdAgreements: {
    parameters: {
      query?: {
        before?: string;
      };
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PayAgreementsPage"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["FulfillmentProblem"];
        };
      };
    };
  };
  exportOwnBoosterData: {
    parameters: {
      query?: never;
      header: {
        Origin: string;
        "X-CSRF-Token": string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["PrivacyExportInput"];
      };
    };
    responses: {
      /** @description Successful bounded operation */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PrivacyExport"];
        };
      };
      /** @description Reload current revision, resolve holds or correct validation. */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PrivacyProblem"];
        };
      };
      /** @description Reload current revision, resolve holds or correct validation. */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PrivacyProblem"];
        };
      };
      /** @description Request rejected; stable public error code. No secrets are returned. */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/problem+json": components["schemas"]["Problem"];
        };
      };
    };
  };
  getOwnGrantReceipt: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WalletGrant"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getSelectedPersonGrantReceipt: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        user: string;
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["WalletGrant"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
  getRefundWalletApprovalReview: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Authorized private result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["RefundApprovalReview"];
        };
      };
      /** @description Authentication, authorization or validation rejected */
      default: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["PaymentProblem"];
        };
      };
    };
  };
}
