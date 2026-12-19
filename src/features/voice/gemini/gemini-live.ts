import { bytesToBase64, INPUT_MIME_TYPE } from "../audio/pcm";
import type { CloseReason, VoiceConnection, VoiceProvider, VoiceSessionGrant } from "../provider";
import {
  audioMessage,
  noteMessage,
  openingMessage,
  parseServerMessage,
  setupMessage,
  toVoiceEvents,
} from "./protocol";

const HOST = "wss://generativelanguage.googleapis.com";

/** Ephemeral tokens connect to the *Constrained* method, with the token as `access_token` (as the SDK does). */
export const liveUrl = (grant: VoiceSessionGrant) =>
  `${HOST}/ws/google.ai.generativelanguage.${grant.apiVersion}.GenerativeService.BidiGenerateContentConstrained` +
  `?access_token=${encodeURIComponent(grant.token)}`;

/** 1000 = we closed normally; 1008 = policy (token expired, or the 120 s inactivity limit). */
const closeReason = (code: number, closedByUs: boolean): CloseReason => {
  if (closedByUs || code === 1000) return "ended";
  return code === 1008 ? "expired" : "lost";
};

/** Frames may be text or binary JSON; arraybuffer mode lets us decode synchronously and keep chunk order. */
const frameText = (data: unknown) => {
  if (typeof data === "string") return data;
  return data instanceof ArrayBuffer ? new TextDecoder().decode(data) : "";
};

export const geminiLiveProvider: VoiceProvider = {
  connect(grant, onEvent) {
    return new Promise<VoiceConnection>((resolve, reject) => {
      const socket = new WebSocket(liveUrl(grant));
      socket.binaryType = "arraybuffer";
      let ready = false;
      let closedByUs = false;

      const connection: VoiceConnection = {
        sendAudio: (pcm) => {
          if (socket.readyState === WebSocket.OPEN)
            socket.send(audioMessage(bytesToBase64(pcm), INPUT_MIME_TYPE));
        },
        sendNote: (text) => {
          if (socket.readyState === WebSocket.OPEN) socket.send(noteMessage(text));
        },
        close: () => {
          closedByUs = true;
          socket.close(1000, "call ended");
        },
      };

      socket.onopen = () => socket.send(setupMessage(grant.model));

      socket.onmessage = (event: MessageEvent) => {
        const message = parseServerMessage(frameText(event.data));
        if (!message) return;
        if (message.setupComplete && !ready) {
          ready = true;
          socket.send(openingMessage());
          resolve(connection);
        }
        toVoiceEvents(message).forEach(onEvent);
      };

      socket.onclose = (event) => {
        if (!ready)
          reject(new Error(`Live session closed during setup (${event.code}) ${event.reason}`.trim()));
        else onEvent({ type: "closed", reason: closeReason(event.code, closedByUs), detail: event.reason });
      };
    });
  },
};
