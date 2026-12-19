export const DEMO_PASSWORD = "password123";

export const DEMO_USERS = [
  { id: "user-alice", email: "alice@demo.com", name: "Alice Chen" },
  { id: "user-bob", email: "bob@demo.com", name: "Bob Rivera" },
  { id: "user-carol", email: "carol@demo.com", name: "Carol Patel" },
] as const;

export const SESSION_COOKIE_NAME = "ajaia_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB
export const ALLOWED_IMPORT_EXTENSIONS = [".txt", ".md", ".docx"] as const;

export const MAX_TITLE_LENGTH = 200;
export const MAX_CONTENT_LENGTH = 500_000;
