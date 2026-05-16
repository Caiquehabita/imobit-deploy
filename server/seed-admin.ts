import { db } from "./db";
import { adminUsers } from "../shared/schema";
import bcrypt from "bcrypt";
import { eq } from "drizzle-orm";

async function seedAdmin() {
  const email = "caiqueimobit@gmail.com";
  const password = "Cmax7384@";
  
  const passwordHash = await bcrypt.hash(password, 10);
  
  const existing = await db.select().from(adminUsers).where(eq(adminUsers.email, email));
  
  if (existing.length > 0) {
    console.log("Admin user already exists");
    await db.update(adminUsers)
      .set({ passwordHash })
      .where(eq(adminUsers.email, email));
    console.log("Admin password updated");
  } else {
    await db.insert(adminUsers).values({
      email,
      passwordHash,
    });
    console.log("Admin user created");
  }
  
  process.exit(0);
}

seedAdmin().catch((error) => {
  console.error("Failed to seed admin:", error);
  process.exit(1);
});
