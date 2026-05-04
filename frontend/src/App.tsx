import { useState } from 'react';
import { ThemeProvider } from 'next-themes';
import { Toaster } from '@/components/ui/sonner';
import { Header } from './components/Header';
import { VoiceInterface } from './components/VoiceInterface';
import { SettingsDialog } from './components/SettingsDialog';
import { CompatibilityWarning } from './components/CompatibilityWarning';
import { Footer } from './components/Footer';

export type Language = 'English' | 'French';
export type Voice = 'alloy' | 'echo' | 'shimmer';

function App() {
    const [apiKey, setApiKey] = useState<string>('');
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [language, setLanguage] = useState<Language>('English');
    const [voice, setVoice] = useState<Voice>('alloy');

    return (
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
            <div className="flex min-h-screen flex-col bg-gradient-to-br from-background via-background to-accent/5">
                <Header onOpenSettings={() => setIsSettingsOpen(true)} />
                
                <main className="flex flex-1 flex-col items-center justify-center px-4 py-8">
                    <CompatibilityWarning />
                    
                    <div className="w-full max-w-2xl space-y-8">
                        <div className="text-center space-y-4">
                            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
                                Voice Chat with GPT-4o
                            </h1>
                            <p className="text-lg text-muted-foreground max-w-xl mx-auto">
                                Hold the button to speak, release to hear the AI response. 
                                Your conversations happen in real-time.
                            </p>
                        </div>

                        <VoiceInterface 
                            apiKey={apiKey} 
                            onOpenSettings={() => setIsSettingsOpen(true)}
                            language={language}
                            onLanguageChange={setLanguage}
                            voice={voice}
                            onVoiceChange={setVoice}
                        />
                    </div>
                </main>

                <Footer />

                <SettingsDialog
                    open={isSettingsOpen}
                    onOpenChange={setIsSettingsOpen}
                    apiKey={apiKey}
                    onApiKeyChange={setApiKey}
                />

                <Toaster />
            </div>
        </ThemeProvider>
    );
}

export default App;
