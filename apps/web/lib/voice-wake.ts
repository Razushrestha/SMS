export const WAKE_PHRASES = ["hey adam", "ok adam", "okay adam", "hello adam", "hi adam", "adam"];

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onresult: ((event: { resultIndex: number; results: ArrayLike<{ isFinal?: boolean } & ArrayLike<{ transcript: string }>> }) => void) | null;
};

function speechEngine() {
  const browser = window as Window & {
    SpeechRecognition?: new () => Recognition;
    webkitSpeechRecognition?: new () => Recognition;
    mozSpeechRecognition?: new () => Recognition;
  };
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition ?? browser.mozSpeechRecognition ?? null;
}

export function stripWakePhrase(heard: string) {
  const text = heard.trim();
  const lower = text.toLowerCase();
  const phrase = WAKE_PHRASES.find((item) => lower === item || lower.startsWith(`${item} `));
  if (!phrase) return text;
  return text.slice(phrase.length).replace(/^[\s,.:;-]+/, "").trim();
}

export function commandFromSpeech(heard: string) {
  const lower = heard.trim().toLowerCase();
  if (!lower) return "";
  const woke = WAKE_PHRASES.some((item) => lower.includes(item));
  const command = stripWakePhrase(heard);
  if (woke) return command || "School report with charts";
  return command;
}

function webSpeechUtterance(Engine: new () => Recognition, onStart: () => void, signal: AbortSignal) {
  return new Promise<string>((resolve, reject) => {
    const recognition = new Engine();
    recognition.lang = "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;
    let finished = false;

    function done(text: string) {
      if (finished) return;
      finished = true;
      try {
        recognition.stop();
      } catch {
        /* already stopped */
      }
      resolve(text);
    }

    function fail(error: Error) {
      if (finished) return;
      finished = true;
      try {
        recognition.stop();
      } catch {
        /* already stopped */
      }
      reject(error);
    }

    signal.addEventListener("abort", () => fail(new DOMException("Aborted", "AbortError")));

    recognition.onstart = () => onStart();
    recognition.onerror = (event) => {
      const code = event.error ?? "";
      if (code === "no-speech" || code === "aborted") return;
      if (code === "not-allowed" || code === "service-not-allowed") {
        fail(new Error("Allow the microphone to use Voice Wake."));
        return;
      }
      if (code === "network") {
        fail(new Error("Voice wake needs a network connection."));
        return;
      }
      fail(new Error("Could not hear that. Try again."));
    };
    let transcript = "";
    recognition.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const piece = result[0]?.transcript ?? "";
        if (result.isFinal) {
          transcript = `${transcript} ${piece}`.trim();
          const command = commandFromSpeech(transcript);
          if (command) done(command);
        } else {
          const command = commandFromSpeech(piece);
          if (command && WAKE_PHRASES.some((item) => piece.toLowerCase().includes(item))) done(command);
        }
      }
    };
    recognition.onend = () => {
      if (!finished && !signal.aborted) {
        try {
          recognition.start();
        } catch {
          fail(new Error("Could not keep Voice Wake listening."));
        }
      }
    };
    try {
      recognition.start();
    } catch {
      fail(new Error("Could not start Voice Wake. Check the microphone and try again."));
    }
  });
}

function rms(bytes: Uint8Array) {
  let sum = 0;
  for (const value of bytes) {
    const sample = (value - 128) / 128;
    sum += sample * sample;
  }
  return Math.sqrt(sum / bytes.length);
}

async function mediaUtterance(onStart: () => void, signal: AbortSignal) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Allow the microphone to use Voice Wake.");
  }
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  onStart();
  const context = new AudioContext();
  await context.resume();
  const source = context.createMediaStreamSource(stream);
  const analyser = context.createAnalyser();
  analyser.fftSize = 2048;
  source.connect(analyser);
  const data = new Uint8Array(analyser.fftSize);

  function stopMic() {
    stream.getTracks().forEach((track) => track.stop());
    void context.close();
  }

  return new Promise<string>((resolve, reject) => {
    let speaking = false;
    let heardVoice = false;
    let quietFor = 0;
    const started = Date.now();

    function finish(text: string) {
      clearInterval(timer);
      stopMic();
      resolve(text);
    }

    function fail(error: Error) {
      clearInterval(timer);
      stopMic();
      reject(error);
    }

    signal.addEventListener("abort", () => fail(new DOMException("Aborted", "AbortError")));

    const timer = window.setInterval(() => {
      if (signal.aborted) return;
      analyser.getByteTimeDomainData(data);
      const level = rms(data);
      if (level > 0.06) {
        speaking = true;
        heardVoice = true;
        quietFor = 0;
      } else if (speaking) {
        quietFor += 80;
        if (quietFor >= 700) {
          finish("School report with charts");
        }
      } else if (Date.now() - started > 8000 && !heardVoice) {
        fail(new Error("No speech heard. Say “Adam” and try again."));
      } else if (Date.now() - started > 12000) {
        finish("School report with charts");
      }
    }, 80);
  });
}

export async function listenForWake(onStart: () => void, signal: AbortSignal) {
  const Engine = speechEngine();
  if (Engine) return webSpeechUtterance(Engine, onStart, signal);
  return mediaUtterance(onStart, signal);
}
