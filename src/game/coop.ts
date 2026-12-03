import Peer, { DataConnection } from 'peerjs';
import {
  CoopEvent,
  CoopRole,
  CoopStatus,
  CoopWorldSnapshot,
  DifficultyMode,
  LightingMode,
  PlayerSkinId,
  RemotePlayerState,
} from './types';

const PEER_PREFIX = 'soya-limbo-coop-v1-';

const PEER_CONFIG = {
  debug: 0,
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
    ],
  },
};

export type CoopPacket =
  | {
      kind: 'START_GAME';
      level: number;
      difficulty: DifficultyMode;
      lightingMode: LightingMode;
    }
  | {
      kind: 'WORLD_STATE';
      state: CoopWorldSnapshot;
    }
  | {
      kind: 'GUEST_STATE';
      player: RemotePlayerState;
    }
  | {
      kind: 'COOP_EVENT';
      event: CoopEvent;
    }
  | {
      kind: 'HELLO';
      skinId: PlayerSkinId;
    };

export interface CoopUiSnapshot {
  role: CoopRole;
  status: CoopStatus;
  code: string | null;
  partnerConnected: boolean;
  errorUz: string | null;
}

export interface CoopManagerCallbacks {
  onUiChange: (ui: CoopUiSnapshot) => void;
  onPacket: (packet: CoopPacket) => void;
  onPartnerConnected: () => void;
  onPartnerDisconnected: () => void;
}

function generateFreshFourDigitCode(excludeCode: string | null): string {
  for (let i = 0; i < 32; i++) {
    const candidate = String(Math.floor(1000 + Math.random() * 9000));
    if (candidate !== excludeCode) {
      return candidate;
    }
  }
  const fallback = ((Number(excludeCode) || 1000) + 137) % 9000;
  return String(1000 + fallback);
}

export class CoopSessionManager {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private callbacks: CoopManagerCallbacks;

  private role: CoopRole = 'none';
  private status: CoopStatus = 'idle';
  private code: string | null = null;
  private lastCreatedCode: string | null = null;
  private partnerConnected = false;
  private errorUz: string | null = null;
  private joinTimeoutId: number | null = null;
  private createRetries = 0;
  private destroyed = false;

  constructor(callbacks: CoopManagerCallbacks) {
    this.callbacks = callbacks;
  }

  public getSnapshot(): CoopUiSnapshot {
    return {
      role: this.role,
      status: this.status,
      code: this.code,
      partnerConnected: this.partnerConnected,
      errorUz: this.errorUz,
    };
  }

  private emit(): void {
    this.callbacks.onUiChange(this.getSnapshot());
  }

  private clearJoinTimer(): void {
    if (this.joinTimeoutId !== null) {
      window.clearTimeout(this.joinTimeoutId);
      this.joinTimeoutId = null;
    }
  }

