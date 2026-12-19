export interface VeriFlowSDKOptions {
  apiUrl: string;
  length?: number;
  type?: 'numeric' | 'alphanumeric';
  autoDetect?: boolean;
  webOTP?: boolean;
  autoSubmit?: boolean;
  onComplete: (code: string) => void | Promise<void>;
  onError?: (error: Error) => void;
  onResend?: () => void | Promise<void>;
}

interface OTPCredentialResult {
  code?: string;
}

const DETECT_SELECTORS = [
  'input[autocomplete="one-time-code"]',
  'input[name*="otp" i]',
  'input[id*="otp" i]',
  '[data-veriflow-otp]',
];

export class VeriFlowOTP {
  private readonly options: Required<Omit<VeriFlowSDKOptions, 'onError' | 'onResend'>> & {
    onError?: (error: Error) => void;
    onResend?: () => void | Promise<void>;
  };
  private abortController: AbortController | null = null;
  private mountedInputs: HTMLInputElement[] = [];
  private detectedInput: HTMLInputElement | null = null;

  constructor(options: VeriFlowSDKOptions) {
    if (!options.apiUrl) {
      throw new Error('VeriFlowOTP: apiUrl is required');
    }
    this.options = {
      apiUrl: options.apiUrl.replace(/\/+$/, ''),
      length: options.length ?? 6,
      type: options.type ?? 'numeric',
      autoDetect: options.autoDetect ?? true,
      webOTP: options.webOTP ?? true,
      autoSubmit: options.autoSubmit ?? true,
      onComplete: options.onComplete,
      onError: options.onError,
      onResend: options.onResend,
    };
  }

  public detectInput(root: ParentNode = document): HTMLInputElement | null {
    for (const selector of DETECT_SELECTORS) {
      const el = root.querySelector<HTMLInputElement>(selector);
      if (el && el.tagName === 'INPUT') {
        this.detectedInput = el;
        this.bindSingleInput(el);
        return el;
      }
    }
    return null;
  }

  public mount(target: string | HTMLElement): HTMLElement {
    const container =
      typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target;

    if (!container) {
      throw new Error('VeriFlowOTP: target container not found');
    }

    if (this.options.autoDetect) {
      const existing = this.detectInput(container);
      if (existing) {
        return container;
      }
    }

    container.innerHTML = '';
    const wrapper = document.createElement('div');
    wrapper.setAttribute('data-veriflow-group', 'true');
    wrapper.style.display = 'flex';
    wrapper.style.gap = '8px';
    wrapper.style.alignItems = 'center';

    this.mountedInputs = [];

    for (let i = 0; i < this.options.length; i++) {
      const input = document.createElement('input');
      input.type = 'text';
      input.maxLength = 1;
      input.inputMode = this.options.type === 'numeric' ? 'numeric' : 'text';
      input.autocomplete = i === 0 ? 'one-time-code' : 'off';
      input.setAttribute('aria-label', `Verification digit ${i + 1} of ${this.options.length}`);
      input.style.width = '46px';
      input.style.height = '52px';
      input.style.textAlign = 'center';
      input.style.fontSize = '20px';
      input.style.fontWeight = '600';
      input.style.fontFamily = 'ui-monospace, SFMono-Regular, Menlo, monospace';
      input.style.borderRadius = '10px';
      input.style.border = '1px solid rgba(148, 163, 184, 0.32)';
      input.style.background = 'rgba(255, 255, 255, 0.05)';
      input.style.color = 'inherit';

      input.addEventListener('input', (e) => {
        const el = e.target as HTMLInputElement;
        const clean = this.sanitize(el.value);
        el.value = clean.slice(-1);
        if (el.value && i < this.mountedInputs.length - 1) {
          this.mountedInputs[i + 1].focus();
        }
        this.checkComplete();
      });

      input.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !input.value && i > 0) {
          this.mountedInputs[i - 1].focus();
        } else if (e.key === 'ArrowLeft' && i > 0) {
          this.mountedInputs[i - 1].focus();
        } else if (e.key === 'ArrowRight' && i < this.mountedInputs.length - 1) {
          this.mountedInputs[i + 1].focus();
        }
      });

      input.addEventListener('paste', (e) => {
        e.preventDefault();
        const pasted = this.sanitize(e.clipboardData?.getData('text') ?? '');
        this.fillCode(pasted);
      });

      this.mountedInputs.push(input);
      wrapper.appendChild(input);
    }

    container.appendChild(wrapper);
    return wrapper;
  }

  public async listen(): Promise<void> {
    if (!this.options.webOTP) return;
    if (typeof window === 'undefined' || !('OTPCredential' in window) || !navigator.credentials) {
      return;
    }

    this.stop();
    this.abortController = new AbortController();

    try {
      const credential = (await navigator.credentials.get({
        otp: { transport: ['sms'] },
        signal: this.abortController.signal,
      } as CredentialRequestOptions)) as OTPCredentialResult | null;

      if (credential?.code) {
        this.fillCode(this.sanitize(credential.code));
      }
    } catch (err) {
      if (err instanceof Error && err.name !== 'AbortError') {
        this.options.onError?.(err);
      }
    }
  }

  public fillCode(rawCode: string): void {
    const code = this.sanitize(rawCode).slice(0, this.options.length);
    if (this.mountedInputs.length > 0) {
      this.mountedInputs.forEach((inp, idx) => {
        inp.value = code[idx] ?? '';
      });
      const focusIdx = Math.min(code.length, this.mountedInputs.length - 1);
      this.mountedInputs[focusIdx]?.focus();
    } else if (this.detectedInput) {
      this.detectedInput.value = code;
    }
    this.checkComplete();
  }

  public getValue(): string {
    if (this.mountedInputs.length > 0) {
      return this.mountedInputs.map((i) => i.value).join('');
    }
    return this.detectedInput ? this.sanitize(this.detectedInput.value) : '';
  }

  public triggerResend(): void {
    void this.options.onResend?.();
  }

  public stop(): void {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
  }

  private bindSingleInput(input: HTMLInputElement): void {
    input.addEventListener('input', () => {
      const cleaned = this.sanitize(input.value).slice(0, this.options.length);
      if (input.value !== cleaned) {
        input.value = cleaned;
      }
      this.checkComplete();
    });
  }

  private sanitize(val: string): string {
    return this.options.type === 'numeric'
      ? val.replace(/[^0-9]/g, '')
      : val.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  }

  private checkComplete(): void {
    if (!this.options.autoSubmit) return;
    const value = this.getValue();
    if (value.length === this.options.length) {
      void Promise.resolve(this.options.onComplete(value)).catch((err) => {
        this.options.onError?.(err instanceof Error ? err : new Error(String(err)));
      });
    }
  }
}
