export declare const APP_LANGUAGES: readonly ["en", "es", "pt-BR", "de", "fr", "it", "ja"];
export type AppLanguage = (typeof APP_LANGUAGES)[number];
export declare function isAppLanguage(value: unknown): value is AppLanguage;
