import { Heart } from 'lucide-react';

export function Footer() {
    return (
        <footer className="border-t border-border/40 bg-background/95 backdrop-blur">
            <div className="container flex h-16 items-center justify-center">
                <p className="text-sm text-muted-foreground flex items-center gap-1.5">
                    © 2025. Built with{' '}
                    <Heart className="h-3.5 w-3.5 fill-destructive text-destructive inline" />{' '}
                    using{' '}
                    <a
                        href="https://caffeine.ai"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium hover:text-foreground transition-colors underline underline-offset-4"
                    >
                        caffeine.ai
                    </a>
                </p>
            </div>
        </footer>
    );
}
