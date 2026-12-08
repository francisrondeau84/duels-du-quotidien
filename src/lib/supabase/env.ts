// Valeurs publiques du projet Supabase hébergé (sans danger : elles sont envoyées au navigateur).
// Une variable d'environnement valide les remplace (ex. Supabase local en développement).
const DEFAULT_URL = "https://kjjnkrmnsyrkztvkplva.supabase.co";
const DEFAULT_KEY = "sb_publishable_a4zoStrb3ndP-O2NBkkFGg_ICfQU9ay";

const envUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const envKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const SUPABASE_URL = envUrl && /^https?:\/\//.test(envUrl) ? envUrl : DEFAULT_URL;
export const SUPABASE_KEY = envKey && envKey.startsWith("sb_") ? envKey : DEFAULT_KEY;
