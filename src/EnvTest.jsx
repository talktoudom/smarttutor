import React from "react";

export default function EnvTest() {
  return (
    <div style={{ padding: "20px", fontSize: "20px" }}>
      {import.meta.env.VITE_OPENAI_API_KEY
        ? "✅ .env file loaded successfully!"
        : "❌ .env file NOT loaded. Check .env location, file name, and restart dev server."}
    </div>
  );
}
