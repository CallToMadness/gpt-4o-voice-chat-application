import { Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface HeaderProps {
    onOpenSettings: () => void;
}

export function Header({ onOpenSettings }: HeaderProps) {
    return (
        <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
            <div className="container flex h-16 items-center justify-between">
                <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center">
                        <span className="text-primary-foreground font-bold text-sm">AI</span>
                    </div>
                    <span className="font-semibold text-lg">Voice Chat</span>
                </div>

                <Button
                    variant="ghost"
                    size="icon"
                    onClick={onOpenSettings}
                    className="hover:bg-accent"
                >
                    <Settings className="h-5 w-5" />
                    <span className="sr-only">Open settings</span>
                </Button>
            </div>
        </header>
    );
}
