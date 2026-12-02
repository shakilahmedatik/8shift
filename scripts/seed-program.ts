import path from "node:path";
import dotenv from "dotenv";
import { seedAllSystemPrograms } from "../src/lib/program-hydration";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });
dotenv.config({ path: path.resolve(process.cwd(), ".env") });

if (require.main === module) {
  seedAllSystemPrograms()
    .then((templates) => {
      console.log(
        `Seeded ${templates.length} system programs: ${templates.map((t) => t.key).join(", ")}`
      );
      process.exit(0);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
