
import React, { useState, useCallback, useEffect } from 'react';
import { groundedSearch, advancedTextAnalysis, quickResponse } from '../services/geminiService';
import { LoaderIcon, SearchIcon, BrainCircuitIcon, GlobeIcon, MapPinIcon, ExternalLinkIcon } from './Icons';
import type { GroundingChunk } from '../types';

type SearchMode = 'web' | 'maps';

// --- Grounded Search Component ---
const GroundedSearch: React.FC = () => {
    const [mode, setMode] = useState<SearchMode>('web');
    const [prompt, setPrompt] = useState('');
    const [result, setResult] = useState<string | null>(null);
    const [chunks, setChunks] = useState<GroundingChunk[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [location, setLocation] = useState<GeolocationCoordinates | null>(null);

    useEffect(() => {
        if (mode === 'maps' && !location) {
            navigator.geolocation.getCurrentPosition(
                (position) => setLocation(position.coords),
                (err) => setError('Could not get location for Maps search. Please grant permission.')
            );
        }
    }, [mode, location]);

    const handleSearch = useCallback(async () => {
        if (!prompt) return;
        setIsLoading(true);
        setError(null);
        setResult(null);
        setChunks([]);

        try {
            const { text, chunks } = await groundedSearch(prompt, mode === 'maps', location);
            setResult(text);
            setChunks(chunks);
        } catch (err: any) {
            setError(err.message || 'An error occurred during search.');
        } finally {
            setIsLoading(false);
        }
    }, [prompt, mode, location]);
    
    return (
        <div className="space-y-4">
            <h3 className="text-lg font-bold">Grounded Answers</h3>
            <div className="flex bg-dark-border p-1 rounded-lg">
                <button onClick={() => setMode('web')} className={`w-1/2 flex items-center justify-center gap-2 py-2 rounded-md transition ${mode === 'web' ? 'bg-brand-primary text-white' : 'hover:bg-gray-700'}`}>
                    <GlobeIcon className="w-5 h-5"/> Web Search
                </button>
                <button onClick={() => setMode('maps')} className={`w-1/2 flex items-center justify-center gap-2 py-2 rounded-md transition ${mode === 'maps' ? 'bg-brand-primary text-white' : 'hover:bg-gray-700'}`}>
                    <MapPinIcon className="w-5 h-5"/> Local Search
                </button>
            </div>
            <div className="flex space-x-2">
                <input
                    type="text"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                    placeholder={mode === 'web' ? "Ask about recent events..." : "Find restaurants near me..."}
                    className="flex-grow bg-dark-border rounded-lg p-2 focus:ring-2 focus:ring-brand-primary focus:outline-none"
                />
                <button onClick={handleSearch} disabled={isLoading} className="px-4 py-2 bg-brand-primary rounded-lg hover:bg-brand-secondary disabled:bg-gray-500">
                    {isLoading ? <LoaderIcon className="w-5 h-5"/> : <SearchIcon className="w-5 h-5" />}
                </button>
            </div>
            {error && <p className="text-sm text-red-400">{error}</p>}
            {isLoading && <div className="text-center p-4"><LoaderIcon className="w-8 h-8 mx-auto text-brand-primary"/></div>}
            {result && (
                <div className="bg-dark-border p-4 rounded-lg space-y-4">
                    <p className="whitespace-pre-wrap">{result}</p>
                    {chunks.length > 0 && (
                        <div>
                            <h4 className="font-semibold mb-2">Sources:</h4>
                            <ul className="list-disc list-inside text-sm space-y-1">
                                {chunks.map((chunk, index) => (
                                    <li key={index}>
                                        <a href={chunk.web?.uri || chunk.maps?.uri} target="_blank" rel="noopener noreferrer" className="text-brand-primary hover:underline">
                                            {chunk.web?.title || chunk.maps?.title} <ExternalLinkIcon className="inline w-4 h-4"/>
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

// --- Advanced Analysis Component ---
const AdvancedAnalysis: React.FC = () => {
    const [prompt, setPrompt] = useState('');
    const [result, setResult] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleAnalyze = useCallback(async () => {
        if (!prompt) return;
        setIsLoading(true);
        setError(null);
        try {
            const res = await advancedTextAnalysis(prompt);
            setResult(res);
        } catch(err: any) {
            setError(err.message || 'Analysis failed.');
        } finally {
            setIsLoading(false);
        }
    }, [prompt]);

    return (
        <div className="space-y-4">
            <h3 className="text-lg font-bold flex items-center gap-2"><BrainCircuitIcon/> Pro Model with Thinking</h3>
            <p className="text-sm text-dark-text-secondary">For complex tasks like coding, planning, or deep analysis. This may take longer.</p>
            <textarea
                rows={5}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Enter a complex prompt, describe a video scene for analysis, or ask for detailed code..."
                className="w-full bg-dark-border rounded-lg p-2 focus:ring-2 focus:ring-brand-primary focus:outline-none"
            />
            <button onClick={handleAnalyze} disabled={isLoading} className="w-full py-2 bg-brand-secondary hover:bg-purple-700 disabled:bg-gray-500 rounded-lg font-semibold">
                {isLoading ? 'Thinking...' : 'Analyze'}
            </button>
            {error && <p className="text-sm text-red-400">{error}</p>}
            {isLoading && <div className="text-center"><LoaderIcon className="w-6 h-6 mx-auto"/></div>}
            {result && <div className="bg-dark-border p-4 rounded-lg whitespace-pre-wrap max-h-60 overflow-y-auto">{result}</div>}
        </div>
    );
};

// --- Low Latency Demo ---
const LowLatencyDemo: React.FC = () => {
    const [prompt, setPrompt] = useState('');
    const [result, setResult] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);

    const handleQuickResponse = useCallback(async (p: string) => {
        if(!p) return;
        setIsLoading(true);
        const res = await quickResponse(p);
        setResult(res);
        setIsLoading(false);
    }, []);

    useEffect(() => {
        const handler = setTimeout(() => {
            if (prompt) handleQuickResponse(prompt);
        }, 500); // Debounce
        return () => clearTimeout(handler);
    }, [prompt, handleQuickResponse]);
    
    return (
        <div className="space-y-4">
             <h3 className="text-lg font-bold">Fast Response Demo</h3>
             <p className="text-sm text-dark-text-secondary">Powered by Flash-Lite for low-latency answers. Type to get an instant response.</p>
             <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="e.g., What is the capital of France?"
                className="w-full bg-dark-border rounded-lg p-2 focus:ring-2 focus:ring-brand-primary focus:outline-none"
            />
            <div className="bg-dark-border p-4 rounded-lg min-h-[50px]">
                {isLoading ? <LoaderIcon className="w-5 h-5"/> : <p>{result}</p>}
            </div>
        </div>
    );
};

export const ResearchLab: React.FC = () => {
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="bg-dark-card p-6 rounded-xl shadow-2xl space-y-6">
                <GroundedSearch />
            </div>
            <div className="bg-dark-card p-6 rounded-xl shadow-2xl space-y-8">
                <AdvancedAnalysis />
                <hr className="border-dark-border"/>
                <LowLatencyDemo />
            </div>
        </div>
    );
};
