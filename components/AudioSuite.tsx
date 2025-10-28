
import React, { useState, useRef, useCallback } from 'react';
import { generateSpeech, connectLive, connectForTranscription } from '../services/geminiService';
import { LoaderIcon, MicIcon, StopCircleIcon, PlayIcon, WandIcon } from './Icons';

// --- Audio Utility Functions ---
// These functions are required for decoding raw PCM audio from the API.
const decode = (base64: string) => {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
};

const decodeAudioData = async (
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> => {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
};

const encode = (bytes: Uint8Array) => {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

// --- Live Conversation Component ---
const LiveConversation: React.FC = () => {
    const [isLive, setIsLive] = useState(false);
    const [transcripts, setTranscripts] = useState<{user: string; model: string}[]>([]);
    const [status, setStatus] = useState('Idle');
    
    const sessionRef = useRef<any>(null);
    const mediaStreamRef = useRef<MediaStream | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
    const outputAudioContextRef = useRef<AudioContext | null>(null);
    
    const currentUserTranscript = useRef('');
    const currentModelTranscript = useRef('');
    
    const startConversation = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            mediaStreamRef.current = stream;
            setIsLive(true);
            setStatus('Connecting...');

            const sessionPromise = connectLive({
                onopen: () => {
                    setStatus('Connected. Speak now.');
                    const inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
                    audioContextRef.current = inputAudioContext;
                    
                    const source = inputAudioContext.createMediaStreamSource(stream);
                    const scriptProcessor = inputAudioContext.createScriptProcessor(4096, 1, 1);
                    scriptProcessorRef.current = scriptProcessor;
                    
                    scriptProcessor.onaudioprocess = (event: AudioProcessingEvent) => {
                        const inputData = event.inputBuffer.getChannelData(0);
                        const l = inputData.length;
                        const int16 = new Int16Array(l);
                        for (let i = 0; i < l; i++) int16[i] = inputData[i] * 32768;
                        
                        const pcmBlob = {
                            data: encode(new Uint8Array(int16.buffer)),
                            mimeType: 'audio/pcm;rate=16000',
                        };
                        
                        sessionPromise.then(session => session.sendRealtimeInput({ media: pcmBlob }));
                    };
                    source.connect(scriptProcessor);
                    scriptProcessor.connect(inputAudioContext.destination);
                },
                onmessage: async (message: any) => {
                    if (message.serverContent?.inputTranscription) {
                        currentUserTranscript.current += message.serverContent.inputTranscription.text;
                    }
                    if (message.serverContent?.outputTranscription) {
                        currentModelTranscript.current += message.serverContent.outputTranscription.text;
                    }
                    if (message.serverContent?.turnComplete) {
                        const finalUser = currentUserTranscript.current;
                        const finalModel = currentModelTranscript.current;
                        if(finalUser || finalModel){
                             setTranscripts(prev => [...prev, {user: finalUser, model: finalModel}]);
                        }
                        currentUserTranscript.current = '';
                        currentModelTranscript.current = '';
                    }

                    const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
                    if (base64Audio) {
                        if (!outputAudioContextRef.current) {
                            outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
                        }
                        const audioBuffer = await decodeAudioData(decode(base64Audio), outputAudioContextRef.current, 24000, 1);
                        const source = outputAudioContextRef.current.createBufferSource();
                        source.buffer = audioBuffer;
                        source.connect(outputAudioContextRef.current.destination);
                        source.start();
                    }
                },
                onerror: (e: ErrorEvent) => {
                    console.error('Live error:', e);
                    setStatus(`Error: ${e.message}`);
                    stopConversation();
                },
                onclose: () => {
                    setStatus('Connection closed.');
                    stopConversation();
                },
            });
            sessionRef.current = await sessionPromise;

        } catch (err) {
            console.error('Failed to start conversation:', err);
            setStatus('Error: Could not access microphone.');
            setIsLive(false);
        }
    };

    const stopConversation = () => {
        if (sessionRef.current) {
            sessionRef.current.close();
            sessionRef.current = null;
        }
        if (mediaStreamRef.current) {
            mediaStreamRef.current.getTracks().forEach(track => track.stop());
            mediaStreamRef.current = null;
        }
        if (scriptProcessorRef.current) {
            scriptProcessorRef.current.disconnect();
            scriptProcessorRef.current = null;
        }
        if(audioContextRef.current){
            audioContextRef.current.close();
            audioContextRef.current = null;
        }
        if (outputAudioContextRef.current) {
            outputAudioContextRef.current.close();
            outputAudioContextRef.current = null;
        }
        setIsLive(false);
        setStatus('Idle');
    };

    return (
        <div className="space-y-4">
            <div className="flex justify-between items-center">
                <h3 className="text-lg font-bold">Live Conversation</h3>
                <button
                    onClick={isLive ? stopConversation : startConversation}
                    className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition-colors ${
                        isLive ? 'bg-red-600 hover:bg-red-700 text-white' : 'bg-green-600 hover:bg-green-700 text-white'
                    }`}
                >
                    {isLive ? <StopCircleIcon className="w-5 h-5"/> : <MicIcon className="w-5 h-5"/>}
                    {isLive ? 'Stop' : 'Start'}
                </button>
            </div>
            <p className="text-sm text-dark-text-secondary">Status: {status}</p>
            <div className="h-48 bg-dark-border rounded-lg p-2 overflow-y-auto space-y-2">
                {transcripts.map((t, i) => (
                    <div key={i}>
                        <p className="text-sm text-brand-primary">You: {t.user}</p>
                        <p className="text-sm text-dark-text">AI: {t.model}</p>
                    </div>
                ))}
            </div>
        </div>
    );
}

// --- Audio Transcription Component ---
const AudioTranscriber: React.FC = () => {
    const [isTranscribing, setIsTranscribing] = useState(false);
    const [transcript, setTranscript] = useState('');
    
    const sessionRef = useRef<any>(null);
    const mediaStreamRef = useRef<MediaStream | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);

    const startTranscription = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            mediaStreamRef.current = stream;
            setIsTranscribing(true);
            setTranscript('');

            const sessionPromise = connectForTranscription({
                onopen: () => {
                    const inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
                    audioContextRef.current = inputAudioContext;
                    
                    const source = inputAudioContext.createMediaStreamSource(stream);
                    const scriptProcessor = inputAudioContext.createScriptProcessor(4096, 1, 1);
                    scriptProcessorRef.current = scriptProcessor;
                    
                    scriptProcessor.onaudioprocess = (event: AudioProcessingEvent) => {
                        const inputData = event.inputBuffer.getChannelData(0);
                        const pcmBlob = {
                            data: encode(new Uint8Array(new Int16Array(inputData.map(v => v * 32768)).buffer)),
                            mimeType: 'audio/pcm;rate=16000',
                        };
                        sessionPromise.then(session => session.sendRealtimeInput({ media: pcmBlob }));
                    };
                    source.connect(scriptProcessor);
                    scriptProcessor.connect(inputAudioContext.destination);
                },
                onmessage: (message: any) => {
                    if (message.serverContent?.inputTranscription) {
                        setTranscript(prev => prev + message.serverContent.inputTranscription.text);
                    }
                },
                onerror: (e: ErrorEvent) => {
                    console.error('Transcription error:', e);
                    stopTranscription();
                },
                onclose: () => stopTranscription(),
            });
            sessionRef.current = await sessionPromise;
        } catch (err) {
            console.error('Failed to start transcription:', err);
            setIsTranscribing(false);
        }
    };
    
    const stopTranscription = () => {
        if (sessionRef.current) {
            sessionRef.current.close();
            sessionRef.current = null;
        }
        if (mediaStreamRef.current) {
            mediaStreamRef.current.getTracks().forEach(track => track.stop());
            mediaStreamRef.current = null;
        }
        if (scriptProcessorRef.current) scriptProcessorRef.current.disconnect();
        if (audioContextRef.current) audioContextRef.current.close();
        setIsTranscribing(false);
    };

    return (
        <div className="space-y-4">
            <h3 className="text-lg font-bold">Audio Transcription</h3>
            <button onClick={isTranscribing ? stopTranscription : startTranscription} className={`w-full py-2 rounded-lg font-semibold flex items-center justify-center gap-2 transition-colors ${isTranscribing ? 'bg-red-600 hover:bg-red-700' : 'bg-brand-primary hover:bg-brand-secondary'}`}>
                {isTranscribing ? <StopCircleIcon className="w-5 h-5"/> : <MicIcon className="w-5 h-5"/>}
                {isTranscribing ? 'Stop Transcribing' : 'Start Transcribing'}
            </button>
            <div className="h-24 bg-dark-border rounded-lg p-2 overflow-y-auto">
                <p className="text-sm">{transcript || 'Your transcription will appear here...'}</p>
            </div>
        </div>
    );
};


// --- Text-to-Speech Component ---
const TextToSpeech: React.FC = () => {
    const [text, setText] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string|null>(null);

    const handleSpeak = useCallback(async () => {
        if (!text.trim()) return;
        setIsLoading(true);
        setError(null);
        try {
            const base64Audio = await generateSpeech(text);
            const outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
            const audioBuffer = await decodeAudioData(decode(base64Audio), outputAudioContext, 24000, 1);
            const source = outputAudioContext.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(outputAudioContext.destination);
            source.start();
        } catch (err: any) {
            console.error(err);
            setError(err.message || 'Failed to generate speech.');
        } finally {
            setIsLoading(false);
        }
    }, [text]);

    return (
        <div className="space-y-4">
            <h3 className="text-lg font-bold">Text-to-Speech</h3>
            <textarea
                rows={3}
                value={text}
                onChange={(e) => setText(e.target.value)}
                className="w-full bg-dark-border rounded-lg p-2 focus:ring-2 focus:ring-brand-primary focus:outline-none"
                placeholder="Enter text to synthesize..."
            />
            <button onClick={handleSpeak} disabled={isLoading || !text.trim()} className="w-full py-2 rounded-lg font-semibold flex items-center justify-center gap-2 bg-brand-primary hover:bg-brand-secondary disabled:bg-gray-500">
                {isLoading ? <LoaderIcon className="w-5 h-5"/> : <PlayIcon className="w-5 h-5"/>}
                {isLoading ? 'Generating...' : 'Speak'}
            </button>
            {error && <p className="text-sm text-red-400">{error}</p>}
        </div>
    );
};


export const AudioSuite: React.FC = () => {
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="bg-dark-card p-6 rounded-xl shadow-2xl space-y-6">
                <LiveConversation />
            </div>
            <div className="bg-dark-card p-6 rounded-xl shadow-2xl space-y-8">
                <AudioTranscriber />
                <hr className="border-dark-border" />
                <TextToSpeech />
            </div>
        </div>
    );
};
