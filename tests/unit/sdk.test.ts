// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { VeriFlowOTP } from '../../sdk/veriflow-sdk';

describe('VeriFlow Client SDK', () => {
  it('mounts split-box inputs and triggers onComplete via fillCode', () => {
    document.body.innerHTML = '<div id="otp-root"></div>';
    const onComplete = vi.fn();

    const vf = new VeriFlowOTP({
      apiUrl: 'https://example.com/api/v1',
      length: 6,
      autoDetect: false,
      webOTP: false,
      onComplete,
    });

    vf.mount('#otp-root');
    const inputs = document.querySelectorAll('#otp-root input');
    expect(inputs).toHaveLength(6);

    vf.fillCode('482916');
    expect(vf.getValue()).toBe('482916');
    expect(onComplete).toHaveBeenCalledWith('482916');
  });

  it('auto-detects existing autocomplete="one-time-code" inputs', () => {
    document.body.innerHTML = '<input id="existing" autocomplete="one-time-code" />';
    const onComplete = vi.fn();

    const vf = new VeriFlowOTP({
      apiUrl: 'https://example.com/api/v1',
      length: 6,
      onComplete,
    });

    const detected = vf.detectInput(document);
    expect(detected?.id).toBe('existing');
  });
});
