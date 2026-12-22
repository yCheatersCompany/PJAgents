import type { PJAgentsBridge } from '../../electron/preload/index';

declare global {
  interface Window {
    pjAgents: PJAgentsBridge;
  }
}

export {};