  private cleanupConnections(): void {
    this.clearJoinTimer();
    if (this.conn) {
      try {
        this.conn.close();
      } catch {
        // ignore close errors
      }
      this.conn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore destroy errors
      }
      this.peer = null;
    }
  }

  public disconnect(): void {
    this.cleanupConnections();
    this.role = 'none';
    this.status = 'idle';
    this.code = null;
    this.partnerConnected = false;
    this.errorUz = null;
    this.createRetries = 0;
    this.emit();
  }

  public destroy(): void {
    this.destroyed = true;
    this.cleanupConnections();
  }

  public createWorld(): void {
    this.cleanupConnections();
    this.role = 'host';
    this.status = 'creating';
    this.partnerConnected = false;
    this.errorUz = null;
    this.createRetries = 0;
    this.attemptCreatePeer();
  }

  private attemptCreatePeer(): void {
    if (this.destroyed) return;
    const freshCode = generateFreshFourDigitCode(this.lastCreatedCode);
    this.lastCreatedCode = freshCode;
    this.code = freshCode;
    this.emit();

    const peerId = `${PEER_PREFIX}${freshCode}`;
    const peer = new Peer(peerId, PEER_CONFIG);
    this.peer = peer;

    peer.on('open', () => {
      if (this.peer !== peer || this.destroyed) return;
      this.status = 'waiting';
      this.errorUz = null;
      this.emit();
    });

    peer.on('connection', (incoming) => {
      if (this.peer !== peer || this.destroyed) {
        incoming.close();
        return;
      }
      if (this.conn && this.conn.open) {
        incoming.close();
        return;
      }
      this.attachDataConnection(incoming);
    });

    peer.on('error', (err) => {
      if (this.peer !== peer || this.destroyed) return;
      const errType = (err as { type?: string } | null)?.type;
      if (errType === 'unavailable-id' && this.createRetries < 8) {
        this.createRetries += 1;
        this.cleanupConnections();
        this.attemptCreatePeer();
        return;
      }
      this.status = 'error';
      this.errorUz =
        errType === 'network' || errType === 'server-error' || errType === 'socket-error'
          ? "PeerJS serveriga ulanib bo'lmadi. Internetni tekshiring."
          : "Olam yaratishda xatolik yuz berdi. Qayta urinib ko'ring.";
      this.emit();
    });

    peer.on('disconnected', () => {
      if (this.peer !== peer || this.destroyed) return;
      try {
        peer.reconnect();
      } catch {
        // ignore reconnect errors
      }
    });
  }

  public joinWorld(rawCode: string): void {
    const cleanCode = rawCode.replace(/\D/g, '').slice(0, 4);
    if (cleanCode.length !== 4 || Number(cleanCode) < 1000) {
      this.role = 'guest';
      this.status = 'error';
      this.code = cleanCode || null;
      this.partnerConnected = false;
      this.errorUz = "1000 dan 9999 gacha bo'lgan 4 xonali kodni kiriting.";
      this.emit();
      return;
    }

    this.cleanupConnections();
    this.role = 'guest';
    this.status = 'joining';
    this.code = cleanCode;
    this.partnerConnected = false;
    this.errorUz = null;
    this.emit();

    const peer = new Peer(PEER_CONFIG);
    this.peer = peer;

    this.joinTimeoutId = window.setTimeout(() => {
      if (!this.partnerConnected && this.peer === peer && !this.destroyed) {
        this.cleanupConnections();
        this.status = 'error';
        this.errorUz = `${cleanCode} kodli olam topilmadi yoki javob bermadi.`;
        this.emit();
      }
    }, 12000);

    peer.on('open', () => {
      if (this.peer !== peer || this.destroyed) return;
      const targetId = `${PEER_PREFIX}${cleanCode}`;
      const conn = peer.connect(targetId, { reliable: true });
      this.attachDataConnection(conn);
    });

    peer.on('error', (err) => {
      if (this.peer !== peer || this.destroyed) return;
      this.clearJoinTimer();
      const errType = (err as { type?: string } | null)?.type;
      this.status = 'error';
      this.partnerConnected = false;
      this.errorUz =
        errType === 'peer-unavailable'
          ? `${cleanCode} kodli olam topilmadi.`
          : errType === 'network' || errType === 'server-error'
            ? "Internet aloqasini tekshiring."
            : "Ulanishda xatolik yuz berdi. Kodni tekshiring.";
      this.emit();
    });
  }

  private attachDataConnection(conn: DataConnection): void {
    this.conn = conn;

    conn.on('open', () => {
      if (this.conn !== conn || this.destroyed) return;
      this.clearJoinTimer();
      this.status = 'connected';
      this.partnerConnected = true;
      this.errorUz = null;
      this.emit();
      this.callbacks.onPartnerConnected();
    });

    conn.on('data', (raw) => {
      if (this.conn !== conn || this.destroyed) return;
      if (raw && typeof raw === 'object' && 'kind' in raw) {
        this.callbacks.onPacket(raw as CoopPacket);
      }
    });

    conn.on('close', () => {
      if (this.conn !== conn || this.destroyed) return;
      this.clearJoinTimer();
      this.conn = null;
      const wasConnected = this.partnerConnected;
      this.partnerConnected = false;
      this.status = this.role === 'host' ? 'waiting' : 'error';
      this.errorUz =
        this.role === 'host'
          ? "Do'stingiz chiqib ketdi. Yangi ulanish kutilmoqda."
          : "Mezbon bilan aloqa uzildi.";
      this.emit();
      if (wasConnected) {
        this.callbacks.onPartnerDisconnected();
      }
    });

    conn.on('error', () => {
      if (this.conn !== conn || this.destroyed) return;
      this.clearJoinTimer();
      this.partnerConnected = false;
      this.status = 'error';
      this.errorUz = "Aloqa xatoligi yuz berdi.";
      this.emit();
    });
  }

  public send(packet: CoopPacket): void {
    if (!this.conn || !this.conn.open) return;
    try {
      this.conn.send(packet);
    } catch {
      // ignore transient send errors
    }
  }
}
