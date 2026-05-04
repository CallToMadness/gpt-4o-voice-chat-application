import { useState } from 'react';
import { Eye, EyeOff, Key, Loader2, CheckCircle2, XCircle } from 'lucide-react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { toast } from 'sonner';

interface SettingsDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    apiKey: string;
    onApiKeyChange: (key: string) => void;
}

type TestStatus = 'idle' | 'testing' | 'success' | 'error';

export function SettingsDialog({ open, onOpenChange, apiKey, onApiKeyChange }: SettingsDialogProps) {
    const [showKey, setShowKey] = useState(false);
    const [localKey, setLocalKey] = useState(apiKey);
    const [testStatus, setTestStatus] = useState<TestStatus>('idle');
    const [testMessage, setTestMessage] = useState('');

    const handleSave = () => {
        onApiKeyChange(localKey);
        onOpenChange(false);
        toast.success('API key saved');
    };

    const handleOpenChange = (newOpen: boolean) => {
        if (!newOpen) {
            setLocalKey(apiKey);
            setTestStatus('idle');
            setTestMessage('');
        }
        onOpenChange(newOpen);
    };

    const testApiKey = async () => {
        if (!localKey.trim()) {
            toast.error('Please enter an API key first');
            return;
        }

        setTestStatus('testing');
        setTestMessage('');

        try {
            const response = await fetch('https://api.openai.com/v1/models', {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${localKey}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                const data = await response.json();
                const hasRealtimeModel = data.data?.some((model: any) => 
                    model.id.includes('gpt-4o-realtime') || model.id.includes('realtime')
                );
                
                setTestStatus('success');
                if (hasRealtimeModel) {
                    setTestMessage('API key is valid and has access to Realtime API!');
                    toast.success('API key verified');
                } else {
                    setTestMessage('API key is valid, but Realtime API access not confirmed. You may need to request access.');
                    toast.success('API key verified');
                }
            } else if (response.status === 401) {
                setTestStatus('error');
                setTestMessage('Invalid API key. Please check your key and try again.');
                toast.error('Invalid API key');
            } else if (response.status === 429) {
                setTestStatus('error');
                setTestMessage('Rate limit exceeded. Please try again later.');
                toast.error('Rate limit exceeded');
            } else {
                setTestStatus('error');
                setTestMessage(`Error: ${response.status} ${response.statusText}`);
                toast.error('API key test failed');
            }
        } catch (error) {
            console.error('Error testing API key:', error);
            setTestStatus('error');
            if (error instanceof Error) {
                setTestMessage(`Network error: ${error.message}`);
            } else {
                setTestMessage('Failed to connect to OpenAI API. Check your network connection.');
            }
            toast.error('Connection failed');
        }
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Key className="h-5 w-5" />
                        Settings
                    </DialogTitle>
                    <DialogDescription>
                        Configure your OpenAI API key to use the voice chat feature.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 py-4">
                    <Alert>
                        <AlertDescription className="text-xs">
                            Your API key is stored only in memory during this session. 
                            It is never saved to disk or sent anywhere except directly to OpenAI's API.
                        </AlertDescription>
                    </Alert>

                    <div className="space-y-2">
                        <Label htmlFor="api-key">OpenAI API Key</Label>
                        <div className="relative">
                            <Input
                                id="api-key"
                                type={showKey ? 'text' : 'password'}
                                placeholder="sk-..."
                                value={localKey}
                                onChange={(e) => {
                                    setLocalKey(e.target.value);
                                    setTestStatus('idle');
                                    setTestMessage('');
                                }}
                                className="pr-10"
                            />
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                                onClick={() => setShowKey(!showKey)}
                            >
                                {showKey ? (
                                    <EyeOff className="h-4 w-4" />
                                ) : (
                                    <Eye className="h-4 w-4" />
                                )}
                            </Button>
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Get your API key from{' '}
                            <a
                                href="https://platform.openai.com/api-keys"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="underline hover:text-foreground"
                            >
                                OpenAI Platform
                            </a>
                        </p>
                    </div>

                    <div className="space-y-2">
                        <Button 
                            variant="outline" 
                            className="w-full"
                            onClick={testApiKey}
                            disabled={testStatus === 'testing' || !localKey.trim()}
                        >
                            {testStatus === 'testing' ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Testing...
                                </>
                            ) : testStatus === 'success' ? (
                                <>
                                    <CheckCircle2 className="mr-2 h-4 w-4 text-green-500" />
                                    Test API Key
                                </>
                            ) : testStatus === 'error' ? (
                                <>
                                    <XCircle className="mr-2 h-4 w-4 text-destructive" />
                                    Test API Key
                                </>
                            ) : (
                                'Test API Key'
                            )}
                        </Button>

                        {testMessage && (
                            <Alert variant={testStatus === 'error' ? 'destructive' : 'default'}>
                                <AlertDescription className="text-xs">
                                    {testMessage}
                                </AlertDescription>
                            </Alert>
                        )}
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <Button variant="outline" onClick={() => handleOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button onClick={handleSave}>
                            Save
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
