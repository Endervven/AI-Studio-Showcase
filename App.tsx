
import React, { useState, useCallback } from 'react';
import { ChatBot } from './components/ChatBot';
import { ImageStudio } from './components/ImageStudio';
import { AudioSuite } from './components/AudioSuite';
import { ResearchLab } from './components/ResearchLab';
import { BotIcon, ImageIcon, MicIcon, SearchIcon, SparklesIcon } from './components/Icons';

type Tab = 'chat' | 'image' | 'audio' | 'research';

const TABS: { id: Tab; name: string; icon: React.FC<React.SVGProps<SVGSVGElement>> }[] = [
    { id: 'chat', name: 'Chat', icon: BotIcon },
    { id: 'image', name: 'Image Studio', icon: ImageIcon },
    { id: 'audio', name: 'Audio Suite', icon: MicIcon },
    { id: 'research', name: 'Research Lab', icon: SearchIcon },
];

const App: React.FC = () => {
    const [activeTab, setActiveTab] = useState<Tab>('chat');

    const renderContent = useCallback(() => {
        switch (activeTab) {
            case 'chat':
                return <ChatBot />;
            case 'image':
                return <ImageStudio />;
            case 'audio':
                return <AudioSuite />;
            case 'research':
                return <ResearchLab />;
            default:
                return null;
        }
    }, [activeTab]);

    return (
        <div className="min-h-screen bg-dark-bg text-dark-text flex flex-col">
            <header className="bg-dark-card border-b border-dark-border p-4 shadow-md sticky top-0 z-10">
                <div className="container mx-auto flex justify-between items-center">
                    <div className="flex items-center space-x-3">
                        <SparklesIcon className="w-8 h-8 text-brand-primary" />
                        <h1 className="text-2xl font-bold text-white">AI Studio Showcase</h1>
                    </div>
                    <nav className="hidden md:flex items-center space-x-2">
                        {TABS.map((tab) => (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={`flex items-center space-x-2 px-4 py-2 rounded-md transition-all duration-200 ${
                                    activeTab === tab.id
                                        ? 'bg-brand-primary text-white shadow-lg'
                                        : 'hover:bg-dark-border'
                                }`}
                            >
                                <tab.icon className="w-5 h-5" />
                                <span>{tab.name}</span>
                            </button>
                        ))}
                    </nav>
                </div>
            </header>

            <main className="flex-grow container mx-auto p-4 md:p-8">
                {renderContent()}
            </main>
            
            <nav className="md:hidden bg-dark-card border-t border-dark-border p-2 fixed bottom-0 left-0 right-0 z-10 flex justify-around">
                 {TABS.map((tab) => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex flex-col items-center justify-center p-2 rounded-md transition-colors duration-200 w-1/4 ${
                            activeTab === tab.id ? 'text-brand-primary' : 'text-dark-text-secondary'
                        }`}
                    >
                        <tab.icon className="w-6 h-6 mb-1" />
                        <span className="text-xs">{tab.name}</span>
                    </button>
                ))}
            </nav>
            <div className="md:hidden h-20"></div> 
        </div>
    );
};

export default App;
