(function (global) {
  'use strict';

  var DETECT_SELECTORS = [
    'input[autocomplete="one-time-code"]',
    'input[name*="otp" i]',
    'input[id*="otp" i]',
    '[data-veriflow-otp]'
  ];

  function VeriFlowOTP(options) {
    if (!options || !options.apiUrl) {
      throw new Error('VeriFlowOTP: apiUrl is required');
    }
    this.options = {
      apiUrl: String(options.apiUrl).replace(/\/+$/, ''),
      length: options.length || 6,
      type: options.type || 'numeric',
      autoDetect: options.autoDetect !== false,
      webOTP: options.webOTP !== false,
      autoSubmit: options.autoSubmit !== false,
      onComplete: options.onComplete || function () {},
      onError: options.onError || function () {},
      onResend: options.onResend || function () {}
    };
    this.abortController = null;
    this.mountedInputs = [];
    this.detectedInput = null;
  }

  VeriFlowOTP.prototype.sanitize = function (val) {
    return this.options.type === 'numeric'
      ? String(val || '').replace(/[^0-9]/g, '')
      : String(val || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  };

  VeriFlowOTP.prototype.detectInput = function (root) {
    var scope = root || document;
    for (var i = 0; i < DETECT_SELECTORS.length; i++) {
      var el = scope.querySelector(DETECT_SELECTORS[i]);
      if (el && el.tagName === 'INPUT') {
        this.detectedInput = el;
        var self = this;
        el.addEventListener('input', function () {
          el.value = self.sanitize(el.value).slice(0, self.options.length);
          self.checkComplete();
        });
        return el;
      }
    }
    return null;
  };

  VeriFlowOTP.prototype.mount = function (target) {
    var container = typeof target === 'string' ? document.querySelector(target) : target;
    if (!container) throw new Error('VeriFlowOTP: target container not found');
    if (this.options.autoDetect && this.detectInput(container)) return container;

    container.innerHTML = '';
    var wrapper = document.createElement('div');
    wrapper.style.display = 'flex';
    wrapper.style.gap = '8px';
    this.mountedInputs = [];
    var self = this;

    for (var i = 0; i < this.options.length; i++) {
      (function (idx) {
        var inp = document.createElement('input');
        inp.type = 'text';
        inp.maxLength = 1;
        inp.inputMode = self.options.type === 'numeric' ? 'numeric' : 'text';
        inp.autocomplete = idx === 0 ? 'one-time-code' : 'off';
        inp.setAttribute('aria-label', 'Verification digit ' + (idx + 1));
        inp.style.cssText = 'width:46px;height:52px;text-align:center;font-size:20px;font-weight:600;border-radius:10px;border:1px solid rgba(148,163,184,0.35);background:transparent;color:inherit;';
        inp.addEventListener('input', function () {
          inp.value = self.sanitize(inp.value).slice(-1);
          if (inp.value && idx < self.mountedInputs.length - 1) self.mountedInputs[idx + 1].focus();
          self.checkComplete();
        });
        inp.addEventListener('keydown', function (e) {
          if (e.key === 'Backspace' && !inp.value && idx > 0) self.mountedInputs[idx - 1].focus();
        });
        inp.addEventListener('paste', function (e) {
          e.preventDefault();
          var text = (e.clipboardData || window.clipboardData).getData('text');
          self.fillCode(text);
        });
        self.mountedInputs.push(inp);
        wrapper.appendChild(inp);
      })(i);
    }

    container.appendChild(wrapper);
    return wrapper;
  };

  VeriFlowOTP.prototype.fillCode = function (raw) {
    var code = this.sanitize(raw).slice(0, this.options.length);
    if (this.mountedInputs.length > 0) {
      for (var i = 0; i < this.mountedInputs.length; i++) {
        this.mountedInputs[i].value = code[i] || '';
      }
    } else if (this.detectedInput) {
      this.detectedInput.value = code;
    }
    this.checkComplete();
  };

  VeriFlowOTP.prototype.getValue = function () {
    if (this.mountedInputs.length > 0) {
      return this.mountedInputs.map(function (el) { return el.value; }).join('');
    }
    return this.detectedInput ? this.sanitize(this.detectedInput.value) : '';
  };

  VeriFlowOTP.prototype.checkComplete = function () {
    if (!this.options.autoSubmit) return;
    var val = this.getValue();
    if (val.length === this.options.length) {
      this.options.onComplete(val);
    }
  };

  VeriFlowOTP.prototype.listen = function () {
    if (!this.options.webOTP || !('OTPCredential' in window) || !navigator.credentials) return;
    this.stop();
    this.abortController = new AbortController();
    var self = this;
    navigator.credentials
      .get({ otp: { transport: ['sms'] }, signal: this.abortController.signal })
      .then(function (cred) {
        if (cred && cred.code) self.fillCode(cred.code);
      })
      .catch(function (err) {
        if (err && err.name !== 'AbortError') self.options.onError(err);
      });
  };

  VeriFlowOTP.prototype.stop = function () {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
  };

  global.VeriFlowOTP = VeriFlowOTP;
})(typeof window !== 'undefined' ? window : globalThis);
