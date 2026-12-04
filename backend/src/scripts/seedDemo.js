require("dotenv").config();

const { randomBytes } = require("node:crypto");
const connectDatabase = require("../config/database");
const Note = require("../models/Note");
const Post = require("../models/Post");
const User = require("../models/User");
const { validEmail } = require("../controllers/authController");

const seedId = "secure-notes-demo-v1";
const demoUsers = [
  {
    name: "Alex Morgan",
    email: "demo.alex@example.test",
    interests: ["reading", "hiking"]
  },
  {
    name: "Sam Rivera",
    email: "demo.sam@example.test",
    interests: ["chess", "technology"]
  }
];

function createPassword() {
  return randomBytes(24).toString("base64url");
}

async function seedDemo() {
  const adminName = (process.env.SEED_ADMIN_NAME || "Secure Notes Admin").trim();
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || "seed-admin@example.test")
    .trim()
    .toLowerCase();

  if (!adminName || adminName.length > 100 || !validEmail(adminEmail)) {
    throw new Error("Set a valid SEED_ADMIN_NAME and SEED_ADMIN_EMAIL before seeding");
  }

  await connectDatabase();

  try {
    const seedRuns = User.db.db.collection("seed_runs");
    if (await seedRuns.findOne({ _id: seedId })) {
      throw new Error("Demo data has already been seeded; credentials are only shown once");
    }

    const accounts = [
      { name: adminName, email: adminEmail, role: "admin", interests: [] },
      ...demoUsers.map((user) => ({ ...user, role: "user" }))
    ];
    const emails = accounts.map((account) => account.email);
    const existingUsers = await User.find({ email: { $in: emails } })
      .select("email")
      .lean();
    if (existingUsers.length > 0) {
      throw new Error(
        `Cannot seed demo data; these accounts already exist: ${existingUsers.map((user) => user.email).join(", ")}`
      );
    }

    const credentials = accounts.map((account) => ({
      name: account.name,
      email: account.email,
      password: createPassword(),
      role: account.role
    }));
    const createdUsers = [];

    try {
      for (const account of credentials) {
        const user = await User.create({
          name: account.name,
          email: account.email,
          password: account.password,
          role: account.role,
          interests: accounts.find((entry) => entry.email === account.email).interests
        });
        createdUsers.push(user);
      }

      const sampleNotes = [
        {
          owner: createdUsers[1]._id,
          title: "Reading list",
          content: "Try a new book this month and keep a few notes after each chapter."
        },
        {
          owner: createdUsers[2]._id,
          title: "Project ideas",
          content: "Collect small ideas here and review them at the end of the week."
        }
      ];
      const samplePosts = [
        {
          author: createdUsers[1]._id,
          title: "A note-taking habit",
          content: "Writing down one useful thought each day makes it easier to find later."
        },
        {
          author: createdUsers[2]._id,
          title: "Weekend chess",
          content: "A short puzzle is a fun way to practice a little every day."
        }
      ];

      await Note.create(sampleNotes);
      await Post.create(samplePosts);
      await seedRuns.insertOne({
        _id: seedId,
        completedAt: new Date(),
        userIds: createdUsers.map((user) => user._id)
      });

      console.log("Demo data created. Save these credentials now; they will not be shown again:");
      console.log(JSON.stringify({
        admin: credentials[0],
        demoUsers: credentials.slice(1)
      }, null, 2));
    } catch (error) {
      const userIds = createdUsers.map((user) => user._id);
      if (userIds.length > 0) {
        await Promise.all([
          Note.deleteMany({ owner: { $in: userIds } }),
          Post.deleteMany({ author: { $in: userIds } }),
          User.deleteMany({ _id: { $in: userIds } })
        ]);
      }
      throw error;
    }
  } finally {
    await User.db.close();
  }
}

seedDemo().catch((error) => {
  console.error("Failed to seed demo data", error);
  process.exitCode = 1;
});
