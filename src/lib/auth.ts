import { betterAuth } from "better-auth";
import { MongoClient } from "mongodb";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { jwt } from "better-auth/plugins";

// IMPORTANT: read the connection string from the environment (.env),
// never hardcode it. `process.env.DB_URI` only works in server code
// (this file is only ever imported by route handlers / server code).
const client = new MongoClient(process.env.DB_URI as string);
const db = client.db("test");

export const auth = betterAuth({
  database: mongodbAdapter(db, {
    client,
  }),

  // --- Email & password registration / login ---
  emailAndPassword: {
    enabled: true,
  },

  // --- Google social login ---
  // Requires GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET in .env.
  // The provider is only registered when both values are present, so
  // the app keeps working (Google sign-in simply stays disabled) until
  // you add real credentials from
  // https://console.cloud.google.com/apis/credentials
  socialProviders: {
    ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          },
        }
      : {}),
  },

  // --- User model extra fields ---
  user: {
    additionalFields: {
      role: {
        type: "string",
        // Every new account starts as a customer
        defaultValue: "customer",
        // `input: false` means clients can NEVER send this field.
        // A sign-up body like { role: "admin" } is silently ignored,
        // so users cannot promote themselves (Admin / Manager are
        // assigned manually in the database only).
        input: false,
      },
    },
  },

  // --- JWT plugin ---
  // Issues signed JWTs (asymmetric Ed25519 keys stored in MongoDB,
  // public keys exposed at /api/auth/jwks) so the Express backend can
  // verify tokens without trusting anything the client sends.
  // Token payload = the session user (incl. role) + `sub` = user id.
  plugins: [jwt()],
});
