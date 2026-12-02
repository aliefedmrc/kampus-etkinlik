import "dotenv/config";
import jwt from "jsonwebtoken";
import app from "./app.js";
import { connectDatabase } from "./config/database.js";

const port = process.env.PORT || 3000;

// Gizli anahtar ve sure dogrulanmadan veritabanina baglanma veya port acma.
if (!process.env.JWT_SECRET?.trim()) {
  console.error("JWT_SECRET tanımlı değil. .env dosyasına rastgele bir anahtar ekle.");
  process.exit(1);
}
if (!process.env.JWT_EXPIRES_IN?.trim()) {
  console.error("JWT_EXPIRES_IN tanımlı değil. .env dosyasında örneğin 1h kullan.");
  process.exit(1);
}
try {
  const validationToken = jwt.sign({}, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN });
  const { exp, iat } = jwt.verify(validationToken, process.env.JWT_SECRET, { algorithms: ["HS256"] });
  if (exp <= iat) throw new Error("Invalid expiration");
} catch {
  console.error("JWT_EXPIRES_IN geçersiz. Örneğin 1h kullan.");
  process.exit(1);
}

try {
  await connectDatabase();
  app.listen(port, () => {
    console.log(`API: http://localhost:${port}`);
  });
} catch (error) {
  console.error(process.env.MONGODB_URI
    ? `MongoDB bağlantısı kurulamadı (${error.name}). Atlas erişimini ve .env ayarlarını kontrol et.`
    : "MONGODB_URI tanımlı değil");
  process.exitCode = 1;
}
