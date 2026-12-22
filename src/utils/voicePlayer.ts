let currentAudio: HTMLAudioElement | null = null;
let currentUrl: string | null = null;

export function stopVoicePlayback(): void {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
  if (currentUrl) {
    URL.revokeObjectURL(currentUrl);
    currentUrl = null;
  }
}

export async function playBase64Audio(
  base64: string,
  mimeType = 'audio/mpeg'
): Promise<void> {
  stopVoicePlayback();
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  currentUrl = URL.createObjectURL(blob);
  const audio = new Audio(currentUrl);
  currentAudio = audio;
  audio.onended = () => stopVoicePlayback();
  await audio.play();
}
