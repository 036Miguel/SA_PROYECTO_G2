export {};

declare global {
interface Window {
    YT?: {
    Player: new (
        elementId: string,
        options: {
        videoId: string;
        playerVars?: Record<string, number | string>;
        events?: {
            onReady?: (event: { target: YTPlayer }) => void;
            onStateChange?: (event: { data: number; target: YTPlayer }) => void;
        };
        }
    ) => YTPlayer;
    PlayerState: {
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
    };
    };
    onYouTubeIframeAPIReady?: () => void;
}
}

export interface YTPlayer {
playVideo: () => void;
pauseVideo: () => void;
seekTo: (seconds: number, allowSeekAhead: boolean) => void;
getCurrentTime: () => number;
getDuration: () => number;
destroy: () => void;
}
