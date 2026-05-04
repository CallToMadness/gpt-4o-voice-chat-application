import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

export function CompatibilityWarning() {
    const [warnings, setWarnings] = useState<string[]>([]);

    useEffect(() => {
        const issues: string[] = [];

        // Check for RTCPeerConnection
        if (!window.RTCPeerConnection) {
            issues.push('WebRTC is not supported');
        }

        // Check for getUserMedia
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            issues.push('Microphone access is not supported');
        }

        // Check for MediaRecorder API (still useful for compatibility check)
        if (!window.MediaRecorder) {
            issues.push('MediaRecorder API is not supported');
        }

        // Check for Audio API
        if (!window.AudioContext && !(window as any).webkitAudioContext) {
            issues.push('Web Audio API is not supported');
        }

        // Check for HTTPS (except localhost)
        if (window.location.protocol !== 'https:' && !window.location.hostname.includes('localhost')) {
            issues.push('HTTPS is required for microphone access');
        }

        setWarnings(issues);
    }, []);

    if (warnings.length === 0) {
        return null;
    }

    return (
        <Alert variant="destructive" className="mb-6 max-w-2xl">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Browser Compatibility Issues</AlertTitle>
            <AlertDescription>
                <ul className="mt-2 list-disc list-inside space-y-1">
                    {warnings.map((warning, index) => (
                        <li key={index} className="text-sm">{warning}</li>
                    ))}
                </ul>
                <p className="mt-2 text-sm">
                    Please use a modern browser (Chrome, Firefox, Safari, or Edge) with HTTPS enabled.
                </p>
            </AlertDescription>
        </Alert>
    );
}
