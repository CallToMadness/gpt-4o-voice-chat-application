import { useState, useRef, useEffect } from 'react';
import { Mic, MicOff, Loader2, Languages, Volume2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import type { Language, Voice } from '../App';

interface VoiceInterfaceProps {
    apiKey: string;
    onOpenSettings: () => void;
    language: Language;
    onLanguageChange: (language: Language) => void;
    voice: Voice;
    onVoiceChange: (voice: Voice) => void;
}

type Status = 'idle' | 'connecting' | 'recording' | 'error';

interface QueuedMessage {
    type: 'session.update' | 'response.create' | 'session.describe';
    payload: any;
}

export function VoiceInterface({ 
    apiKey, 
    onOpenSettings, 
    language, 
    onLanguageChange,
    voice,
    onVoiceChange 
}: VoiceInterfaceProps) {
    const [status, setStatus] = useState<Status>('idle');
    const [errorMessage, setErrorMessage] = useState<string>('');
    const [debugInfo, setDebugInfo] = useState<string>('');
    const [isUpdating, setIsUpdating] = useState<boolean>(false);
    const [isDataChannelReady, setIsDataChannelReady] = useState<boolean>(false);
    
    const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
    const localStreamRef = useRef<MediaStream | null>(null);
    const audioElementRef = useRef<HTMLAudioElement | null>(null);
    const remoteStreamRef = useRef<MediaStream | null>(null);
    const websocketRef = useRef<WebSocket | null>(null);
    const dataChannelRef = useRef<RTCDataChannel | null>(null);
    const currentLanguageRef = useRef<Language>(language);
    const currentVoiceRef = useRef<Voice>(voice);
    const isModelSpeakingRef = useRef<boolean>(false);
    const pendingUpdateRef = useRef<{ language: Language; voice: Voice } | null>(null);
    const messageQueueRef = useRef<QueuedMessage[]>([]);

    // Update current language and voice refs whenever they change
    useEffect(() => {
        currentLanguageRef.current = language;
        currentVoiceRef.current = voice;
    }, [language, voice]);

    useEffect(() => {
        return () => {
            cleanup();
        };
    }, []);

    const cleanup = () => {
        // Stop local stream
        if (localStreamRef.current) {
            localStreamRef.current.getTracks().forEach(track => track.stop());
            localStreamRef.current = null;
        }

        // Close data channel
        if (dataChannelRef.current) {
            dataChannelRef.current.close();
            dataChannelRef.current = null;
        }

        // Close peer connection
        if (peerConnectionRef.current) {
            peerConnectionRef.current.close();
            peerConnectionRef.current = null;
        }

        // Stop audio playback
        if (audioElementRef.current) {
            audioElementRef.current.pause();
            audioElementRef.current.srcObject = null;
        }

        // Stop remote stream
        if (remoteStreamRef.current) {
            remoteStreamRef.current.getTracks().forEach(track => track.stop());
            remoteStreamRef.current = null;
        }

        // Close WebSocket
        if (websocketRef.current) {
            websocketRef.current.close();
            websocketRef.current = null;
        }

        // Reset state
        isModelSpeakingRef.current = false;
        pendingUpdateRef.current = null;
        messageQueueRef.current = [];
        setIsDataChannelReady(false);
    };

    const getInstructionsForLanguage = (lang: Language): string => {
        return lang === 'English' 
            ? 'You are a friendly conversational partner. You MUST respond ONLY in English. Speak naturally, answer briefly, and respond quickly. Never use Spanish, French, or any other language - only English.'
            : 'You are a friendly conversational partner. You MUST respond ONLY in French. Speak naturally, answer briefly, and respond quickly. Never use Spanish, English, or any other language - only French.';
    };

    const sendQueuedMessages = () => {
        if (!dataChannelRef.current || dataChannelRef.current.readyState !== 'open') {
            console.error('Cannot send queued messages: data channel not open');
            return;
        }

        console.log(`Processing ${messageQueueRef.current.length} queued messages`);
        
        while (messageQueueRef.current.length > 0) {
            const message = messageQueueRef.current.shift();
            if (message) {
                try {
                    console.log('Sending queued message:', message.type);
                    dataChannelRef.current.send(JSON.stringify(message.payload));
                    setDebugInfo(prev => prev + `Sent queued ${message.type}\n`);
                } catch (error) {
                    console.error('Error sending queued message:', error);
                    setDebugInfo(prev => prev + `Error sending queued ${message.type}: ${error}\n`);
                }
            }
        }
    };

    const queueMessage = (type: QueuedMessage['type'], payload: any) => {
        console.log('Queueing message:', type);
        messageQueueRef.current.push({ type, payload });
        setDebugInfo(prev => prev + `Queued ${type} (waiting for data channel)\n`);
    };

    const updateSessionViaDataChannel = (lang: Language, selectedVoice: Voice) => {
        if (!dataChannelRef.current) {
            console.error('Cannot update session: data channel not initialized');
            toast.error('Data channel not initialized');
            setIsUpdating(false);
            return;
        }

        const instructions = getInstructionsForLanguage(lang);
        
        try {
            // Step 1: Prepare session.update message
            const updateMessage = {
                type: 'session.update',
                session: {
                    instructions: instructions,
                    voice: selectedVoice
                }
            };
            
            // Step 2: Prepare response.create to trigger a smooth transition
            const languageName = lang === 'English' ? 'English' : 'French';
            const responseCreateMessage = {
                type: 'response.create',
                response: {
                    modalities: ['text', 'audio'],
                    instructions: `Continue this conversation, but speak in ${languageName} starting now. Acknowledge the language change naturally and continue the conversation.`
                }
            };
            
            // Step 3: Prepare session.describe to verify settings
            const describeMessage = {
                type: 'session.describe'
            };

            // Check if data channel is ready
            if (dataChannelRef.current.readyState === 'open') {
                // Send immediately in order
                console.log('Sending session update via data channel:', updateMessage);
                dataChannelRef.current.send(JSON.stringify(updateMessage));
                setDebugInfo(prev => prev + `Session update sent: language=${lang}, voice=${selectedVoice}\n`);
                
                console.log('Sending response.create to trigger language transition');
                dataChannelRef.current.send(JSON.stringify(responseCreateMessage));
                setDebugInfo(prev => prev + `Response.create sent to trigger ${languageName} transition\n`);
                
                console.log('Sending session.describe to confirm settings');
                dataChannelRef.current.send(JSON.stringify(describeMessage));
                setDebugInfo(prev => prev + `Session.describe sent for confirmation\n`);
                
                toast.success(`Updated to ${lang} with ${selectedVoice} voice`);
            } else {
                // Queue messages for later
                console.log('Data channel not ready, queueing messages');
                queueMessage('session.update', updateMessage);
                queueMessage('response.create', responseCreateMessage);
                queueMessage('session.describe', describeMessage);
                toast.info('Update queued - waiting for data channel');
            }
            
            // Reset updating state after a short delay
            setTimeout(() => {
                setIsUpdating(false);
            }, 1000);
        } catch (error) {
            console.error('Error sending session update via data channel:', error);
            const errorMsg = error instanceof Error ? error.message : 'Unknown error';
            toast.error(`Failed to update session: ${errorMsg}`);
            setDebugInfo(prev => prev + `Session update error: ${errorMsg}\n`);
            setIsUpdating(false);
        }
    };

    const handleManualUpdate = () => {
        if (status !== 'recording') {
            toast.error('Please start a conversation first');
            return;
        }

        if (isUpdating) {
            return;
        }

        if (!isDataChannelReady) {
            toast.error('Data channel not ready yet');
            return;
        }

        // Check if model is currently speaking
        if (isModelSpeakingRef.current) {
            // Store the pending update to apply after the model finishes
            pendingUpdateRef.current = { language, voice };
            console.log('Model is speaking, queuing update for:', { language, voice });
            setDebugInfo(prev => prev + `Update queued: ${language} with ${voice} voice (waiting for model to finish)\n`);
            toast.info('Update queued - waiting for AI to finish speaking');
            setIsUpdating(true);
        } else {
            // Model is not speaking, apply update immediately
            setIsUpdating(true);
            toast.info('Updating session...');
            updateSessionViaDataChannel(language, voice);
        }
    };

    const startRecording = async () => {
        if (!apiKey) {
            toast.error('Please set your API key in settings first');
            onOpenSettings();
            return;
        }

        setStatus('connecting');
        setErrorMessage('');
        setDebugInfo('');
        setIsDataChannelReady(false);
        messageQueueRef.current = [];

        try {
            console.log('Step 1: Requesting microphone access...');
            // Get user media
            const stream = await navigator.mediaDevices.getUserMedia({ 
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    sampleRate: 24000
                } 
            });
            
            console.log('Step 2: Microphone access granted');
            localStreamRef.current = stream;

            console.log('Step 3: Creating RTCPeerConnection...');
            // Create peer connection
            const peerConnection = new RTCPeerConnection({
                iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
            });
            peerConnectionRef.current = peerConnection;

            // Step 4: Create data channel IMMEDIATELY after peer connection
            console.log('Step 4: Creating "oai-events" data channel...');
            const dataChannel = peerConnection.createDataChannel('oai-events');
            dataChannelRef.current = dataChannel;
            
            // Set up data channel event handlers
            dataChannel.onopen = () => {
                console.log('Data channel opened - ready to send messages');
                setDebugInfo(prev => prev + 'Data channel "oai-events" opened\n');
                setIsDataChannelReady(true);
                
                // Send any queued messages first
                sendQueuedMessages();
                
                // Then send initial session update with current language and voice
                console.log('Sending initial session configuration');
                updateSessionViaDataChannel(currentLanguageRef.current, currentVoiceRef.current);
            };
            
            dataChannel.onclose = () => {
                console.log('Data channel closed');
                setDebugInfo(prev => prev + 'Data channel closed\n');
                setIsDataChannelReady(false);
            };
            
            dataChannel.onerror = (error) => {
                console.error('Data channel error:', error);
                setDebugInfo(prev => prev + `Data channel error: ${error}\n`);
                setIsDataChannelReady(false);
            };
            
            dataChannel.onmessage = (event) => {
                try {
                    const message = JSON.parse(event.data);
                    console.log('Data channel message:', message.type);
                    
                    // Track when the model starts speaking
                    if (message.type === 'response.audio.delta') {
                        if (!isModelSpeakingRef.current) {
                            isModelSpeakingRef.current = true;
                            console.log('Model started speaking');
                        }
                    }
                    
                    // Track when the model finishes speaking
                    if (message.type === 'response.done') {
                        console.log('Model finished speaking (response.done)');
                        isModelSpeakingRef.current = false;
                        
                        // If there's a pending update, apply it now
                        if (pendingUpdateRef.current) {
                            const { language: pendingLang, voice: pendingVoice } = pendingUpdateRef.current;
                            console.log('Applying pending update:', { language: pendingLang, voice: pendingVoice });
                            setDebugInfo(prev => prev + `Applying queued update: ${pendingLang} with ${pendingVoice} voice\n`);
                            toast.info('Applying queued update now');
                            pendingUpdateRef.current = null;
                            updateSessionViaDataChannel(pendingLang, pendingVoice);
                        }
                    }
                    
                    if (message.type === 'session.updated') {
                        console.log('Session updated confirmation:', message);
                        setDebugInfo(prev => prev + 'Session update confirmed by server\n');
                    }
                    
                    if (message.type === 'session.describe') {
                        console.log('Session description received:', message);
                        setDebugInfo(prev => prev + `Session description: ${JSON.stringify(message.session, null, 2)}\n`);
                    }
                    
                    if (message.type === 'response.audio.done') {
                        console.log('Audio response completed');
                    }
                    
                    if (message.type === 'response.audio_transcript.done') {
                        console.log('Audio transcript completed:', message.transcript);
                    }
                } catch (error) {
                    console.error('Error parsing data channel message:', error);
                }
            };

            // Add local stream tracks to peer connection
            stream.getTracks().forEach(track => {
                peerConnection.addTrack(track, stream);
            });

            // Handle incoming audio stream
            peerConnection.ontrack = (event) => {
                console.log('Received remote track:', event.track.kind);
                if (event.streams && event.streams[0]) {
                    remoteStreamRef.current = event.streams[0];
                    
                    // Play remote audio
                    if (!audioElementRef.current) {
                        audioElementRef.current = new Audio();
                        audioElementRef.current.autoplay = true;
                    }
                    audioElementRef.current.srcObject = event.streams[0];
                }
            };

            // Handle data channel events from remote (shouldn't happen since we create it)
            peerConnection.ondatachannel = (event) => {
                console.log('Unexpected data channel received from remote:', event.channel.label);
            };

            // Handle connection state changes
            peerConnection.onconnectionstatechange = () => {
                const state = peerConnection.connectionState;
                console.log('Connection state:', state);
                
                if (state === 'connected') {
                    setStatus('recording');
                    toast.success('Connected to OpenAI');
                } else if (state === 'failed') {
                    if (status !== 'idle') {
                        setStatus('error');
                        setErrorMessage('WebRTC connection failed. Check your network connection.');
                        toast.error('Connection failed');
                    }
                } else if (state === 'disconnected') {
                    console.log('Connection disconnected');
                } else if (state === 'closed') {
                    console.log('Connection closed');
                }
            };

            // Handle ICE connection state changes
            peerConnection.oniceconnectionstatechange = () => {
                console.log('ICE connection state:', peerConnection.iceConnectionState);
                if (peerConnection.iceConnectionState === 'failed') {
                    setErrorMessage('ICE connection failed. This may be due to network restrictions or firewall settings.');
                }
            };

            // Handle ICE candidates
            peerConnection.onicecandidate = (event) => {
                if (event.candidate) {
                    console.log('ICE candidate:', event.candidate.candidate);
                }
            };

            console.log('Step 5: Creating SDP offer...');
            // Create SDP offer
            const offer = await peerConnection.createOffer({
                offerToReceiveAudio: true
            });
            await peerConnection.setLocalDescription(offer);

            console.log('Step 6: Waiting for ICE gathering to complete...');
            // Wait for ICE gathering to complete
            await new Promise<void>((resolve) => {
                if (peerConnection.iceGatheringState === 'complete') {
                    resolve();
                } else {
                    const checkState = () => {
                        if (peerConnection.iceGatheringState === 'complete') {
                            peerConnection.removeEventListener('icegatheringstatechange', checkState);
                            resolve();
                        }
                    };
                    peerConnection.addEventListener('icegatheringstatechange', checkState);
                }
            });

            // Get the complete SDP with ICE candidates
            const completeSdp = peerConnection.localDescription?.sdp;
            if (!completeSdp) {
                throw new Error('Failed to generate SDP offer');
            }

            console.log('Step 7: SDP Offer generated (length:', completeSdp.length, 'bytes)');
            console.log('SDP Offer:', completeSdp);
            setDebugInfo(`SDP Offer (${completeSdp.length} bytes):\n${completeSdp.substring(0, 200)}...\n\n`);

            console.log('Step 8: Sending SDP offer to OpenAI Realtime API via HTTPS POST...');
            // Send SDP offer directly as raw body to OpenAI
            const sdpResponse = await fetch('https://api.openai.com/v1/realtime?model=gpt-4o-realtime-preview', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${apiKey}`,
                    'Content-Type': 'application/sdp',
                    'OpenAI-Beta': 'realtime=v1'
                },
                body: completeSdp // Send raw SDP string as body
            });

            console.log('Step 9: SDP exchange response status:', sdpResponse.status, sdpResponse.statusText);

            if (!sdpResponse.ok) {
                const errorText = await sdpResponse.text();
                console.error('SDP exchange failed. Status:', sdpResponse.status);
                console.error('Error response:', errorText);
                
                let errorMessage = `SDP exchange failed (${sdpResponse.status})`;
                try {
                    const errorJson = JSON.parse(errorText);
                    if (errorJson.error?.message) {
                        errorMessage = `OpenAI API Error: ${errorJson.error.message}`;
                    }
                } catch {
                    if (errorText) {
                        errorMessage = `SDP exchange failed: ${errorText.substring(0, 200)}`;
                    }
                }
                
                throw new Error(errorMessage);
            }

            // Get SDP answer from response
            const sdpAnswer = await sdpResponse.text();
            console.log('Step 10: SDP Answer received (length:', sdpAnswer.length, 'bytes)');
            console.log('SDP Answer:', sdpAnswer);
            setDebugInfo(prev => prev + `SDP Answer (${sdpAnswer.length} bytes):\n${sdpAnswer.substring(0, 200)}...\n\n`);

            if (!sdpAnswer || sdpAnswer.length === 0) {
                throw new Error('Received empty SDP answer from OpenAI');
            }

            // Set remote description with the answer from OpenAI
            console.log('Step 11: Setting remote description...');
            const answer: RTCSessionDescriptionInit = {
                type: 'answer',
                sdp: sdpAnswer
            };
            await peerConnection.setRemoteDescription(answer);
            console.log('Step 12: Remote description set successfully');
            setDebugInfo(prev => prev + 'Remote description set successfully\n\n');

            console.log('Step 13: Establishing WebSocket connection...');
            // Connect to OpenAI Realtime API via WebSocket
            const wsUrl = 'wss://api.openai.com/v1/realtime?model=gpt-4o-realtime-preview';
            const ws = new WebSocket(wsUrl, [
                'realtime',
                `openai-insecure-api-key.${apiKey}`,
                'openai-beta.realtime-v1'
            ]);
            websocketRef.current = ws;

            // WebSocket event handlers
            ws.onerror = (error) => {
                console.error('WebSocket error:', error);
                setStatus('error');
                setErrorMessage('WebSocket connection error. Please check your API key and network connection.');
                setDebugInfo(prev => prev + `WebSocket error: ${error}\n`);
                toast.error('WebSocket connection failed');
                cleanup();
            };

            ws.onclose = (event) => {
                console.log('WebSocket closed. Code:', event.code, 'Reason:', event.reason, 'Clean:', event.wasClean);
                setDebugInfo(prev => prev + `WebSocket closed: ${event.reason || 'Unknown reason'} (code: ${event.code})\n`);
                
                if (status === 'connecting' || status === 'recording') {
                    setStatus('error');
                    const reason = event.reason || 'Connection closed unexpectedly';
                    setErrorMessage(`WebSocket closed: ${reason} (code: ${event.code})`);
                    toast.error('Connection closed');
                }
            };

            ws.onopen = () => {
                console.log('Step 14: WebSocket connected successfully');
                setDebugInfo(prev => prev + 'WebSocket connected\n\n');
                toast.success('WebSocket connected');
            };

            ws.onmessage = (event) => {
                try {
                    const message = JSON.parse(event.data);
                    console.log('Received WebSocket message type:', message.type);

                    if (message.type === 'error') {
                        console.error('OpenAI API error:', message.error);
                        setStatus('error');
                        const errorMsg = message.error?.message || JSON.stringify(message.error) || 'Unknown error';
                        setErrorMessage(`OpenAI API Error: ${errorMsg}`);
                        setDebugInfo(prev => prev + `API Error: ${errorMsg}\n`);
                        toast.error('API error occurred');
                        cleanup();
                    } else if (message.type === 'session.created') {
                        console.log('Session created:', message);
                        setDebugInfo(prev => prev + 'Session created\n');
                    } else if (message.type === 'session.updated') {
                        console.log('Session updated:', message);
                        setDebugInfo(prev => prev + `Session updated\n`);
                    } else if (message.type === 'response.audio.delta') {
                        console.log('Audio data received');
                    } else if (message.type === 'response.done') {
                        console.log('Response completed');
                    } else if (message.type === 'conversation.item.created') {
                        console.log('Conversation item created');
                    } else if (message.type === 'input_audio_buffer.speech_started') {
                        console.log('Speech started');
                    } else if (message.type === 'input_audio_buffer.speech_stopped') {
                        console.log('Speech stopped');
                    }
                } catch (error) {
                    console.error('Error parsing WebSocket message:', error);
                    setDebugInfo(prev => prev + `Error parsing message: ${error}\n`);
                }
            };

        } catch (error) {
            console.error('Error starting WebRTC connection:', error);
            cleanup();
            setStatus('error');
            
            if (error instanceof Error) {
                console.error('Error details:', error.message);
                setDebugInfo(prev => prev + `Error: ${error.message}\n`);
                
                if (error.message.includes('Permission denied') || error.message.includes('NotAllowedError')) {
                    setErrorMessage('Microphone access denied. Please grant permission and try again.');
                    toast.error('Microphone access denied');
                } else if (error.message.includes('NotFoundError')) {
                    setErrorMessage('No microphone found. Please connect a microphone and try again.');
                    toast.error('No microphone found');
                } else if (error.message.includes('NotReadableError')) {
                    setErrorMessage('Microphone is already in use by another application.');
                    toast.error('Microphone in use');
                } else if (error.message.includes('OpenAI API Error')) {
                    setErrorMessage(error.message);
                    toast.error('OpenAI API error');
                } else if (error.message.includes('SDP exchange failed')) {
                    setErrorMessage(error.message);
                    toast.error('SDP exchange failed');
                } else {
                    setErrorMessage(`Connection error: ${error.message}`);
                    toast.error('Connection failed');
                }
            } else {
                setErrorMessage('Failed to establish WebRTC connection');
                toast.error('Connection failed');
            }
        }
    };

    const stopRecording = () => {
        console.log('Stopping discussion...');
        cleanup();
        setStatus('idle');
        setErrorMessage('');
        setIsUpdating(false);
        toast.success('Discussion stopped');
    };

    const handleButtonClick = () => {
        if (status === 'idle' || status === 'error') {
            // Start new session
            startRecording();
        } else if (status === 'connecting' || status === 'recording') {
            // Stop current session
            stopRecording();
        }
    };

    const handleLanguageChange = (newLanguage: Language) => {
        onLanguageChange(newLanguage);
    };

    const handleVoiceChange = (newVoice: Voice) => {
        onVoiceChange(newVoice);
    };

    return (
        <div className="space-y-6">
            {errorMessage && (
                <Alert variant="destructive">
                    <AlertDescription>{errorMessage}</AlertDescription>
                </Alert>
            )}

            {debugInfo && (
                <Alert>
                    <AlertDescription className="font-mono text-xs whitespace-pre-wrap max-h-40 overflow-y-auto">
                        {debugInfo}
                    </AlertDescription>
                </Alert>
            )}

            <Card className="p-8 bg-card/50 backdrop-blur border-border/50">
                <div className="flex flex-col items-center gap-6">
                    {/* Language and Voice Selection */}
                    <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {/* Language Selection */}
                        <div className="space-y-2">
                            <Label htmlFor="language-select" className="flex items-center gap-2 text-sm font-medium">
                                <Languages className="h-4 w-4" />
                                AI Response Language
                            </Label>
                            <Select 
                                value={language} 
                                onValueChange={handleLanguageChange}
                            >
                                <SelectTrigger id="language-select" className="w-full">
                                    <SelectValue placeholder="Select language" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="English">English</SelectItem>
                                    <SelectItem value="French">French</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Voice Selection */}
                        <div className="space-y-2">
                            <Label htmlFor="voice-select" className="flex items-center gap-2 text-sm font-medium">
                                <Volume2 className="h-4 w-4" />
                                AI Voice
                            </Label>
                            <Select 
                                value={voice} 
                                onValueChange={handleVoiceChange}
                            >
                                <SelectTrigger id="voice-select" className="w-full">
                                    <SelectValue placeholder="Select voice" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="alloy">Alloy</SelectItem>
                                    <SelectItem value="echo">Echo</SelectItem>
                                    <SelectItem value="shimmer">Shimmer</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    {/* Update Button */}
                    {status === 'recording' && (
                        <Button
                            onClick={handleManualUpdate}
                            disabled={isUpdating || !isDataChannelReady}
                            variant="outline"
                            className="w-full sm:w-auto"
                        >
                            {isUpdating ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Updating...
                                </>
                            ) : !isDataChannelReady ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Waiting for channel...
                                </>
                            ) : (
                                <>
                                    <RefreshCw className="mr-2 h-4 w-4" />
                                    Update Language & Voice
                                </>
                            )}
                        </Button>
                    )}

                    <p className="text-xs text-muted-foreground text-center">
                        {status === 'recording' 
                            ? isDataChannelReady
                                ? 'Select language and voice, then click "Update" to apply changes during conversation'
                                : 'Waiting for data channel to be ready...'
                            : 'Select your preferred language and voice before starting'
                        }
                    </p>

                    <div className="relative">
                        <Button
                            size="lg"
                            onClick={handleButtonClick}
                            className={`
                                h-40 w-40 rounded-full text-lg font-semibold
                                transition-all duration-200 select-none
                                ${status === 'recording' 
                                    ? 'bg-destructive hover:bg-destructive/90 shadow-lg shadow-destructive/50 animate-pulse' 
                                    : status === 'connecting'
                                    ? 'bg-primary/70 hover:bg-primary/80 shadow-xl shadow-primary/30'
                                    : 'bg-primary hover:bg-primary/90 shadow-xl shadow-primary/30'
                                }
                            `}
                        >
                            {status === 'connecting' ? (
                                <Loader2 className="h-12 w-12 animate-spin" />
                            ) : status === 'recording' ? (
                                <MicOff className="h-12 w-12" />
                            ) : (
                                <Mic className="h-12 w-12" />
                            )}
                        </Button>
                        
                        {status === 'recording' && (
                            <div className="absolute inset-0 rounded-full border-4 border-destructive animate-ping opacity-75" />
                        )}
                    </div>

                    <div className="text-center space-y-2">
                        <p className="text-sm font-medium text-foreground">
                            {status === 'idle' && 'Click to Start Discussion'}
                            {status === 'connecting' && 'Connecting... Click to Cancel'}
                            {status === 'recording' && 'Recording... Click to Stop'}
                            {status === 'error' && 'Click to Try Again'}
                        </p>
                        <p className="text-xs text-muted-foreground">
                            {status === 'idle' || status === 'error' 
                                ? 'Start a voice conversation with GPT-4o'
                                : 'Click the button to end the current session'
                            }
                        </p>
                    </div>
                </div>
            </Card>

            <div className="text-center text-sm text-muted-foreground">
                <p>Your API key is stored in memory only and never logged or persisted.</p>
                <p className="mt-1">Ensure you're using HTTPS for secure communication.</p>
            </div>
        </div>
    );
}
