/** Platform enforcement is deliberately unavailable until a tested native adapter exists. */
export type ProtectionState = 'unavailable' | 'permission-needed' | 'off' | 'active' | 'unknown';

export interface ProtectionStatus {
  state: ProtectionState;
  message: string;
}

export interface ProtectionAdapter {
  getStatus(): Promise<ProtectionStatus>;
  requestAuthorization(): Promise<ProtectionStatus>;
  activate(sessionId: string, endsAt: number): Promise<ProtectionStatus>;
  release(sessionId: string): Promise<ProtectionStatus>;
}

const unavailable = (): ProtectionStatus => ({
  state: 'unavailable',
  message: 'App blocking is not available in this build. Your focus plan and timer still work.',
});

// No fake permission prompts, saved “active” flags, Accessibility requests, or shields.
// Replace only after device tests verify native authorization, expiry, and early release.
export const protection: ProtectionAdapter = {
  async getStatus() { return unavailable(); },
  async requestAuthorization() { return unavailable(); },
  async activate() { return unavailable(); },
  async release() { return unavailable(); },
};
