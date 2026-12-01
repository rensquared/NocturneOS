/*
 * Stand-in for https://www.google.com/recaptcha/api.js?render=explicit
 *
 * Mod's invisible reCAPTCHA site key only works on their domains, so on
 * this copy the real script would throw "Invalid domain for site key" and the
 * Juno forms could never submit. This shim exposes the same surface the
 * vue-recaptcha wrapper uses (render / execute / reset / ready / getResponse)
 * and answers every execute() with a local token, which web/server.mjs accepts.
 *
 * To use real reCAPTCHA again: drop in your own site key in the page markup
 * (sitekey="…" on <vue-recaptcha>), put the Google script back in place of this
 * file, and verify the token server side in server.mjs.
 */
(function () {
  var widgets = [];
  function token() {
    return 'local-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
  }
  window.grecaptcha = {
    ready: function (cb) { if (typeof cb === 'function') setTimeout(cb, 0); },
    render: function (el, params) { widgets.push({ el: el, params: params || {} }); return widgets.length - 1; },
    execute: function (id) {
      var w = widgets[id || 0];
      var t = token();
      if (w && typeof w.params.callback === 'function') setTimeout(function () { w.params.callback(t); }, 0);
      return Promise.resolve(t);
    },
    reset: function () {},
    getResponse: function () { return token(); }
  };
  if (typeof window.vueRecaptchaApiLoaded === 'function') window.vueRecaptchaApiLoaded();
})();
