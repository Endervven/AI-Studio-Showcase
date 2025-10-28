
import React, { useState, useCallback } from 'react';
import { generateImage, analyzeAndEditImage, understandImage, fileToBase64 } from '../services/geminiService';
import { LoaderIcon, UploadIcon, WandIcon, SparklesIcon, SearchIcon } from './Icons';

type StudioMode = 'generate' | 'edit' | 'understand';

const ImageUploadArea: React.FC<{onImageSelect: (file: File) => void; imagePreview: string | null}> = ({ onImageSelect, imagePreview }) => {
    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        if (event.target.files && event.target.files[0]) {
            onImageSelect(event.target.files[0]);
        }
    };

    const handleDrop = (event: React.DragEvent<HTMLLabelElement>) => {
        event.preventDefault();
        if (event.dataTransfer.files && event.dataTransfer.files[0]) {
            onImageSelect(event.dataTransfer.files[0]);
        }
    };

    return (
        <label
            onDrop={handleDrop}
            onDragOver={(e) => e.preventDefault()}
            className="cursor-pointer w-full h-64 border-2 border-dashed border-dark-border rounded-lg flex flex-col items-center justify-center text-dark-text-secondary hover:bg-dark-border hover:border-brand-primary transition-colors"
        >
            {imagePreview ? (
                <img src={imagePreview} alt="Preview" className="max-w-full max-h-full object-contain rounded-md" />
            ) : (
                <>
                    <UploadIcon className="w-12 h-12 mb-2" />
                    <p className="font-semibold">Click to upload or drag & drop</p>
                    <p className="text-sm">PNG, JPG, WEBP, etc.</p>
                </>
            )}
            <input type="file" onChange={handleFileChange} accept="image/*" className="hidden" />
        </label>
    );
};


export const ImageStudio: React.FC = () => {
    const [mode, setMode] = useState<StudioMode>('generate');
    const [prompt, setPrompt] = useState('');
    const [aspectRatio, setAspectRatio] = useState('1:1');
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [imagePreview, setImagePreview] = useState<string | null>(null);
    const [result, setResult] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleImageSelect = (file: File) => {
        setImageFile(file);
        setImagePreview(URL.createObjectURL(file));
        setResult(null);
    };

    const handleSubmit = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        setResult(null);

        try {
            if (mode === 'generate') {
                if (!prompt) { setError("Prompt is required for generation."); return; }
                const generatedImage = await generateImage(prompt, aspectRatio);
                setResult(generatedImage);
            } else {
                if (!prompt) { setError("Prompt is required for this action."); return; }
                if (!imageFile) { setError("An image is required for this action."); return; }
                
                const base64Image = await fileToBase64(imageFile);

                if (mode === 'edit') {
                    const editedImage = await analyzeAndEditImage(prompt, base64Image, imageFile.type);
                    setResult(editedImage);
                } else if (mode === 'understand') {
                    const analysisText = await understandImage(prompt, base64Image, imageFile.type);
                    setResult(analysisText);
                }
            }
        } catch (err: any) {
            console.error(err);
            setError(err.message || 'An unexpected error occurred.');
        } finally {
            setIsLoading(false);
        }
    }, [mode, prompt, aspectRatio, imageFile]);

    const renderResult = () => {
        if (isLoading) {
            return (
                <div className="w-full h-full bg-dark-border rounded-lg flex items-center justify-center">
                    <LoaderIcon className="w-16 h-16 text-brand-primary" />
                </div>
            );
        }
        if (error) {
            return <div className="text-red-400 p-4 bg-red-900/50 rounded-lg">{error}</div>;
        }
        if (result) {
            if (mode === 'understand') {
                return (
                    <div className="bg-dark-border p-4 rounded-lg overflow-y-auto max-h-full">
                        <p className="whitespace-pre-wrap">{result}</p>
                    </div>
                );
            }
            return <img src={result} alt="Generated result" className="w-full h-full object-contain rounded-lg" />;
        }
        return <div className="w-full h-full bg-dark-border rounded-lg flex items-center justify-center text-dark-text-secondary">Your result will appear here</div>;
    };
    
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="bg-dark-card p-6 rounded-xl shadow-2xl space-y-6">
                <div className="flex bg-dark-border p-1 rounded-lg">
                    <button onClick={() => setMode('generate')} className={`w-1/3 py-2 rounded-md transition ${mode === 'generate' ? 'bg-brand-primary text-white' : 'hover:bg-gray-700'}`}>Generate</button>
                    <button onClick={() => setMode('edit')} className={`w-1/3 py-2 rounded-md transition ${mode === 'edit' ? 'bg-brand-primary text-white' : 'hover:bg-gray-700'}`}>Edit</button>
                    <button onClick={() => setMode('understand')} className={`w-1/3 py-2 rounded-md transition ${mode === 'understand' ? 'bg-brand-primary text-white' : 'hover:bg-gray-700'}`}>Understand</button>
                </div>
                
                {mode !== 'generate' && (
                    <ImageUploadArea onImageSelect={handleImageSelect} imagePreview={imagePreview} />
                )}
                
                <div>
                    <label htmlFor="prompt" className="block text-sm font-medium mb-2">Prompt</label>
                    <textarea
                        id="prompt"
                        rows={4}
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        className="w-full bg-dark-border rounded-lg p-2 focus:ring-2 focus:ring-brand-primary focus:outline-none"
                        placeholder={
                            mode === 'generate' ? "A photorealistic image of..." :
                            mode === 'edit' ? "Add a retro filter..." :
                            "What is in this image?"
                        }
                    />
                </div>
                
                {mode === 'generate' && (
                    <div>
                        <label htmlFor="aspectRatio" className="block text-sm font-medium mb-2">Aspect Ratio</label>
                        <select
                            id="aspectRatio"
                            value={aspectRatio}
                            onChange={(e) => setAspectRatio(e.target.value)}
                            className="w-full bg-dark-border rounded-lg p-2 focus:ring-2 focus:ring-brand-primary focus:outline-none"
                        >
                            <option value="1:1">Square (1:1)</option>
                            <option value="16:9">Landscape (16:9)</option>
                            <option value="9:16">Portrait (9:16)</option>
                            <option value="4:3">Standard (4:3)</option>
                            <option value="3:4">Tall (3:4)</option>
                        </select>
                    </div>
                )}
                
                <button
                    onClick={handleSubmit}
                    disabled={isLoading}
                    className="w-full flex items-center justify-center gap-2 bg-brand-primary text-white font-bold py-3 rounded-lg hover:bg-brand-secondary transition disabled:bg-gray-500"
                >
                    {isLoading ? <LoaderIcon className="w-5 h-5" /> : 
                        mode === 'generate' ? <SparklesIcon className="w-5 h-5"/> :
                        mode === 'edit' ? <WandIcon className="w-5 h-5"/> :
                        <SearchIcon className="w-5 h-5" />
                    }
                    <span>{isLoading ? 'Processing...' : 'Submit'}</span>
                </button>
            </div>
            <div className="bg-dark-card p-6 rounded-xl shadow-2xl min-h-[50vh]">
                {renderResult()}
            </div>
        </div>
    );
};
