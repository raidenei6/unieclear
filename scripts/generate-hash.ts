import bcrypt from "bcrypt";

const password = process.argv[2];

if (!password) {
  console.log("Usage: npx tsx scripts/generate-hash.ts <password>");
  console.log("Example: npx tsx scripts/generate-hash.ts mypassword123");
  process.exit(1);
}

const saltRounds = 12;
const hash = bcrypt.hashSync(password, saltRounds);

console.log("Password:", password);
console.log("Bcrypt hash:", hash);
